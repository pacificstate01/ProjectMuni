import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { adminAPI, formsAPI } from '../../services/api'; // Import formsAPI

const RevisarPostulacion = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [postulacion, setPostulacion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSubsanarModal, setShowSubsanarModal] = useState(false);
  const [comentarios, setComentarios] = useState("");

  // MODAL STATES
  const [modalOpen, setModalOpen] = useState(false);
  const [modalContent, setModalContent] = useState(null); // Stores the form JSON
  const [modalTitle, setModalTitle] = useState("");
  const [loadingForm, setLoadingForm] = useState(false);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      const data = await adminAPI.getPostulacion(id);
      setPostulacion(data);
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
            // Use the ID from the serializer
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

  const handleDecision = async (accion, comentariosEnvio = "") => {
    if (!window.confirm(`¿Estás seguro de que deseas ${accion} esta postulación?`)) return;

    try {
      await adminAPI.evaluatePostulacion(id, {
        accion: accion,
        comentarios: comentariosEnvio
      });
      alert(`Postulación ${accion === 'subsanar' ? 'enviada a corrección' : accion + 'da'} exitosamente.`);
      navigate('/admin/dashboard'); 
    } catch (error) {
      console.error(`Error al ${accion}:`, error);
      alert("Error al procesar la solicitud.");
    }
  };

  // Helper to render JSON data cleanly
  const renderValue = (value) => {
    if (Array.isArray(value)) return <div className="pl-4 border-l-2 border-gray-200">{value.map((v, i) => <div key={i} className="mb-2">{renderValue(v)}</div>)}</div>;
    if (typeof value === 'object' && value !== null) return <div className="pl-4 border-l-2 border-gray-200">{Object.entries(value).map(([k, v]) => <div key={k}><span className="font-semibold">{k.replace(/_/g, " ")}:</span> {renderValue(v)}</div>)}</div>;
    if (typeof value === 'boolean') return value ? "Sí" : "No";
    return <span>{value}</span>;
  };

  const renderFormData = (formData) => {
     if (formData.error) return <div className="text-red-600">{formData.error}</div>;
     
     // Filter out non-step keys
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
                  {/* Modal Header */}
                  <div className="flex justify-between items-center p-4 border-b">
                      <h3 className="text-xl font-bold text-gray-800">{modalTitle}</h3>
                      <button onClick={() => setModalOpen(false)} className="text-gray-500 hover:text-gray-700 text-2xl">&times;</button>
                  </div>
                  {/* Modal Body */}
                  <div className="p-6 overflow-y-auto flex-1">
                      {loadingForm ? (
                          <div className="text-center py-10"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto"></div><p className="mt-2 text-gray-500">Cargando formulario...</p></div>
                      ) : (
                          modalContent && renderFormData(modalContent)
                      )}
                  </div>
                  {/* Modal Footer */}
                  <div className="p-4 border-t bg-gray-50 text-right">
                      <button onClick={() => setModalOpen(false)} className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded">Cerrar</button>
                  </div>
              </div>
          </div>
      )}

      {/* --- SUBSANACION MODAL --- */}
      {showSubsanarModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
                <h3 className="text-lg font-bold mb-4">Solicitar Subsanación</h3>
                <textarea className="w-full border border-gray-300 rounded p-2 mb-4 h-32" placeholder="Indique qué debe corregir el usuario..." value={comentarios} onChange={(e) => setComentarios(e.target.value)} />
                <div className="flex justify-end gap-3">
                    <button onClick={() => setShowSubsanarModal(false)} className="text-gray-500 hover:text-gray-700 px-4 py-2">Cancelar</button>
                    <button onClick={() => handleDecision('subsanar', comentarios)} className="bg-yellow-500 hover:bg-yellow-600 text-white px-4 py-2 rounded font-bold">Enviar</button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default RevisarPostulacion;