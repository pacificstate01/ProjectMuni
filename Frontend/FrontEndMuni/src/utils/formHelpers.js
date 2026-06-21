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
 * Format a Chilean phone number as the user types: +56 9 1234 5678
 * Auto-prepends +56 if the user starts typing 9.
 * @param {string} value - Raw input value
 * @returns {string} Formatted phone string
 */
export const formatPhone = (value) => {
  let numbers = value.replace(/[^0-9]/g, '');

  // Auto-prepend 56 if user starts typing 9 (standard mobile prefix)
  if (numbers.length === 1 && numbers[0] === '9') {
    numbers = '569';
  }

  if (numbers.length > 11) numbers = numbers.slice(0, 11);
  if (numbers.length === 0) return '';

  if (numbers.length <= 2) {
    return '+' + numbers;
  } else if (numbers.length <= 3) {
    return '+' + numbers.slice(0, 2) + ' ' + numbers.slice(2);
  } else if (numbers.length <= 7) {
    return '+' + numbers.slice(0, 2) + ' ' + numbers.slice(2, 3) + ' ' + numbers.slice(3);
  } else {
    return '+' + numbers.slice(0, 2) + ' ' + numbers.slice(2, 3) + ' ' + numbers.slice(3, 7) + ' ' + numbers.slice(7);
  }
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
 * Validate a phone number (at least 9 digits, optional + prefix).
 * @param {string} phone
 * @returns {boolean}
 */
export const isValidPhone = (phone) => {
  return /^\+?[\d\s-]{9,}$/.test(phone);
};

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
