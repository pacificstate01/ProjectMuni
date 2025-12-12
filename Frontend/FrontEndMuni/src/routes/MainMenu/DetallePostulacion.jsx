import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api, { formsAPI } from "../../services/api"; // No PostulacionAPI needed here

const DetallePostulacion = () => {
  const { concursoId } = useParams();
  const navigate = useNavigate();

  const [concurso, setConcurso] = useState(null);
  const [form2A, setForm2A] = useState(null);
  const [form2B, setForm2B] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeForm, setActiveForm] = useState("2A");

  useEffect(() => {
    fetchData();
  }, [concursoId]);

  const fetchData = async () => {
    try {
      setLoading(true);

      // 1. Get Concurso Info (for the header)
      const concursoResponse = await api.get(`/concursos/${concursoId}/`);
      setConcurso(concursoResponse.data);

      // 2. Get Forms (Latest Version Only)
      // We grab the data regardless of status (borrador, enviada, subsanacion) just to display it
      const getLatest = (response) => {
        let list = [];
        if (response.data && Array.isArray(response.data.results)) list = response.data.results;
        else if (Array.isArray(response.data)) list = response.data;
        else if (response.data) list = [response.data];
        
        // Sort descending by ID to get the newest snapshot
        return list.sort((a, b) => b.id - a.id)[0] || null;
      };

      const [f2aRes, f2bRes] = await Promise.all([
        formsAPI.getForm2ADrafts(concursoId),
        formsAPI.getForm2BDrafts(concursoId),
      ]);

      setForm2A(getLatest(f2aRes));
      setForm2B(getLatest(f2bRes));

    } catch (error) {
      console.error("Error fetching details:", error);
    } finally {
      setLoading(false);
    }
  };

  // --- HELPER FUNCTIONS FOR DISPLAY ---
  const StatusBadge = ({ estado }) => {
    const config = {
      enviada: { color: "bg-blue-100 text-blue-800", text: "Enviada" },
      revisando: { color: "bg-yellow-100 text-yellow-800", text: "En Revisión" },
      aprobada: { color: "bg-green-100 text-green-800", text: "Aprobada" },
      rechazada: { color: "bg-red-100 text-red-800", text: "Rechazada" },
      subsanacion: { color: "bg-orange-100 text-orange-800", text: "Corrección" },
      borrador: { color: "bg-gray-100 text-gray-800", text: "Borrador" },
    };
    const status = config[estado] || config.borrador;
    return <span className={`px-2 py-0.5 rounded text-xs font-medium ${status.color}`}>{status.text}</span>;
  };

  const renderValue = (value) => {
    if (Array.isArray(value)) return <div className="space-y-1 pl-2 border-l-2 border-gray-100">{value.map((v, i) => <div key={i} className="text-sm text-gray-600">{renderValue(v)}</div>)}</div>;
    if (typeof value === "object" && value !== null) return <div className="pl-2 border-l-2 border-gray-100">{Object.entries(value).map(([k, v]) => <div key={k} className="text-sm"><span className="font-medium text-gray-700">{k.replace(/_/g, " ")}:</span> {renderValue(v)}</div>)}</div>;
    if (typeof value === "boolean") return value ? "Sí" : "No";
    return <span>{value}</span>;
  };

  const renderFormData = (formData, formType) => {
    if (!formData) return <div className="p-8 text-center text-gray-500 bg-gray-50 rounded-lg">No hay información guardada para este formulario.</div>;
    
    const steps = [
      { key: "paso1_data", title: "I. IDENTIFICACIÓN" },
      { key: "paso2_data", title: "II. REPRESENTANTE LEGAL" },
      { key: "paso3_data", title: "III. PROYECTO" },
      { key: "paso4_data", title: "IV. PLAN DE TRABAJO" },
      { key: "paso5_data", title: "V. PRESUPUESTO" },
      { key: "paso6_data", title: "VI. DECLARACIÓN" },
    ];
    if (formType === "2B") steps.push({ key: "paso7_data", title: "VII. ANEXOS" });

    return (
      <div className="space-y-6">
        {/* Info Header */}
        <div className="bg-blue-50 border border-blue-100 p-4 rounded-lg flex justify-between items-center">
            <div>
                <p className="text-xs text-blue-600 font-bold uppercase">Estado del Formulario</p>
                <div className="mt-1"><StatusBadge estado={formData.estado} /></div>
            </div>
            <div className="text-right">
                <p className="text-xs text-blue-600 font-bold uppercase">Última Actualización</p>
                <p className="text-sm text-blue-900">{new Date(formData.updated_at).toLocaleDateString('es-CL')}</p>
            </div>
        </div>

        {/* Form Content */}
        {steps.map((step) => {
          const data = formData[step.key];
          if (!data || Object.keys(data).length === 0) return null;
          
          return (
            <div key={step.key} className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
              <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
                <h4 className="font-semibold text-gray-800 text-sm">{step.title}</h4>
              </div>
              <div className="p-4 space-y-3">
                 {Object.entries(data).map(([k, v]) => (
                     <div key={k} className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-b border-gray-50 last:border-0 pb-2">
                         <span className="text-sm font-medium text-gray-500 sm:col-span-1 capitalize">{k.replace(/_/g, " ")}</span>
                         <span className="text-sm text-gray-900 sm:col-span-2 break-words">{renderValue(v)}</span>
                     </div>
                 ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  if (loading) return <div className="flex justify-center items-center h-screen text-gray-500">Cargando detalles...</div>;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
            <button onClick={() => navigate(-1)} className="text-blue-600 hover:text-blue-800 mb-4 flex items-center text-sm font-medium transition-colors">
                ← Volver
            </button>
            <h1 className="text-2xl font-bold text-gray-900">{concurso?.nombre}</h1>
            <p className="text-gray-500 text-sm mt-1">{concurso?.fondo} • ID Concurso: {concursoId}</p>
        </div>

        {/* TABS & CONTENT CONTAINER */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden min-h-[500px]">
            
            {/* Tabs */}
            <div className="flex border-b border-gray-200 bg-gray-50">
                <button 
                    onClick={() => setActiveForm("2A")}
                    className={`flex-1 py-4 text-center text-sm font-medium transition-colors ${activeForm === '2A' ? 'bg-white border-t-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}
                >
                    Formulario F-2.A
                </button>
                <button 
                    onClick={() => setActiveForm("2B")}
                    className={`flex-1 py-4 text-center text-sm font-medium transition-colors ${activeForm === '2B' ? 'bg-white border-t-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}
                >
                    Formulario F-2.B
                </button>
            </div>

            {/* Content Area */}
            <div className="p-6 bg-gray-50/50">
                <div className="mb-6">
                    <h2 className="text-lg font-bold text-gray-800">
                        {activeForm === '2A' ? 'Detalle Formulario F-2.A' : 'Detalle Formulario F-2.B'}
                    </h2>
                    <p className="text-sm text-gray-500">
                        {activeForm === '2A' ? 'Información General y Legal' : 'Infraestructura y Presupuesto'}
                    </p>
                </div>

                {activeForm === '2A' ? renderFormData(form2A, "2A") : renderFormData(form2B, "2B")}
            </div>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center">
            <p className="text-xs text-gray-400">Vista de solo lectura</p>
        </div>

      </div>
    </div>
  );
};

export default DetallePostulacion;