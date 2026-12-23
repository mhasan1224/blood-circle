import { createMongoRateLimiter } from "../../shared/rate-limit/mongo-rate-limiter.js";
import { createRateLimitMiddleware } from "../../shared/rate-limit/rate-limit.middleware.js";
import { AppError } from "../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../shared/errors/error-codes.js";
import {
  CHAT_RATE_LIMIT_MAX_REQUESTS,
  CHAT_RATE_LIMIT_MESSAGE,
  CHAT_RATE_LIMIT_WINDOW_MS,
} from "./chat.constants.js";

export const createChatRateLimiter = ({
  model,
  maxRequests = CHAT_RATE_LIMIT_MAX_REQUESTS,
  windowMs = CHAT_RATE_LIMIT_WINDOW_MS,
  now,
} = {}) => {
  return createMongoRateLimiter({
    model,
    keyPrefix: "chat",
    maxRequests,
    windowMs,
    now,
  });
};

export const createChatRateLimitMiddleware = (rateLimiter) => {
  return createRateLimitMiddleware({
    rateLimiter,
    getKey: (request) => request.user?.id,
    message: CHAT_RATE_LIMIT_MESSAGE,
    missingKeyError: () =>
      new AppError({
        message: "Authentication is required.",
        statusCode: 401,
        code: ERROR_CODES.UNAUTHENTICATED,
      }),
  });
};

export const chatRateLimitMiddleware = createChatRateLimitMiddleware(
  createChatRateLimiter(),
);
