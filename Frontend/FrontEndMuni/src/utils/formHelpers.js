/**
 * Shared form utility functions.
 * Centralizes formatting and validation logic that was duplicated across
 * Formulario2A1, Formulario2A2, Formulario2B1, etc.
 */

/**
 * Sanitize text input to prevent XSS — allows letters (including accented),
 * numbers, and common punctuation.
 */
export const sanitizeText = (value) => {
  return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.,;:()\-_@#/°]/g, '');
};

/**
 * Format a Chilean RUT as the user types: 12.345.678-9
 * @param {string} value - Raw input value
 * @returns {string} Formatted RUT string
 */
export const formatRut = (value) => {
  let clean = value.replace(/[^0-9kK]/g, '').toUpperCase();
  if (clean.length > 9) clean = clean.slice(0, 9);
  if (clean.length <= 1) return clean;

  const verifier = clean.slice(-1);
  const body = clean.slice(0, -1);

  let formatted = '';
  const reversed = body.split('').reverse();
  reversed.forEach((char, i) => {
    if (i > 0 && i % 3 === 0) formatted = '.' + formatted;
    formatted = char + formatted;
  });

  return `${formatted}-${verifier}`;
};

/**
 * The 8 digits after "+56 9" of a Chilean mobile, which is what is stored.
 * Accepts what the applicant types or pastes: "12345678", "1234 5678",
 * "912345678", "+56 9 1234 5678"... Returns at most 8 digits.
 */
export const celular = (value) => {
  let d = String(value ?? '').replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('569')) d = d.slice(3);
  else if (d.length === 9 && d.startsWith('9')) d = d.slice(1);
  return d.slice(0, 8);
};

/** "12345678" -> "1234 5678" (what the field shows after its fixed "+56 9") */
export const agruparCelular = (digitos) => (digitos.length > 4 ? `${digitos.slice(0, 4)} ${digitos.slice(4)}` : digitos);

/**
 * A stored phone as people read it: "+56 9 1234 5678". Values that aren't a
 * mobile (old landlines) are shown as they were saved.
 */
export const formatTelefono = (value) =>
  isValidPhone(value) ? `+56 9 ${agruparCelular(celular(value))}` : String(value ?? '');

/** A valid mobile: its 8 digits after +56 9 (also accepts the old "+56 9 1234 5678") */
export const isValidPhone = (phone) => {
  const d = String(phone ?? '').replace(/\D/g, '');
  return /^\d{8}$/.test(d) || /^9\d{8}$/.test(d) || /^569\d{8}$/.test(d);
};

/**
 * Validate an email address (basic check).
 * @param {string} email
 * @returns {boolean}
 */
export const isValidEmail = (email) => {
  return /\S+@\S+\.\S+/.test(email);
};

/**
 * Validate a Chilean RUT format (12.345.678-9 or 1.234.567-K).
 * @param {string} rut
 * @returns {boolean}
 */
export const isValidRut = (rut) => {
  return /^\d{1,2}\.\d{3}\.\d{3}-[0-9kK]$/.test(rut);
};

export const PHONE_ERROR = "Ingrese un celular válido: los 8 dígitos después de +56 9";

/**
 * Calculate the Chilean RUT verification digit using the módulo 11 algorithm.
 * @param {string} rutBody - The RUT body (only numbers, no dots or dash)
 * @returns {string} The verification digit ('0'–'9' or 'K')
 */
export const calculateRutVerificationDigit = (rutBody) => {
  const cleanBody = rutBody.replace(/\D/g, '');
  if (!cleanBody || cleanBody.length === 0) return '';
  
  let sum = 0;
  let multiplier = 2;
  
  // Iterate from right to left
  for (let i = cleanBody.length - 1; i >= 0; i--) {
    sum += parseInt(cleanBody[i]) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }
  
  const remainder = 11 - (sum % 11);
  
  if (remainder === 11) return '0';
  if (remainder === 10) return 'K';
  return String(remainder);
};

