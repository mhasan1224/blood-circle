export class AppError extends Error {
  constructor({
    message,
    statusCode = 500,
    code = "INTERNAL_SERVER_ERROR",
    details = undefined,
    cause = undefined,
    isOperational = true,
  }) {
    super(message, { cause });

    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;

    Error.captureStackTrace?.(this, AppError);
  }
}
