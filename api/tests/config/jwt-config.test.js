import assert from "node:assert/strict";
import test from "node:test";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";
process.env.BETTER_AUTH_URL = "http://localhost:5000";
process.env.SERVER_URL = "http://localhost:5000";

const { resolveJwtConfiguration } = await import("../../src/config/jwt.js");

test("JWT verification uses the auth origin for claims and the server origin for JWKS", () => {
  const configuration = resolveJwtConfiguration({
    betterAuthUrl: "https://blood-circle-web.vercel.app/",
    serverUrl: "https://blood-circle-api.vercel.app/",
  });

  assert.deepEqual(configuration, {
    issuer: "https://blood-circle-web.vercel.app",
    jwksUrl: "https://blood-circle-api.vercel.app/api/auth/jwks",
  });
});

test("JWT configuration keeps local defaults aligned on one origin", () => {
  const configuration = resolveJwtConfiguration({
    betterAuthUrl: "http://localhost:5000",
    serverUrl: "http://localhost:5000",
  });

  assert.deepEqual(configuration, {
    issuer: "http://localhost:5000",
    jwksUrl: "http://localhost:5000/api/auth/jwks",
  });
});
