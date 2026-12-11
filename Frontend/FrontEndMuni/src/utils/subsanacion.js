/**
 * Field-level subsanación: which fields the applicant can still change.
 *
 * `campos` are the fields the reviewer flagged in one step ({ rut: { motivo } }).
 * A flagged field also covers its companion keys: "rut" covers "rut_body" and
 * "rut_dv". The backend applies the same rule (subvencion/subsanacion.py).
 */

/** The flagged field that covers `name` in one step's `campos`, or undefined. */
export const campoObservadoDe = (campos, name) =>
  Object.keys(campos || {}).find((f) => name === f || name.startsWith(`${f}_`));

/**
 * With `camposObservados` = { paso1: { rut: {...} } } (field-level subsanación),
 * true for a field the reviewer did not flag: the applicant can't change it, so a
 * check must not block on it. Always false when `camposObservados` is null.
 */
export const campoBloqueado = (camposObservados, paso, name) =>
  Boolean(camposObservados) && !campoObservadoDe(camposObservados[paso], name);
