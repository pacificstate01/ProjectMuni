import { createContext, useContext } from "react";
import { campoObservadoDe } from "../utils/subsanacion";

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

/**
 * (name) => true for a field of this step the applicant can't change (under
 * field-level subsanación, one the reviewer did not flag). Checks skip those:
 * a value sent before a rule existed can't be fixed in a locked field.
 */
export const useCampoBloqueado = () => {
  const { activo, campos } = useContext(SubsanacionContext);
  return (name) => Boolean(activo) && !campoObservadoDe(campos, name);
};

export const useCampoObservado = (name) => {
  const { activo, campos } = useContext(SubsanacionContext);
  if (!activo || !name) return { activo: false, bloqueado: false, observado: false, corregido: false, motivo: null };

  const flagged = campoObservadoDe(campos, name);
  return {
    activo: true,
    bloqueado: !flagged,
    observado: !!flagged,
    corregido: !!flagged && !!campos[flagged]?.corregido,
    // Only the flagged field itself shows the reason, not its companion inputs
    motivo: flagged === name ? campos[flagged]?.motivo || "" : null,
  };
};
