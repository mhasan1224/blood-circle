import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import request from "supertest";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

import { errorMiddleware } from "../../../src/middleware/error.middleware.js";
import { requestIdMiddleware } from "../../../src/middleware/request-id.middleware.js";
import DonationRequest from "../../../src/modules/donation-requests/models/donation-request.model.js";
import Payment from "../../../src/modules/fundings/models/payment.model.js";
import UserProfile from "../../../src/modules/users/models/user-profile.model.js";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";
process.env.BETTER_AUTH_URL = "http://localhost:5000";

const originalFetch = globalThis.fetch;
const { privateKey, publicKey } = await generateKeyPair("EdDSA");
const publicJwk = {
  ...(await exportJWK(publicKey)),
  kid: "analytics-test-key",
  alg: "EdDSA",
  use: "sig",
};
const jwksUrl = new URL(
  "/api/auth/jwks",
  process.env.BETTER_AUTH_URL,
).href;

globalThis.fetch = async (resource, options) => {
  const url =
    typeof resource === "string"
      ? resource
      : resource instanceof URL
        ? resource.href
        : resource.url;

  if (url === jwksUrl) {
    return new Response(JSON.stringify({ keys: [publicJwk] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  return originalFetch(resource, options);
};

const { default: analyticsRouter } = await import(
  "../../../src/modules/analytics/routes/analytics.routes.js"
);

test.after(() => {
  globalThis.fetch = originalFetch;
});

const createTestApp = () => {
  const app = express();
  app.use(requestIdMiddleware);
  app.use(express.json());
  app.use("/api/analytics", analyticsRouter);
  app.use(errorMiddleware);
  return app;
};

const queryReturning = (result) => ({
  select() {
    return this;
  },
  lean: async () => result,
});

const createToken = async (userId, claimRole = "donor") => {
  const issuer = new URL(process.env.BETTER_AUTH_URL).origin;

  return new SignJWT({ role: claimRole })
    .setProtectedHeader({ alg: "EdDSA", kid: "analytics-test-key" })
    .setIssuer(issuer)
    .setAudience(issuer)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
};

const profileFixture = (role) => ({
  _id: "fedcba987654321001234567",
  authUserId: "authenticated-user",
  name: "Test User",
  email: "test@example.com",
  role,
  status: "active",
});

for (const role of ["admin", "volunteer"]) {
  test(`HTTP integration: ${role} can access dashboard statistics using the database profile role`, async (t) => {
    t.mock.method(UserProfile, "findOne", () =>
      queryReturning(profileFixture(role)),
    );
    t.mock.method(UserProfile, "countDocuments", async () => 24);
    t.mock.method(Payment, "aggregate", async () => []);
    t.mock.method(DonationRequest, "countDocuments", async () => 13);
    t.mock.method(Payment, "aggregate", async () => [
      { amountMinor: { toString: () => "8800" } },
    ]);
    const token = await createToken(
      "authenticated-user",
      role === "admin" ? "donor" : "admin",
    );

    const response = await request(createTestApp())
      .get("/api/analytics/dashboard")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data, {
      totalUsers: 24,
      totalFunding: { amountMinor: 8800, currency: "USD" },
      totalDonationRequests: 13,
    });
  });
}

test("HTTP integration: donor is denied even when the JWT claims an admin role", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture("donor")),
  );
  const countUsers = t.mock.method(
    UserProfile,
    "countDocuments",
    async () => 24,
  );
  const token = await createToken("authenticated-user", "admin");

  const response = await request(createTestApp())
    .get("/api/analytics/dashboard")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, "FORBIDDEN");
  assert.equal(countUsers.mock.callCount(), 0);
});

test("HTTP integration: unauthenticated requests are rejected", async () => {
  const response = await request(createTestApp()).get(
    "/api/analytics/dashboard",
  );

  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, "UNAUTHENTICATED");
});
