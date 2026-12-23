import { createMongoRateLimiter } from "../../shared/rate-limit/mongo-rate-limiter.js";
import { createRateLimitMiddleware } from "../../shared/rate-limit/rate-limit.middleware.js";
import {
  AVATAR_UPLOAD_RATE_LIMIT_MAX_REQUESTS,
  AVATAR_UPLOAD_RATE_LIMIT_MESSAGE,
  AVATAR_UPLOAD_RATE_LIMIT_WINDOW_MS,
} from "./avatar-upload.constants.js";

const MAX_CLIENT_IP_LENGTH = 128;

const getHeaderValue = (value) => {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
};

const getFirstForwardedAddress = (value) => {
  const headerValue = getHeaderValue(value);

  if (typeof headerValue !== "string") {
    return null;
  }

  const firstAddress = headerValue.split(",")[0]?.trim();

  if (!firstAddress || firstAddress.length > MAX_CLIENT_IP_LENGTH) {
    return null;
  }

  return firstAddress;
};

const normalizeIp = (value) => {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();

  if (!normalized || normalized.length > MAX_CLIENT_IP_LENGTH) {
    return null;
  }

  return normalized;
};

/**
 * Resolves the client IP used to rate-limit public uploads.
 *
 * Vercel sets trusted forwarding headers for incoming requests. Outside Vercel
 * or when explicitly disabled, the direct connection address is used so
 * client-supplied headers cannot be used to bypass the limit.
 */
export const getClientIp = (request, options = {}) => {
  const trustForwardedHeaders =
    options.trustForwardedHeaders ?? process.env.VERCEL === "1";

  if (trustForwardedHeaders) {
    const headers = request?.headers ?? {};
    const forwardedCandidates = [
      headers["x-real-ip"],
      headers["x-vercel-forwarded-for"],
      headers["x-forwarded-for"],
    ];

    for (const candidate of forwardedCandidates) {
      const address = getFirstForwardedAddress(candidate);

      if (address) {
        return address;
      }
    }
  }

  return (
    normalizeIp(request?.ip) ??
    normalizeIp(request?.socket?.remoteAddress) ??
    "unknown"
  );
};

export const createAvatarUploadRateLimiter = ({
  model,
  maxRequests = AVATAR_UPLOAD_RATE_LIMIT_MAX_REQUESTS,
  windowMs = AVATAR_UPLOAD_RATE_LIMIT_WINDOW_MS,
  now,
} = {}) => {
  return createMongoRateLimiter({
    model,
    keyPrefix: "avatar-upload",
    maxRequests,
    windowMs,
    now,
  });
};

export const createAvatarUploadRateLimitMiddleware = (rateLimiter) => {
  return createRateLimitMiddleware({
    rateLimiter,
    getKey: (request) => getClientIp(request),
    message: AVATAR_UPLOAD_RATE_LIMIT_MESSAGE,
  });
};

export const avatarUploadRateLimitMiddleware =
  createAvatarUploadRateLimitMiddleware(createAvatarUploadRateLimiter());