// Uploads: same formats the backend accepts (subvencion/views.py).
// `accept` only filters the file picker ("All files" skips it), so the choice is checked too.
export const FORMATOS_ARCHIVO = ".pdf,.jpg,.jpeg,.png";

export const errorFormatoArchivo = (file) =>
  /\.(pdf|jpe?g|png)$/i.test(file.name)
    ? null
    : `El archivo "${file.name}" no está permitido. Solo se aceptan PDF, JPG o PNG.`;

// Same password requirements shown when creating an account (routes/register.jsx)
export const REQUISITOS_PASSWORD = [
  { texto: "Al menos 8 caracteres", cumple: (p) => p.length >= 8 },
  { texto: "Al menos una letra minúscula", cumple: (p) => /[a-z]/.test(p) },
  { texto: "Al menos una letra mayúscula", cumple: (p) => /[A-Z]/.test(p) },
  { texto: "Al menos un número", cumple: (p) => /\d/.test(p) },
  { texto: "Al menos un carácter especial (@$!%*?&)", cumple: (p) => /[@$!%*?&]/.test(p) },
];

// --- Allowed characters per kind of field (applied while typing) ---
/** Names, surnames, cargos, comunas: letters, spaces, apostrophe, hyphen and period ("Pdte."). */
export const soloLetras = (value) => String(value ?? "").replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'.-]/g, "");

/** Whole numbers: digits only. */
export const soloNumeros = (value) => String(value ?? "").replace(/\D/g, "");

/** Document numbers (decreto, certificado): letters, digits, spaces, "N°" and - / . */
export const soloCodigo = (value) => String(value ?? "").replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9°º\s/.-]/g, "");

/** Bank account number: digits and hyphens. */
export const soloCuenta = (value) => String(value ?? "").replace(/[^0-9-]/g, "");

/** Passport: letters and digits, upper case. */
export const soloPasaporte = (value) => String(value ?? "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();

/** Emails and web addresses: no spaces. */
export const sinEspacios = (value) => String(value ?? "").replace(/\s/g, "");

// --- Dates shown on screen, always in Chilean format whatever the browser's language ---
const aFecha = (value) => {
  if (!value) return null;
  // "AAAA-MM-DD" alone is a calendar day: read it as local, not UTC (it would show the day before)
  const soloDia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const fecha = soloDia ? new Date(+soloDia[1], +soloDia[2] - 1, +soloDia[3]) : new Date(value);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
};

/** dd-mm-aaaa, or "" when there is no date. */
export const formatFecha = (value) => {
  const fecha = aFecha(value);
  if (!fecha) return "";
  return `${String(fecha.getDate()).padStart(2, "0")}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${fecha.getFullYear()}`;
};

/** dd-mm-aaaa HH:MM (24 h, local time), or "" when there is no date. */
export const formatFechaHora = (value) => {
  const fecha = aFecha(value);
  if (!fecha) return "";
  return `${formatFecha(value)} ${String(fecha.getHours()).padStart(2, "0")}:${String(fecha.getMinutes()).padStart(2, "0")}`;
};

/** HH:MM (24 h, local time), or "". */
export const formatHora = (value) => formatFechaHora(value).slice(11);

/** A local date as "AAAA-MM-DD" (toISOString() uses UTC: after 21:00 in Chile it gives tomorrow). */
export const isoLocal = (fecha = new Date()) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;

/** Concurso dates: it opens at 00:00:00 of the chosen day and closes at 23:59:59, in local time. */
export const inicioDelDia = (iso) => new Date(`${iso}T00:00:00`).toISOString();
export const finDelDia = (iso) => new Date(`${iso}T23:59:59`).toISOString();

/**
 * Seconds as a clock: 75 -> "00:01:15"; 90061 -> "25:01:01" (hours keep growing).
 * @param {number} segundos
 * @returns {string}
 */
export const formatDuracion = (segundos) => {
  const s = Math.max(0, Math.floor(segundos || 0));
  const dos = (n) => String(n).padStart(2, '0');
  return `${dos(Math.floor(s / 3600))}:${dos(Math.floor((s % 3600) / 60))}:${dos(s % 60)}`;
};
