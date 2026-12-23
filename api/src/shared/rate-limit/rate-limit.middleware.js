import { AppError } from "../errors/app-error.js";
import { ERROR_CODES } from "../errors/error-codes.js";

export const RATE_LIMIT_STORE_UNAVAILABLE_MESSAGE =
  "Request throttling is temporarily unavailable. Please try again.";

export const createRateLimitMiddleware = ({
  rateLimiter,
  getKey,
  message,
  missingKeyError = null,
}) => {
  if (!rateLimiter || typeof rateLimiter.consume !== "function") {
    throw new TypeError("A rate limiter with a consume method is required.");
  }

  if (typeof getKey !== "function") {
    throw new TypeError("A rate-limit key resolver is required.");
  }

  if (typeof message !== "string" || message.trim().length === 0) {
    throw new TypeError("A rate-limit message is required.");
  }

  return async (request, response, next) => {
    let key;

    try {
      key = getKey(request);
    } catch {
      key = undefined;
    }

    if (typeof key !== "string" || key.trim().length === 0) {
      if (typeof missingKeyError === "function") {
        return next(missingKeyError());
      }

      return next(
        new AppError({
          message: "The request could not be processed.",
          statusCode: 400,
          code: ERROR_CODES.BAD_REQUEST,
        }),
      );
    }

    let result;

    try {
      result = await rateLimiter.consume(key);
    } catch (error) {
      return next(
        new AppError({
          message: RATE_LIMIT_STORE_UNAVAILABLE_MESSAGE,
          statusCode: 503,
          code: ERROR_CODES.SERVICE_UNAVAILABLE,
          cause: error,
        }),
      );
    }

    if (!result || typeof result.allowed !== "boolean") {
      return next(
        new AppError({
          message: RATE_LIMIT_STORE_UNAVAILABLE_MESSAGE,
          statusCode: 503,
          code: ERROR_CODES.SERVICE_UNAVAILABLE,
        }),
      );
    }

    if (!result.allowed) {
      response.set("Retry-After", String(result.retryAfterSeconds));

      return next(
        new AppError({
          message,
          statusCode: 429,
          code: ERROR_CODES.RATE_LIMITED,
        }),
      );
    }

    return next();
  };
};
