import React, { useState, useEffect } from "react";
import { AvisoConcursoCerrado } from "../../components/EstadoConcurso";
import { useParams, useNavigate } from "react-router-dom";
import api from "../../services/api";
import PlazoSubsanacion from '../../components/PlazoSubsanacion';
import { ESTADOS, EDITABLES, esBorradorSinGuardar, etiquetaEstado, estadoFormulario } from '../../constants/estados';
import { fueraDePlazo } from '../../constants/concursos';

import { formsAPI, postulacionAPI } from "../../services/api"; 
import Swal from "../../utils/swal";
import { formatFecha, formatHora } from "../../utils/formHelpers";

const PostularMainPage = () => {
  const { concursoId } = useParams();
  const navigate = useNavigate();

  const [concurso, setConcurso] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  
  // Store the official postulation to check global lock
  const [existingPostulacion, setExistingPostulacion] = useState(null);

  const [formsStatus, setFormsStatus] = useState({
    form2A: { hasDraft: false, hasEnviada: false, draftId: null, status: null },
    form2B: { hasDraft: false, hasEnviada: false, draftId: null, status: null },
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
    // Opening this page creates nothing: the backend creates the postulación (in
    // borrador) the first time the applicant saves or sends a form.
    try {
      const response = await postulacionAPI.getMyPostulaciones();
      let list = [];
      if (response.data && Array.isArray(response.data.results)) list = response.data.results;
      else if (Array.isArray(response.data)) list = response.data;

      const found = list.find(p => p.concurso === parseInt(concursoId));
      if (found && !esBorradorSinGuardar(found)) {
        setExistingPostulacion(found);
      }
    } catch (error) {
      console.error("Error checking existing postulación:", error);
    }
  };

  const checkFormsStatus = async () => {
    try {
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
          hasDraft: Boolean(latest2A?.editable),
          hasEnviada: Boolean(latest2A?.completado),
          draftId: latest2A?.id,
          status: estadoFormulario(latest2A) // Saved for unlock logic
        },
        form2B: {
          hasDraft: Boolean(latest2B?.editable),
          hasEnviada: Boolean(latest2B?.completado),
          draftId: latest2B?.id,
          status: estadoFormulario(latest2B) // Saved for unlock logic
        },
      });

    } catch (error) {
      console.error("Error checking forms status:", error);
    }
  };

  const handleCrearPostulacionFinal = async () => {
    const isResubmit = existingPostulacion?.estado === ESTADOS.REQUIERE_SUBSANACION;
    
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
        const { data } = await postulacionAPI.submitPostulacion(concursoId);
        // Built as DOM nodes (textContent), never as HTML: folio and email come from the API
        const detalle = document.createElement('div');
        [
          isResubmit ? 'Tus correcciones fueron enviadas.' : 'Tu postulación ha sido enviada exitosamente.',
          data?.codigo_folio && `Folio: ${data.codigo_folio}`,
          data?.correo_comprobante &&
            `Te enviamos el comprobante de ${isResubmit ? 'reenvío' : 'envío'} a tu correo registrado ` +
            `(${data.correo_comprobante}). Puede tardar unos minutos en llegar.`,
        ].filter(Boolean).forEach((texto) => {
          const parrafo = document.createElement('p');
          parrafo.className = 'mt-2';
          parrafo.textContent = texto;
          detalle.appendChild(parrafo);
        });
        await Swal.fire({ title: isResubmit ? '¡Correcciones enviadas!' : '¡Enviada!', html: detalle, icon: 'success' });
        navigate('/postulaciones');
      } catch (error) {
        console.error('Error submitting:', error);
        Swal.fire({ title: 'Error', text: error.response?.data?.error || 'Hubo un error al enviar la postulación.', icon: 'error' });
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

  // A completed form can be reopened before sending (or, in a subsanación, the unlocked one)
  const puedeEditar = (formKey) => Boolean(existingPostulacion?.formularios_reabribles?.includes(formKey));

  const handleEditarFormulario = async (formType) => {
    const formKey = formType === "2A" ? "form2a" : "form2b";
    const nombre = formType === "2A" ? "F-2.A" : "F-2.B";
    const { isConfirmed } = await Swal.fire({
      title: `¿Editar el formulario ${nombre}?`,
      text: `El formulario se abrirá para corregirlo. Al terminar, vuelve a completarlo con "Enviar Formulario" para poder enviar la postulación.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#2563eb",
      confirmButtonText: "Sí, editar",
    });
    if (!isConfirmed) return;
    try {
      await postulacionAPI.reabrirFormulario(existingPostulacion.id, formKey);
      const draftId = formType === "2A" ? formsStatus.form2A.draftId : formsStatus.form2B.draftId;
      handleContinueDraft(formType, draftId);
    } catch (err) {
      Swal.fire({ title: "No se pudo abrir el formulario", text: err.response?.data?.error || "Intenta nuevamente.", icon: "error" });
    }
  };

  const handleGoBack = () => {
    navigate("/postulaciones/", { state: { tab: "postulaciones" } });
  };

  if (loading) return <div className="min-h-screen bg-gray-50 flex items-center justify-center">Cargando...</div>;
  if (error) return <div className="text-center p-8 text-red-600">{error}</div>;

  // --- THE FIX ---
  // Global Lock is active if:
  // 1. Postulation exists
  // 2. Postulation is NOT editable (borrador / requiere subsanación)
  const globalLock = existingPostulacion && !EDITABLES.includes(existingPostulacion.estado);

  // Helper to check if a specific form is individually open for correction
  const isFormUnlocked = (formStatus) => {
      // If global lock is off, everything is open
      if (!globalLock) return true;
      // If global lock is on, ONLY open if this specific form requires subsanación
      return formStatus === ESTADOS.REQUIERE_SUBSANACION;
  };

  const enSubsanacion = existingPostulacion?.estado === ESTADOS.REQUIERE_SUBSANACION;
  // Under subsanación both forms already exist: each one is corrected in any order
  const isForm2BEnabled = formsStatus.form2A.hasEnviada || enSubsanacion;
  const faltaCorregir = enSubsanacion
    ? [!formsStatus.form2A.hasEnviada && "F-2.A", !formsStatus.form2B.hasEnviada && "F-2.B"].filter(Boolean)
    : [];
  // An active concurso outside its dates: a draft can't be saved or sent (the server refuses
  // it), so the page offers to look at it instead. A subsanación has its own deadline.
  const plazo = fueraDePlazo(concurso);
  const sinPlazo = Boolean(plazo) && !enSubsanacion && (!existingPostulacion || existingPostulacion.estado === ESTADOS.BORRADOR);

  const getBannerConfig = (estado) => {
    switch(estado) {
      case ESTADOS.REQUIERE_SUBSANACION: return { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-800', title: '⚠ Requiere subsanación' };
      case ESTADOS.ANULADA: return { bg: 'bg-gray-50', border: 'border-gray-300', text: 'text-gray-800', title: '⛔ Postulación anulada' };
      case ESTADOS.NO_ADMISIBLE: return { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-800', title: '❌ Postulación no admisible' };
      case ESTADOS.ADMISIBLE: return { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-800', title: '✅ Postulación admisible' };
      case ESTADOS.EN_REVISION: return { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-800', title: '🔍 En revisión' };
      case ESTADOS.BORRADOR: return { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-800', title: '📝 Postulación en borrador' };
      case ESTADOS.ENVIADA:
      default: return { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-800', title: 'ℹ Postulación enviada' };
    }
  };

  const vencida = Boolean(existingPostulacion?.vencida_por_plazo);
  const bannerConfig = existingPostulacion
    ? { ...getBannerConfig(existingPostulacion.estado), ...(vencida ? { title: '⏰ No admisible por plazo vencido' } : {}) }
    : null;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-4">
              <img src="/images/1-logo-muniarica-vertical-azul.png" alt="Logo" className="h-50 w-50" />
              <div className="text-left">
                <h1 className="text-xl font-bold text-gray-900">Secretaría Comunal de Planificación</h1>
                <p className="text-sm text-gray-600">Municipalidad de Arica</p>
                <p className="text-sm text-gray-600">Sistemas de Postulaciones</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <button onClick={handleGoBack} className="btn btn-secundario flex items-center mb-6 w-max">
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
              Volver a Postulaciones
            </button>
            <AvisoConcursoCerrado estado={concurso?.estado} concurso={enSubsanacion ? null : concurso} />
            <h1 className="text-2xl font-bold text-gray-800 mb-2">{concurso?.nombre}</h1>
            {concurso?.fondo && (
              <p className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">{concurso.fondo}</p>
            )}
            <div className="flex items-center space-x-4 mb-4">
              {existingPostulacion?.codigo_folio && (
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-mono font-bold bg-gray-100 text-gray-800 border border-gray-300">
                  Folio: {existingPostulacion.codigo_folio}
                </span>
              )}
              <span className="text-sm text-gray-600">ID Concurso: {concursoId}</span>
            </div>
            <p className="text-gray-600 mb-6">{concurso?.descripcion}</p>
            <div className="grid grid-cols-2 gap-4 text-sm text-gray-600">
              <div><span className="font-medium">Fecha Apertura:</span> {formatFecha(concurso?.fecha_apertura) || "Sin fecha"}</div>
              <div><span className="font-medium">Fecha Cierre:</span> {formatFecha(concurso?.fecha_cierre) || "Sin fecha"}</div>
            </div>
          </div>
        </div>

        {/* Status Banner */}
        {existingPostulacion && bannerConfig && (
            <div className={`rounded-lg p-6 mb-8 text-center border shadow-sm ${bannerConfig.bg} ${bannerConfig.border} ${bannerConfig.text}`}>
                <h3 className="font-bold text-xl mb-2">
                    {bannerConfig.title}
                </h3>
                <p className="text-sm">
                    {vencida
                        ? 'No enviaste las correcciones dentro de los 15 días de plazo, así que el sistema declaró tu postulación no admisible de forma automática. No fue una decisión de un revisor.'
                        : existingPostulacion.estado === ESTADOS.REQUIERE_SUBSANACION
                        ? 'El revisor ha solicitado correcciones. Por favor edita los formularios desbloqueados y vuelve a enviar.'
                        : existingPostulacion.estado === ESTADOS.BORRADOR
                        ? 'Tienes una postulación en proceso. Completa ambos formularios para enviarla.'
                        : `Tu postulación fue enviada el ${formatFecha(existingPostulacion.fecha_envio)} a las ${formatHora(existingPostulacion.fecha_envio)}. Estado actual: ${etiquetaEstado(existingPostulacion.estado)}${existingPostulacion.estado === ESTADOS.ADMISIBLE ? ' (cumple los requisitos y continúa en evaluación; aún no significa que la subvención esté aprobada)' : ''}`
                    }
                </p>
                
                <PlazoSubsanacion
                    fechaLimite={existingPostulacion.fecha_limite_subsanacion}
                    diasRestantes={existingPostulacion.dias_restantes_subsanacion}
                    className="mt-2"
                />
                {[ESTADOS.REQUIERE_SUBSANACION, ESTADOS.NO_ADMISIBLE, ESTADOS.ANULADA].includes(existingPostulacion.estado) && existingPostulacion.comentarios_admin && (
                    <div className="mt-4 p-4 bg-white/60 rounded-lg text-left border border-black/10 inline-block w-full max-w-2xl">
                        <p className="font-semibold text-sm mb-1 text-gray-900">{vencida ? "Detalle:" : "Mensaje del revisor:"}</p>
                        <p className="text-sm text-gray-800 whitespace-pre-wrap">{existingPostulacion.comentarios_admin}</p>
                    </div>
                )}

                {existingPostulacion.estado === ESTADOS.REQUIERE_SUBSANACION && (
                    <div className="mt-5">
                        {faltaCorregir.length > 0 && (
                            <p className="text-sm text-orange-800 mb-3">
                                Falta corregir y enviar: <strong>{faltaCorregir.join(" y ")}</strong>.
                            </p>
                        )}
                        <button onClick={handleCrearPostulacionFinal} disabled={enviando || faltaCorregir.length > 0} className="btn btn-primario btn-grande">
                            {enviando ? 'Enviando...' : 'Volver a Enviar Postulación'}
                        </button>
                    </div>
                )}
            </div>
        )}

        {/* Stepper / Flujo de Postulación */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6">Flujo de Postulación</h2>
          <div className="space-y-6">
            
            {/* Paso 1: Form 2A */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col md:flex-row gap-6 relative overflow-hidden group hover:shadow-md transition-shadow">
              <div className="absolute top-0 left-0 w-2 h-full bg-blue-500"></div>
              
              <div className="flex-shrink-0 flex flex-col items-center justify-center w-16 md:w-24 border-r border-gray-100 pr-4 md:pr-6">
                <span className="text-gray-400 font-bold text-sm uppercase tracking-wider mb-1">Paso</span>
                <span className="text-4xl font-extrabold text-blue-600">1</span>
              </div>
              
              <div className="flex-grow flex flex-col justify-center">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-xl font-bold text-gray-900">Formulario F-2.A</h3>
                  <span className="bg-gray-100 text-gray-600 border border-gray-200 text-xs px-2.5 py-1 rounded-md font-semibold">Obligatorio</span>
                </div>
                <p className="text-gray-600 mb-4 text-sm">Antecedentes de la organización: identificación, representante legal, monto solicitado, historial y documentos.</p>
                
                <div className="mt-auto">
                  {formsStatus.form2A.hasEnviada || globalLock ? (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="flex items-center gap-2 text-green-700 bg-green-50 px-4 py-2 rounded-lg border border-green-200 w-fit font-bold">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                          Completado
                      </div>
                      <button onClick={() => navigate(`/detalle-postulacion/${concursoId}?tab=2A`)} className="btn-enlace flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                        Revisar Respuestas
                      </button>
                      {puedeEditar("form2a") && (
                        <button onClick={() => handleEditarFormulario("2A")} className="btn btn-secundario flex items-center gap-2">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                          Editar
                        </button>
                      )}
                    </div>
                  ) : formsStatus.form2A.hasDraft ? (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="flex items-center gap-2 text-yellow-700 bg-yellow-50 px-4 py-2 rounded-lg border border-yellow-200 font-bold">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                        {enSubsanacion ? "Requiere corrección" : "Borrador / Pendiente"}
                      </div>
                      {!isFormUnlocked(formsStatus.form2A.status) || sinPlazo ? (
                          <button onClick={() => navigate(`/detalle-postulacion/${concursoId}?tab=2A`)} className="btn btn-secundario flex items-center gap-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                            Ver Detalle
                          </button>
                      ) : (
                          <button onClick={() => handleContinueDraft("2A", formsStatus.form2A.draftId)} className="btn btn-primario">
                            {enSubsanacion ? "Corregir" : "Continuar"}
                          </button>
                      )}
                    </div>
                  ) : (
                    <button onClick={() => handleStartForm("2A")} disabled={globalLock || sinPlazo} className="btn btn-primario">
                      Comenzar F-2.A
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Paso 2: Form 2B */}
            <div className={`bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col md:flex-row gap-6 relative overflow-hidden group transition-shadow ${!isForm2BEnabled && !formsStatus.form2B.hasEnviada ? 'opacity-80' : 'hover:shadow-md'}`}>
              <div className={`absolute top-0 left-0 w-2 h-full ${!isForm2BEnabled && !formsStatus.form2B.hasEnviada ? 'bg-gray-300' : 'bg-blue-500'}`}></div>
              
              <div className="flex-shrink-0 flex flex-col items-center justify-center w-16 md:w-24 border-r border-gray-100 pr-4 md:pr-6">
                <span className="text-gray-400 font-bold text-sm uppercase tracking-wider mb-1">Paso</span>
                <span className={`text-4xl font-extrabold ${!isForm2BEnabled && !formsStatus.form2B.hasEnviada ? 'text-gray-400' : 'text-blue-600'}`}>2</span>
              </div>
              
              <div className="flex-grow flex flex-col justify-center">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-xl font-bold text-gray-900">Formulario F-2.B</h3>
                  <span className="bg-gray-100 text-gray-600 border border-gray-200 text-xs px-2.5 py-1 rounded-md font-semibold">Obligatorio</span>
                </div>
                <p className="text-gray-600 mb-4 text-sm">El proyecto o programa: diagnóstico, objetivos, beneficiarios, actividades, resultados esperados y presupuesto.</p>
                
                <div className="mt-auto">
                  {formsStatus.form2B.hasEnviada || globalLock ? (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="flex items-center gap-2 text-green-700 bg-green-50 px-4 py-2 rounded-lg border border-green-200 w-fit font-bold">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                          Completado
                      </div>
                      <button onClick={() => navigate(`/detalle-postulacion/${concursoId}?tab=2B`)} className="btn-enlace flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                        Revisar Respuestas
                      </button>
                      {puedeEditar("form2b") && (
                        <button onClick={() => handleEditarFormulario("2B")} className="btn btn-secundario flex items-center gap-2">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                          Editar
                        </button>
                      )}
                    </div>
                  ) : !isForm2BEnabled ? (
                    <div className="flex items-center gap-3">
                      <div className="text-orange-700 bg-orange-50 border border-orange-200 px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                        Debes completar el Paso 1 primero
                      </div>
                      <button disabled className="btn btn-secundario">Bloqueado</button>
                    </div>
                  ) : formsStatus.form2B.hasDraft ? (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="flex items-center gap-2 text-yellow-700 bg-yellow-50 px-4 py-2 rounded-lg border border-yellow-200 font-bold">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                        {enSubsanacion ? "Requiere corrección" : "Borrador / Pendiente"}
                      </div>
                      {!isFormUnlocked(formsStatus.form2B.status) || sinPlazo ? (
                          <button onClick={() => navigate(`/detalle-postulacion/${concursoId}?tab=2B`)} className="btn btn-secundario flex items-center gap-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                            Ver Detalle
                          </button>
                      ) : (
                          <button onClick={() => handleContinueDraft("2B", formsStatus.form2B.draftId)} className="btn btn-primario">
                            {enSubsanacion ? "Corregir" : "Continuar"}
                          </button>
                      )}
                    </div>
                  ) : (
                    <button onClick={() => handleStartForm("2B")} disabled={globalLock || sinPlazo} className="btn btn-primario">
                      Comenzar F-2.B
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Paso 3: Envío Final */}
            {formsStatus.form2A.hasEnviada && formsStatus.form2B.hasEnviada && (!existingPostulacion || existingPostulacion.estado === ESTADOS.BORRADOR) && (
              <div className="bg-white rounded-xl shadow-lg border-2 border-green-400 p-8 flex flex-col items-center justify-center relative overflow-hidden transform transition-all">
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-green-400 to-green-600"></div>
                <div className="bg-green-100 rounded-full p-4 mb-4">
                  <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </div>
                <h3 className="font-extrabold text-gray-900 text-2xl mb-2">Paso 3: ¡Todo listo para postular!</h3>
                <p className="text-gray-600 mb-8 text-center max-w-lg">
                  Ambos formularios han sido completados correctamente. Revisa que toda la información esté en orden y haz clic en el botón de abajo para formalizar tu postulación.
                </p>
                <p className="text-gray-500 text-sm mb-8 -mt-4 text-center max-w-lg">
                  ¿Encontraste un error? Usa <strong>Editar</strong> en el paso 1 o 2 para corregirlo antes de enviar.
                </p>
                {sinPlazo && (
                  <p role="status" className="text-sm text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2 mb-4 text-center">
                    {plazo === "antes"
                      ? "El concurso aún no abre: podrás enviar tu postulación cuando empiece a recibir postulaciones."
                      : "El plazo del concurso ya cerró: la postulación ya no se puede enviar."}
                  </p>
                )}
                <button 
                  onClick={handleCrearPostulacionFinal} 
                  disabled={enviando || sinPlazo} 
                  className="btn btn-primario btn-grande flex items-center gap-3"
                >
                  {enviando ? "Enviando..." : (
                    <>
                      ENVIAR POSTULACIÓN AHORA
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Instructions */}
        <div className="bg-white rounded-2xl shadow-md border border-gray-200 p-8 mt-12 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-5">
            <svg className="w-32 h-32 text-blue-900" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" /></svg>
          </div>
          
          <div className="relative z-10">
            <h3 className="text-xl font-bold mb-6 flex items-center gap-3 text-gray-800">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              Antes de Postular
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex items-start bg-gray-50 p-5 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                <div className="bg-green-100 p-2.5 rounded-lg mr-4 text-green-600 shadow-sm">
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                </div>
                <div>
                  <h4 className="font-bold text-gray-800 mb-1">Obligatoriedad</h4>
                  <p className="text-gray-600 text-sm leading-relaxed">Ambos formularios F-2.A y F-2.B son <strong>estrictamente obligatorios</strong> para completar y validar tu postulación.</p>
                </div>
              </div>

              <div className="flex items-start bg-gray-50 p-5 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                <div className="bg-blue-100 p-2.5 rounded-lg mr-4 text-blue-600 shadow-sm">
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" /></svg>
                </div>
                <div>
                  <h4 className="font-bold text-gray-800 mb-1">Guarda tu progreso</h4>
                  <p className="text-gray-600 text-sm leading-relaxed">Al avanzar con &quot;Siguiente&quot;, tu información queda guardada como <strong>borrador</strong>. También puedes usar el botón &quot;Guardar Borrador&quot;. Así puedes salir y continuar tu postulación más tarde.</p>
                </div>
              </div>

              <div className="flex items-start bg-gray-50 p-5 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow md:col-span-2">
                <div className="bg-red-100 p-2.5 rounded-lg mr-4 text-red-600 shadow-sm">
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M13.477 14.89A6 6 0 015.11 6.524l8.367 8.368zm1.414-1.414L6.524 5.11a6 6 0 018.367 8.367zM18 10a8 8 0 11-16 0 8 8 0 0116 0z" clipRule="evenodd" /></svg>
                </div>
                <div>
                  <h4 className="font-bold text-gray-800 mb-1">Sin modificaciones tras el envío</h4>
                  <p className="text-gray-600 text-sm leading-relaxed">Una vez que completes el <strong>Paso 3</strong> y envíes la postulación final, no podrás volver a modificar los formularios a menos que el revisor solicite una subsanación.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-sm text-gray-600">
            <div className="flex justify-center mb-4"><img src="/images/1-logo-muniarica-horizontal-azul.png" alt="Logo" className="h-20" /></div>
            <p className="font-semibold mb-2">Secretaría Comunal de Planificación</p>
            <p className="font-bold mb-2">Municipalidad de Arica</p>

          </div>
        </div>
      </footer>
    </div>
  );
};

export default PostularMainPage;