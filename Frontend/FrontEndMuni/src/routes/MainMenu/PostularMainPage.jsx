import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../../services/api";
import { formsAPI, postulacionAPI } from "../../services/api"; 
import Swal from "sweetalert2";

const PostularMainPage = () => {
  const { concursoId } = useParams();
  const navigate = useNavigate();

  const [concurso, setConcurso] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  
  // Store the official postulation status
  const [existingPostulacion, setExistingPostulacion] = useState(null);

  const [formsStatus, setFormsStatus] = useState({
    form2A: { hasDraft: false, hasEnviada: false, draftId: null, enviadaId: null },
    form2B: { hasDraft: false, hasEnviada: false, draftId: null, enviadaId: null },
  });

  useEffect(() => {
    fetchConcurso();
    checkFormsStatus();
    checkExistingPostulacion();
  }, [concursoId]);

  const fetchConcurso = async () => {
    try {
      const response = await api.get(`/concursos/${concursoId}/`);
      setConcurso(response.data);
    } catch (err) {
      console.error("Error fetching concurso:", err);
      setError("No se pudo cargar la información del concurso.");
    } finally {
      setLoading(false);
    }
  };

  const checkExistingPostulacion = async () => {
    try {
      const response = await postulacionAPI.getMyPostulaciones();
      // Handle pagination or flat array
      let list = [];
      if (response.data && Array.isArray(response.data.results)) list = response.data.results;
      else if (Array.isArray(response.data)) list = response.data;

      const found = list.find(p => p.concurso === parseInt(concursoId));
      if (found) {
        setExistingPostulacion(found);
      }
    } catch (error) {
      console.log("No existing postulation found.");
    }
  };

  const checkFormsStatus = async () => {
    try {
      // Helper to process API response (sort by newest)
      const processResponse = (response) => {
        let list = [];
        if (response.data && Array.isArray(response.data.results)) list = response.data.results;
        else if (Array.isArray(response.data)) list = response.data;
        else if (response.data) list = [response.data];
        return list.sort((a, b) => b.id - a.id);
      };

      // 1. Form 2A
      const form2AResponse = await formsAPI.getForm2ADrafts(concursoId);
      const f2aList = processResponse(form2AResponse);
      const latest2A = f2aList[0];

      // 2. Form 2B
      const form2BResponse = await formsAPI.getForm2BDrafts(concursoId);
      const f2bList = processResponse(form2BResponse);
      const latest2B = f2bList[0];

      setFormsStatus({
        form2A: {
          hasDraft: latest2A && (latest2A.estado === 'borrador' || latest2A.estado === 'subsanacion'),
          hasEnviada: latest2A && (latest2A.estado === 'enviada' || latest2A.estado === 'aprobada' || latest2A.estado === 'rechazada'),
          draftId: latest2A?.id,
        },
        form2B: {
          hasDraft: latest2B && (latest2B.estado === 'borrador' || latest2B.estado === 'subsanacion'),
          hasEnviada: latest2B && (latest2B.estado === 'enviada' || latest2B.estado === 'aprobada' || latest2B.estado === 'rechazada'),
          draftId: latest2B?.id,
        },
      });

    } catch (error) {
      console.error("Error checking forms status:", error);
    }
  };

  const handleCrearPostulacionFinal = async () => {
    const isResubmit = existingPostulacion?.estado === 'subsanacion';
    
    const result = await Swal.fire({
      title: isResubmit ? '¿Enviar Correcciones?' : '¿Enviar Postulación Final?',
      text: "Al enviar, los formularios se bloquearán y pasarán a proceso de revisión.",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: isResubmit ? '#d97706' : '#16a34a',
      cancelButtonColor: '#d33',
      confirmButtonText: isResubmit ? 'Sí, Re-enviar' : 'Sí, Enviar',
      cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed) {
      try {
        setEnviando(true);
        await postulacionAPI.submitPostulacion(concursoId);
        await Swal.fire('¡Enviada!', 'Tu postulación ha sido enviada exitosamente.', 'success');
        navigate('/postulaciones');
      } catch (error) {
        console.error('Error submitting:', error);
        Swal.fire('Error', error.response?.data?.error || 'Hubo un error al enviar la postulación.', 'error');
      } finally {
        setEnviando(false);
      }
    }
  };

  const handleStartForm = (formType) => {
    navigate(formType === "2A" ? `/form2a/${concursoId}` : `/form2b/${concursoId}`);
  };

  const handleContinueDraft = (formType, draftId) => {
    navigate(formType === "2A" ? `/form2a/${concursoId}?draftId=${draftId}` : `/form2b/${concursoId}?draftId=${draftId}`);
  };

  const handleGoBack = () => {
    navigate("/postulaciones/");
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    return new Date(dateString).toLocaleDateString('es-CL');
  };

  if (loading) return <div className="min-h-screen bg-gray-50 flex items-center justify-center">Cargando...</div>;
  if (error) return <div className="text-center p-8 text-red-600">{error}</div>;

  // Determine if buttons should be disabled (If already postulated and NOT in correction mode)
  const isLocked = existingPostulacion && existingPostulacion.estado !== 'subsanacion';

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-4">
              <img
                src="../images/cnca-footer.jpg"
                alt="Logo"
                className="h-auto w-auto"
              />
              <div className="text-left">
                <h1 className="text-xl font-bold text-gray-900">
                  Subsecretaría de las Culturas y las Artes
                </h1>
                <p className="text-sm text-gray-600">
                  Ministerio de las Culturas, las Artes y el Patrimonio
                </p>
                <p className="text-sm text-gray-600">
                  Sistemas de Postulaciones
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <button onClick={handleGoBack} className="text-blue-600 hover:text-blue-800 mb-4 flex items-center">
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Volver a Concursos
            </button>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">{concurso?.nombre}</h1>
            <div className="flex items-center space-x-4 mb-4">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">{concurso?.fondo}</span>
              <span className="text-sm text-gray-600">ID: {concursoId}</span>
            </div>
            <p className="text-gray-600 mb-6">{concurso?.descripcion}</p>
            
            <div className="grid grid-cols-2 gap-4 text-sm text-gray-600">
              <div><span className="font-medium">Fecha Apertura:</span> {concurso?.fecha_apertura ? new Date(concurso.fecha_apertura).toLocaleDateString() : "N/A"}</div>
              <div><span className="font-medium">Fecha Cierre:</span> {concurso?.fecha_cierre ? new Date(concurso.fecha_cierre).toLocaleDateString() : "N/A"}</div>
            </div>
          </div>
        </div>

        {/* --- STATUS BANNER (If Postulated) --- */}
        {existingPostulacion && (
            <div className={`rounded-lg p-4 mb-8 text-center border shadow-sm ${existingPostulacion.estado === 'subsanacion' ? 'bg-orange-50 border-orange-200 text-orange-800' : 'bg-blue-50 border-blue-200 text-blue-800'}`}>
                <h3 className="font-bold text-lg">
                    {existingPostulacion.estado === 'subsanacion' ? '⚠ Corrección Requerida' : 'ℹ Postulación Enviada'}
                </h3>
                <p className="text-sm mt-1">
                    {existingPostulacion.estado === 'subsanacion' 
                        ? 'El administrador ha solicitado correcciones. Por favor edita los formularios y vuelve a enviar.'
                        : `Tu postulación fue enviada el ${formatDate(existingPostulacion.fecha_envio)}. Estado actual: ${existingPostulacion.estado.toUpperCase()}`
                    }
                </p>
                {existingPostulacion.estado === 'subsanacion' && (
                    <button 
                        onClick={handleCrearPostulacionFinal}
                        disabled={enviando}
                        className="mt-3 bg-orange-600 hover:bg-orange-700 text-white font-bold py-2 px-6 rounded shadow"
                    >
                        {enviando ? 'Enviando...' : 'Enviar Correcciones'}
                    </button>
                )}
            </div>
        )}

        {/* Form Selection Cards */}
        <div className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-6">Formularios de Postulación</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Form 2A Card */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 flex flex-col justify-between relative overflow-hidden">
              <div>
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Formulario F-2.A</h3>
                  <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">Obligatorio</span>
                </div>
                <p className="text-sm text-gray-600 mb-4">Formulario general de postulación.</p>
              </div>

              {formsStatus.form2A.hasEnviada ? (
                <div className="bg-green-50 border border-green-200 rounded p-4 text-center">
                    <span className="text-3xl block mb-2">✅</span>
                    <p className="text-green-800 font-bold">Listo</p>
                </div>
              ) : formsStatus.form2A.hasDraft ? (
                <div>
                  <div className="bg-yellow-50 border border-yellow-200 rounded p-2 mb-3 text-center text-yellow-700 text-xs">
                    Borrador / Corrección pendiente
                  </div>
                  {isLocked ? (
                      <button disabled className="w-full bg-gray-300 text-gray-500 font-bold py-2 px-4 rounded cursor-not-allowed">Ver Detalle</button>
                  ) : (
                      <button onClick={() => handleContinueDraft("2A", formsStatus.form2A.draftId)} className="w-full bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-2 px-4 rounded">
                        Continuar / Corregir
                      </button>
                  )}
                </div>
              ) : (
                <button onClick={() => handleStartForm("2A")} disabled={isLocked} className={`w-full font-bold py-2 px-4 rounded ${isLocked ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}>
                  Comenzar Formulario
                </button>
              )}
            </div>

            {/* Form 2B Card */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 flex flex-col justify-between relative overflow-hidden">
              <div>
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Formulario F-2.B</h3>
                  <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">Obligatorio</span>
                </div>
                <p className="text-sm text-gray-600 mb-4">Proyecto de infraestructura.</p>
              </div>

              {formsStatus.form2B.hasEnviada ? (
                <div className="bg-green-50 border border-green-200 rounded p-4 text-center">
                    <span className="text-3xl block mb-2">✅</span>
                    <p className="text-green-800 font-bold">Listo</p>
                </div>
              ) : formsStatus.form2B.hasDraft ? (
                <div>
                  <div className="bg-yellow-50 border border-yellow-200 rounded p-2 mb-3 text-center text-yellow-700 text-xs">
                    Borrador / Corrección pendiente
                  </div>
                  {isLocked ? (
                      <button disabled className="w-full bg-gray-300 text-gray-500 font-bold py-2 px-4 rounded cursor-not-allowed">Ver Detalle</button>
                  ) : (
                      <button onClick={() => handleContinueDraft("2B", formsStatus.form2B.draftId)} className="w-full bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-2 px-4 rounded">
                        Continuar / Corregir
                      </button>
                  )}
                </div>
              ) : (
                <button onClick={() => handleStartForm("2B")} disabled={isLocked} className={`w-full font-bold py-2 px-4 rounded ${isLocked ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}>
                  Comenzar Formulario
                </button>
              )}
            </div>

          </div>
        </div>

        {/* --- UNIFIED "VER DETALLES" BUTTON --- */}
        {(formsStatus.form2A.hasEnviada || formsStatus.form2B.hasEnviada) && (
            <div className="flex justify-center mb-8">
                <button 
                    onClick={() => navigate(`/detalle-postulacion/${concursoId}`)}
                    className="flex items-center gap-2 text-blue-600 bg-white border border-blue-200 px-6 py-3 rounded-full shadow-sm hover:bg-blue-50 transition-all font-medium"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    Revisar detalle de formularios guardados
                </button>
            </div>
        )}

        {/* --- FINAL SUBMISSION BUTTON (NEW SUBMISSION ONLY) --- */}
        {/* Only show if forms are ready AND no postulation exists yet */}
        {formsStatus.form2A.hasEnviada && formsStatus.form2B.hasEnviada && !existingPostulacion && (
          <div className="bg-white rounded-lg shadow-lg border border-green-200 p-8 mb-6 text-center">
              <h4 className="font-bold text-gray-900 text-2xl mb-2">¡Todo listo para postular!</h4>
              <p className="text-gray-600 mb-6">
                Ambos formularios han sido completados. Haz clic abajo para formalizar tu postulación.
              </p>
              <button 
                onClick={handleCrearPostulacionFinal} 
                disabled={enviando}
                className="bg-green-600 hover:bg-green-700 text-white text-lg font-bold py-4 px-10 rounded-full shadow-lg transform hover:scale-105 transition-all"
              >
                {enviando ? "Enviando..." : "ENVIAR POSTULACIÓN AHORA"}
              </button>
          </div>
        )}

        {/* Instructions */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mt-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Instrucciones Importantes</h3>
          <ul className="space-y-2 text-gray-600 text-sm">
            <li className="flex items-start">
              <svg className="w-5 h-5 text-green-500 mr-2 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span>Ambos formularios F-2.A y F-2.B son <strong>obligatorios</strong> para completar la postulación.</span>
            </li>
            <li className="flex items-start">
              <svg className="w-5 h-5 text-blue-500 mr-2 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
              <span>Debes completar y enviar <strong>ambos formularios</strong> para que tu postulación sea válida.</span>
            </li>
            <li className="flex items-start">
              <svg className="w-5 h-5 text-yellow-500 mr-2 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V7z" clipRule="evenodd" />
              </svg>
              <span>Puedes guardar borradores y continuar más tarde.</span>
            </li>
            <li className="flex items-start">
              <svg className="w-5 h-5 text-red-500 mr-2 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <span>Una vez enviada la postulación final, no podrás modificar los formularios.</span>
            </li>
          </ul>
        </div>

      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-sm text-gray-600">
            <div className="flex justify-center mb-4">
              <img src="../images/cnca-top.png" alt="Logo" className="h-6 w-auto" />
            </div>
            <p className="font-semibold mb-2">Ministerio de las Culturas, las Artes y el Patrimonio</p>
            <p className="mb-2">Gobierno de Chile</p>
            <div className="flex justify-center space-x-4 mt-4">
              <button className="text-blue-600 hover:text-blue-800 text-sm">Contactanos: Formulario de atención ciudadana</button>
              <button className="text-blue-600 hover:text-blue-800 text-sm">Política de Privacidad</button>
            </div>
            <p className="mt-4 text-xs text-gray-500">v2.0.1.4</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PostularMainPage;