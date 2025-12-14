import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api, { adminAPI, formsAPI } from '../../services/api'; // Ensure 'api' is imported for custom calls

const RevisarPostulacion = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [postulacion, setPostulacion] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // SUBSANACION STATES
  const [showSubsanarModal, setShowSubsanarModal] = useState(false);
  const [comentarios, setComentarios] = useState("");
  const [unlock2A, setUnlock2A] = useState(false); // New: Checkbox state
  const [unlock2B, setUnlock2B] = useState(false); // New: Checkbox state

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
      
      // FIX: Access .data to get the actual JSON object
      // If you don't do this, 'postulacion.usuario_nombre' is undefined because 
      // it is hidden inside 'postulacion.data.usuario_nombre'
      setPostulacion(response.data); 
      
    } catch (error) {
      console.error("Error loading postulacion:", error);
      alert("Error al cargar la postulación");
    } finally {
      setLoading(false);
    }
  };

  // FETCH FORM DETAILS
  const handleViewForm = async (formType) => {
    setModalOpen(true);
    setLoadingForm(true);
    setModalTitle(formType === "2A" ? "Detalles Formulario F-2.A" : "Detalles Formulario F-2.B");
    setModalContent(null);

    try {
        let response;
        if (formType === "2A") {
            if (postulacion.form2a_id) {
                response = await formsAPI.getForm2ADraft(postulacion.form2a_id);
            }
        } else {
             if (postulacion.form2b_id) {
                response = await formsAPI.getForm2BDraft(postulacion.form2b_id);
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

  // HANDLES APPROVE / REJECT (Old Logic)
  const handleDecision = async (accion) => {
    if (!window.confirm(`¿Estás seguro de que deseas ${accion} esta postulación?`)) return;

    try {
      await adminAPI.evaluatePostulacion(id, {
        accion: accion,
        comentarios: "" // No comment needed for simple approve/reject usually
      });
      alert(`Postulación ${accion}da exitosamente.`);
      navigate('/admin/dashboard'); 
    } catch (error) {
      console.error(`Error al ${accion}:`, error);
      alert("Error al procesar la solicitud.");
    }
  };

  // --- NEW: HANDLE CORRECTION WITH SELECTIVE UNLOCK ---
  const handleEnviarCorreccion = async () => {
      // Validation
      if (!comentarios.trim()) {
          alert("Debes escribir una observación explicando qué corregir.");
          return;
      }
      if (!unlock2A && !unlock2B) {
          alert("Debes seleccionar al menos un formulario para desbloquear.");
          return;
      }

      try {
          // We call the custom action we created in the ViewSet
          await api.post(`/postulaciones/${id}/solicitar-correccion/`, {
              unlock_form2a: unlock2A,
              unlock_form2b: unlock2B,
              comentarios: comentarios
          });

          alert("Solicitud enviada. Los formularios seleccionados han sido desbloqueados para el usuario.");
          setShowSubsanarModal(false);
          navigate('/admin/dashboard');

      } catch (error) {
          console.error("Error sending correction:", error);
          alert("Error al enviar la solicitud de corrección.");
      }
  };

  // Helper to render JSON data cleanly
  // Helper to render JSON data cleanly with SMART FILE DETECTION
  const renderValue = (value) => {
    // 1. Handle Null/Empty
    if (value === null || value === "" || value === undefined) {
      return <span className="text-gray-400 italic">No especificado</span>;
    }

    // 2. Handle Arrays (Recursive)
    if (Array.isArray(value)) {
      return (
        <div className="pl-4 border-l-2 border-gray-200 space-y-1">
          {value.map((v, i) => <div key={i}>{renderValue(v)}</div>)}
        </div>
      );
    }

    // 3. Handle Objects (Recursive)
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

    // 4. Handle Booleans
    if (typeof value === 'boolean') return value ? "Sí" : "No";

    // 5. --- FILE DETECTION LOGIC ---
    // We check if it's a string and starts with standard URL patterns or ends with extensions
    if (typeof value === 'string') {
      const isUrl = value.startsWith('http') || value.startsWith('/media');
      const isFile = /\.(pdf|jpg|jpeg|png|docx|doc|xls|xlsx|zip)$/i.test(value);

      if (isUrl && isFile) {
        // Extract filename for display (e.g., "documento.pdf")
        const fileName = value.split('/').pop().split('?')[0]; 
        
        return (
          <a 
            href={value} 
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

    // 6. Default String Render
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
        <div className="bg-white shadow rounded-lg p-6 mt-4">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Dictamen de Evaluación</h2>
            <div className="flex flex-col sm:flex-row gap-4 justify-end">
                <button onClick={() => setShowSubsanarModal(true)} className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-3 px-6 rounded shadow">Solicitar Corrección</button>
                <button onClick={() => handleDecision('rechazar')} className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded shadow">Rechazar</button>
                <button onClick={() => handleDecision('aprobar')} className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded shadow">Aprobar</button>
            </div>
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