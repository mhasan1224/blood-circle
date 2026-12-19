import { AppError } from "../shared/errors/app-error.js";
import { ERROR_CODES } from "../shared/errors/error-codes.js";

export const errorMiddleware = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  let normalizedError = error;

  // Handle malformed JSON request bodies.
  if (error.type === "entity.parse.failed") {
    normalizedError = new AppError({
      message: "Invalid JSON request body.",
      statusCode: 400,
      code: ERROR_CODES.BAD_REQUEST,
      cause: error,
    });
  }

  // Handle oversized JSON request bodies.
  if (error.type === "entity.too.large") {
    normalizedError = new AppError({
      message: "Request body is too large.",
      statusCode: 413,
      code: ERROR_CODES.BAD_REQUEST,
      cause: error,
    });
  }

  const isAppError = normalizedError instanceof AppError;

  const statusCode = isAppError
    ? normalizedError.statusCode
    : 500;

  const code = isAppError
    ? normalizedError.code
    : ERROR_CODES.INTERNAL_SERVER_ERROR;

  const message = isAppError
    ? normalizedError.message
    : "An unexpected error occurred.";

  // Log server-side error information without exposing it to clients.
  if (process.env.NODE_ENV !== "test") {
    console.error({
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode,
      code,
      message: normalizedError.message,
    });
  }

  const response = {
    success: false,
    message,
    error: {
      code,
      ...(isAppError && normalizedError.details !== undefined
        ? { details: normalizedError.details }
        : {}),
    },
    requestId: req.requestId,
  };

  return res.status(statusCode).json(response);
};
