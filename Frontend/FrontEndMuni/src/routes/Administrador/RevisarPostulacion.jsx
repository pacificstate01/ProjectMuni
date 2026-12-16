import React, { useState, useEffect } from 'react';
import { EstadoConcursoBadge, AvisoConcursoCerrado } from "../../components/EstadoConcurso";
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import Swal from '../../utils/swal';
import { adminAPI } from '../../services/api';
import { ESTADOS, ACCIONES, EN_EVALUACION, RESUELTOS, ANULABLES, etiquetaEstado, anularConMotivo } from '../../constants/estados';
import { formatFechaHora, formatDuracion } from "../../utils/formHelpers";
import CronometroRevision from "../../components/CronometroRevision";
import EstadoCorreo from "../../components/EstadoCorreo";
import PlazoSubsanacion from "../../components/PlazoSubsanacion";
import { CamposPaso, Valor } from "../../components/DetalleFormulario";
import { tituloPaso, etiquetaCampo } from "../../constants/camposFormularios";

const FORM_TITLES = { form2a: "Detalles Formulario F-2.A", form2b: "Detalles Formulario F-2.B" };
const stepLabel = (form, paso) => `${FORM_TITLES[form]} - ${paso.replace('paso', 'Paso ')}`;
const verificacionKey = (o) => `${o.form}|${o.paso}|${o.field}`;

// Step name as people read it: "F-2.A · I. Identificación de la institución"
const nombrePaso = (form, paso) => `${form === 'form2a' ? 'F-2.A' : 'F-2.B'} · ${tituloPaso(form, paso)}`;
// The same from a stepLabel key ("Detalles Formulario F-2.A - Paso 1")
const nombrePasoDeEtiqueta = (label) => {
    const m = /(F-2\.[AB]) - Paso (\d+)/.exec(label);
    return m ? nombrePaso(m[1] === 'F-2.A' ? 'form2a' : 'form2b', `paso${m[2]}`) : label;
};

// Keys that are derived from or stored alongside another field (RUT body/DV,
// email confirmation, uploaded files...). They are shown to the reviewer but
// can't be flagged on their own: flagging the main field unlocks them too.
const COMPANION_PREFIXES = ['numero_cuotas', 'cotizaciones', 'cotizacion_cat', 'servicios_file_', 'remuneraciones_file_'];
const isCompanionKey = (key, stepKeys) =>
    key === 'concurso_id'
    || COMPANION_PREFIXES.some(p => key.startsWith(p))
    || stepKeys.some(other => other !== key && key.startsWith(`${other}_`));

// { form2a: { paso2: { rut: x } } } -> [{ form, paso, field, value: x }]
const flattenCampos = (campos) =>
    Object.entries(campos || {}).flatMap(([form, pasos]) =>
        Object.entries(pasos || {}).flatMap(([paso, fields]) =>
            Object.entries(fields || {}).map(([field, value]) => ({ form, paso, field, value }))
        )
    );

