/**
 * Read-only view of the answers of an F-2.A / F-2.B form, with the same names
 * the applicant saw when filling it (not the JSON keys). Used by the applicant's
 * "Ver detalles" page and by the reviewer's form modal, so both read the same.
 */
import React from "react";
import { BANCOS, BANCOS_ANTIGUOS } from "../constants/bancos";
import { formatTelefono } from "../utils/formHelpers";
import { DOCUMENTOS_2A, etiquetaCampo, campoOculto, camposVisibles, ordenarColumnas } from "../constants/camposFormularios";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

// --- Values ---
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre",
  "octubre", "noviembre", "diciembre"];
const CAMPOS_MONTO = new Set(["monto_total", "amount", "precioUnitario", "valorTotal", ...MESES]);
const CRITERIOS = { originalidad: "Originalidad e innovación", inclusion: "Inclusión", genero: "Enfoque de género",
  ambiental: "Impacto ambiental" };

const vacio = (v) => v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

const formatMonto = (v) => {
  const digitos = String(v).replace(/\D/g, "");
  return digitos ? `$${Number(digitos).toLocaleString("es-CL")}` : String(v);
};

const formatTexto = (campo, v) => {
  if (typeof v === "boolean") return v ? "Sí" : "No";
  const s = String(v);
  if (CAMPOS_MONTO.has(campo)) return formatMonto(s);
  if (campo === "telefono") return formatTelefono(s);
  if (campo === "banco") return BANCOS.find((b) => b.codigo === s)?.nombre || BANCOS_ANTIGUOS[s] || s;
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  m = /^(\d{4})-(\d{2})$/.exec(s);
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return `${MESES[Number(m[2]) - 1]} ${m[1]}`;
  return s;
};

const esArchivo = (v) => typeof v === "string"
  && (v.startsWith("http") || v.startsWith("/media") || v.startsWith("/uploads") || v.startsWith("uploads/"))
  && /\.(pdf|jpe?g|png|docx?|xlsx?|zip)$/i.test(v.split("?")[0]);

const urlArchivo = (v) => {
  if (v.startsWith("http")) return v;
  const base = API_BASE_URL.replace(/\/$/, "");
  if (v.startsWith("/media")) return `${base}${v}`;
  return `${base}/media/${v.replace(/^\//, "")}`;
};

const EnlaceArchivo = ({ url }) => {
  const extension = (url.split("?")[0].split(".").pop() || "").toUpperCase();
  return (
    <a href={urlArchivo(url)} target="_blank" rel="noopener noreferrer"
      className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-700 rounded border border-blue-200 hover:bg-blue-100 text-sm font-medium">
      <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
      Ver documento{extension ? ` (${extension})` : ""}
    </a>
  );
};

const NoIndicado = () => <span className="text-gray-400 italic">No indicado</span>;

// Short values that must not wrap (a year or a date split in two lines is unreadable)
const ANGOSTAS = new Set(["telefono", "year", "cantidad", "nivelExito", "amount", "delivery_date", "submission_date",
  "precioUnitario", "valorTotal"]);

