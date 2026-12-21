const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value) {
  const clean = String(value ?? '').trim();
  return clean.length <= 254 && EMAIL_REGEX.test(clean);
}

export function validateEmail(value, { required = true, label = 'Email' } = {}) {
  const clean = String(value ?? '').trim();
  if (!clean) {
    return required ? `${label} is required.` : '';
  }
  if (!isValidEmail(clean)) {
    return `Enter a valid ${label.toLowerCase()} address (e.g., name@dbu.edu.et).`;
  }
  return '';
}

export function validateNumber(
  value,
  { min = 0, max = Number.MAX_SAFE_INTEGER, integer = true, required = true, label = 'Value' } = {}
) {
  const raw = value === null || value === undefined ? '' : String(value).trim();
  if (raw === '') {
    return required ? `${label} is required.` : '';
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    return `${label} must be a valid number.`;
  }
  if (integer && !Number.isInteger(num)) {
    return `${label} must be a whole number.`;
  }
  if (num < min) {
    return min === 0
      ? `${label} cannot be negative.`
      : `${label} must be at least ${min}.`;
  }
  if (num > max) {
    return `${label} must be ${max} or less.`;
  }
  return '';
}

export function validatePhone(value, { required = false, label = 'Phone number' } = {}) {
  const clean = String(value ?? '').trim();
  if (!clean) {
    return required ? `${label} is required.` : '';
  }
  if (!/^[+\d\s\-()]+$/.test(clean)) {
    return `${label} may only contain digits, spaces, +, -, and parentheses.`;
  }
  const digits = clean.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return `${label} must contain between 7 and 15 digits.`;
  }
  return '';
}

export function validateUrl(value, { required = false, allowRelative = false, label = 'URL' } = {}) {
  const clean = String(value ?? '').trim();
  if (!clean) {
    return required ? `${label} is required.` : '';
  }
  if (allowRelative && (clean.startsWith('/') || clean.startsWith('data:image/'))) {
    return '';
  }
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return `${label} must start with http:// or https://.`;
    }
    return '';
  } catch (_) {
    return `Enter a valid ${label.toLowerCase()} (e.g., https://example.com).`;
  }
}

export function validateText(value, { minLength = 1, maxLength = 500, required = true, label = 'Field' } = {}) {
  const clean = String(value ?? '').trim();
  if (!clean) {
    return required ? `${label} is required.` : '';
  }
  if (clean.length < minLength) {
    return `${label} must be at least ${minLength} characters.`;
  }
  if (clean.length > maxLength) {
    return `${label} must be ${maxLength} characters or fewer.`;
  }
  return '';
}

export function preventInvalidNumberKey(event, { allowDecimal = false, allowNegative = false } = {}) {
  const blocked = ['e', 'E', '+'];
  if (!allowNegative) blocked.push('-');
  if (!allowDecimal) blocked.push('.');
  if (blocked.includes(event.key)) {
    event.preventDefault();
  }
}

