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
  kid: "volunteer-application-route-test-key",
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

const PROFILE_ID = "0123456789abcdef01234567";
const ADMIN_AUTH_ID = "admin-auth-user";
const ADMIN_PROFILE_ID = "fedcba987654321001234567";

const createTestApp = () => {
  const app = express();

  app.use(requestIdMiddleware);
  app.use(express.json());
  app.use("/api/users", usersRouter);
  app.use(errorMiddleware);

  return app;
};

const applicationFixture = (overrides = {}) => ({
  status: "not_applied",
  submittedAt: null,
  reviewedAt: null,
  reviewedByProfileId: null,
  history: [],
  ...overrides,
});

const profileFixture = (overrides = {}) => ({
  _id: PROFILE_ID,
  authUserId: "donor-auth-user",
  name: "Donor One",
  email: "donor@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhanmondi",
  role: "donor",
  status: "active",
  volunteerApplication: applicationFixture(),
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  ...overrides,
});

const queryReturning = (result) => {
  const query = {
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
    lean: async () => result,
  };

  return query;
};

const createToken = (userId, claimRole = "donor") => {
  const issuer = new URL(process.env.BETTER_AUTH_URL).origin;

  return new SignJWT({ role: claimRole })
    .setProtectedHeader({
      alg: "EdDSA",
      kid: "volunteer-application-route-test-key",
    })
    .setIssuer(issuer)
    .setAudience(issuer)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
};

test("HTTP integration: volunteer application routes require authentication", async () => {
  const app = createTestApp();

  for (const response of [
    await request(app).post("/api/users/me/volunteer-application"),
    await request(app).get("/api/users/volunteer-applications"),
    await request(app)
      .patch(`/api/users/volunteer-applications/${PROFILE_ID}/review`)
      .send({ decision: "approve" }),
  ]) {
    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, "UNAUTHENTICATED");
  }
});

test("HTTP integration: an active donor submits a volunteer application and it is audit logged", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture({ authUserId: "donor-auth-user" })),
  );
  t.mock.method(UserProfile, "findOneAndUpdate", () =>
    queryReturning(
      profileFixture({
        volunteerApplication: applicationFixture({
          status: "pending",
          submittedAt: new Date("2026-01-03T00:00:00.000Z"),
          history: [{ status: "pending", at: new Date("2026-01-03T00:00:00.000Z") }],
        }),
      }),
    ),
  );
  const info = t.mock.method(console, "info");
  const token = await createToken("donor-auth-user");

  const response = await request(createTestApp())
    .post("/api/users/me/volunteer-application")
    .set("Authorization", `Bearer ${token}`)
    .send({});

  assert.equal(response.status, 201);
  assert.equal(response.body.data.user.role, "donor");
  assert.equal(response.body.data.user.volunteerApplication.status, "pending");
  assert.equal(response.body.data.user.id, PROFILE_ID);
  assert.equal(
    info.mock.calls[0].arguments[0].event,
    "volunteer-application.submitted",
  );
  assert.equal(
    info.mock.calls[0].arguments[0].actorProfileId,
    PROFILE_ID,
  );
  assert.equal(
    info.mock.calls[0].arguments[0].applicationStatus,
    "pending",
  );
});

test("HTTP integration: donor submission rejects client-supplied fields", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture()),
  );
  const findOneAndUpdate = t.mock.method(UserProfile, "findOneAndUpdate");
  const token = await createToken("donor-auth-user");

  const response = await request(createTestApp())
    .post("/api/users/me/volunteer-application")
    .set("Authorization", `Bearer ${token}`)
    .send({ role: "volunteer" });

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, "VALIDATION_ERROR");
  assert.equal(findOneAndUpdate.mock.callCount(), 0);
});

test("HTTP integration: pending donors cannot submit duplicate applications", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture()),
  );
  t.mock.method(UserProfile, "findOneAndUpdate", () =>
    queryReturning(null),
  );
  t.mock.method(UserProfile, "findById", () =>
    queryReturning(
      profileFixture({
        volunteerApplication: applicationFixture({ status: "pending" }),
      }),
    ),
  );
  const token = await createToken("donor-auth-user");

  const response = await request(createTestApp())
    .post("/api/users/me/volunteer-application")
    .set("Authorization", `Bearer ${token}`)
    .send({});

  assert.equal(response.status, 409);
  assert.equal(response.body.error.code, "CONFLICT");
});

test("HTTP integration: volunteers cannot gain volunteer role or submit applications", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture({ role: "volunteer" })),
  );
  const token = await createToken("donor-auth-user", "volunteer");

  const response = await request(createTestApp())
    .post("/api/users/me/volunteer-application")
    .set("Authorization", `Bearer ${token}`)
    .send({});

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, "FORBIDDEN");
});

test("HTTP integration: admins list filtered volunteer applications safely", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(
      profileFixture({
        _id: ADMIN_PROFILE_ID,
        authUserId: ADMIN_AUTH_ID,
        role: "admin",
      }),
    ),
  );
  const find = t.mock.method(UserProfile, "find", () =>
    queryReturning([
      profileFixture({
        _id: PROFILE_ID,
        volunteerApplication: applicationFixture({
          status: "approved",
          submittedAt: new Date("2026-01-03T00:00:00.000Z"),
          reviewedAt: new Date("2026-01-04T00:00:00.000Z"),
        }),
      }),
    ]),
  );
  const countDocuments = t.mock.method(
    UserProfile,
    "countDocuments",
    async () => 1,
  );
  const token = await createToken(ADMIN_AUTH_ID, "admin");

  const response = await request(createTestApp())
    .get("/api/users/volunteer-applications?status=approved&page=1&limit=5")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.deepEqual(find.mock.calls[0].arguments[0], {
    "volunteerApplication.status": "approved",
  });
  assert.deepEqual(countDocuments.mock.calls[0].arguments[0], {
    "volunteerApplication.status": "approved",
  });
  assert.equal(response.body.data.applications[0].volunteerApplication.status, "approved");
  assert.deepEqual(response.body.data.pagination, {
    page: 1,
    limit: 5,
    totalItems: 1,
    totalPages: 1,
  });
  assert.equal(
    Object.hasOwn(response.body.data.applications[0], "authUserId"),
    false,
  );
});

