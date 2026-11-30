// Decision colors in this order (validated for color blindness: green and red are never adjacent)
export const COLOR_DECISION = {
  admisibles: "#059669",
  subsanaciones: "#8B5CF6",
  no_admisibles: "#E11D48",
};
export const COLOR_TIEMPO = "#0284C7";

export const porcentaje = (v) =>
  v === null || v === undefined ? "—" : `${v.toLocaleString("es-CL", { maximumFractionDigits: 1 })} %`;

// "1 subsanación pedida" / "2 subsanaciones pedidas"
export const cantidad = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

// Hours as a readable duration: "45 min", "5,5 h", "2,3 días"
export const duracion = (horas) => {
  if (horas === null || horas === undefined) return "—";
  if (horas < 1) return `${Math.round(horas * 60)} min`;
  if (horas < 48) return `${horas.toLocaleString("es-CL", { maximumFractionDigits: 1 })} h`;
  return `${(horas / 24).toLocaleString("es-CL", { maximumFractionDigits: 1 })} días`;
};
