import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "../../context/numero_context";
import { useState, useEffect, useRef } from "react";
import Swal from 'sweetalert2';

const Form2BLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { getFormData } = useForm();

  const currentStep = location.pathname.split("/").pop();
  const isLastStep = currentStep === "paso7";
  const [stepValidation, setStepValidation] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Ref for immediate validation access
  const stepValidationRef = useRef({});

  // Get current year (last 2 digits)
  const currentYear = new Date().getFullYear().toString().slice(-2);

  // Listen for validation events from child components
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

  // Effect to set black text color in inputs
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
    // Trigger validation for current step
    const validationEvent = new CustomEvent("validateStep", {
      detail: { step: currentStep },
    });
    window.dispatchEvent(validationEvent);

    // Use the ref for immediate access
    setTimeout(() => {
      const currentStepNumber = parseInt(currentStep.replace("paso", ""));
      const nextStep = currentStepNumber + 1;

      // Use the ref instead of state
      if (stepValidationRef.current[currentStep]) {
        if (nextStep <= 7) { // Changed from 6 to 7 for Form2B
          navigate(`/form2b/paso${nextStep}`);
        }
      } else {
        // Scroll to top to show errors
        window.scrollTo(0, 0);
      }
    }, 50);
  };

  const handleAtras = (e) => {
    const currentStepNumber = parseInt(currentStep.replace("paso", ""));
    const prevStep = currentStepNumber - 1;
    if (prevStep >= 1) {
      navigate(`/form2b/paso${prevStep}`);
    }
  };

  const showConfirmationDialog = () => {
    return Swal.fire({
      title: '¿Está seguro de enviar el formulario?',
      text: "Una vez enviado, no podrá realizar modificaciones.",
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, enviar formulario',
      cancelButtonText: 'Cancelar',
      background: '#fff',
      color: '#000',
    });
  };

  const showSuccessAlert = () => {
    return Swal.fire({
      title: '¡Formulario enviado!',
      text: 'El formulario ha sido enviado correctamente.',
      icon: 'success',
      confirmButtonColor: '#3085d6',
      confirmButtonText: 'Aceptar',
      background: '#fff',
      color: '#000'
    });
  };

  const showErrorAlert = (message) => {
    return Swal.fire({
      title: 'Error',
      text: message || 'Ha ocurrido un error al enviar el formulario.',
      icon: 'error',
      confirmButtonColor: '#d33',
      confirmButtonText: 'Aceptar',
      background: '#fff',
      color: '#000'
    });
  };

  const handleFinalSubmissionForm2B = async () => {
    if (isSubmitting) return;
    
    // Show confirmation dialog
    const confirmation = await showConfirmationDialog();
    
    if (!confirmation.isConfirmed) {
      return; // User cancelled
    }

    setIsSubmitting(true);
    
    try {
      const form2BData = getFormData('form2B');
      console.log('Form 2B data to submit:', form2BData);
      
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Show success message
      await showSuccessAlert();
      
      // Navigate to success page
      navigate('/success-form2b');
      
    } catch (error) {
      console.error('Error submitting form 2B:', error);
      await showErrorAlert('Error al enviar el formulario. Por favor, intente nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGuardarBorrador = () => {
    Swal.fire({
      title: '¿Guardar borrador?',
      text: "Se guardará el progreso actual del formulario.",
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, guardar',
      cancelButtonText: 'Cancelar',
      background: '#fff',
      color: '#000'
    }).then((result) => {
      if (result.isConfirmed) {
        const form2BData = getFormData('form2B');
        console.log('📝 Form2B Draft Data:', form2BData);
        
        Swal.fire({
          title: '¡Borrador guardado!',
          text: 'El borrador ha sido guardado correctamente.',
          icon: 'success',
          confirmButtonColor: '#3085d6',
          background: '#fff',
          color: '#000'
        });
      }
    });
  };

  const handleSubmitForm = () => {
    // Trigger validation for current step
    const validationEvent = new CustomEvent("validateStep", {
      detail: { step: currentStep },
    });
    window.dispatchEvent(validationEvent);

    setTimeout(() => {
      if (stepValidationRef.current[currentStep]) {
        console.log("All steps valid, ready to submit Form2B!");
        handleFinalSubmissionForm2B();
      } else {
        // Show validation error
        Swal.fire({
          title: 'Formulario incompleto',
          text: 'Por favor, complete todos los campos requeridos antes de enviar.',
          icon: 'warning',
          confirmButtonColor: '#3085d6',
          confirmButtonText: 'Entendido',
          background: '#fff',
          color: '#000'
        });
        window.scrollTo(0, 0);
      }
    }, 50);
  };

  // Safe way to check if there are errors
  const hasErrors = Object.keys(stepValidation).some(step => stepValidation[step] === false);

  // All 7 steps for Form2B
  const stepNumbers = [1, 2, 3, 4, 5, 6, 7];

  return (
    <div className="flex items-center justify-center min-h-screen p-4 bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-6xl w-full mx-auto bg-white rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="relative border-b border-gray-200 py-4 px-8">
          <div className="flex justify-start mb-2">
            <div>
              <img
                src="../images/Picture1.png"
                alt="Logo"
                className="h-auto w-auto"
              />
            </div>
          </div>
          
          {/* Steps numbers - All 7 steps */}
          <div className="absolute top-4 right-8 flex flex-col items-end space-y-2">
            <div className="flex space-x-1">
              {stepNumbers.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => navigate(`/form2b/paso${num}`)}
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
            <button 
              onClick={handleGuardarBorrador}
              className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors text-lg font-bold"
            >
              Guardar Borrador
            </button>
          </div>

          <h1 className="text-3xl font-bold text-blue-800">ANEXO N°2</h1>
          <p className="mt-2 text-blue-800 text-lg font-bold">FORMULARIO DE PROYECTO O PROGRAMA F-2.B</p>
          <div className="mt-2">
            <span className="text-blue-800 text-lg font-bold">
              SUBVENCIONES MUNICIPALES AÑO 20
            </span>
            <span className="text-blue-800 text-lg font-bold ml-1">
              {currentYear}
            </span>
          </div>
        </div>

        {/* Show global errors */}
        {hasErrors && (
          <div className="bg-red-50 border border-red-200 rounded-md p-4 mx-8 mt-4">
            <h3 className="text-red-800 font-semibold">
              Por favor, complete todos los campos requeridos:
            </h3>
            <p className="text-red-600 mt-2">Hay errores en uno o más pasos del formulario.</p>
          </div>
        )}

        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          <Outlet />
          
          {/* Navigation Buttons */}
          <div className="grid grid-cols-3 gap-4 mt-10 px-8 pb-8">
            {currentStep !== "paso1" && (
              <button
                onClick={handleAtras}
                className="relative inline-flex items-center justify-center py-2.5 px-5 overflow-hidden text-sm font-medium text-gray-900 rounded-lg group bg-gradient-to-br from-red-200 via-red-300 to-yellow-200 group-hover:from-red-200 group-hover:via-red-300 group-hover:to-yellow-200 focus:ring-4 focus:outline-none focus:ring-red-100"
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
                className="relative inline-flex items-center justify-center py-2.5 px-5 overflow-hidden text-sm font-medium text-gray-900 rounded-lg group bg-gradient-to-br from-cyan-500 to-blue-500 group-hover:from-cyan-500 group-hover:to-blue-500 hover:text-white focus:ring-4 focus:outline-none focus:ring-cyan-200"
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
                className="relative inline-flex items-center justify-center py-2.5 px-5 overflow-hidden text-sm font-medium text-gray-900 rounded-lg group bg-gradient-to-br from-teal-300 to-lime-300 group-hover:from-teal-300 group-hover:to-lime-300 focus:ring-4 focus:outline-none focus:ring-lime-200"
                type="button"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-green-500 to-green-600 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"></div>
                <div className="absolute inset-0 bg-white rounded-lg group-hover:opacity-0 transition-opacity duration-300 z-20"></div>
                <span className="relative text-gray-900 group-hover:text-white transition-colors duration-300 z-30">
                  {isSubmitting ? 'Enviando...' : 'Enviar Formulario'}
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