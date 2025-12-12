import { Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { useForm } from "../../context/numero_context";
import { useState, useEffect, useRef } from "react"; 
import styles from "../../css/login.module.css";
import Swal from "sweetalert2";
import { formsAPI } from "../../services/api";

const Form2BLayout = () => {
  const { concursoId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { getFormData } = useForm(); 

  const currentStep = location.pathname.split("/").pop();
  const isLastStep = currentStep === "paso7"; 
  const [stepValidation, setStepValidation] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const stepValidationRef = useRef({});

  useEffect(() => {
    console.log("Concurso ID in Form2BLayout:", concursoId);
    if (!concursoId) {
      console.error("No concursoId found in URL!");
    }
  }, [concursoId]);

  const currentYear = new Date().getFullYear().toString().slice(-2);

  useEffect(() => {
    const handleStepValidation = (event) => {
      const { isValid, step, errors: stepErrors } = event.detail;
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
        'input:not([type="checkbox"]):not([type="radio"]), textarea, select'
      );
      allInputs.forEach((input) => {
        input.style.color = "#000";
      });
    };
    fixInputTextColor();
  }, [currentStep]);

  const handleSiguiente = (e) => {
    const validationEvent = new CustomEvent("validateStep", {
      detail: { step: currentStep },
    });
    window.dispatchEvent(validationEvent);

    setTimeout(() => {
      const currentStepNumber = parseInt(currentStep.replace("paso", ""));
      const nextStep = currentStepNumber + 1;

      if (stepValidationRef.current[currentStep]) {
        if (nextStep <= 7) { // Form2B has 7 steps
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
    if (prevStep >= 1) {
      navigate(`/form2b/${concursoId}/paso${prevStep}`);
    }
  };

  const showConfirmationDialog = () => {
    return Swal.fire({
      title: "¿Está seguro de enviar el formulario?",
      text: "Una vez enviado, no podrá realizar modificaciones.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Sí, enviar formulario",
      cancelButtonText: "Cancelar",
      background: "#fff",
      color: "#000",
    });
  };

  const showSuccessAlert = () => {
    return Swal.fire({
      title: "¡Formulario enviado!",
      text: "El formulario ha sido enviado correctamente.",
      icon: "success",
      confirmButtonColor: "#3085d6",
      confirmButtonText: "Aceptar",
      background: "#fff",
      color: "#000",
    });
  };

  const showErrorAlert = (message) => {
    return Swal.fire({
      title: "Error",
      text: message || "Ha ocurrido un error al enviar el formulario.",
      icon: "error",
      confirmButtonColor: "#d33",
      confirmButtonText: "Aceptar",
      background: "#fff",
      color: "#000",
    });
  };
  
  const hasErrors = Object.keys(stepValidation).some(
    (step) => stepValidation[step] === false
  );

  const handleFinalSubmissionForm2B = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const form2BData = getFormData("form2B");

      const submissionData = {
        concurso: concursoId,
        paso1_data: form2BData.paso1?.formData || {},
        paso2_data: form2BData.paso2?.formData || {},
        paso3_data: form2BData.paso3?.formData || {},
        paso4_data: form2BData.paso4?.formData || {},
        paso5_data: form2BData.paso5?.formData || {},
        paso6_data: form2BData.paso6?.formData || {},
        paso7_data: form2BData.paso7?.formData || {},
        estado: "enviada",
      };

      console.log("Submitting Form2B with concurso_id:", concursoId, submissionData);

   
      const response = await formsAPI.submitForm2B(submissionData);

      if (response.status === 201) {
        console.log("Form submitted successfully!", response.data);
        await showSuccessAlert();
        navigate(`/postulaciones`);
      }
    } catch (error) {
      console.error("Error submitting form 2B:", error);
      await showErrorAlert(error.response?.data?.detail || error.message || "Error al enviar el formulario");
    } finally {
      setIsSubmitting(false);
    }
  };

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
      background: "#fff",
      color: "#000",
    });
  
    if (!result.isConfirmed) {
      return;
    }
  
    try {
      const form2BData = getFormData("form2B");
  
      const draftData = {

        concurso: concursoId,
        paso1_data: form2BData.paso1?.formData || {},
        paso2_data: form2BData.paso2?.formData || {},
        paso3_data: form2BData.paso3?.formData || {},
        paso4_data: form2BData.paso4?.formData || {},
        paso5_data: form2BData.paso5?.formData || {},
        paso6_data: form2BData.paso6?.formData || {},
        paso7_data: form2BData.paso7?.formData || {},
        estado: "borrador",
      };
  
      console.log("Saving draft with concurso:", concursoId, draftData);
  
    
      const response = await formsAPI.saveForm2BDraft(draftData);
  
      if (response.status === 201) {
        console.log("Draft saved with ID:", response.data.id);
        
        await Swal.fire({
          title: "¡Borrador guardado!",
          text: "El borrador ha sido guardado correctamente.",
          icon: "success",
          confirmButtonColor: "#3085d6",
          background: "#fff",
          color: "#000",
        });
        navigate('/postulaciones');
      }
    } catch (error) {
      console.error("❌ Error saving draft:", error);
      
      await Swal.fire({
        title: "Error",
        text: "Error al guardar el borrador: " + (error.response?.data?.detail || error.message),
        icon: "error",
        confirmButtonColor: "#d33",
        background: "#fff", 
        color: "#000",
      });
    }
  };

  const handleSubmitForm = async () => {
    const validationEvent = new CustomEvent("validateStep", {
      detail: { step: currentStep },
    });
    window.dispatchEvent(validationEvent);

    setTimeout(async () => {
      if (stepValidationRef.current[currentStep]) {
        console.log("All steps valid, ready to submit Form2B!");
        const result = await showConfirmationDialog();
        if (result.isConfirmed) {
          await handleFinalSubmissionForm2B();
        }
      } else {
        await Swal.fire({
          title: "Formulario incompleto",
          text: "Por favor, complete todos los campos requeridos antes de enviar.",
          icon: "warning",
          confirmButtonColor: "#3085d6",
          confirmButtonText: "Entendido",
          background: "#fff",
          color: "#000",
        });
        window.scrollTo(0, 0);
      }
    }, 50);
  };

  const navigateToStep = (stepNum) => {
    navigate(`/form2b/${concursoId}/paso${stepNum}`);
  };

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
              {[1, 2, 3, 4, 5, 6, 7].map((num) => ( // Form2B has 7 steps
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
          {/* Display concursoId for debugging */}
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
          {/* Pass concursoId to child components via Outlet context */}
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
            {currentStep === "paso7" && ( // Form2B's last step is paso7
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