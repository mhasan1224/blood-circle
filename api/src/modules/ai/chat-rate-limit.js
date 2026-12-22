import { AppError } from "../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../shared/errors/error-codes.js";
import {
  CHAT_RATE_LIMIT_MAX_ENTRIES,
  CHAT_RATE_LIMIT_MAX_REQUESTS,
  CHAT_RATE_LIMIT_MESSAGE,
  CHAT_RATE_LIMIT_WINDOW_MS,
} from "./chat.constants.js";

/**
 * Creates a process-local fixed-window rate limiter keyed by authenticated
 * user identity.
 *
 * This limiter stores counters in memory only. It protects a single API
 * process and does not coordinate across multiple instances or serverless
 * workers. Memory is bounded by `maxEntries`; when the map is full, the entry
 * with the earliest window expiry is evicted, which can reset that user's
 * window early.
 */
export const createChatRateLimiter = ({
  maxRequests = CHAT_RATE_LIMIT_MAX_REQUESTS,
  windowMs = CHAT_RATE_LIMIT_WINDOW_MS,
  maxEntries = CHAT_RATE_LIMIT_MAX_ENTRIES,
  now = () => Date.now(),
} = {}) => {
  const buckets = new Map();

  const purgeExpired = (currentTime) => {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= currentTime) {
        buckets.delete(key);
      }
    }
  };

  const consume = (key) => {
    if (typeof key !== "string" || key.trim().length === 0) {
      throw new TypeError("Rate-limit key must be a non-empty string.");
    }

    const currentTime = now();
    purgeExpired(currentTime);

    const existingBucket = buckets.get(key);

    if (existingBucket) {
      if (existingBucket.count >= maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((existingBucket.resetAt - currentTime) / 1000),
          ),
        };
      }

      existingBucket.count += 1;

      return {
        allowed: true,
        remaining: maxRequests - existingBucket.count,
        retryAfterSeconds: 0,
      };
    }

    if (buckets.size >= maxEntries) {
      let oldestKey = null;
      let oldestResetAt = Infinity;

      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAt < oldestResetAt) {
          oldestResetAt = bucket.resetAt;
          oldestKey = bucketKey;
        }
      }

      if (oldestKey !== null) {
        buckets.delete(oldestKey);
      }
    }

    buckets.set(key, {
      count: 1,
      resetAt: currentTime + windowMs,
    });

    return {
      allowed: true,
      remaining: maxRequests - 1,
      retryAfterSeconds: 0,
    };
  };

  return {
    consume,
    get trackedUserCount() {
      return buckets.size;
    },
  };
};

export const createChatRateLimitMiddleware = (rateLimiter) => {
  return (req, res, next) => {
    const userId = req.user?.id;

    if (typeof userId !== "string" || userId.trim().length === 0) {
      return next(
        new AppError({
          message: "Authentication is required.",
          statusCode: 401,
          code: ERROR_CODES.UNAUTHENTICATED,
        }),
      );
    }

    const result = rateLimiter.consume(userId);

    if (!result.allowed) {
      res.set("Retry-After", String(result.retryAfterSeconds));

      return next(
        new AppError({
          message: CHAT_RATE_LIMIT_MESSAGE,
          statusCode: 429,
          code: ERROR_CODES.RATE_LIMITED,
        }),
      );
    }

    return next();
  };
};

export const chatRateLimitMiddleware = createChatRateLimitMiddleware(
  createChatRateLimiter(),
);
