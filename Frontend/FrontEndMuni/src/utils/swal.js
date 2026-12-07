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
