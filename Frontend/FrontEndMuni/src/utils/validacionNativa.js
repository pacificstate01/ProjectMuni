/**
 * The browser writes the messages of `required`, `type="email"`, `minLength`...
 * in its own language ("Please fill out this field." on an English Chrome).
 * This replaces them with Spanish messages for every form in the app.
 */

const mensaje = (campo) => {
  const v = campo.validity;
  if (v.valueMissing) {
    if (campo.type === "checkbox") return "Debe marcar esta casilla para continuar.";
    if (campo.type === "radio") return "Seleccione una de las opciones.";
    if (campo.type === "file") return "Seleccione un archivo.";
    if (campo.tagName === "SELECT") return "Seleccione una opción de la lista.";
    return "Complete este campo.";
  }
  if (v.typeMismatch) {
    if (campo.type === "email") return "Ingrese un correo electrónico válido (ejemplo: nombre@dominio.cl).";
    if (campo.type === "url") return "Ingrese una dirección web válida (ejemplo: https://www.sitio.cl).";
    return "El valor ingresado no tiene un formato válido.";
  }
  if (v.tooShort) return `Ingrese al menos ${campo.minLength} caracteres (lleva ${campo.value.length}).`;
  if (v.tooLong) return `Ingrese como máximo ${campo.maxLength} caracteres.`;
  if (v.patternMismatch) return campo.title || "El valor ingresado no tiene el formato solicitado.";
  if (v.rangeUnderflow) return `El valor debe ser mayor o igual a ${campo.min}.`;
  if (v.rangeOverflow) return `El valor debe ser menor o igual a ${campo.max}.`;
  if (v.stepMismatch) return "Ingrese un valor válido.";
  if (v.badInput) return "Ingrese un valor válido.";
  return "";
};

let instalado = false;

export const instalarValidacionEnEspanol = () => {
  if (instalado || typeof document === "undefined") return;
  instalado = true;

  // "invalid" doesn't bubble: listen in the capture phase
  document.addEventListener(
    "invalid",
    (e) => {
      const campo = e.target;
      if (!campo?.setCustomValidity) return;
      // Fields that set their own message (components/forms/CampoFecha.jsx)
      if (campo.dataset?.validacionPropia !== undefined && campo.validity.customError) return;
      campo.setCustomValidity("");
      if (!campo.validity.valid) campo.setCustomValidity(mensaje(campo));
    },
    true,
  );

  // A custom message keeps the field invalid until it is cleared
  const limpiar = (e) => e.target?.setCustomValidity?.("");
  document.addEventListener("input", limpiar, true);
  document.addEventListener("change", limpiar, true);
};
