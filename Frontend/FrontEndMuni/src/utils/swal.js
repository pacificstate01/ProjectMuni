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

export default Swal;