test("HTTP integration: invalid application list filters are rejected", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(
      profileFixture({
        _id: ADMIN_PROFILE_ID,
        authUserId: ADMIN_AUTH_ID,
        role: "admin",
      }),
    ),
  );
  const token = await createToken(ADMIN_AUTH_ID, "admin");

  const response = await request(createTestApp())
    .get("/api/users/volunteer-applications?status=not_applied")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, "VALIDATION_ERROR");
});

test("HTTP integration: donors and volunteers cannot access admin application management", async (t) => {
  for (const role of ["donor", "volunteer"]) {
    t.mock.method(UserProfile, "findOne", () =>
      queryReturning(
        profileFixture({
          _id: ADMIN_PROFILE_ID,
          authUserId: ADMIN_AUTH_ID,
          role,
        }),
      ),
    );
    const token = await createToken(ADMIN_AUTH_ID, "admin");

    for (const response of [
      await request(createTestApp())
        .get("/api/users/volunteer-applications")
        .set("Authorization", `Bearer ${token}`),
      await request(createTestApp())
        .patch(`/api/users/volunteer-applications/${PROFILE_ID}/review`)
        .set("Authorization", `Bearer ${token}`)
        .send({ decision: "approve" }),
    ]) {
      assert.equal(response.status, 403);
      assert.equal(response.body.error.code, "FORBIDDEN");
    }
  }
});

test("HTTP integration: admin approves a pending application and it is audit logged", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(
      profileFixture({
        _id: ADMIN_PROFILE_ID,
        authUserId: ADMIN_AUTH_ID,
        role: "admin",
      }),
    ),
  );
  const findOneAndUpdate = t.mock.method(UserProfile, "findOneAndUpdate", () =>
    queryReturning(
      profileFixture({
        role: "volunteer",
        volunteerApplication: applicationFixture({
          status: "approved",
          reviewedAt: new Date("2026-01-04T00:00:00.000Z"),
          reviewedByProfileId: ADMIN_PROFILE_ID,
          history: [{ status: "approved", at: new Date("2026-01-04T00:00:00.000Z"), actorProfileId: ADMIN_PROFILE_ID }],
        }),
      }),
    ),
  );
  const info = t.mock.method(console, "info");
  const token = await createToken(ADMIN_AUTH_ID, "admin");

  const response = await request(createTestApp())
    .patch(`/api/users/volunteer-applications/${PROFILE_ID}/review`)
    .set("Authorization", `Bearer ${token}`)
    .send({ decision: "approve" });

  assert.equal(response.status, 200);
  assert.equal(response.body.data.user.role, "volunteer");
  assert.equal(
    response.body.data.user.volunteerApplication.status,
    "approved",
  );
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: PROFILE_ID,
    role: "donor",
    "volunteerApplication.status": "pending",
    status: "active",
  });
  assert.equal(
    info.mock.calls[0].arguments[0].event,
    "volunteer-application.reviewed",
  );
  assert.equal(
    info.mock.calls[0].arguments[0].actorProfileId,
    ADMIN_PROFILE_ID,
  );
  assert.equal(info.mock.calls[0].arguments[0].targetProfileId, PROFILE_ID);
});

test("HTTP integration: review requires a valid id and decision", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(
      profileFixture({
        _id: ADMIN_PROFILE_ID,
        authUserId: ADMIN_AUTH_ID,
        role: "admin",
      }),
    ),
  );
  const findOneAndUpdate = t.mock.method(UserProfile, "findOneAndUpdate");
  const token = await createToken(ADMIN_AUTH_ID, "admin");

  for (const [path, body] of [
    [`/api/users/volunteer-applications/not-an-id/review`, { decision: "approve" }],
    [`/api/users/volunteer-applications/${PROFILE_ID}/review`, { decision: "approved" }],
    [`/api/users/volunteer-applications/${PROFILE_ID}/review`, {}],
    [`/api/users/volunteer-applications/${PROFILE_ID}/review`, { decision: "approve", extra: true }],
  ]) {
    const response = await request(createTestApp())
      .patch(path)
      .set("Authorization", `Bearer ${token}`)
      .send(body);

    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, "VALIDATION_ERROR");
  }

  assert.equal(findOneAndUpdate.mock.callCount(), 0);
});

test("HTTP integration: admin cannot review their own application", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(
      profileFixture({
        _id: ADMIN_PROFILE_ID,
        authUserId: ADMIN_AUTH_ID,
        role: "admin",
      }),
    ),
  );
  const findOneAndUpdate = t.mock.method(UserProfile, "findOneAndUpdate");
  const token = await createToken(ADMIN_AUTH_ID, "admin");

  const response = await request(createTestApp())
    .patch(`/api/users/volunteer-applications/${ADMIN_PROFILE_ID}/review`)
    .set("Authorization", `Bearer ${token}`)
    .send({ decision: "approve" });

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, "FORBIDDEN");
  assert.equal(findOneAndUpdate.mock.callCount(), 0);
});
