class AppError extends Error {
  constructor(message, statusCode = 400, code = 'BAD_REQUEST') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function mapMySqlError(err) {
  if (!err || (!err.code && !err.sqlState)) return null;

  if (err.code === 'ER_DUP_ENTRY') {
    return { statusCode: 409, message: 'A record with that unique value already exists.' };
  }
  if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return { statusCode: 400, message: err.sqlMessage || 'Database check constraint violated.' };
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
    return { statusCode: 400, message: 'Referenced record constraint violation.' };
  }
  if (err.sqlState === '45000') {
    return { statusCode: 400, message: err.sqlMessage || err.message || 'Database trigger rejected operation.' };
  }
  return null;
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
    });
  }

  const mapped = mapMySqlError(err);
  if (mapped) {
    return res.status(mapped.statusCode).json({
      success: false,
      code: err.code || 'DB_CONSTRAINT_ERROR',
      message: mapped.message,
    });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({
    success: false,
    code: 'INTERNAL_ERROR',
    message: 'An unexpected server error occurred.',
  });
}

module.exports = { AppError, mapMySqlError, errorHandler };
