const { AppError } = require('../middleware/errorHandler');

function requireNonEmptyString(value, fieldName, minLen = 1) {
  if (typeof value !== 'string' || value.trim().length < minLen) {
    throw new AppError(`${fieldName} must be at least ${minLen} character(s).`, 400, 'VALIDATION_ERROR');
  }
  return value.trim();
}

function requirePositiveInt(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(`${fieldName} must be a positive integer.`, 400, 'VALIDATION_ERROR');
  }
  return num;
}

function requireNonNegativeInt(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) {
    throw new AppError(`${fieldName} must be a non-negative integer.`, 400, 'VALIDATION_ERROR');
  }
  return num;
}

function requirePositiveNumber(value, fieldName) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new AppError(`${fieldName} must be a positive number.`, 400, 'VALIDATION_ERROR');
  }
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function requireNonNegativeNumber(value, fieldName) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(`${fieldName} must be a non-negative number.`, 400, 'VALIDATION_ERROR');
  }
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function requireValidEmail(value) {
  const email = requireNonEmptyString(value, 'Email', 5).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR');
  }
  return email;
}

module.exports = {
  requireNonEmptyString,
  requirePositiveInt,
  requireNonNegativeInt,
  requirePositiveNumber,
  requireNonNegativeNumber,
  requireValidEmail,
};