// List of rows (directiva, actividades, presupuesto...) as a small table
const Tabla = ({ filas }) => {
  const columnas = ordenarColumnas([...new Set(filas.flatMap((f) => Object.keys(f)))].filter((c) => !campoOculto(c, true)));
  return (
    <div className="overflow-x-auto rounded border border-gray-200">
      <table className="min-w-full text-sm [overflow-wrap:break-word]">
        <thead className="bg-gray-50">
          <tr>{columnas.map((c) => <th key={c} className={`px-3 py-2 text-left font-semibold text-gray-600 align-bottom ${c === "year" ? "whitespace-nowrap" : ""}`}>{etiquetaCampo(null, null, c)}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {filas.map((f, i) => (
            <tr key={i}>
              {columnas.map((c) => (
                <td key={c} className={`px-3 py-2 align-top text-gray-900 ${ANGOSTAS.has(c) ? "whitespace-nowrap" : ""}`}>
                  {vacio(f[c]) ? <span className="text-gray-400">—</span> : <Valor campo={c} valor={f[c]} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const Presupuesto = ({ categorias }) => {
  const conItems = categorias
    .map((c) => ({ ...c, items: (c.items || []).filter((it) => !vacio(it.detalle) || !vacio(it.valorTotal)) }))
    .filter((c) => c.items.length > 0);
  if (conItems.length === 0) return <NoIndicado />;
  const total = conItems.flatMap((c) => c.items)
    .reduce((s, it) => s + (Number(String(it.valorTotal ?? "").replace(/\D/g, "")) || 0), 0);
  return (
    <div className="space-y-3">
      {conItems.map((c, i) => (
        <div key={i}>
          <p className="text-sm font-semibold text-gray-700 mb-1">{c.categoria}</p>
          <Tabla filas={c.items} />
        </div>
      ))}
      <p className="text-sm font-semibold text-gray-900 text-right">Total del presupuesto: {formatMonto(total)}</p>
    </div>
  );
};

// Quotations are saved per budget category index: show the category's name
const Cotizaciones = ({ cotizaciones, presupuesto }) => {
  const grupos = Object.entries(cotizaciones || {}).filter(([, archivos]) => !vacio(archivos));
  if (grupos.length === 0) return <NoIndicado />;
  return (
    <div className="space-y-2">
      {grupos.map(([indice, archivos]) => (
        <div key={indice} className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-gray-700">{presupuesto?.[indice]?.categoria || `Categoría ${Number(indice) + 1}`}:</span>
          {[].concat(archivos).filter(esArchivo).map((a, j) => <EnlaceArchivo key={j} url={a} />)}
        </div>
      ))}
    </div>
  );
};

// Group of named values (programa de caja, plan de difusión, justificación...)
const Grupo = ({ valores }) => {
  const visibles = camposVisibles(valores).filter(([, v]) => !vacio(v));
  const claves = ordenarColumnas(visibles.map(([k]) => k));
  visibles.sort(([a], [b]) => claves.indexOf(a) - claves.indexOf(b));
  if (visibles.length === 0) return <NoIndicado />;
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-[max-content_1fr] gap-x-4 gap-y-1 rounded border border-gray-200 bg-gray-50 px-3 py-2 text-sm">
      {visibles.map(([k, v]) => (
        <React.Fragment key={k}>
          <dt className="text-gray-600">{DOCUMENTOS_2A[k] || etiquetaCampo(null, null, k)}</dt>
          <dd className="text-gray-900 [overflow-wrap:anywhere]"><Valor campo={k} valor={v} /></dd>
        </React.Fragment>
      ))}
    </dl>
  );
};

export const Valor = ({ campo, valor, datosPaso }) => {
  if (vacio(valor)) return <NoIndicado />;
  if (campo === "presupuesto" && Array.isArray(valor)) return <Presupuesto categorias={valor} />;
  if (campo === "cotizaciones") return <Cotizaciones cotizaciones={valor} presupuesto={datosPaso?.presupuesto} />;
  if (campo === "programa_caja" && typeof valor === "object") {
    // In calendar order, only the months with an amount
    return <Grupo valores={Object.fromEntries(MESES.filter((m) => !vacio(valor[m])).map((m) => [m, valor[m]]))} />;
  }
  if (Array.isArray(valor)) {
    const objetos = valor.filter((v) => v && typeof v === "object");
    if (objetos.length > 0) return <Tabla filas={objetos} />;
    const textos = valor.filter((v) => !vacio(v));
    if (textos.every(esArchivo)) return <div className="flex flex-wrap gap-2">{textos.map((a, i) => <EnlaceArchivo key={i} url={a} />)}</div>;
    return (
      <ul className="list-disc pl-5 space-y-0.5">
        {textos.map((v, i) => <li key={i}>{campo === "criteriosSeleccionados" ? CRITERIOS[v] || v : formatTexto(campo, v)}</li>)}
      </ul>
    );
  }
  if (typeof valor === "object") return <Grupo valores={valor} />;
  if (esArchivo(valor)) return <EnlaceArchivo url={valor} />;
  const texto = formatTexto(campo, valor);
  // Keeps the line breaks of long answers; short values follow their container
  return <span className={texto.includes("\n") ? "whitespace-pre-wrap" : undefined}>{texto}</span>;
};

// Long answers, lists and tables go under their label, across the whole width
const esValorAncho = (valor) =>
  (valor && typeof valor === "object") || (typeof valor === "string" && valor.length > 60 && !esArchivo(valor));

/**
 * One step's answers. `extra(campo)` adds content to a row (the reviewer's
 * "Incorrecto" checkbox) and `resaltar(campo)` marks it.
 */
export const CamposPaso = ({ form, paso, data, extra, resaltar }) => {
  const filas = camposVisibles(data, form, paso);
  if (filas.length === 0) return <p className="text-sm text-gray-400 italic">Sin respuestas en este paso.</p>;
  return (
    <div className="divide-y divide-gray-100">
      {filas.map(([campo, valor]) => {
        const ancho = esValorAncho(valor);
        const marcado = resaltar?.(campo);
        return (
          <div key={campo} className={`py-2.5 ${marcado ? "bg-red-50 -mx-2 px-2 rounded" : ""}`}>
            <div className="flex items-start gap-3">
              <div className={`flex-1 min-w-0 text-sm ${ancho ? "" : "sm:grid sm:grid-cols-[16rem_1fr] sm:gap-x-4"}`}>
                <div className={`font-medium ${marcado ? "text-red-700" : "text-gray-600"} ${ancho ? "mb-1" : ""}`}>
                  {etiquetaCampo(form, paso, campo)}
                </div>
                <div className="text-gray-900 [overflow-wrap:anywhere]">
                  <Valor campo={campo} valor={valor} datosPaso={data} />
                </div>
              </div>
              {extra?.(campo, "accion")}
            </div>
            {extra?.(campo, "debajo")}
          </div>
        );
      })}
    </div>
  );
};
