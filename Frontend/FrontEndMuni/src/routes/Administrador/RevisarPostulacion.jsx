import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2'; // 1. IMPORT SWEETALERT
import { adminAPI } from '../../services/api'; 
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const RevisarPostulacion = () => {
  // We use the URL from api.js to ensure consistency
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [postulacion, setPostulacion] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // SUBSANACION STATES
  const [showSubsanarModal, setShowSubsanarModal] = useState(false);
  const [comentarios, setComentarios] = useState("");
  const [unlock2A, setUnlock2A] = useState(false); 
  const [unlock2B, setUnlock2B] = useState(false); 

  // MODAL STATES (For viewing details)
  const [modalOpen, setModalOpen] = useState(false);
  const [modalContent, setModalContent] = useState(null);
  const [modalTitle, setModalTitle] = useState("");
  const [loadingForm, setLoadingForm] = useState(false);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      const response = await adminAPI.getPostulacion(id);
      
      // If the postulation is newly opened, set it to "revisando"
      if (response.data.estado === 'enviada') {
        try {
          await adminAPI.evaluatePostulacion(id, { accion: 'iniciar_revision' });
          response.data.estado = 'revisando';
        } catch (e) {
          console.error("Failed to automatically start revision status:", e);
        }
      }

      setPostulacion(response.data); 
    } catch (error) {
      console.error("Error loading postulacion:", error);
      Swal.fire("Error", "Error al cargar la postulación", "error");
    } finally {
      setLoading(false);
    }
  };

  // FETCH FORM DETAILS — uses adminAPI so the admin token is sent
  const handleViewForm = async (formType) => {
    setModalOpen(true);
    setLoadingForm(true);
    setModalTitle(formType === "2A" ? "Detalles Formulario F-2.A" : "Detalles Formulario F-2.B");
    setModalContent(null);

    try {
        let response;
        if (formType === "2A") {
            if (postulacion.form2a_id) {
                response = await adminAPI.getForm2ADetail(postulacion.form2a_id);
            }
        } else {
             if (postulacion.form2b_id) {
                response = await adminAPI.getForm2BDetail(postulacion.form2b_id);
            }
        }

        if (response && response.data) {
            setModalContent(response.data);
        } else {
            setModalContent({ error: "No se encontró información del formulario." });
        }

    } catch (error) {
        console.error("Error fetching form:", error);
        setModalContent({ error: "Error al cargar el formulario. Verifique permisos." });
    } finally {
        setLoadingForm(false);
    }
  };

  // --- MODIFIED: APPROVE / REJECT WITH SWEETALERT ---
  const handleDecision = async (accion) => {
    const isRechazo = accion === 'rechazar';

    // Configuration for the popup
    const result = await Swal.fire({
      title: isRechazo ? '¿Rechazar Postulación?' : '¿Aprobar Postulación?',
      text: isRechazo 
        ? "Esta acción es definitiva. Debes indicar el motivo del rechazo." 
        : "La postulación pasará a estado Aprobado.",
      icon: isRechazo ? 'warning' : 'question',
      showCancelButton: true,
      confirmButtonColor: isRechazo ? '#d33' : '#10B981', // Red for reject, Green for approve
      cancelButtonColor: '#3085d6',
      confirmButtonText: isRechazo ? 'Sí, Rechazar' : 'Sí, Aprobar',
      cancelButtonText: 'Cancelar',
      // If rejecting, we show a TEXT AREA input
      input: isRechazo ? 'textarea' : null,
      inputPlaceholder: isRechazo ? 'Escriba la razón del rechazo aquí...' : '',
      inputValidator: (value) => {
        // If rejecting, validation ensures the admin writes something
        if (isRechazo && !value) {
          return '¡Debes escribir una razón para rechazar!';
        }
      }
    });

    if (result.isConfirmed) {
        try {
            // Show loading
            Swal.fire({ title: 'Procesando...', didOpen: () => Swal.showLoading() });

            await adminAPI.evaluatePostulacion(id, {
                accion: accion,
                comentarios: result.value || "" // Send the text from SweetAlert if rejected
            });
            
            await Swal.fire(
                isRechazo ? 'Rechazada' : 'Aprobada',
                `La postulación ha sido ${isRechazo ? 'rechazada' : 'aprobada'} exitosamente.`,
                'success'
            );
            
            navigate('/admin/dashboard'); 
        } catch (error) {
            console.error(`Error al ${accion}:`, error);
            Swal.fire("Error", "Hubo un error al procesar la solicitud.", "error");
        }
    }
  };

  // --- MODIFIED: CORRECTION WITH SWEETALERT ---
  const handleEnviarCorreccion = async () => {
      // Validation
      if (!comentarios.trim()) {
          Swal.fire("Atención", "Debes escribir una observación explicando qué corregir.", "warning");
          return;
      }
      if (!unlock2A && !unlock2B) {
          Swal.fire("Atención", "Debes seleccionar al menos un formulario para desbloquear.", "warning");
          return;
      }

      try {
          Swal.fire({ title: 'Enviando solicitud...', didOpen: () => Swal.showLoading() });

          await adminAPI.evaluatePostulacion(id, {
              accion: 'subsanar',
              unlock_form2a: unlock2A,
              unlock_form2b: unlock2B,
              comentarios: comentarios
          });

          setShowSubsanarModal(false);
          
          await Swal.fire(
              'Solicitud Enviada', 
              'El usuario ha sido notificado y los formularios desbloqueados.', 
              'success'
          );

          navigate('/admin/dashboard');

      } catch (error) {
          console.error("Error sending correction:", error);
          Swal.fire("Error", "Error al enviar la solicitud de corrección.", "error");
      }
  };

  // Helper to render JSON data cleanly with SMART FILE DETECTION
  const renderValue = (value) => {
    if (value === null || value === "" || value === undefined) {
      return <span className="text-gray-400 italic">No especificado</span>;
    }

    if (Array.isArray(value)) {
      return (
        <div className="pl-4 border-l-2 border-gray-200 space-y-1">
          {value.map((v, i) => <div key={i}>{renderValue(v)}</div>)}
        </div>
      );
    }

    if (typeof value === 'object') {
      return (
        <div className="pl-4 border-l-2 border-gray-200 mt-1 space-y-1">
          {Object.entries(value).map(([k, v]) => (
            <div key={k} className="text-sm">
              <span className="font-semibold text-gray-700 capitalize">
                {k.replace(/_/g, " ")}:
              </span>{" "}
              {renderValue(v)}
            </div>
          ))}
        </div>
      );
    }

    if (typeof value === 'boolean') return value ? "Sí" : "No";

    // --- FILE DETECTION & FIX ---
    if (typeof value === 'string') {
      const isUrl = value.startsWith('http') || value.startsWith('/media');
      const isFile = /\.(pdf|jpg|jpeg|png|docx|doc|xls|xlsx|zip)$/i.test(value);

      if (isUrl && isFile) {
        let fullUrl = value;
        if (value.startsWith('/media')) {
             const base = API_BASE_URL.replace(/\/$/, ""); 
             const path = value.replace(/^\//, "");
             fullUrl = `${base}/${path}`;
        }

        const fileName = value.split('/').pop().split('?')[0]; 
        
        return (
          <a 
            href={fullUrl} 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 mt-1 px-3 py-1.5 bg-blue-50 text-blue-700 rounded border border-blue-200 hover:bg-blue-100 transition-colors text-sm font-medium"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
            Ver Archivo ({fileName})
          </a>
        );
      }
    }

    return <span>{value}</span>;
  };

  const renderFormData = (formData) => {
     if (formData.error) return <div className="text-red-600">{formData.error}</div>;
     const keys = Object.keys(formData).filter(k => k.startsWith('paso'));
     return (
         <div className="space-y-4">
             {keys.map(key => (
                 <div key={key} className="border rounded p-4">
                     <h4 className="font-bold text-blue-800 uppercase mb-2">{key.replace('_data', '').replace('paso', 'Paso ')}</h4>
                     {renderValue(formData[key])}
                 </div>
             ))}
         </div>
     )
  };

  if (loading) return <div className="p-8 text-center">Cargando datos...</div>;
  if (!postulacion) return <div className="p-8 text-center">Postulación no encontrada</div>;

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8 relative">
      
      {/* Header */}
      <div className="max-w-4xl mx-auto mb-6 flex justify-between items-center">
        <button onClick={() => navigate('/admin/dashboard')} className="text-gray-600 hover:text-gray-900 flex items-center">← Volver al Panel</button>
        <div className="text-right">
          <h1 className="text-2xl font-bold text-gray-900">Revisión #{postulacion.id}</h1>
          <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${postulacion.estado === 'enviada' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100'}`}>{postulacion.estado}</span>
        </div>
      </div>

      <div className="max-w-4xl mx-auto grid grid-cols-1 gap-6">
        {/* Project Info */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 border-b pb-2 mb-4">Información General</h2>
          <div className="grid grid-cols-2 gap-4">
             <div><label className="block text-sm text-gray-500">Concurso</label><div className="font-medium">{postulacion.concurso_nombre}</div></div>
             <div><label className="block text-sm text-gray-500">Postulante</label><div className="font-medium">{postulacion.usuario_nombre}</div></div>
             <div><label className="block text-sm text-gray-500">Email</label><div className="font-medium">{postulacion.usuario_email}</div></div>
             <div><label className="block text-sm text-gray-500">Fecha Envío</label><div className="font-medium">{new Date(postulacion.fecha_envio).toLocaleDateString()}</div></div>
          </div>
        </div>

        {/* FORMS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Form 2A */}
            <div className="bg-white shadow rounded-lg p-6 border-l-4 border-blue-500">
                <h3 className="font-bold text-lg mb-2">Formulario 2A</h3>
                <p className="text-sm text-gray-500 mb-4">Identificación y Proyecto</p>
                <div className="flex items-center justify-between">
                    <span className={`px-2 py-1 rounded text-xs ${postulacion.form2a_completado ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {postulacion.form2a_completado ? "Completado" : "Pendiente"}
                    </span>
                    <button 
                        onClick={() => handleViewForm("2A")}
                        className="text-blue-600 hover:text-blue-800 text-sm font-medium hover:underline"
                    >
                        Ver Detalles
                    </button>
                </div>
            </div>

            {/* Form 2B */}
            <div className="bg-white shadow rounded-lg p-6 border-l-4 border-purple-500">
                <h3 className="font-bold text-lg mb-2">Formulario 2B</h3>
                <p className="text-sm text-gray-500 mb-4">Presupuesto y Cronograma</p>
                <div className="flex items-center justify-between">
                      <span className={`px-2 py-1 rounded text-xs ${postulacion.form2b_completado ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {postulacion.form2b_completado ? "Completado" : "Pendiente"}
                    </span>
                    <button 
                          onClick={() => handleViewForm("2B")}
                          className="text-blue-600 hover:text-blue-800 text-sm font-medium hover:underline"
                    >
                        Ver Detalles
                    </button>
                </div>
            </div>
        </div>

        {/* DECISION AREA */}
        {/* DECISION AREA */}
        <div className="bg-white shadow rounded-lg p-6 mt-4">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Dictamen de Evaluación</h2>
            
            {/* SCENARIO 1: FINALIZED (Approved or Rejected) */}
            {['aprobada', 'adjudicada', 'rechazada'].includes(postulacion.estado) ? (
                <div className={`border-l-4 p-4 rounded-r ${
                    postulacion.estado === 'rechazada' 
                    ? 'bg-red-50 border-red-500' 
                    : 'bg-green-50 border-green-500'
                }`}>
                    <div className="flex items-start">
                        <div className="flex-shrink-0">
                            {postulacion.estado === 'rechazada' ? (
                                <svg className="h-5 w-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                </svg>
                            ) : (
                                <svg className="h-5 w-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                </svg>
                            )}
                        </div>
                        <div className="ml-3">
                            <h3 className={`text-lg font-medium ${
                                postulacion.estado === 'rechazada' ? 'text-red-800' : 'text-green-800'
                            }`}>
                                Postulación {postulacion.estado === 'rechazada' ? 'Rechazada' : 'Aprobada'}
                            </h3>
                            <div className={`mt-2 text-sm ${
                                postulacion.estado === 'rechazada' ? 'text-red-700' : 'text-green-700'
                            }`}>
                                <p>
                                    Este dictamen es definitivo. 
                                    {postulacion.estado === 'rechazada' 
                                        ? ' Se ha notificado al usuario del rechazo.' 
                                        : ' El concurso ha sido adjudicado.'}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

            ) : postulacion.estado === 'subsanacion' ? (
                /* SCENARIO 2: WAITING FOR CORRECTION */
                <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r">
                    <div className="flex items-start">
                        <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className="ml-3">
                            <h3 className="text-sm font-medium text-yellow-800">Evaluación Pausada</h3>
                            <div className="mt-2 text-sm text-yellow-700">
                                <p>Esperando correcciones del usuario. No puedes dictaminar hasta que se reenvíe el formulario.</p>
                            </div>
                        </div>
                    </div>
                </div>

            ) : (
                /* SCENARIO 3: ACTIVE (Show Buttons) */
                <div className="flex flex-col sm:flex-row gap-4 justify-end">
                    <button 
                        onClick={() => setShowSubsanarModal(true)} 
                        className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-3 px-6 rounded shadow transition-all hover:scale-105"
                    >
                        Solicitar Corrección
                    </button>

                    <button 
                        onClick={() => handleDecision('rechazar')} 
                        className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded shadow transition-all hover:scale-105"
                    >
                        Rechazar
                    </button>
                    
                    <button 
                        onClick={() => handleDecision('aprobar')} 
                        className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded shadow transition-all hover:scale-105"
                    >
                        Aprobar
                    </button>
                </div>
            )}
        </div>
      </div>

      {/* --- FORM DETAILS MODAL --- */}
      {modalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
              <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col">
                  <div className="flex justify-between items-center p-4 border-b">
                      <h3 className="text-xl font-bold text-gray-800">{modalTitle}</h3>
                      <button onClick={() => setModalOpen(false)} className="text-gray-500 hover:text-gray-700 text-2xl">&times;</button>
                  </div>
                  <div className="p-6 overflow-y-auto flex-1">
                      {loadingForm ? (
                          <div className="text-center py-10"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto"></div><p className="mt-2 text-gray-500">Cargando formulario...</p></div>
                      ) : (
                          modalContent && renderFormData(modalContent)
                      )}
                  </div>
                  <div className="p-4 border-t bg-gray-50 text-right">
                      <button onClick={() => setModalOpen(false)} className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded">Cerrar</button>
                  </div>
              </div>
          </div>
      )}

      {/* --- SUBSANACION MODAL (UPDATED WITH CHECKBOXES) --- */}
      {showSubsanarModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
                <h3 className="text-lg font-bold mb-4 text-yellow-700">Solicitar Corrección</h3>
                
                {/* SELECTIVE UNLOCK CHECKBOXES */}
                <div className="mb-4 bg-yellow-50 p-3 rounded border border-yellow-200">
                    <p className="text-sm font-bold text-gray-700 mb-2">Seleccione formularios a desbloquear:</p>
                    <div className="flex flex-col gap-2">
                        <label className="flex items-center space-x-2 cursor-pointer">
                            <input 
                                type="checkbox" 
                                className="w-4 h-4 text-yellow-600"
                                checked={unlock2A} 
                                onChange={(e) => setUnlock2A(e.target.checked)} 
                            />
                            <span className="text-sm text-gray-700">Formulario 2.A (Identificación)</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer">
                            <input 
                                type="checkbox" 
                                className="w-4 h-4 text-yellow-600"
                                checked={unlock2B} 
                                onChange={(e) => setUnlock2B(e.target.checked)} 
                            />
                            <span className="text-sm text-gray-700">Formulario 2.B (Presupuesto)</span>
                        </label>
                    </div>
                </div>

                <textarea 
                    className="w-full border border-gray-300 rounded p-2 mb-4 h-32 focus:ring-2 focus:ring-yellow-500 focus:border-transparent" 
                    placeholder="Indique detalladamente qué debe corregir el usuario..." 
                    value={comentarios} 
                    onChange={(e) => setComentarios(e.target.value)} 
                />
                
                <div className="flex justify-end gap-3">
                    <button onClick={() => setShowSubsanarModal(false)} className="text-gray-500 hover:text-gray-700 px-4 py-2">Cancelar</button>
                    {/* Call the NEW function */}
                    <button onClick={handleEnviarCorreccion} className="bg-yellow-500 hover:bg-yellow-600 text-white px-4 py-2 rounded font-bold shadow">
                        Enviar Solicitud
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default RevisarPostulacion;