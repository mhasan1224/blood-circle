import { createRemoteJWKSet, customFetch, jwtVerify } from "jose";

import { env } from "./env.js";

/**
 * Resolves the JWT trust configuration.
 *
 * Better Auth issues JWTs with the public auth origin (frontend proxy in
 * production) as issuer and audience. Server-side verification fetches JWKS
 * from the backend's own public origin when one is configured.
 */
export const resolveJwtConfiguration = ({ betterAuthUrl, serverUrl }) => {
  const issuer = new URL(betterAuthUrl).origin;
  const jwksOrigin = new URL(serverUrl).origin;

  return {
    issuer,
    jwksUrl: new URL("/api/auth/jwks", jwksOrigin).href,
  };
};

const jwtConfiguration = resolveJwtConfiguration({
  betterAuthUrl: env.BETTER_AUTH_URL,
  serverUrl: env.SERVER_URL,
});

const baseURL = jwtConfiguration.issuer;

const jwksURL = new URL(jwtConfiguration.jwksUrl);

const INVALID_TOKEN_ERROR_CODES = new Set([
  "ERR_JWT_EXPIRED",
  "ERR_JWT_CLAIM_VALIDATION_FAILED",
  "ERR_JWT_INVALID",
  "ERR_JWS_INVALID",
  "ERR_JWS_SIGNATURE_VERIFICATION_FAILED",
  "ERR_JOSE_ALG_NOT_ALLOWED",
  "ERR_JWKS_NO_MATCHING_KEY",
]);

const JWKS_SERVICE_ERROR_CODES = new Set([
  "ERR_JWKS_TIMEOUT",
  "ERR_JWKS_INVALID",
  "ERR_JWKS_MULTIPLE_MATCHING_KEYS",
  "ERR_JWK_INVALID",
]);

/**
 * Represents an authentication key service failure.
 */
export class AuthKeyServiceError extends Error {
  constructor(message, options) {
    super(message, options);

    this.name = "AuthKeyServiceError";
  }
}

/**
 * Creates a fetch implementation that validates
 * the remote JWKS HTTP response.
 *
 * @param {typeof fetch} fetchImpl
 * @returns {typeof fetch}
 */
export const createJwksFetch = (fetchImpl = fetch) => {
  return async (url, options) => {
    let response;

    try {
      response = await fetchImpl(url, options);
    } catch (error) {
      throw new AuthKeyServiceError(
        "Authentication key service could not be reached.",
        { cause: error },
      );
    }

    if (response.status !== 200) {
      throw new AuthKeyServiceError(
        "Authentication key service returned an unsuccessful response.",
      );
    }

    try {
      await response.clone().json();
    } catch (error) {
      throw new AuthKeyServiceError(
        "Authentication key service returned an invalid response.",
        { cause: error },
      );
    }

    return response;
  };
};

const JWKS = createRemoteJWKSet(jwksURL, {
  timeoutDuration: 5000,
  [customFetch]: createJwksFetch(),
});

/**
 * Determines whether an error represents an invalid JWT.
 *
 * @param {unknown} error
 * @returns {boolean}
 */
export const isInvalidAuthTokenError = (error) => {
  return (
    typeof error?.code === "string" && INVALID_TOKEN_ERROR_CODES.has(error.code)
  );
};

/**
 * Verifies a Better Auth JWT using its public JWKS.
 *
 * @param {string} token
 * @returns {Promise<import("jose").JWTPayload>}
 */
export const verifyAuthToken = async (token) => {
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: baseURL,
      audience: baseURL,
      algorithms: ["EdDSA"],
      requiredClaims: ["exp", "sub"],
    });

    return payload;
  } catch (error) {
    if (error instanceof AuthKeyServiceError) {
      throw error;
    }

    if (JWKS_SERVICE_ERROR_CODES.has(error?.code)) {
      throw new AuthKeyServiceError(
        "Authentication key service is temporarily unavailable.",
        { cause: error },
      );
    }

    throw error;
  }
};
