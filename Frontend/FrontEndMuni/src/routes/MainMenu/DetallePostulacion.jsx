import React, { useState, useEffect } from "react";
import { EstadoConcursoBadge, AvisoConcursoCerrado } from "../../components/EstadoConcurso";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import api, { formsAPI } from "../../services/api";
import { etiquetaEstado } from "../../constants/estados";
import { formatFecha } from "../../utils/formHelpers";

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

  // --- DICTIONARY: Translates DB keys to Human Text ---
  const LABELS = {
    // Paso 2
    documento_representacion: "Documento de Representación",
    nombre: "Nombre Representante",
    rut: "RUT Representante",
    domicilio: "Domicilio",
    // Paso 6 (Form 2A Files)
    doc1: "1. Fotocopia del RUT",
    doc2: "2. Fotocopia Cédula Identidad",
    doc3: "3. Acreditación de Domicilio",
    doc4: "5. Certificado Registro Personas Jurídicas",
    doc5: "6. Acreditación Rendiciones de Cuentas",
    doc6: "7. Constancia Rendición Web",
    doc7: "8. Instrumento Bancario (Cuenta)",
    doc8: "9. Estatutos de la Organización",
    doc9: "10. Cotizaciones (3)",
    doc10: "11. Listado de Beneficiarios",
    doc11: "12. Informes Comisión Técnica",
    doc12: "13. Memoria del Proyecto",
    doc13: "14. Antecedentes Varios",
    doc14: "4. Certificado Vigencia",
    no_residente_info: "Justificación No Residentes",
    fecha_presentacion: "Fecha Presentación",
    representante_legal: "Firma Representante Legal",
    // Paso 7 (Form 2B)
    justificacionServicios: "1. Justificación de Servicios",
    justificacionRemuneraciones: "2. Justificación de Remuneraciones",
    descripcion: "Descripción del Gasto",
    archivos: "Archivos Adjuntos"
  };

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

      // Debugging: Show if they are empty
      if (!f2aLatest && !f2bLatest) {
        setErrorMsg("Debug Info: The backend returned empty arrays for both forms.");
      }

    } catch (error) {
      console.error("Error fetching details:", error);
      setErrorMsg("Fetch Error: " + (error.message || JSON.stringify(error)));
    } finally {
      setLoading(false);
    }
  };

  // --- COMPONENT: Blue File Link ---
  // --- COMPONENT: File Link (Smart Fixer) ---
  const FileLink = ({ url }) => {
    if (typeof url !== 'string') return null;

    // 1. DEFINE YOUR BACKEND URL
    const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000"; 

    // 2. CONSTRUCT THE FULL URL
    let fullUrl = url;

    // If it's not a full web address yet (doesn't start with http)
    if (!url.startsWith('http')) {
        // A. If it starts with "/uploads/", it is missing the "/media" prefix and the domain
        if (url.startsWith('/uploads/')) {
            fullUrl = `${API_BASE_URL}/media${url}`;
        } 
        // B. If it starts with "/media/", it just needs the domain
        else if (url.startsWith('/media/')) {
            fullUrl = `${API_BASE_URL}${url}`;
        }
        // C. Fallback for other paths
        else {
            fullUrl = `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
        }
    }

    const fileName = url.split('/').pop().split('?')[0];

    return (
      <div className="flex items-center p-2 bg-blue-50 border border-blue-200 rounded-md my-1 w-full max-w-lg">
        <div className="bg-blue-100 p-1.5 rounded-full text-blue-600 mr-3 flex-shrink-0">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
        </div>
        {/* USE fullUrl HERE */}
        <a href={fullUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-700 hover:text-blue-900 hover:underline truncate break-all">
          {fileName}
        </a>
      </div>
    );
  };

  // --- HELPER: Recursive Data Renderer ---
  const renderValue = (value) => {
    if (value === null || value === undefined || value === "") 
        return <span className="text-gray-400 italic">No indicado</span>;

    // 1. FILE URL DETECTION
    if (typeof value === "string") {
        const isFile = value.startsWith("/media/") || 
                       value.startsWith("http") || 
                       /\.(pdf|jpg|jpeg|png|doc|docx)$/i.test(value);
        
        if (isFile) return <FileLink url={value} />;
        return <span className="text-gray-900 whitespace-pre-wrap">{value}</span>;
    }

    // 2. ARRAYS (List of Files or Items)
    if (Array.isArray(value)) {
        if (value.length === 0) return <span className="text-gray-400 italic">Lista vacía</span>;
        
        // Check if it's an empty object bug from before e.g. [{}, {}]
        const hasValidData = value.some(v => v && (typeof v === 'string' || Object.keys(v).length > 0));
        if (!hasValidData) return <span className="text-gray-400 italic">Sin archivos guardados</span>;

        return (
            <div className="space-y-1 mt-1 pl-2 border-l-2 border-gray-100">
                {value.map((v, i) => (
                    <div key={i}>{renderValue(v)}</div>
                ))}
            </div>
        );
    }

    // 3. OBJECTS (Nested Sections like 'justificacionServicios')
    if (typeof value === "object") {
        return (
            <div className="pl-3 border-l-2 border-blue-100 mt-2 space-y-2">
                {Object.entries(value).map(([k, v]) => {
                    const label = LABELS[k] || k.replace(/_/g, " ").replace(/([A-Z])/g, ' $1').trim();
                    return (
                        <div key={k} className="text-sm">
                            <span className="font-bold text-gray-700 text-xs uppercase tracking-wide block mb-1">{label}:</span> 
                            <div className="block">{renderValue(v)}</div>
                        </div>
                    );
                })}
            </div>
        );
    }

    // 4. BOOLEANS
    if (typeof value === "boolean") return value ? "Sí" : "No";

    return <span>{value}</span>;
  };

  const renderFormData = (formData, formType) => {
    if (!formData) return <div className="p-8 text-center text-gray-500 bg-gray-50 rounded-lg">No hay información guardada.</div>;
    
    const steps = [
      { key: "paso1_data", title: "I. IDENTIFICACIÓN" },
      { key: "paso2_data", title: "II. REPRESENTANTE LEGAL" },
      { key: "paso3_data", title: "III. PROYECTO" },
      { key: "paso4_data", title: "IV. PLAN DE TRABAJO" },
      { key: "paso5_data", title: "V. PRESUPUESTO" },
      { key: "paso6_data", title: "VI. DOCUMENTOS Y DECLARACIÓN" },
    ];
    if (formType === "2B") steps.push({ key: "paso7_data", title: "VII. ANEXOS Y JUSTIFICACIÓN" });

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

        {steps.map((step) => {
          const data = formData[step.key];
          if (!data || Object.keys(data).length === 0) return null;
          
          return (
            <div key={step.key} className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
              <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
                <h4 className="font-semibold text-gray-800 text-sm">{step.title}</h4>
              </div>
              <div className="p-4 space-y-4">
                 {Object.entries(data).map(([k, v]) => {
                     // Check Dictionary for clean label
                     const label = LABELS[k] || k.replace(/_/g, " ").replace(/([A-Z])/g, ' $1').trim();
                     
                     // SPECIAL LAYOUT: If it's a budget table or complex object, give it full width
                     const isComplex = typeof v === 'object' && v !== null;

                     return (
                         <div key={k} className={`border-b border-gray-50 last:border-0 pb-2 ${isComplex ? 'block' : 'grid grid-cols-1 md:grid-cols-12 gap-2'}`}>
                             <div className={`${isComplex ? 'mb-2' : 'md:col-span-4 lg:col-span-5'}`}>
                                <span className="text-sm font-medium text-gray-500 block pr-2">
                                    {label}
                                </span>
                             </div>
                             <div className={`${isComplex ? '' : 'md:col-span-8 lg:col-span-7'}`}>
                                {/* THIS IS THE FIX: Call renderValue recursively instead of stringify */}
                                {renderValue(v)}
                             </div>
                         </div>
                     );
                 })}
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
                
                <button onClick={() => navigate(-1)} className="bg-white/10 hover:bg-white/20 border border-white/20 text-white py-2.5 px-5 rounded-xl flex items-center text-sm font-semibold transition-all mt-2 sm:mt-0">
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
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-2 mb-8 flex flex-col sm:flex-row gap-2">
            <button 
              onClick={() => setActiveForm("2A")} 
              className={`flex-1 flex items-center justify-center gap-3 py-4 rounded-xl text-sm font-semibold transition-all ${activeForm === '2A' ? 'bg-blue-50 text-blue-700 shadow-sm border border-blue-100' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'}`}
            >
                <div className={`${activeForm === '2A' ? 'bg-blue-200 text-blue-800' : 'bg-gray-100 text-gray-400'} w-8 h-8 rounded-full flex items-center justify-center transition-colors`}>1</div>
                Respuestas F-2.A
            </button>
            <button 
              onClick={() => setActiveForm("2B")} 
              className={`flex-1 flex items-center justify-center gap-3 py-4 rounded-xl text-sm font-semibold transition-all ${activeForm === '2B' ? 'bg-blue-50 text-blue-700 shadow-sm border border-blue-100' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'}`}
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