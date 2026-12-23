import RateLimitBucket from "./rate-limit-bucket.model.js";

const DEFAULT_MAX_ATTEMPTS = 3;

const isDuplicateKeyError = (error) => error?.code === 11000;

/**
 * Converts a fixed-window bucket counter into a bounded rate-limit result.
 */
export const buildRateLimitResult = ({
  count,
  resetAtMs,
  nowMs,
  maxRequests,
}) => {
  const allowed = count <= maxRequests;

  return {
    allowed,
    remaining: Math.max(0, maxRequests - count),
    retryAfterSeconds: allowed
      ? 0
      : Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)),
  };
};

/**
 * Creates a MongoDB-backed fixed-window rate limiter.
 *
 * Buckets are stored atomically in MongoDB so the limit is shared across
 * serverless instances. The collection uses a TTL index to expire old buckets.
 */
export const createMongoRateLimiter = ({
  model = RateLimitBucket,
  keyPrefix = "rate-limit",
  maxRequests,
  windowMs,
  now = () => Date.now(),
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
} = {}) => {
  if (!model || typeof model.findOneAndUpdate !== "function") {
    throw new TypeError("A mongoose rate-limit model is required.");
  }

  if (
    typeof keyPrefix !== "string" ||
    keyPrefix.trim().length === 0
  ) {
    throw new TypeError("Rate-limit key prefix must be a non-empty string.");
  }

  if (!Number.isInteger(maxRequests) || maxRequests < 1) {
    throw new TypeError("maxRequests must be a positive integer.");
  }

  if (!Number.isInteger(windowMs) || windowMs < 1) {
    throw new TypeError("windowMs must be a positive integer.");
  }

  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new TypeError("maxAttempts must be a positive integer.");
  }

  const consumeOnce = async (key) => {
    if (typeof key !== "string" || key.trim().length === 0) {
      throw new TypeError("Rate-limit key must be a non-empty string.");
    }

    const bucketKey = `${keyPrefix}:${key}`;
    const currentTime = now();
    const nowDate = new Date(currentTime);

    const activeBucket = await model.findOneAndUpdate(
      {
        _id: bucketKey,
        resetAt: { $gt: nowDate },
      },
      { $inc: { count: 1 } },
      { new: true },
    );

    if (activeBucket) {
      return buildRateLimitResult({
        count: Number(activeBucket.count),
        resetAtMs: new Date(activeBucket.resetAt).getTime(),
        nowMs: currentTime,
        maxRequests,
      });
    }

    const resetAt = new Date(currentTime + windowMs);
    const resetBucket = await model.findOneAndUpdate(
      {
        _id: bucketKey,
        resetAt: { $lte: nowDate },
      },
      {
        $set: {
          count: 1,
          resetAt,
        },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      },
    );

    if (!resetBucket) {
      throw new Error("Rate-limit bucket update returned no document.");
    }

    return buildRateLimitResult({
      count: Number(resetBucket.count ?? 1),
      resetAtMs: new Date(resetBucket.resetAt ?? resetAt).getTime(),
      nowMs: currentTime,
      maxRequests,
    });
  };

  const consume = async (key) => {
    let lastError;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        return await consumeOnce(key);
      } catch (error) {
        lastError = error;

        if (!isDuplicateKeyError(error) || attempt === maxAttempts) {
          throw error;
        }
      }
    }

    throw lastError;
  };

  return { consume };
};
