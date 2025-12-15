import { Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { useForm } from "../../context/numero_context";
import { useState, useEffect, useRef } from "react"; 
import Swal from "sweetalert2";
import { formsAPI } from "../../services/api";

const Form2BLayout = () => {
  const { concursoId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  
  const { getFormData, updateFormData } = useForm(); 

  const currentStep = location.pathname.split("/").pop();
  const isLastStep = currentStep === "paso7"; 
  const [stepValidation, setStepValidation] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // --- Loading State (Kept your fix) ---
  const [initialLoading, setInitialLoading] = useState(true);
  const [dataLoaded, setDataLoaded] = useState(false);

  const stepValidationRef = useRef({});

  // --- DATA LOADING LOGIC (Kept your logic) ---
  useEffect(() => {
    const loadSavedData = async () => {
        if (dataLoaded) {
            setInitialLoading(false);
            return;
        }

        if (!concursoId) return;

        try {
            console.log("🔍 Checking for saved drafts/corrections (Form 2B)...");
            const response = await formsAPI.getForm2BDrafts(concursoId);
            
            let data = null;
            if (Array.isArray(response.data)) {
                data = response.data[0]; 
            } else {
                data = response.data;
            }

            if (data) {
                console.log("📂 Found Form 2B Data:", data);

                if (data.estado === 'borrador' || data.estado === 'subsanacion') {
                    console.log("✅ Loading data into Context...");
                    
                    // Populate Context for all 7 steps
                    ["paso1", "paso2", "paso3", "paso4", "paso5", "paso6", "paso7"].forEach(step => {
                        if (data[`${step}_data`]) {
                            updateFormData("form2B", step, { formData: data[`${step}_data`] });
                        }
                    });

                    setDataLoaded(true); 
                }
            }
        } catch (error) {
            console.error("Error loading saved form data:", error);
        } finally {
            setInitialLoading(false);
        }
    };

    loadSavedData();
  }, [concursoId, updateFormData, dataLoaded]);

  // Helper logging
  useEffect(() => {
    if (!concursoId) console.error("No concursoId found in URL!");
  }, [concursoId]);

  const currentYear = new Date().getFullYear().toString().slice(-2);

  // Validation Listener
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

  // Text Color Fix
  useEffect(() => {
    const fixInputTextColor = () => {
      const allInputs = document.querySelectorAll(
        'input:not([type="checkbox"]):not([type="radio"]), textarea, select'
      );
      allInputs.forEach((input) => {
        input.style.color = "#000";
      });
    };
    if (!initialLoading) {
        fixInputTextColor();
    }
  }, [currentStep, initialLoading]);

  // Navigation Logic
  const handleSiguiente = (e) => {
    const validationEvent = new CustomEvent("validateStep", { detail: { step: currentStep } });
    window.dispatchEvent(validationEvent);

    setTimeout(() => {
      const currentStepNumber = parseInt(currentStep.replace("paso", ""));
      const nextStep = currentStepNumber + 1;

      if (stepValidationRef.current[currentStep]) {
        if (nextStep <= 7) { 
          navigate(`/form2b/${concursoId}/paso${nextStep}`);
        }
      } else {
        window.scrollTo(0, 0);
      }
    }, 50); 
  };

  const handleAtras = (e) => {
    const currentStepNumber = parseInt(currentStep.replace("paso", ""));
    const prevStep = currentStepNumber - 1;
    if (prevStep >= 1) navigate(`/form2b/${concursoId}/paso${prevStep}`);
  };

  const navigateToStep = (stepNum) => navigate(`/form2b/${concursoId}/paso${stepNum}`);

  // Alerts
  const showConfirmationDialog = () => Swal.fire({
      title: "¿Está seguro de enviar el formulario?",
      text: "Una vez enviado, no podrá realizar modificaciones.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Sí, enviar formulario",
      cancelButtonText: "Cancelar"
  });

  const showSuccessAlert = () => Swal.fire({
      title: "¡Formulario enviado!",
      text: "El formulario ha sido enviado correctamente.",
      icon: "success",
      confirmButtonColor: "#3085d6"
  });

  const showErrorAlert = (message) => Swal.fire({
      title: "Error",
      text: message || "Ha ocurrido un error.",
      icon: "error",
      confirmButtonColor: "#d33"
  });
  
  // =========================================================
  // --- HELPER: PREPARE DATA (THE FILE UPLOAD FIX) ---
  // =========================================================
  const prepareSubmissionPayload = (targetEstado) => {
      const form2BData = getFormData("form2B");
      const formData = new FormData();
      
      // Basic Info
      formData.append("concurso", concursoId);
      formData.append("estado", targetEstado);

      // Append Text Data (Steps 1 to 7)
      ["paso1", "paso2", "paso3", "paso4", "paso5", "paso6", "paso7"].forEach(step => {
          formData.append(`${step}_data`, JSON.stringify(form2BData[step]?.formData || {}));
      });

      // --- APPEND FILES (Step 7) ---
      // Loop through all files in Paso 7 Context
      const filesPaso7 = form2BData.paso7?.files || {};
      Object.keys(filesPaso7).forEach(key => {
          const file = filesPaso7[key];
          if (file instanceof File) {
              formData.append(key, file);
          }
      });

      return formData;
  };

  // =========================================================
  // --- SUBMISSION HANDLERS (UPDATED) ---
  // =========================================================
  const handleFinalSubmissionForm2B = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      // FIX: Use Helper to get FormData instead of JSON
      const submissionData = prepareSubmissionPayload("enviada");
      
      const response = await formsAPI.submitForm2B(submissionData);
      if (response.status === 201 || response.status === 200) {
        await showSuccessAlert();
        navigate(`/postulaciones`);
      }
    } catch (error) {
      await showErrorAlert(error.response?.data?.detail || error.message);
    } finally {
      setIsSubmitting(false);
    }
  };
  const hasErrors = Object.keys(stepValidation).some(step => stepValidation[step] === false); 
  const handleGuardarBorrador = async () => {
    const result = await Swal.fire({
      title: "¿Guardar borrador?",
      text: "Se guardará el progreso actual del formulario.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Sí, guardar",
      cancelButtonText: "Cancelar"
    });
  
    if (!result.isConfirmed) return;
  
    try {
      // FIX: Use Helper to get FormData instead of JSON
      const draftData = prepareSubmissionPayload("borrador");
  
      const response = await formsAPI.saveForm2BDraft(draftData);
      if (response.status === 201 || response.status === 200) {
        await Swal.fire({ title: "¡Borrador guardado!", icon: "success", confirmButtonColor: "#3085d6" });
        navigate('/postulaciones');
      }
    } catch (error) {
      await Swal.fire({ title: "Error", text: "Error al guardar el borrador", icon: "error" });
    }
  };

  const handleSubmitForm = async () => {
    const validationEvent = new CustomEvent("validateStep", { detail: { step: currentStep } });
    window.dispatchEvent(validationEvent);
    setTimeout(async () => {
      if (stepValidationRef.current[currentStep]) {
        const result = await showConfirmationDialog();
        if (result.isConfirmed) await handleFinalSubmissionForm2B();
      } else {
        await Swal.fire({ title: "Formulario incompleto", text: "Complete todos los campos.", icon: "warning" });
        window.scrollTo(0, 0);
      }
    }, 50);
  };

  // --- RENDER LOADING SPINNER (Kept your exact logic) ---
  if (initialLoading) {
      return (
          <div className="flex items-center justify-center min-h-screen bg-gray-50">
              <div className="text-center">
                  <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-600 mx-auto mb-4"></div>
                  <h2 className="text-xl font-semibold text-gray-700">Cargando datos del formulario...</h2>
              </div>
          </div>
      );
  }

  return (
    <div className="flex items-center justify-center min-h-screen p-4 bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-6xl w-full mx-auto bg-white rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="relative border-b border-gray-200 py-4 px-8">
          <div className="flex justify-start mb-2">
            <div>
              <img
                src="../../images/Picture1.png"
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
                  className={`w-8 h-8 rounded-full focus:outline-none ${
                    currentStep === `paso${num}`
                      ? "bg-blue-600 text-white"
                      : "bg-gray-200"
                  } flex items-center justify-center text-sm font-medium transition-colors duration-200 hover:bg-blue-400 hover:text-white`}
                >
                  {num}
                </button>
              ))}
            </div>
            <div className="space-x-2 flex-col">   
              <button
                onClick={() => navigate(`/postulacionmenu/${concursoId}`)}
                className="px-4 py-2 bg-yellow-500 text-white rounded-md hover:bg-yellow-600 transition-colors text-lg font-bold"
              >
                Volver
              </button>
              <button
                onClick={handleGuardarBorrador}
                className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors text-lg font-bold"
              >
                Guardar Borrador
              </button>
            </div>
          </div>

          <h1 className="text-3xl font-bold text-blue-800">Anexo N°1</h1>
          <p className="mt-2 text-blue-800 text-lg font-bold">
            FORMULARIO DE POSTULACIÓN F-2.B
          </p>
          <div className="mt-2">
            <span className="text-blue-800 text-lg font-bold">
              SUBVENCIONES MUNICIPALES AÑO 20
            </span>
            <span className="text-blue-800 text-lg font-bold ml-1">
              {currentYear}
            </span>
          </div>
          <div className="mt-1 text-sm text-gray-600">
            Concurso ID: {concursoId || "No encontrado"}
          </div>
        </div>

        {/* Show global errors */}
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
          <Outlet context={{ concursoId }} />
          
          <div className="grid grid-cols-3 gap-4 mt-10 px-8 pb-8">
            {currentStep !== "paso1" && (
              <button
                onClick={handleAtras}
                className="relative inline-flex items-center justify-center py-2.5 px-5 overflow-hidden text-sm font-medium text-gray-900 rounded-lg group bg-gradient-to-br from-red-200 via-red-300 to-yellow-200 group-hover:from-red-200 group-hover:via-red-300 group-hover:to-yellow-200 dark:text-white dark:hover:text-gray-900 focus:ring-4 focus:outline-none focus:ring-red-100 dark:focus:ring-red-400"
                type="button"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-yellow-500 to-yellow-600 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"></div>
                <div className="absolute inset-0 bg-white rounded-lg group-hover:opacity-0 transition-opacity duration-300 z-20"></div>
                <span className="relative text-gray-900 group-hover:text-white transition-colors duration-300 z-30">
                  Atras
                </span>
              </button>
            )}
            {!isLastStep && (
              <button
                onClick={handleSiguiente}
                className="relative inline-flex items-center justify-center  py-2.5 px-5 overflow-hidden text-sm font-medium text-gray-900 rounded-lg group bg-gradient-to-br from-cyan-500 to-blue-500 group-hover:from-cyan-500 group-hover:to-blue-500 hover:text-white dark:text-white focus:ring-4 focus:outline-none focus:ring-cyan-200 dark:focus:ring-cyan-800"
                type="button"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"></div>
                <div className="absolute inset-0 bg-white rounded-lg group-hover:opacity-0 transition-opacity duration-300 z-20"></div>
                <span className="relative text-gray-900 group-hover:text-white transition-colors duration-300 z-30">
                  Siguiente
                </span>
              </button>
            )}
            {currentStep === "paso7" && ( 
              <button
                onClick={handleSubmitForm}
                disabled={isSubmitting}
                className="relative inline-flex items-center justify-center py-2.5 px-5 overflow-hidden text-sm font-medium text-gray-900 rounded-lg group bg-gradient-to-br from-teal-300 to-lime-300 group-hover:from-teal-300 group-hover:to-lime-300 dark:text-white dark:hover:text-gray-900 focus:ring-4 focus:outline-none focus:ring-lime-200 dark:focus:ring-lime-800"
                type="button"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-green-500 to-green-600 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"></div>
                <div className="absolute inset-0 bg-white rounded-lg group-hover:opacity-0 transition-opacity duration-300 z-20"></div>
                <span className="relative text-gray-900 group-hover:text-white transition-colors duration-300 z-30">
                  {isSubmitting ? "Enviando..." : "Enviar Formulario"}
                </span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default Form2BLayout;