import { AppError } from "../shared/errors/app-error.js";
import { ERROR_CODES } from "../shared/errors/error-codes.js";

export const notFoundMiddleware = (req, res, next) => {
  next(
    new AppError({
      message: `Route not found: ${req.method} ${req.originalUrl}`,
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
    }),
  );
};
