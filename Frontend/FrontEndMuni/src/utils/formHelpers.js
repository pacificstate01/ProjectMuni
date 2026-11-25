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
 * The 9 national digits of a Chilean phone (without the +56 country code).
 * Accepts "+56 9 1234 5678", "56912345678", "912345678", "(+56)432380004"...
 */
export const phoneNationalDigits = (value) => {
  const raw = String(value ?? '').trim();
  let digits = raw.replace(/[^0-9]/g, '');
  if (raw.replace(/[\s()]/g, '').startsWith('+56') || (digits.startsWith('56') && digits.length > 9)) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 9);
};

/**
 * Format a Chilean phone number as the user types, always with the +56 prefix:
 *   mobile          +56 9 1234 5678
 *   Santiago fixed  +56 2 2345 6789
 *   regional fixed  +56 58 220 1234   (2-digit area code)
 * @param {string} value - Raw input value
 * @returns {string} Formatted phone string ('' when there are no digits)
 */
export const formatPhone = (value) => {
  const n = phoneNationalDigits(value);
  if (!n) return '';
  const groups = (n[0] === '9' || n[0] === '2')
    ? [n.slice(0, 1), n.slice(1, 5), n.slice(5, 9)]
    : [n.slice(0, 2), n.slice(2, 5), n.slice(5, 9)];
  return ['+56', ...groups.filter(Boolean)].join(' ');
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

/**
 * Validate a Chilean phone: +56 followed by 9 digits (mobile starts with 9,
 * landlines with their area code 2-7).
 * @param {string} phone
 * @returns {boolean}
 */
export const isValidPhone = (phone) => {
  return /^[2-79]\d{8}$/.test(phoneNationalDigits(phone));
};

export const PHONE_ERROR = "Ingrese un teléfono chileno válido: +56 9 1234 5678 (celular) o +56 58 220 1234 (fijo)";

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
