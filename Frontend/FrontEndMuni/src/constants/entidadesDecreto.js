/**
 * Bodies that grant (or register) the legal personality of the non-profit
 * organizations that apply to municipal subsidies (F-2.A, paso 1, "2.1").
 * The backend keeps the same list in subvencion/reglas.py (ENTIDADES_DECRETO);
 * change both together.
 *
 * `valor` is what the form stores (the first three keep the values saved
 * before, so existing forms stay valid).
 */
export const ENTIDADES_DECRETO = [
  { valor: "Municipalidad", nombre: "Municipalidad (Secretaría Municipal) — juntas de vecinos y organizaciones comunitarias, Ley 19.418" },
  { valor: "Registro Civil", nombre: "Servicio de Registro Civil e Identificación — asociaciones y fundaciones, Ley 20.500" },
  { valor: "Ministerio de Justicia", nombre: "Ministerio de Justicia y Derechos Humanos — corporaciones y fundaciones por decreto (antes de 2011)" },
  { valor: "IND", nombre: "Instituto Nacional de Deportes (IND) — organizaciones deportivas, Ley 19.712" },
  { valor: "Conadi", nombre: "Corporación Nacional de Desarrollo Indígena (CONADI) — comunidades y asociaciones indígenas, Ley 19.253" },
  { valor: "Ministerio de Economía", nombre: "Ministerio de Economía — asociaciones gremiales, D.L. 2.757" },
  { valor: "Dirección del Trabajo", nombre: "Dirección del Trabajo — sindicatos, Código del Trabajo" },
];

// Value saved before the list was closed: still shown, no longer selectable
export const ENTIDADES_ANTIGUAS = { Otro: "Otro" };

export const esEntidadValida = (valor) => ENTIDADES_DECRETO.some((e) => e.valor === valor);
