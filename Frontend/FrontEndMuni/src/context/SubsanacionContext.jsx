import { createContext, useContext } from "react";

/**
 * Field-level subsanación.
 *
 * The form layouts provide the fields flagged by the reviewer for the current
 * step: { rut: { motivo: "..." } }. While `activo` is true, only those fields
 * (and their companion keys, e.g. "rut" also covers "rut_body" / "rut_dv") can
 * be edited. The backend enforces the same rule.
 */
const SubsanacionContext = createContext({ activo: false, campos: {} });

export const SubsanacionProvider = SubsanacionContext.Provider;

const findFlaggedField = (campos, name) =>
  Object.keys(campos).find((f) => name === f || name.startsWith(`${f}_`));

export const useCampoObservado = (name) => {
  const { activo, campos } = useContext(SubsanacionContext);
  if (!activo || !name) return { activo: false, bloqueado: false, observado: false, corregido: false, motivo: null };

  const flagged = findFlaggedField(campos, name);
  return {
    activo: true,
    bloqueado: !flagged,
    observado: !!flagged,
    corregido: !!flagged && !!campos[flagged]?.corregido,
    // Only the flagged field itself shows the reason, not its companion inputs
    motivo: flagged === name ? campos[flagged]?.motivo || "" : null,
  };
};