const RevisarPostulacion = () => {
  // We use the URL from api.js to ensure consistency
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  // Back to where the reviewer came from (by default, the Postulaciones tab of the panel)
  const volverAlPanel = () =>
    navigate(location.state?.volver || '/admin/dashboard', { state: location.state?.volverState || { tab: 'postulaciones' } });
  
  const [postulacion, setPostulacion] = useState(null);
  const [historial, setHistorial] = useState([]);
  const adminUser = JSON.parse(localStorage.getItem('admin_user') || 'null');
  const esJefe = Boolean(adminUser?.is_superuser || adminUser?.can_create_admins);
  const [loading, setLoading] = useState(true);
  // Review clock: when the review started, in this computer's time (null if not started)
  const [inicioRevisionMs, setInicioRevisionMs] = useState(null);
  const tiempoRevision = () => (inicioRevisionMs ? `\n\nTiempo de revisión: ${formatDuracion((Date.now() - inicioRevisionMs) / 1000)}` : "");
  
  // DECISION MODAL STATES
  const [decisionModalConfig, setDecisionModalConfig] = useState({ isOpen: false, accion: null });
  const [generalComment, setGeneralComment] = useState("");

  // MODAL STATES (For viewing details)
  const [modalOpen, setModalOpen] = useState(false);
  const [modalContent, setModalContent] = useState(null);
  const [modalTitle, setModalTitle] = useState("");
  const [loadingForm, setLoadingForm] = useState(false);

  // STEP OBSERVATIONS (free text, keyed by step label)
  const [stepComments, setStepComments] = useState({});
  const [activeStepInput, setActiveStepInput] = useState(null);

  // FIELD CHECKLIST: { form2a: { paso2: { rut: "optional reason" } } }
  // During subsanación the applicant can only edit these fields.
  const [fieldIssues, setFieldIssues] = useState({});
  // A form is unlocked only when it has fields flagged as incorrect (and then always)
  const tieneCamposMarcados = (form) => Object.values(fieldIssues[form] || {}).some((campos) => Object.keys(campos).length > 0);
  const unlock2A = tieneCamposMarcados("form2a");
  const unlock2B = tieneCamposMarcados("form2b");
  const [modalForm, setModalForm] = useState(null); // 'form2a' | 'form2b'

  // RE-REVIEW: after a subsanación, the current form data and the reviewer's
  // verdict for each previously observed field
  const [formsData, setFormsData] = useState({});
  const [verificaciones, setVerificaciones] = useState({}); // { "form2a|paso2|rut": "ok" | "mal" }

  const toggleFieldIssue = (form, paso, field, motivo = "") => {
      setFieldIssues(prev => {
          const pasoIssues = { ...(prev[form]?.[paso] || {}) };
          if (field in pasoIssues) {
              delete pasoIssues[field];
          } else {
              pasoIssues[field] = motivo;
          }
          const formIssues = { ...(prev[form] || {}), [paso]: pasoIssues };
          if (Object.keys(pasoIssues).length === 0) delete formIssues[paso];
          const next = { ...prev, [form]: formIssues };
          if (Object.keys(formIssues).length === 0) delete next[form];
          return next;
      });
  };

  const setFieldIssueNote = (form, paso, field, note) => {
      setFieldIssues(prev => ({
          ...prev,
          [form]: { ...(prev[form] || {}), [paso]: { ...(prev[form]?.[paso] || {}), [field]: note } }
      }));
  };

  const issuesList = flattenCampos(fieldIssues);
  const hasObservations = issuesList.length > 0 || Object.values(stepComments).some(comment => comment.trim() !== '');

  // Fields observed in the previous subsanación round, to verify now
  const enRevision = EN_EVALUACION.includes(postulacion?.estado);
  const observacionesPrevias = enRevision ? flattenCampos(postulacion?.observaciones_campos) : [];
  const pendientesVerificar = observacionesPrevias.filter(o => !verificaciones[verificacionKey(o)]).length;
  const bloqueaAdmisible = hasObservations || pendientesVerificar > 0;

  // Only the reviewer who opened the first form (or the Inspector Jefe) continues the review
  const bloqueada = postulacion?.estado === ESTADOS.EN_REVISION && Boolean(postulacion?.revisor_en_curso_id) &&
      postulacion.revisor_en_curso_id !== adminUser?.id && !esJefe;

  const setVerificacion = (o, verdict) => {
      setVerificaciones(prev => ({ ...prev, [verificacionKey(o)]: verdict }));
      const flagged = o.field in (fieldIssues[o.form]?.[o.paso] || {});
      // "Sigue incorrecto" re-flags the field with the previous reason
      if ((verdict === 'mal') !== flagged) toggleFieldIssue(o.form, o.paso, o.field, o.value?.motivo || "");
  };

  const compileComments = () => {
      const byStep = {};
      issuesList.forEach(({ form, paso, field, value }) => {
          const label = stepLabel(form, paso);
          (byStep[label] ||= []).push(`- ${etiquetaCampo(form, paso, field)}: incorrecto${value.trim() ? ` (${value.trim()})` : ""}`);
      });

      let text = "";
      [...new Set([...Object.keys(byStep), ...Object.keys(stepComments)])].forEach(label => {
          const lines = byStep[label] || [];
          const comment = (stepComments[label] || "").trim();
          if (lines.length === 0 && !comment) return;
          text += `[${nombrePasoDeEtiqueta(label)}]:\n`;
          lines.forEach(line => { text += `${line}\n`; });
          if (comment) text += `${comment}\n`;
          text += "\n";
      });
      return text ? `Observaciones específicas:\n\n${text}` : "";
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      // Opening the postulación doesn't start the review: the "Iniciar revisión" button does
      const response = await adminAPI.getPostulacion(id);
      setPostulacion(response.data);
      const segundos = response.data.revision_segundos;
      setInicioRevisionMs(segundos == null ? null : Date.now() - segundos * 1000);
      cargarHistorial();

      // Re-review after a subsanación: load the forms to compare old vs new values
      // (only once the review started: before that the forms stay closed)
      const enRevisionActual = response.data.estado === ESTADOS.EN_REVISION;
      const observadas = enRevisionActual ? response.data.observaciones_campos || {} : {};
      const loaders = {
          form2a: () => adminAPI.getForm2ADetail(response.data.form2a_id),
          form2b: () => adminAPI.getForm2BDetail(response.data.form2b_id),
      };
      const entries = await Promise.all(
          Object.keys(observadas)
              .filter(form => loaders[form] && response.data[`${form}_id`])
              .map(async form => [form, (await loaders[form]()).data])
      );
      setFormsData(Object.fromEntries(entries));
    } catch (error) {
      console.error("Error loading postulacion:", error);
      Swal.fire("Error", "Error al cargar la postulación", "error");
    } finally {
      setLoading(false);
    }
  };

  const cargarHistorial = () =>
    adminAPI.getHistorial(id).then((r) => setHistorial(r.data || [])).catch(() => setHistorial([]));

  // "Iniciar revisión": after confirming, the review clock starts and the postulación
  // is assigned to this reviewer (blocked for the others). Only then the forms open.
  const iniciarRevision = async () => {
    const { isConfirmed } = await Swal.fire({
      title: "¿Iniciar la revisión?",
      html: `<p>Al comenzar empezará a correr un <b>cronómetro</b> que mide su tiempo de revisión de esta postulación.</p>
             <p class="mt-3">Una vez iniciado <b>no se detiene</b> hasta que tomes una decisión: admisible, no admisible o solicitar subsanación.</p>
             <p class="mt-3">¿Está seguro de que quiere revisarla ahora?</p>`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Sí, iniciar revisión",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#7e22ce",
      reverseButtons: true,
      focusCancel: true,
    });
    if (!isConfirmed) return;
    try {
      await adminAPI.evaluatePostulacion(id, { accion: ACCIONES.INICIAR_REVISION });
    } catch (error) {
      // Another reviewer started it first: the reload shows who has it
      await Swal.fire({
        title: "No se pudo iniciar la revisión",
        text: error.response?.data?.error || "Otra persona ya comenzó a revisar esta postulación.",
        icon: "warning",
      });
    }
    loadData();
  };

  // FETCH FORM DETAILS — uses adminAPI so the admin token is sent
  const handleViewForm = async (formType) => {
    if (bloqueada || postulacion.estado === ESTADOS.ENVIADA) return;
    setModalOpen(true);
    setLoadingForm(true);
    setModalForm(formType === "2A" ? "form2a" : "form2b");
    setModalTitle(formType === "2A" ? FORM_TITLES.form2a : FORM_TITLES.form2b);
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

  // --- DECLARE ADMISIBLE WITH SWEETALERT ---
  const handleAdmisible = async () => {
    if (hasObservations) {
        Swal.fire("Acción no permitida", "No puede declarar admisible una postulación con observaciones. Debe declararla no admisible o solicitar subsanación.", "warning");
        return;
    }
    if (pendientesVerificar > 0) {
        Swal.fire("Acción no permitida", "Debes verificar todas las correcciones antes de declarar la postulación admisible.", "warning");
        return;
    }

    const result = await Swal.fire({
      title: '¿Declarar admisible?',
      text: "La postulación pasará a estado Admisible: cumple los requisitos y continúa en evaluación. Esto no aprueba la subvención.",
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#10B981',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Sí, declarar admisible',
      cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed) {
        try {
            Swal.fire({ title: 'Procesando...', didOpen: () => Swal.showLoading() });
            await adminAPI.evaluatePostulacion(id, { accion: ACCIONES.DECLARAR_ADMISIBLE, comentarios: "" });
            await Swal.fire({ title: 'Admisible', text: `La postulación fue declarada admisible.${tiempoRevision()}`, icon: 'success' });
            volverAlPanel(); 
        } catch (error) {
            console.error(`Error al declarar admisible:`, error);
            Swal.fire("Error", "Hubo un error al procesar la solicitud.", "error");
        }
    }
  };

  // --- UNIFIED MODAL LOGIC ---
  const handleOpenDecisionModal = (accion) => {
      setDecisionModalConfig({ isOpen: true, accion });
  };

  // --- UNIFIED SUBMIT HANDLER ---
  const handleSubmitDecision = async () => {
      const isNoAdmisible = decisionModalConfig.accion === ACCIONES.DECLARAR_NO_ADMISIBLE;
      
      // Compile final text
      let finalComments = compileComments();
      if (generalComment.trim()) {
          finalComments += `[Comentario General]:\n${generalComment}\n\n`;
      }

      // Validation
      if (!finalComments.trim()) {
          Swal.fire("Atención", "Debes incluir alguna observación o comentario general.", "warning");
          return;
      }
      
      if (!isNoAdmisible && !unlock2A && !unlock2B) {
          Swal.fire("Atención", "Para pedir una subsanación debe marcar al menos un campo como incorrecto. Solo se desbloquean los formularios con campos marcados.", "warning");
          return;
      }

      // FINAL CONFIRMATION MODAL
      const confirmResult = await Swal.fire({
          title: isNoAdmisible ? '¿Declarar no admisible?' : '¿Enviar Solicitud de Corrección?',
          text: "¿Está seguro de que desea continuar con esta acción? Revise que los comentarios sean correctos.",
          icon: 'warning',
          showCancelButton: true,
          confirmButtonColor: isNoAdmisible ? '#d33' : '#eab308',
          cancelButtonColor: '#6b7280',
          confirmButtonText: 'Sí, estoy seguro',
          cancelButtonText: 'Cancelar'
      });

      if (!confirmResult.isConfirmed) {
          return; // User cancelled
      }

      try {
          Swal.fire({ title: 'Procesando...', didOpen: () => Swal.showLoading() });

          await adminAPI.evaluatePostulacion(id, isNoAdmisible
              ? { accion: ACCIONES.DECLARAR_NO_ADMISIBLE, comentarios: finalComments.trim() }
              : {
                  accion: ACCIONES.SOLICITAR_SUBSANACION,
                  unlock_form2a: unlock2A,
                  unlock_form2b: unlock2B,
                  observaciones: fieldIssues,
                  comentarios: finalComments.trim()
              });

          setDecisionModalConfig({ isOpen: false, accion: null });
          
          await Swal.fire({
              title: isNoAdmisible ? 'No admisible' : 'Solicitud Enviada',
              text: (isNoAdmisible
                  ? 'La postulación fue declarada no admisible. Se envía un correo al postulante con el motivo.'
                  : 'Se desbloquearon los formularios y se envía un correo al postulante con los campos a corregir y el plazo.') + tiempoRevision(),
              icon: 'success',
          });


          volverAlPanel();

      } catch (error) {
          console.error("Error procesando decision:", error);
          Swal.fire("Error", "Error al procesar la solicitud.", "error");
      }
  };

  // Each field of a step, with a one-click "Incorrecto" checkbox
  const renderStepFields = (form, paso, stepData) => {
    if (!stepData || typeof stepData !== 'object' || Array.isArray(stepData)) {
      return <Valor campo={paso} valor={stepData} />;
    }
    const stepIssues = fieldIssues[form]?.[paso] || {};
    const stepKeys = Object.keys(stepData);

    const extra = (field, lugar) => {
      const isFlagged = field in stepIssues;
      if (lugar === 'accion') {
        if (isCompanionKey(field, stepKeys)) return null;
        return (
          <label className={`flex items-center gap-1.5 text-xs font-semibold cursor-pointer select-none shrink-0 px-2 py-1 rounded border ${
            isFlagged ? 'bg-red-100 text-red-700 border-red-300' : 'bg-white text-gray-500 border-gray-200 hover:border-red-300 hover:text-red-600'
          }`}>
            <input
              type="checkbox"
              className="w-3.5 h-3.5 accent-red-600"
              checked={isFlagged}
              onChange={() => toggleFieldIssue(form, paso, field)}
            />
            Incorrecto
          </label>
        );
      }
      return isFlagged ? (
        <input
          type="text"
          className="mt-2 w-full text-sm px-3 py-1.5 border border-red-200 rounded focus:ring-2 focus:ring-red-400 focus:outline-none bg-white"
          placeholder="Motivo (opcional)"
          value={stepIssues[field]}
          onChange={(e) => setFieldIssueNote(form, paso, field, e.target.value)}
        />
      ) : null;
    };

    return <CamposPaso form={form} paso={paso} data={stepData} extra={extra} resaltar={(field) => field in stepIssues} />;
  };

  const renderFormData = (formData) => {
     if (formData.error) return <div className="text-red-600">{formData.error}</div>;
     const keys = Object.keys(formData).filter(k => k.startsWith('paso'));
     
     const handleSaveComment = (stepKey, value) => {
         setStepComments(prev => ({
             ...prev,
             [`${modalTitle} - ${stepKey}`]: value
         }));
     };

     return (
         <div className="space-y-4">
             {keys.map(key => {
                 const stepName = key.replace('_data', '').replace('paso', 'Paso ');
                 const fullStepKey = `${modalTitle} - ${stepName}`;
                 const hasComment = !!stepComments[fullStepKey] && stepComments[fullStepKey].trim() !== "";
                 const paso = key.replace('_data', '');
                 const flaggedCount = Object.keys(fieldIssues[modalForm]?.[paso] || {}).length;
                 const isInputActive = activeStepInput === fullStepKey;

                 return (
                 <div key={key} className={`border rounded p-4 relative transition-colors ${hasComment || flaggedCount > 0 ? 'border-yellow-400 bg-yellow-50/30' : 'hover:border-blue-300'}`}>
                     <div className="flex justify-between items-center mb-4 border-b pb-2">
                        <h4 className="font-bold text-blue-800 flex items-center gap-2">
                            {tituloPaso(modalForm, paso)}
                            {flaggedCount > 0 && (
                                <span className="normal-case text-xs font-semibold bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
                                    {flaggedCount} {flaggedCount === 1 ? 'campo incorrecto' : 'campos incorrectos'}
                                </span>
                            )}
                        </h4>
                        <button 
                            onClick={() => setActiveStepInput(isInputActive ? null : fullStepKey)}
                            className={`btn btn-secundario btn-chico ${hasComment || isInputActive ? "border-yellow-300 bg-yellow-50 text-yellow-800" : ""}`}
                        >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                            {hasComment ? 'Editar Observación' : 'Añadir Observación'}
                        </button>
                     </div>
                     
                     {isInputActive && (
                         <div className="mb-4 bg-yellow-50 p-3 rounded-lg border border-yellow-200 shadow-inner animate-fade-in-down">
                             <label className="block text-xs font-bold text-yellow-800 mb-1 uppercase tracking-wide">Observación para este paso:</label>
                             <textarea 
                                 className="w-full text-sm p-3 border border-yellow-300 rounded focus:ring-2 focus:ring-yellow-500 focus:outline-none bg-white"
                                 rows="3"
                                 placeholder="Escriba el problema o la corrección requerida..."
                                 value={stepComments[fullStepKey] || ""}
                                 onChange={(e) => handleSaveComment(stepName, e.target.value)}
                                 autoFocus
                             />
                             <div className="text-right mt-2">
                                <button onClick={() => setActiveStepInput(null)} className="btn btn-primario btn-chico">Listo</button>
                             </div>
                         </div>
                     )}

                     {renderStepFields(modalForm, paso, formData[key])}
                 </div>
             )})}
         </div>
     )
  };

  // "Revisar formulario F-2.A / F-2.B": explicit once the review (and its clock) started.
  // Before "Iniciar revisión" it is disabled; once decided it only shows the answers.
  const botonFormulario = (form) => {
    const nombre = form === "2A" ? "F-2.A" : "F-2.B";
    const revisando = postulacion.estado === ESTADOS.EN_REVISION;
    const deshabilitado = bloqueada || postulacion.estado === ESTADOS.ENVIADA;
    return (
      <button
        onClick={() => handleViewForm(form)}
        disabled={deshabilitado}
        title={bloqueada ? "Bloqueada: la está revisando otra persona"
          : postulacion.estado === ESTADOS.ENVIADA ? "Primero presiona «Iniciar revisión»" : undefined}
        className={`btn ${revisando && !deshabilitado ? "btn-primario" : "btn-secundario"} flex items-center gap-2`}
      >
        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
        {revisando || postulacion.estado === ESTADOS.ENVIADA ? `Revisar formulario ${nombre}` : `Ver formulario ${nombre}`}
      </button>
    );
  };

  if (loading) return <div className="p-8 text-center">Cargando datos...</div>;
  if (!postulacion) return <div className="p-8 text-center">Postulación no encontrada</div>;

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8 relative">
      {postulacion.estado === ESTADOS.EN_REVISION && inicioRevisionMs && (
        <CronometroRevision
          inicioMs={inicioRevisionMs}
          revisor={postulacion.revisor_en_curso_nombre}
          esPropio={postulacion.revisor_en_curso_id === adminUser?.id}
        />
      )}
      
      {/* Header */}
      <div className="max-w-4xl mx-auto mb-6 flex justify-between items-center">
        <button 
            onClick={() => volverAlPanel()} 
            className="btn btn-secundario flex items-center gap-2"
        >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
            Volver al Panel
        </button>
        <div className="text-right">
          <h1 className="text-2xl font-bold text-gray-900">
            {postulacion.codigo_folio ? `Revisión · Folio ${postulacion.codigo_folio}` : `Revisión #${postulacion.id}`}
          </h1>
          <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${postulacion.estado === ESTADOS.ENVIADA ? 'bg-blue-100 text-blue-800' : 'bg-gray-100'}`}>{etiquetaEstado(postulacion.estado)}</span>
        </div>
      </div>

      <div className="max-w-4xl mx-auto">
        <AvisoConcursoCerrado estado={postulacion.concurso_estado} />
      </div>

      <div className="max-w-4xl mx-auto grid grid-cols-1 gap-6">
        {/* Project Info */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 border-b pb-2 mb-4">Información General</h2>
          <div className="grid grid-cols-2 gap-4">
             <div><label className="block text-sm text-gray-500">Concurso</label><div className="font-medium">{postulacion.concurso_nombre}</div></div>
             <div><label className="block text-sm text-gray-500">Estado del concurso</label><EstadoConcursoBadge estado={postulacion.concurso_estado} /></div>
             <div><label className="block text-sm text-gray-500">Postulante</label><div className="font-medium">{postulacion.usuario_nombre}</div></div>
             <div><label className="block text-sm text-gray-500">Correo electrónico</label><div className="font-medium">{postulacion.usuario_email}</div></div>
             <div><label className="block text-sm text-gray-500">Fecha y hora de envío</label><div className="font-medium">{formatFechaHora(postulacion.fecha_envio) || "—"}</div></div>
          </div>
        </div>

        {/* START THE REVIEW */}
        {postulacion.estado === ESTADOS.ENVIADA && (
            <div className="bg-white shadow rounded-lg p-6 border-l-4 border-purple-600 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">La revisión aún no comienza</h2>
                    <p className="text-sm text-gray-600 mt-1">
                        Al iniciarla empieza a correr el cronómetro de revisión y la postulación queda asignada a ti.
                        Los formularios se habilitan desde ese momento.
                    </p>
                </div>
                <button onClick={iniciarRevision} className="btn btn-primario btn-grande shrink-0 flex items-center justify-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    Iniciar revisión
                </button>
            </div>
        )}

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
                    {botonFormulario("2A")}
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
                    {botonFormulario("2B")}
                </div>
            </div>
        </div>

        {/* CORRECTIONS TO VERIFY (re-review after a subsanación) */}
        {observacionesPrevias.length > 0 && postulacion.estado === ESTADOS.EN_REVISION && !bloqueada && (
            <div className="bg-white shadow rounded-lg p-6 border-l-4 border-yellow-400">
                <div className="flex justify-between items-center mb-1">
                    <h2 className="text-lg font-bold text-gray-900">Correcciones a verificar</h2>
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full ${pendientesVerificar > 0 ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}`}>
                        {pendientesVerificar > 0 ? `${pendientesVerificar} por verificar` : 'Todo verificado'}
                    </span>
                </div>
                <p className="text-sm text-gray-500 mb-4">
                    El postulante solo pudo editar estos campos. Compara el valor anterior con el actual y confirma cada uno.
                </p>
                <div className="space-y-3">
                    {observacionesPrevias.map(o => {
                        const key = verificacionKey(o);
                        const verdict = verificaciones[key];
                        const anterior = o.value?.valor_anterior?.[o.field];
                        const actual = formsData[o.form]?.[`${o.paso}_data`]?.[o.field];
                        const sinCambios = formsData[o.form] && JSON.stringify(anterior) === JSON.stringify(actual);
                        return (
                            <div key={key} className={`border rounded-lg p-4 transition-colors ${
                                verdict === 'ok' ? 'border-green-300 bg-green-50/40' : verdict === 'mal' ? 'border-red-300 bg-red-50/40' : 'border-gray-200'
                            }`}>
                                <div className="flex justify-between gap-3 mb-3">
                                    <div className="min-w-0 [overflow-wrap:anywhere]">
                                        <p className="text-xs font-bold text-gray-500 uppercase">{nombrePaso(o.form, o.paso)}</p>
                                        <p className="font-semibold text-gray-900">{etiquetaCampo(o.form, o.paso, o.field)}</p>
                                        {o.value?.motivo && <p className="text-xs text-red-700 mt-0.5">Observación: {o.value.motivo}</p>}
                                        {sinCambios && <p className="text-xs font-semibold text-yellow-700 mt-0.5">⚠ El postulante no modificó este campo</p>}
                                    </div>
                                    <div className="pestanas shrink-0 self-start">
                                        <button
                                            onClick={() => setVerificacion(o, 'ok')}
                                            className={`pestana ${verdict === 'ok' ? "pestana-activa" : ""}`}
                                        >
                                            ✓ Corregido
                                        </button>
                                        <button
                                            onClick={() => setVerificacion(o, 'mal')}
                                            className={`pestana ${verdict === 'mal' ? "pestana-activa" : ""}`}
                                        >
                                            ✗ Sigue incorrecto
                                        </button>
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                                    <div className="bg-gray-50 rounded p-2 border border-gray-200 min-w-0 [overflow-wrap:anywhere]">
                                        <p className="text-xs font-bold text-gray-500 mb-1">ANTES</p>
                                        <Valor campo={o.field} valor={anterior} />
                                    </div>
                                    <div className="bg-white rounded p-2 border border-blue-200 min-w-0 [overflow-wrap:anywhere]">
                                        <p className="text-xs font-bold text-blue-600 mb-1">AHORA</p>
                                        <Valor campo={o.field} valor={actual} />
                                    </div>
                                </div>
                                {verdict === 'mal' && (
                                    <input
                                        type="text"
                                        className="mt-3 w-full text-sm px-3 py-1.5 border border-red-200 rounded focus:ring-2 focus:ring-red-400 focus:outline-none bg-white"
                                        placeholder="Motivo (opcional)"
                                        value={fieldIssues[o.form]?.[o.paso]?.[o.field] ?? ""}
                                        onChange={(e) => setFieldIssueNote(o.form, o.paso, o.field, e.target.value)}
                                    />
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        )}

        {/* STATE HISTORY */}
        {historial.length > 0 && (
            <div className="bg-white shadow rounded-lg p-6 mt-4">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Historial de estados</h2>
                <ol className="relative border-l border-gray-200 ml-2">
                    {historial.map((h) => (
                        <li key={h.id} className="mb-4 ml-4">
                            <div className="absolute w-2.5 h-2.5 bg-blue-500 rounded-full -left-[5px] mt-1.5"></div>
                            <p className="text-sm font-semibold text-gray-900">
                                {h.estado_anterior_label ? `${h.estado_anterior_label} → ` : ''}{h.estado_nuevo_label}
                            </p>
                            <p className="text-xs text-gray-500">
                                {formatFechaHora(h.fecha)} · {h.usuario_nombre} · {h.origen_label}
                            </p>
                            {h.motivo && <p className="text-sm text-gray-700 mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{h.motivo}</p>}
                        </li>
                    ))}
                </ol>
            </div>
        )}

        {/* DECISION AREA */}
        <div className="bg-white shadow rounded-lg p-6 mt-4">
            <div className="flex justify-between items-start mb-4">
                <h2 className="text-lg font-bold text-gray-900">Dictamen de Evaluación</h2>
                {esJefe && ANULABLES.includes(postulacion.estado) && (
                    <button
                        onClick={async () => { if (await anularConMotivo(Swal, adminAPI, id)) volverAlPanel(); }}
                        className="btn btn-peligro btn-chico"
                        title="Solo el Inspector Jefe"
                    >
                        Anular postulación
                    </button>
                )}
            </div>
            
            {/* SCENARIO 0: ANNULLED (final, not a verdict) */}
            {postulacion.estado === ESTADOS.ANULADA ? (
                <div className="border-l-4 p-4 rounded-r bg-gray-50 border-gray-400">
                    <h3 className="text-lg font-medium text-gray-800">Postulación anulada</h3>
                    <p className="mt-2 text-sm text-gray-700">La anulación es definitiva.</p>
                    <EstadoCorreo correo={postulacion.correo_postulante} />
                    {postulacion.comentarios_admin && (
                        <div className="mt-4 p-3 bg-white rounded border border-gray-200 text-gray-900">
                            <p className="font-bold mb-1 text-xs uppercase tracking-wide">Motivo:</p>
                            <p className="whitespace-pre-wrap font-medium">{postulacion.comentarios_admin}</p>
                        </div>
                    )}
                </div>

            /* SCENARIO 1: FINALIZED (admisible / no admisible) */
            ) : RESUELTOS.includes(postulacion.estado) ? (
                <div className={`border-l-4 p-4 rounded-r ${
                    postulacion.estado === ESTADOS.NO_ADMISIBLE 
                    ? 'bg-red-50 border-red-500' 
                    : 'bg-green-50 border-green-500'
                }`}>
                    <div className="flex items-start">
                        <div className="flex-shrink-0">
                            {postulacion.estado === ESTADOS.NO_ADMISIBLE ? (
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
                                postulacion.estado === ESTADOS.NO_ADMISIBLE ? 'text-red-800' : 'text-green-800'
                            }`}>
                                {postulacion.vencida_por_plazo
                                    ? 'No admisible por plazo vencido'
                                    : `Postulación ${etiquetaEstado(postulacion.estado)}`}
                            </h3>
                            {postulacion.vencida_por_plazo && (
                                <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                                    Decisión automática del sistema · no la tomó un revisor
                                </p>
                            )}
                            <div className={`mt-2 text-sm ${
                                postulacion.estado === ESTADOS.NO_ADMISIBLE ? 'text-red-700' : 'text-green-700'
                            }`}>
                                <p>
                                    {postulacion.vencida_por_plazo
                                        ? 'El postulante no envió las correcciones dentro de los 15 días de plazo, por lo que el sistema la declaró no admisible automáticamente. Este dictamen es definitivo.'
                                        : 'Este dictamen de admisibilidad es definitivo.'}
                                    {postulacion.vencida_por_plazo || postulacion.estado === ESTADOS.NO_ADMISIBLE
                                        ? ''
                                        : ' La postulación cumple los requisitos y continúa en evaluación; esto no implica que la subvención esté aprobada.'}
                                </p>
                                <EstadoCorreo correo={postulacion.correo_postulante} />
                                {postulacion.comentarios_admin && (
                                    <div className={`mt-4 p-3 bg-white bg-opacity-60 rounded border ${postulacion.estado === ESTADOS.NO_ADMISIBLE ? 'border-red-200 text-red-900' : 'border-green-200 text-green-900'}`}>
                                        <p className="font-bold mb-1 text-xs uppercase tracking-wide">
                                            {postulacion.vencida_por_plazo ? 'Motivo (sistema):' : 'Motivo / Comentarios del revisor:'}
                                        </p>
                                        <p className="whitespace-pre-wrap font-medium">{postulacion.comentarios_admin}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

            ) : postulacion.estado === ESTADOS.REQUIERE_SUBSANACION ? (
                /* SCENARIO 2: WAITING FOR CORRECTION */
                <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r">
                    <div className="flex items-start">
                        <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className="ml-3 w-full">
                            <h3 className="text-sm font-medium text-yellow-800">Evaluación Pausada</h3>
                            <div className="mt-2 text-sm text-yellow-700">
                                <p>Esperando correcciones del usuario. No puede dictaminar hasta que se reenvíe el formulario.</p>
                                <PlazoSubsanacion
                                    fechaLimite={postulacion.fecha_limite_subsanacion}
                                    diasRestantes={postulacion.dias_restantes_subsanacion}
                                    className="mt-2"
                                />
                                <EstadoCorreo correo={postulacion.correo_postulante} />
                                {postulacion.comentarios_admin && (
                                    <div className="mt-4 p-3 bg-white bg-opacity-60 rounded border border-yellow-200 text-yellow-900">
                                        <p className="font-bold mb-1 text-xs uppercase tracking-wide">Observaciones enviadas al usuario:</p>
                                        <p className="whitespace-pre-wrap font-medium">{postulacion.comentarios_admin}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

            ) : postulacion.estado === ESTADOS.ENVIADA ? (
                /* SCENARIO 3a: NOT STARTED — the "Iniciar revisión" button starts it */
                <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded-r">
                    <h3 className="text-sm font-medium text-blue-800">La revisión aún no comienza</h3>
                    <p className="mt-2 text-sm text-blue-700">
                        Presiona «Iniciar revisión» (arriba) para comenzar. Desde ese momento corre el cronómetro de
                        revisión y la postulación queda asignada a ti: los demás revisores ya no podrán continuarla.
                    </p>
                </div>

            ) : bloqueada ? (
                /* SCENARIO 3b: ANOTHER REVIEWER HAS IT */
                <div className="bg-gray-50 border-l-4 border-gray-400 p-4 rounded-r">
                    <h3 className="text-sm font-medium text-gray-800">🔒 La está revisando {postulacion.revisor_en_curso_nombre}</h3>
                    <p className="mt-2 text-sm text-gray-700">
                        Solo esa persona o el Inspector Jefe pueden continuar esta revisión, para que nadie modifique el trabajo de otro revisor.
                    </p>
                </div>

            ) : (
                /* SCENARIO 3: ACTIVE (Show Buttons) */
                <div className="flex flex-col sm:flex-row gap-4 justify-end mt-4 border-t pt-6">
                    <button 
                        onClick={handleAdmisible}
                        disabled={bloqueaAdmisible}
                        title={hasObservations ? "No puede declarar admisible si hay observaciones" : pendientesVerificar > 0 ? "Verifique todas las correcciones antes de declarar admisible" : ""}
                        className="btn btn-exito btn-grande"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                        Declarar admisible
                    </button>
                    
                    <button 
                        onClick={() => handleOpenDecisionModal(ACCIONES.DECLARAR_NO_ADMISIBLE)} 
                        className="btn btn-peligro btn-grande flex items-center justify-center gap-2"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        Declarar no admisible
                    </button>

                    <button 
                        onClick={() => handleOpenDecisionModal(ACCIONES.SOLICITAR_SUBSANACION)} 
                        className="btn btn-primario btn-grande flex items-center justify-center gap-2"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                        Solicitar Subsanación
                    </button>
                </div>
            )}
        </div>
      </div>

      {/* --- FORM DETAILS MODAL --- */}
      {modalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 pt-16 overflow-y-auto">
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
                      <button onClick={() => setModalOpen(false)} className="btn btn-secundario">Cerrar</button>
                  </div>
              </div>
          </div>
      )}

      {/* --- UNIFIED DECISION MODAL --- */}
      {decisionModalConfig.isOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center p-4 pt-16 z-50 overflow-y-auto">
            <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full flex flex-col max-h-[90vh]">
                
                {/* Header */}
                <div className={`flex justify-between items-center p-5 border-b rounded-t-xl ${decisionModalConfig.accion === ACCIONES.DECLARAR_NO_ADMISIBLE ? 'bg-red-50' : 'bg-yellow-50'}`}>
                    <h3 className={`text-xl font-bold ${decisionModalConfig.accion === ACCIONES.DECLARAR_NO_ADMISIBLE ? 'text-red-700' : 'text-yellow-700'}`}>
                        {decisionModalConfig.accion === ACCIONES.DECLARAR_NO_ADMISIBLE ? 'Declarar no admisible' : 'Solicitar Corrección'}
                    </h3>
                    <button onClick={() => setDecisionModalConfig({ isOpen: false, accion: null })} className="text-gray-400 hover:text-gray-700 text-2xl leading-none">&times;</button>
                </div>
                
                {/* Body */}
                <div className="p-6 overflow-y-auto flex-1 space-y-6">
                    {/* Checkboxes (Only for Subsanar) */}
                    {decisionModalConfig.accion === ACCIONES.SOLICITAR_SUBSANACION && (
                        <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                            <p className="text-sm font-bold text-gray-800 mb-3 uppercase tracking-wide">Formularios a desbloquear:</p>
                            <div className="flex flex-col sm:flex-row gap-4">
                                {[["Formulario 2.A", unlock2A], ["Formulario 2.B", unlock2B]].map(([nombre, desbloquea]) => (
                                    <label
                                        key={nombre}
                                        title={desbloquea ? "Tiene campos marcados como incorrectos" : "Sin campos marcados como incorrectos: no se puede desbloquear"}
                                        className={`flex items-center space-x-2 px-3 py-2 rounded border shadow-sm cursor-not-allowed ${desbloquea ? "bg-white" : "bg-gray-100 text-gray-400"}`}
                                    >
                                        <input type="checkbox" className="w-4 h-4 text-yellow-600 rounded disabled:opacity-60" checked={desbloquea} disabled readOnly />
                                        <span className={`text-sm font-medium ${desbloquea ? "text-gray-700" : "text-gray-400"}`}>{nombre}</span>
                                    </label>
                                ))}
                            </div>
                            <p className="text-xs text-gray-600 mt-3">
                                Se desbloquean solo los formularios con campos marcados como <strong>Incorrecto</strong>, y el postulante
                                podrá corregir únicamente esos campos. Para desbloquear un formulario, marque al menos uno de sus campos.
                            </p>
                        </div>
                    )}

                    {/* Flagged Fields */}
                    {Object.keys(fieldIssues).length > 0 && (
                        <div>
                            <p className="text-sm font-bold text-gray-800 mb-3 uppercase tracking-wide">Campos marcados como incorrectos:</p>
                            <div className="space-y-4">
                                {Object.entries(fieldIssues).flatMap(([form, pasos]) => Object.entries(pasos).map(([paso, fields]) => (
                                    <div key={`${form}-${paso}`} className="border border-red-200 rounded-lg overflow-hidden">
                                        <div className="bg-red-50 px-3 py-1.5 border-b border-red-200">
                                            <span className="text-xs font-bold text-red-700 uppercase">{nombrePaso(form, paso)}</span>
                                        </div>
                                        <div className="divide-y divide-gray-100">
                                            {Object.entries(fields).map(([field, note]) => (
                                                <div key={field} className="flex items-center gap-3 px-3 py-2">
                                                    <span className="text-sm font-semibold text-gray-700 w-1/3 shrink-0">{etiquetaCampo(form, paso, field)}</span>
                                                    <input
                                                        type="text"
                                                        className="flex-1 text-sm px-2 py-1 border border-gray-200 rounded focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                                        placeholder="Motivo (opcional)"
                                                        value={note}
                                                        onChange={(e) => setFieldIssueNote(form, paso, field, e.target.value)}
                                                    />
                                                    <button
                                                        onClick={() => toggleFieldIssue(form, paso, field)}
                                                        title="Quitar marca"
                                                        className="text-gray-400 hover:text-red-600 text-xl leading-none"
                                                    >
                                                        &times;
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )))}
                            </div>
                        </div>
                    )}

                    {/* Step Comments */}
                    <div>
                        <p className="text-sm font-bold text-gray-800 mb-3 uppercase tracking-wide">Detalle de Observaciones:</p>
                        {Object.entries(stepComments).filter(([_, comment]) => comment.trim() !== "").length === 0 ? (
                            <div className="text-sm text-gray-500 italic p-4 bg-gray-50 rounded border border-dashed">
                                {Object.keys(fieldIssues).length > 0
                                    ? "No agregó observaciones escritas por paso (solo campos marcados)."
                                    : "No agregó anotaciones específicas por paso durante la revisión."}
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {Object.entries(stepComments).map(([step, comment]) => {
                                    if (!comment.trim()) return null;
                                    return (
                                        <div key={step} className="border border-gray-200 rounded-lg overflow-hidden">
                                            <div className="bg-gray-100 px-3 py-1.5 border-b border-gray-200">
                                                <span className="text-xs font-bold text-gray-700 uppercase">{step}</span>
                                            </div>
                                            <textarea
                                                className="w-full text-sm p-3 focus:outline-none focus:ring-inset focus:ring-2 focus:ring-blue-500 resize-y"
                                                rows="2"
                                                value={comment}
                                                onChange={(e) => setStepComments(prev => ({ ...prev, [step]: e.target.value }))}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* General Comment */}
                    <div>
                         <p className="text-sm font-bold text-gray-800 mb-2 uppercase tracking-wide">Comentario General / Adicional:</p>
                         <textarea 
                            className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-y shadow-sm" 
                            placeholder={decisionModalConfig.accion === ACCIONES.DECLARAR_NO_ADMISIBLE ? "Indique aquí el motivo general de la no admisibilidad..." : "Indique un comentario general, saludo o instrucción final para el vecino..."}
                            rows="3"
                            value={generalComment} 
                            onChange={(e) => setGeneralComment(e.target.value)} 
                        />
                    </div>
                </div>
                
                {/* Footer */}
                <div className="p-4 border-t bg-gray-50 flex justify-end gap-3 rounded-b-xl">
                    <button onClick={() => setDecisionModalConfig({ isOpen: false, accion: null })} className="btn btn-secundario">
                        Cancelar
                    </button>
                    <button 
                        onClick={handleSubmitDecision} 
                        className={`btn btn-grande ${decisionModalConfig.accion === ACCIONES.DECLARAR_NO_ADMISIBLE ? "btn-peligro" : "btn-primario"}`}
                    >
                        {decisionModalConfig.accion === ACCIONES.DECLARAR_NO_ADMISIBLE ? 'Declarar no admisible' : 'Enviar Solicitud'}
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default RevisarPostulacion;