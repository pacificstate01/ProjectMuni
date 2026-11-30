import { Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { useForm } from "../../context/numero_context";
import { useState, useEffect, useRef } from "react";
import Swal from "../../utils/swal";
import { formsAPI } from "../../services/api";
import { ESTADOS } from "../../constants/estados";
import useAutoguardado from "../../hooks/useAutoguardado";

import { SubsanacionProvider } from "../../context/SubsanacionContext";
import SubsanacionBanner, { pasoCorregido } from "../../components/forms/SubsanacionBanner";
import { validateForm2B } from "../../utils/formValidators";


import { LeyendaObligatorios } from "../../components/forms/Obligatorio";
const Form2BLayout = () => {
  const { concursoId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const { getFormData, updateFormData, resetForm } = useForm();

  const currentStep = location.pathname.split("/").pop();
  const isLastStep = currentStep === "paso7";
  const [stepValidation, setStepValidation] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [initialLoading, setInitialLoading] = useState(true);
  // Fields flagged by the reviewer ({ paso2: { rut: { motivo } } }), null when not under field-level subsanación
  const [camposObservados, setCamposObservados] = useState(null);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [enSubsanacion, setEnSubsanacion] = useState(false);
  const [hayBorrador, setHayBorrador] = useState(false); // the form already exists on the server
  const [soloLectura, setSoloLectura] = useState(false); // already sent: nothing to save

  const stepValidationRef = useRef({});

  useEffect(() => {
    const loadSavedData = async () => {
      if (dataLoaded) {
        setInitialLoading(false);
        return;
      }

      if (!concursoId) return;

      const currentContextData = getFormData("form2B");
      const storedConcursoId = currentContextData.paso1?.formData?.concurso_id;

      if (storedConcursoId && String(storedConcursoId) !== String(concursoId)) {
        resetForm("form2B");
      }

      try {
        //FORM 2B DATA
        const response = await formsAPI.getForm2BDrafts(concursoId);

        const resData2B = response.data.results || response.data;
        let data2B = Array.isArray(resData2B) ? resData2B[0] : resData2B;
        setCamposObservados(data2B?.campos_observados || null);
        setEnSubsanacion(data2B?.postulacion_estado === ESTADOS.REQUIERE_SUBSANACION);
        setHayBorrador(Boolean(data2B));
        setSoloLectura(Boolean(data2B) && !data2B.editable);

        if (data2B) {
          if (data2B.editable) {
            [
              "paso1",
              "paso2",
              "paso3",
              "paso4",
              "paso5",
              "paso6",
              "paso7",
            ].forEach((step) => {
              if (data2B[`${step}_data`]) {
                updateFormData("form2B", step, {
                  formData: data2B[`${step}_data`],
                });
              }
            });
          }
        }
        // FORM 2A DATA, MOSTLY FOR FORM2A4 INTO 2B7
        const response2A = await formsAPI.getForm2ADrafts(concursoId);
        const resData2A = response2A.data.results || response2A.data;
        let data2A = Array.isArray(resData2A) ? resData2A[0] : resData2A;
        if (data2A) {
          ["paso1", "paso2", "paso3", "paso4", "paso5", "paso6"].forEach(
            (step) => {
              if (data2A[`${step}_data`]) {
                updateFormData("form2A", step, {
                  formData: data2A[`${step}_data`],
                });
              }
            },
          );
        }

        setDataLoaded(true);
      } catch (error) {
        console.error("Error loading saved form data:", error);
      } finally {
        setInitialLoading(false);
      }
    };

    loadSavedData();
  }, [concursoId]);

  useEffect(() => {
    if (!concursoId) console.error("No concursoId found in URL!");
  }, [concursoId]);

  const currentYear = new Date().getFullYear().toString().slice(-2);

  useEffect(() => {
    const handleStepValidation = (event) => {
      const { isValid, step } = event.detail;
      setStepValidation((prev) => ({ ...prev, [step]: isValid }));
      stepValidationRef.current[step] = isValid;
    };
    window.addEventListener("stepValidation", handleStepValidation);
    return () => {
      window.removeEventListener("stepValidation", handleStepValidation);
    };
  }, []);

  useEffect(() => {
    const fixInputTextColor = () => {
      const allInputs = document.querySelectorAll(
        'input:not([type="checkbox"]):not([type="radio"]), textarea, select',
      );
      allInputs.forEach((input) => {
        input.style.color = "#000";
      });
    };
    if (!initialLoading) {
      fixInputTextColor();
    }
  }, [currentStep, initialLoading]);

  const handleSiguiente = () => {
    const validationEvent = new CustomEvent("validateStep", {
      detail: { step: currentStep },
    });
    window.dispatchEvent(validationEvent);

    setTimeout(() => {
      const currentStepNumber = parseInt(currentStep.replace("paso", ""));
      const nextStep = currentStepNumber + 1;

      if (stepValidationRef.current[currentStep]) {
        if (nextStep <= 7) {
          irA(nextStep, true);
        }
      } else {
        window.scrollTo(0, 0);
      }
    }, 50);
  };

  // "Siguiente" creates the draft. The other ways of moving only update one that
  // already exists, so just looking around the form never starts a postulación.
  const irA = async (stepNum, crear = false) => {
    if (guardando) return;
    if (!soloLectura && (crear || hayBorrador)) await autoguardar();
    navigate(`/form2b/${concursoId}/paso${stepNum}`);
  };

  const handleAtras = () => {
    const currentStepNumber = parseInt(currentStep.replace("paso", ""));
    const prevStep = currentStepNumber - 1;
    if (prevStep >= 1) irA(prevStep);
  };

  const navigateToStep = (stepNum) => irA(stepNum);

  const showSuccessAlert = () =>
    Swal.fire({
      title: "¡Formulario enviado!",
      text: "El formulario ha sido enviado correctamente.",
      icon: "success",
      confirmButtonText: "Volver al Menú",
      confirmButtonColor: "#3085d6",
    });

  const showErrorAlert = (message) =>
    Swal.fire({
      title: "Error",
      text: message || "Ha ocurrido un error.",
      icon: "error",
      confirmButtonColor: "#d33",
    });

  const prepareSubmissionPayload = (targetEstado) => {
    const form2BData = getFormData("form2B");
    const formData = new FormData();

    formData.append("concurso", concursoId);
    formData.append("estado", targetEstado);

    ["paso1", "paso2", "paso3", "paso4", "paso5", "paso6", "paso7"].forEach(
      (step) => {
        // Filter out null values (from cleared file keys) before stringifying
        const stepData = form2BData[step]?.formData || {};
        const cleanedData = Object.fromEntries(
          Object.entries(stepData).filter(([_, v]) => v !== null)
        );
        formData.append(
          `${step}_data`,
          JSON.stringify(cleanedData),
        );
      },
    );

    const filesPaso7 = form2BData.paso7?.files || {};
    Object.keys(filesPaso7).forEach((key) => {
      const file = filesPaso7[key];
      if (file instanceof File) {
        formData.append(key, file);
      }
    });

    return formData;
  };

  const { autoguardar, guardando, error: errorGuardado } = useAutoguardado(async () => {
    // Paso 7 (the last one, the only one with files) is left out: its data lists the
    // chosen files by name, so it is only saved together with them by the save/send buttons.
    const payload = prepareSubmissionPayload(ESTADOS.BORRADOR);
    [...payload.keys()].forEach((key) => {
      if (!/^(concurso|estado|paso[1-6]_data)$/.test(key)) payload.delete(key);
    });
    const { data } = await formsAPI.saveForm2BDraft(payload);
    setHayBorrador(true);
    setCamposObservados(data.campos_observados || null);
  });

  const handleFinalSubmissionForm2B = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const submissionData = prepareSubmissionPayload(ESTADOS.ENVIADA);

      const response = await formsAPI.submitForm2B(submissionData);
      if (response.status === 201 || response.status === 200) {
        await showSuccessAlert();
        navigate(`/postulacionmenu/${concursoId}`);
      }
    } catch (error) {
      await showErrorAlert(error.response?.data?.detail || error.message);
    } finally {
      setIsSubmitting(false);
    }
  };
  const hasErrors = Object.keys(stepValidation).some(
    (step) => stepValidation[step] === false,
  );
  const handleGuardarBorrador = async () => {
    const result = await Swal.fire({
      title: "¿Guardar borrador?",
      text: "Se guardará el progreso actual del formulario.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Sí, guardar",
      cancelButtonText: "Cancelar",
    });

    if (!result.isConfirmed) return;

    try {
      const draftData = prepareSubmissionPayload(ESTADOS.BORRADOR);

      const response = await formsAPI.saveForm2BDraft(draftData);
      if (response.status === 201 || response.status === 200) {
        await Swal.fire({
          title: enSubsanacion ? "Cambios guardados" : "¡Borrador guardado!",
          text: enSubsanacion ? "Todavía falta enviarlos con el botón \"Enviar correcciones\"." : undefined,
          icon: "success",
          confirmButtonColor: "#3085d6",
        });
        navigate(enSubsanacion ? `/postulacionmenu/${concursoId}` : "/postulaciones");
      }
    } catch {
      await Swal.fire({
        title: "Error",
        text: "Error al guardar el borrador",
        icon: "error",
      });
    }
  };

  const handleSubmitForm = async () => {
    // Dispatch validation only for the current active step to show UI errors
    window.dispatchEvent(new CustomEvent("validateStep", { detail: { step: currentStep } }));

    setTimeout(async () => {
      const allData = getFormData("form2B");
      const validation = validateForm2B(allData, getFormData("form2A"));

      if (validation.isValid) {
        const result = await Swal.fire({
          title: enSubsanacion ? "¿Enviar las correcciones de este formulario?" : "¿Está seguro de enviar el formulario?",
          text: "Una vez enviado, no podrá realizar modificaciones.",
          icon: "question",
          showCancelButton: true,
          confirmButtonColor: "#3085d6",
          cancelButtonColor: "#d33",
          confirmButtonText: "Sí, enviar formulario",
          cancelButtonText: "Cancelar",
        });
        if (result.isConfirmed) await handleFinalSubmissionForm2B();
      } else {
        // Collect failed step numbers from the error keys
        const failedStepSet = new Set();
        Object.keys(validation.errors).forEach(key => {
          const match = key.match(/^paso(\d)/);
          if (match) failedStepSet.add(match[1]);
        });
        const failedStepsArr = Array.from(failedStepSet).sort();
        
        await Swal.fire({
          title: "Formulario incompleto",
          text: `Los siguientes pasos tienen errores: ${failedStepsArr.join(", ")}. Complete todos los campos requeridos.`,
          icon: "warning",
        });
        
        // Navigate to the first failed step
        if (failedStepsArr.length > 0) {
          const firstFailed = parseInt(failedStepsArr[0]);
          navigate(`/form2b/${concursoId}/paso${firstFailed}`);
          window.scrollTo(0, 0);
          
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent("validateStep", { detail: { step: `paso${firstFailed}` } }));
          }, 300);
        }
      }
    }, 150);
  };
  if (initialLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-600 mx-auto mb-4"></div>
          <h2 className="text-xl font-semibold text-gray-700">
            Cargando datos del formulario...
          </h2>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-screen p-4 bg-gradient-to-br from-blue-50 to-indigo-100 transition-colors">
      <div className="max-w-6xl w-full mx-auto bg-white rounded-xl shadow-2xl overflow-hidden transition-colors">
        <div className="relative border-b border-gray-200 py-4 px-8">
          <div className="flex justify-start mb-2">
            <div>
              <img
                src="/images/Picture1.png"
                alt="Logo"
                className="h-auto w-auto"
              />
            </div>
          </div>
          <div className="absolute top-4 right-8 flex flex-col items-end space-y-2">
            <div className="flex space-x-1">
              {[1, 2, 3, 4, 5, 6, 7].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => navigateToStep(num)}
                  disabled={guardando}
                  title={camposObservados?.[`paso${num}`] ? "Este paso tiene campos a corregir" : undefined}
                  className={`relative w-8 h-8 rounded-full focus:outline-none ${camposObservados?.[`paso${num}`] ? (pasoCorregido(camposObservados[`paso${num}`]) ? "ring-2 ring-green-500" : "ring-2 ring-red-500") : ""} ${currentStep === `paso${num}`
                    ? "bg-blue-600 text-white"
                    : "bg-gray-200"
                    } flex items-center justify-center text-sm font-medium transition-colors duration-200 hover:bg-blue-400 hover:text-white`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-between items-center mt-6">
            <h1 className="text-3xl font-bold text-blue-800">Anexo N°1</h1>
            <div className="space-x-2 flex items-center">

              <button
                onClick={() => navigate(`/postulacionmenu/${concursoId}`)}
                disabled={guardando}
                className="px-4 py-2 bg-yellow-500 text-white rounded-md hover:bg-yellow-600 transition-colors text-lg font-bold"
              >
                Volver
              </button>
              <button
                onClick={handleGuardarBorrador}
                disabled={guardando}
                className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors text-lg font-bold"
              >
                {enSubsanacion ? "Guardar sin enviar" : "Guardar Borrador"}
              </button>
            </div>
          </div>
          <p className="mt-2 text-blue-800 text-lg font-bold">
            FORMULARIO DE POSTULACIÓN F-2.B
          </p>
          {errorGuardado && (
            <p role="alert" className="text-sm mt-1 text-red-700">{errorGuardado}</p>
          )}
          <div className="mt-2 text-blue-800 text-lg font-bold">
            <span>
              SUBVENCIONES MUNICIPALES AÑO 20
            </span>
            <span className="ml-1">
              {currentYear}
            </span>
          </div>
        </div>
        <SubsanacionBanner
          camposObservados={camposObservados}
          currentStep={currentStep}
          onGoToStep={navigateToStep}
        />

        {hasErrors && (
          <div className="bg-red-50 border border-red-200 rounded-md p-4 mx-8 mt-4">
            <h3 className="text-red-800 font-semibold">
              Por favor, complete todos los campos requeridos:
            </h3>
            <p className="text-red-600 mt-2">
              Hay errores en uno o más pasos del formulario.
            </p>
          </div>
        )}

        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          {!soloLectura && <LeyendaObligatorios />}
          <SubsanacionProvider value={{ activo: !!camposObservados, campos: camposObservados?.[currentStep] || {} }}>
            <Outlet context={{ concursoId, stepValidation, setStepValidation }} />
          </SubsanacionProvider>

          <div className="flex items-center mt-10 px-8 pb-8 border-t border-gray-100 pt-6">
            <div className="w-1/2 flex justify-start">
              {currentStep !== "paso1" && (
                <button
                  onClick={handleAtras}
                  disabled={guardando}
                  type="button"
                  className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 focus:ring-4 focus:outline-none focus:ring-gray-200 font-semibold rounded-lg text-sm px-6 py-2.5 transition-colors duration-200 flex items-center shadow-sm"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                  Atrás
                </button>
              )}
            </div>

            <div className="w-1/2 flex justify-end gap-3">
              {!isLastStep && (
                <button
                  onClick={handleSiguiente}
                  disabled={guardando}
                  type="button"
                  className="text-white bg-blue-600 hover:bg-blue-700 focus:ring-4 focus:outline-none focus:ring-blue-300 font-semibold rounded-lg text-sm px-6 py-2.5 transition-colors duration-200 shadow-sm flex items-center"
                >
                  {guardando ? "Guardando..." : "Siguiente"}
                  <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                </button>
              )}

              {/* Under subsanación the corrections can be sent from any step */}
              {(isLastStep || enSubsanacion) && (
                <button
                  onClick={handleSubmitForm}
                  disabled={isSubmitting || guardando}
                  type="button"
                  className="text-white bg-green-600 hover:bg-green-700 focus:ring-4 focus:outline-none focus:ring-green-300 font-semibold rounded-lg text-sm px-6 py-2.5 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm flex items-center"
                >
                  {isSubmitting ? (
                    <svg className="animate-spin -ml-1 mr-3 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                  ) : (
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  )}
                  {isSubmitting ? "Enviando..." : enSubsanacion ? "Enviar correcciones" : "Enviar Formulario"}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Form2BLayout;
