/**
 * Banks the F-2.A accepts for the institution's account: the banks supervised
 * by the CMF (Comisión para el Mercado Financiero), as listed on
 * https://www.cmfchile.cl/portal/principal/623/w4-article-47003.html
 * (checked on 2026-11-29). The backend keeps the same list in
 * subvencion/reglas.py (BANCOS_CMF); change both together.
 *
 * The codes are what the form stores. The old ones are kept so that forms
 * saved before keep their value.
 */
export const BANCOS = [
  { codigo: "BE", nombre: "BancoEstado (Banco del Estado de Chile)" },
  { codigo: "BC", nombre: "Banco de Chile" },
  { codigo: "BCI", nombre: "Banco de Crédito e Inversiones (BCI)" },
  { codigo: "BICE", nombre: "Banco BICE" },
  { codigo: "BTG", nombre: "Banco BTG Pactual Chile" },
  { codigo: "CO", nombre: "Banco Consorcio" },
  { codigo: "BF", nombre: "Banco Falabella" },
  { codigo: "BI", nombre: "Banco Internacional" },
  { codigo: "IT", nombre: "Banco Itaú Chile" },
  { codigo: "BR", nombre: "Banco Ripley" },
  { codigo: "SA", nombre: "Banco Santander-Chile" },
  { codigo: "BOC", nombre: "Bank of China, Agencia en Chile" },
  { codigo: "CCB", nombre: "China Construction Bank, Agencia en Chile" },
  { codigo: "HSBC", nombre: "HSBC Bank (Chile)" },
  { codigo: "JPM", nombre: "JP Morgan Chase Bank, N.A." },
  { codigo: "SB", nombre: "Scotiabank Chile" },
  { codigo: "TA", nombre: "Tanner Banco Digital" },
  { codigo: "TP", nombre: "Tenpo Bank Chile" },
];

// Values saved before the list was limited to the CMF banks: still shown, no longer selectable
export const BANCOS_ANTIGUOS = {
  SE: "Banco Security (fusionado con Banco BICE)",
  CP: "Coopeuch (no es un banco)",
  OT: "Otro",
};

export const esBancoValido = (codigo) => BANCOS.some((b) => b.codigo === codigo);
