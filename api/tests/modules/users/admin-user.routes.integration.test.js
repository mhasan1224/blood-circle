import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import request from "supertest";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

import { requestIdMiddleware } from "../../../src/middleware/request-id.middleware.js";
import { errorMiddleware } from "../../../src/middleware/error.middleware.js";
import UserProfile from "../../../src/modules/users/models/user-profile.model.js";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";
process.env.BETTER_AUTH_URL = "http://localhost:5000";

const originalFetch = globalThis.fetch;
const { privateKey, publicKey } = await generateKeyPair("EdDSA");
const publicJwk = {
  ...(await exportJWK(publicKey)),
  kid: "admin-user-management-test-key",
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

const { default: usersRouter } = await import(
  "../../../src/modules/users/routes/users.routes.js"
);

test.after(() => {
  globalThis.fetch = originalFetch;
});

const createTestApp = () => {
  const app = express();

  app.use(requestIdMiddleware);
  app.use(express.json());
  app.use("/api/users", usersRouter);
  app.use(errorMiddleware);

  return app;
};

const profileFixture = (role) => ({
  _id: "fedcba987654321001234567",
  authUserId: "authenticated-user",
  name: "Test User",
  email: "test@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhanmondi",
  role,
  status: "active",
});

const queryReturning = (result) => ({
  select() {
    return this;
  },
  lean: async () => result,
});

const createToken = (userId, claimRole = "admin") => {
  const issuer = new URL(process.env.BETTER_AUTH_URL).origin;

  return new SignJWT({ role: claimRole })
    .setProtectedHeader({
      alg: "EdDSA",
      kid: "admin-user-management-test-key",
    })
    .setIssuer(issuer)
    .setAudience(issuer)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
};

test("HTTP integration: an admin can list users with filters and receives safe data", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture("admin")),
  );
  const listQuery = {
    select() {
      return this;
    },
    sort() {
      return this;
    },
    skip() {
      return this;
    },
    limit() {
      return this;
    },
    lean: async () => [
      {
        _id: "0123456789abcdef01234567",
        authUserId: "private-auth-id",
        name: "Donor One",
        email: "donor@example.com",
        avatar: null,
        bloodGroup: "A+",
        district: "Dhaka",
        upazila: "Dhanmondi",
        role: "donor",
        status: "blocked",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-02T00:00:00.000Z"),
        passwordHash: "private-hash",
      },
    ],
  };
  const find = t.mock.method(UserProfile, "find", () => listQuery);
  const countDocuments = t.mock.method(
    UserProfile,
    "countDocuments",
    async () => 1,
  );
  const token = await createToken("authenticated-user");

  const response = await request(createTestApp())
    .get("/api/users?status=blocked&role=donor&page=1&limit=5")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.deepEqual(find.mock.calls[0].arguments[0], {
    status: "blocked",
    role: "donor",
  });
  assert.deepEqual(countDocuments.mock.calls[0].arguments[0], {
    status: "blocked",
    role: "donor",
  });
  assert.deepEqual(response.body.data.pagination, {
    page: 1,
    limit: 5,
    totalItems: 1,
    totalPages: 1,
  });
  assert.equal(response.body.data.users[0].id, "0123456789abcdef01234567");
  assert.equal(Object.hasOwn(response.body.data.users[0], "authUserId"), false);
  assert.equal(Object.hasOwn(response.body.data.users[0], "passwordHash"), false);
});

test("HTTP integration: an admin can block a user and the action is audit logged", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture("admin")),
  );
  const updatedProfile = {
    ...profileFixture("donor"),
    _id: "0123456789abcdef01234567",
    status: "blocked",
  };
  t.mock.method(UserProfile, "findOneAndUpdate", () =>
    queryReturning(updatedProfile),
  );
  const info = t.mock.method(console, "info");
  const token = await createToken("authenticated-user");

  const response = await request(createTestApp())
    .patch("/api/users/0123456789abcdef01234567/status")
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "blocked" });

  assert.equal(response.status, 200);
  assert.equal(response.body.data.user.status, "blocked");
  assert.equal(Object.hasOwn(response.body.data.user, "authUserId"), false);
  assert.equal(info.mock.calls[0].arguments[0].event, "user.status.changed");
  assert.equal(
    info.mock.calls[0].arguments[0].targetProfileId,
    "0123456789abcdef01234567",
  );
});

test("HTTP integration: an admin can promote a donor through the role endpoint", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture("admin")),
  );
  const updatedProfile = {
    ...profileFixture("donor"),
    _id: "0123456789abcdef01234567",
    role: "volunteer",
    volunteerApplication: {
      status: "approved",
      submittedAt: new Date("2026-01-03T00:00:00.000Z"),
      reviewedAt: new Date("2026-01-04T00:00:00.000Z"),
      history: [],
    },
  };
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => queryReturning(updatedProfile),
  );
  const info = t.mock.method(console, "info");
  const token = await createToken("authenticated-user");

  const response = await request(createTestApp())
    .patch("/api/users/0123456789abcdef01234567/role")
    .set("Authorization", `Bearer ${token}`)
    .send({ role: "volunteer" });

  assert.equal(response.status, 200);
  assert.equal(response.body.data.user.role, "volunteer");
  assert.equal(
    response.body.data.user.volunteerApplication.status,
    "approved",
  );
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: "0123456789abcdef01234567",
    role: "donor",
    "volunteerApplication.status": "pending",
    status: "active",
  });
  assert.equal(info.mock.calls[0].arguments[0].event, "user.role.promoted");
});

test("HTTP integration: a donor cannot access user management even with a role claim", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture("donor")),
  );
  const token = await createToken("authenticated-user", "admin");

  const response = await request(createTestApp())
    .get("/api/users")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, "FORBIDDEN");
});

test("HTTP integration: a volunteer cannot access user management", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture("volunteer")),
  );
  const token = await createToken("authenticated-user");

  const response = await request(createTestApp())
    .get("/api/users")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, "FORBIDDEN");
});

test("HTTP integration: unauthenticated user management requests are rejected", async () => {
  const response = await request(createTestApp()).get("/api/users");

  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, "UNAUTHENTICATED");
  assert.ok(response.body.requestId);
});
