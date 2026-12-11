/**
 * Section VI of the F-2.A: the documents the organization attaches, in the
 * order and with the wording of the official form. `n` is the key it is stored
 * under (doc1, doc14...), which isn't the number shown: the list was reordered
 * and shortened over time and the keys were kept so saved forms still load.
 *
 * Same rules as the server (Backend/subvencion/reglas.py):
 * - always required: 1, 2, 3, 4 (doc14), 5 (doc4), 8 (doc7) and 9 (doc8);
 * - 6 (doc5, rendiciones) only when step 5 says the organization took part in
 *   earlier programs;
 * - optional: 7 (doc6, constancia de publicación; it also only applies to an
 *   organization that took part) and 10 (doc13, antecedentes varios).
 * The statutes (9, doc8) are asked of every organization on purpose, also of those
 * the official form exempts (Ley 19.418, or statutes already filed before): kept simple.
 */
export const DOCUMENTOS_PASO6 = [
  { n: 1, texto: "1. Fotocopia del RUT de la organización postulante." },
  { n: 2, texto: "2. Fotocopia de la cédula de identidad del representante legal." },
  { n: 3, texto: "3. Documento que acredite el domicilio de la organización postulante." },
  {
    n: 14,
    texto: "4. Certificado de vigencia de la personalidad jurídica y de la directiva.",
    nota: "Es el certificado cuyo folio y fecha indicó en el paso 1 (con un máximo de 6 meses de antigüedad).",
  },
  {
    n: 4,
    texto: "5. Certificado de inscripción en el Registro de Personas Jurídicas Receptoras de Fondos Públicos (Ley N° 19.862).",
    nota: "Se obtiene en www.registros19862.cl.",
  },
  {
    n: 5,
    soloSiParticipo: true,
    texto: "6. Documento que acredite haber presentado las rendiciones de cuenta, o que estas se encuentran aprobadas, " +
      "de los proyectos financiados con subvención, presupuesto participativo, FONDEVE u otro aporte municipal.",
  },
  {
    n: 6,
    soloSiParticipo: true,
    opcional: true,
    texto: "7. Constancia de publicación en un sitio electrónico de la rendición de los fondos públicos o municipales recibidos.",
  },
  {
    n: 7,
    texto: "8. Copia de instrumento bancario o financiero a nombre de la organización (libreta de ahorro, cuenta corriente " +
      "o cuenta vista) que muestre el tipo y el número de la cuenta y el nombre del banco.",
    nota: "Corresponde a la cuenta que indicó en el punto 7 del paso 1.",
  },
  { n: 8, texto: "9. Copia de los estatutos de la organización y de sus modificaciones, si las hubiere." },
  { n: 13, opcional: true, texto: "10. Antecedentes varios que la organización estime pertinentes." },
];

/** Documents required always (doc5 is added when the organization took part before). */
const SIEMPRE = [1, 2, 3, 4, 7, 8, 14];
// Required from this version on: a subsanación that keeps them locked doesn't ask for them
const NUEVOS = [5, 7];

/**
 * The documents (their `n`) that must be attached, given step 5's answer.
 * `bloqueado("docN")` says whether a field is locked in a subsanación; the
 * documents required only from this version on are skipped when it is.
 */
export const documentosObligatorios = (haParticipado, bloqueado = () => false) =>
  [...SIEMPRE, ...(haParticipado === false ? [] : [5])]
    .filter((n) => !NUEVOS.includes(n) || !bloqueado(`doc${n}`))
    .sort((a, b) => a - b);
