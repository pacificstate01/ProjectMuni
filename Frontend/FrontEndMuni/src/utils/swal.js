import SwalBase from "sweetalert2";

/**
 * SweetAlert with its buttons in Spanish: by default they say "OK" and
 * "Cancel". Import Swal from here instead of from "sweetalert2".
 */
const Swal = SwalBase.mixin({
  confirmButtonText: "Aceptar",
  cancelButtonText: "Cancelar",
  denyButtonText: "No",
  closeButtonAriaLabel: "Cerrar",
});

/**
 * Replaces the browser's alert(), whose title and button follow the browser's
 * language ("localhost says", "OK").
 */
export const avisar = (texto, titulo = "Atención") =>
  Swal.fire({ icon: "warning", title: titulo, text: texto });

/**
 * For data placed inside the `html` option: a name like "Deporte & <Juventud>"
 * must show as typed, never become markup.
 */
const ENTIDADES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escaparHtml = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ENTIDADES[c]);

export default Swal;

/**
 * The reason the server gave for refusing a request: its "message", "error" or
 * "detail", or the first field error of a DRF validation ({"fecha_cierre":
 * ["..."]}); `porDefecto` when there is none (e.g. no connection).
 */
export const mensajeDelServidor = (err, porDefecto) => {
  const data = err?.response?.data;
  if (!data || typeof data !== "object") return porDefecto;
  const directo = data.message || data.error || data.detail;
  if (directo) return Array.isArray(directo) ? directo[0] : String(directo);
  const primero = Object.values(data)[0];
  return (Array.isArray(primero) ? primero[0] : typeof primero === "string" ? primero : null) || porDefecto;
};
