import React, { useState, useEffect } from "react";
import { EstadoConcursoBadge, AvisoConcursoCerrado } from "../../components/EstadoConcurso";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import api, { formsAPI } from "../../services/api";
import { etiquetaEstado } from "../../constants/estados";
import { formatFecha } from "../../utils/formHelpers";
import { CamposPaso } from "../../components/DetalleFormulario";
import { TITULOS_PASOS, tituloPaso } from "../../constants/camposFormularios";

const DetallePostulacion = () => {
  const { concursoId } = useParams();
  const navigate = useNavigate();

  const [concurso, setConcurso] = useState(null);
  const [form2A, setForm2A] = useState(null);
  const [form2B, setForm2B] = useState(null);
  const [loading, setLoading] = useState(true);
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const initialTab = searchParams.get("tab") || "2A";
  const [activeForm, setActiveForm] = useState(initialTab);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    fetchData();
  }, [concursoId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const concursoResponse = await api.get(`/concursos/${concursoId}/`);
      setConcurso(concursoResponse.data);

      const getLatest = (response) => {
        let list = [];
        if (response.data && Array.isArray(response.data.results)) list = response.data.results;
        else if (Array.isArray(response.data)) list = response.data;
        else if (response.data) list = [response.data];
        return list.sort((a, b) => b.id - a.id)[0] || null;
      };

      const [f2aRes, f2bRes] = await Promise.all([
        formsAPI.getForm2ADrafts(concursoId),
        formsAPI.getForm2BDrafts(concursoId),
      ]);

      const f2aLatest = getLatest(f2aRes);
      const f2bLatest = getLatest(f2bRes);
      
      setForm2A(f2aLatest);
      setForm2B(f2bLatest);

      if (!f2aLatest && !f2bLatest) {
        setErrorMsg("No se encontraron respuestas guardadas para esta postulación.");
      }

    } catch (error) {
      console.error("Error fetching details:", error);
      setErrorMsg("No se pudieron cargar las respuestas. Intente nuevamente.");
    } finally {
      setLoading(false);
    }
  };

  const renderFormData = (formData, formType) => {
    if (!formData) return <div className="p-8 text-center text-gray-500 bg-gray-50 rounded-lg">No hay información guardada.</div>;
    
    const form = formType === "2A" ? "form2a" : "form2b";
    const pasos = Object.keys(TITULOS_PASOS[form]);

    return (
      <div className="space-y-6">
        {/* Status Header */}
        <div className="bg-blue-50 border border-blue-100 p-4 rounded-lg flex justify-between items-center">
            <div>
                <p className="text-xs text-blue-600 font-bold uppercase">Estado</p>
                <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-200 text-gray-800 uppercase">{etiquetaEstado(formData.postulacion_estado)}</span>
            </div>
            <div className="text-right">
                <p className="text-xs text-blue-600 font-bold uppercase">Actualizado</p>
                <p className="text-sm text-blue-900">{formatFecha(formData.fecha_actualizacion || formData.updated_at)}</p>
            </div>
        </div>

        {pasos.map((paso) => {
          const data = formData[`${paso}_data`];
          if (!data || Object.keys(data).length === 0) return null;
          return (
            <div key={paso} className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
              <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
                <h4 className="font-semibold text-gray-800 text-sm">{tituloPaso(form, paso)}</h4>
              </div>
              <div className="px-4 py-1">
                <CamposPaso form={form} paso={paso} data={data} />
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  if (loading) return (
    <div className="flex flex-col justify-center items-center h-screen bg-gray-50">
        <svg className="animate-spin h-10 w-10 text-blue-600 mb-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
        <p className="text-gray-500 font-medium">Cargando detalles...</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Banner Superior */}
        <div className="bg-blue-700 rounded-3xl shadow-lg p-6 sm:p-8 mb-8 text-white flex flex-col justify-center relative overflow-hidden">
            <div className="relative z-10 w-full flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
                <div className="flex items-center">
                    <img
                        src="/images/1-logo-muniarica-horizontal-blanco.png"
                        alt="Logo Municipalidad"
                        className="h-14 sm:h-20"
                    />
                    <div className="border-l-2 border-blue-400/30 h-14 sm:h-16 mx-4 sm:mx-6"></div>
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold leading-tight">{concurso?.nombre || "Cargando Concurso..."}</h1>
                        <p className="text-blue-200 text-sm mt-1 font-medium">ID Concurso: {concursoId}</p>
                        {concurso?.estado && <div className="mt-2"><EstadoConcursoBadge estado={concurso.estado} prefijo="Concurso: " /></div>}
                    </div>
                </div>
                
                <button onClick={() => navigate(-1)} className="btn btn-secundario flex items-center mt-2 sm:mt-0">
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" /></svg>
                    Volver al Concurso
                </button>
            </div>
        </div>

        <AvisoConcursoCerrado estado={concurso?.estado} />

        {errorMsg && (
          <div className="bg-red-50 text-red-600 p-4 mb-6 rounded-xl border border-red-200 flex items-center shadow-sm">
            <svg className="w-6 h-6 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            {errorMsg}
          </div>
        )}

        {/* Pestañas (Selector) */}
        <div className="pestanas flex w-full mb-8">
            <button 
              onClick={() => setActiveForm("2A")} 
              className={`pestana flex-1 gap-3 py-3 ${activeForm === '2A' ? "pestana-activa" : ""}`}
            >
                <div className={`${activeForm === '2A' ? 'bg-blue-200 text-blue-800' : 'bg-gray-100 text-gray-400'} w-8 h-8 rounded-full flex items-center justify-center transition-colors`}>1</div>
                Respuestas F-2.A
            </button>
            <button 
              onClick={() => setActiveForm("2B")} 
              className={`pestana flex-1 gap-3 py-3 ${activeForm === '2B' ? "pestana-activa" : ""}`}
            >
                <div className={`${activeForm === '2B' ? 'bg-blue-200 text-blue-800' : 'bg-gray-100 text-gray-400'} w-8 h-8 rounded-full flex items-center justify-center transition-colors`}>2</div>
                Respuestas F-2.B
            </button>
        </div>

        {/* Form Content */}
        <div className="bg-white rounded-3xl shadow-md border border-gray-200 overflow-hidden min-h-[500px]">
            <div className="bg-gray-50/50 p-6 sm:p-10">
                <div className="mb-8 pb-6 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-800">
                            Detalle del Formulario {activeForm === '2A' ? 'F-2.A' : 'F-2.B'}
                        </h2>
                        <p className="text-gray-500 text-sm mt-1">Revisa las respuestas guardadas en este paso.</p>
                    </div>
                </div>
                
                {activeForm === '2A' ? renderFormData(form2A, "2A") : renderFormData(form2B, "2B")}
            </div>
        </div>

      </div>
    </div>
  );
};

export default DetallePostulacion;