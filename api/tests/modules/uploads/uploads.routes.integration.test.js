import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import request from "supertest";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

import { createInMemoryRateLimitModelMock } from "../../helpers/in-memory-rate-limit-model.js";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";
process.env.BETTER_AUTH_URL = "http://localhost:5000";
process.env.IMGBB_API_KEY = "test-imgbb-key";

const { privateKey, publicKey } = await generateKeyPair("EdDSA");
const publicJwk = {
  ...(await exportJWK(publicKey)),
  kid: "upload-route-test-key",
  alg: "EdDSA",
  use: "sig",
};
const jwksUrl = new URL(
  "/api/auth/jwks",
  process.env.BETTER_AUTH_URL,
).href;
const approvedAvatarUrl = "https://i.ibb.co/abc123/avatar.png";
const originalFetch = globalThis.fetch;
let imgbbResponseStatus = 200;
let imgbbResponseBody = {
  success: true,
  data: { url: approvedAvatarUrl },
};
let imgbbRequestCount = 0;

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

  if (url === "https://api.imgbb.com/1/upload") {
    imgbbRequestCount += 1;
    assert.equal(options?.method, "POST");
    assert.ok(options?.body instanceof FormData);
    assert.equal(options.body.get("key"), "test-imgbb-key");

    return new Response(JSON.stringify(imgbbResponseBody), {
      status: imgbbResponseStatus,
      headers: { "Content-Type": "application/json" },
    });
  }

  throw new Error(`Unexpected outbound fetch in upload test: ${url}`);
};

test.beforeEach(() => {
  imgbbResponseStatus = 200;
  imgbbResponseBody = {
    success: true,
    data: { url: approvedAvatarUrl },
  };
});

const [
  { default: uploadsRouter },
  { default: usersRouter },
  { default: UserProfile },
  { default: RateLimitBucket },
  { requestIdMiddleware },
  { errorMiddleware },
  {
    AVATAR_UPLOAD_RATE_LIMIT_MAX_REQUESTS,
    AVATAR_UPLOAD_RATE_LIMIT_MESSAGE,
  },
] = await Promise.all([
  import("../../../src/modules/uploads/routes/uploads.routes.js"),
  import("../../../src/modules/users/routes/users.routes.js"),
  import("../../../src/modules/users/models/user-profile.model.js"),
  import("../../../src/shared/rate-limit/rate-limit-bucket.model.js"),
  import("../../../src/middleware/request-id.middleware.js"),
  import("../../../src/middleware/error.middleware.js"),
  import("../../../src/modules/uploads/avatar-upload.constants.js"),
]);

const originalRateLimitFindOneAndUpdate = RateLimitBucket.findOneAndUpdate;

test.beforeEach(() => {
  const rateLimitModelMock = createInMemoryRateLimitModelMock();
  RateLimitBucket.findOneAndUpdate = rateLimitModelMock.findOneAndUpdate;
});

test.after(() => {
  RateLimitBucket.findOneAndUpdate = originalRateLimitFindOneAndUpdate;
  globalThis.fetch = originalFetch;
});

const pngBuffer = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02,
]);

const profileFixture = (overrides = {}) => ({
  _id: { toString: () => "profile-document-id" },
  authUserId: "authenticated-user",
  name: "Test Donor",
  email: "donor@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhamrai",
  role: "donor",
  status: "active",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  ...overrides,
});

const queryReturning = (result) => {
  const query = {
    selectedFields: undefined,
    select(fields) {
      this.selectedFields = fields;
      return this;
    },
    lean: async () => result,
  };

  return query;
};

const createTestApp = () => {
  const app = express();

  app.use(requestIdMiddleware);
  app.use("/api/uploads", uploadsRouter);
  app.use("/api/users", usersRouter);
  app.use(errorMiddleware);

  return app;
};

const createToken = async (userId) => {
  const issuer = new URL(process.env.BETTER_AUTH_URL).origin;
  return new SignJWT({ role: "donor" })
    .setProtectedHeader({
      alg: "EdDSA",
      kid: "upload-route-test-key",
    })
    .setIssuer(issuer)
    .setAudience(issuer)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
};

test("HTTP integration: public registration avatar upload returns only an approved URL", async () => {
  const response = await request(createTestApp())
    .post("/api/uploads/avatar")
    .attach("image", pngBuffer, {
      filename: "avatar.png",
      contentType: "image/png",
    });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    success: true,
    message: "Avatar uploaded successfully.",
    data: { url: approvedAvatarUrl },
  });
  assert.equal(JSON.stringify(response.body).includes("test-imgbb-key"), false);
  assert.equal(imgbbRequestCount, 1);
});

test("HTTP integration: public avatar upload rejects missing, unsupported, spoofed, and oversized files", async () => {
  const app = createTestApp();
  const requestCountBefore = imgbbRequestCount;

  const missingFile = await request(app).post("/api/uploads/avatar");
  assert.equal(missingFile.status, 400);
  assert.equal(missingFile.body.error.code, "VALIDATION_ERROR");
  assert.match(missingFile.body.message, /select an avatar image/);

  const unsupportedType = await request(app)
    .post("/api/uploads/avatar")
    .attach("image", pngBuffer, {
      filename: "avatar.svg",
      contentType: "image/svg+xml",
    });
  assert.equal(unsupportedType.status, 400);
  assert.equal(unsupportedType.body.error.code, "VALIDATION_ERROR");
  assert.match(unsupportedType.body.message, /JPEG, PNG, WebP, or GIF/);

  const spoofedType = await request(app)
    .post("/api/uploads/avatar")
    .attach("image", Buffer.from("not a real png"), {
      filename: "avatar.png",
      contentType: "image/png",
    });
  assert.equal(spoofedType.status, 400);
  assert.equal(spoofedType.body.error.code, "VALIDATION_ERROR");
  assert.match(spoofedType.body.message, /JPEG, PNG, WebP, or GIF/);

  const oversized = await request(app)
    .post("/api/uploads/avatar")
    .attach("image", Buffer.alloc(2 * 1024 * 1024 + 1), {
      filename: "avatar.png",
      contentType: "image/png",
    });
  assert.equal(oversized.status, 413);
  assert.equal(oversized.body.error.code, "VALIDATION_ERROR");
  assert.match(oversized.body.message, /2 MB or smaller/);

  assert.equal(imgbbRequestCount, requestCountBefore);
});

test("HTTP integration: public avatar upload maps provider failures to a safe error", async () => {
  imgbbResponseStatus = 200;
  imgbbResponseBody = {
    success: true,
    data: { url: "https://evil.example/avatar.png" },
  };

  const response = await request(createTestApp())
    .post("/api/uploads/avatar")
    .attach("image", pngBuffer, {
      filename: "avatar.png",
      contentType: "image/png",
    });

  assert.equal(response.status, 502);
  assert.equal(response.body.error.code, "SERVICE_UNAVAILABLE");
  assert.equal(
    response.body.message,
    "Unable to upload your avatar right now. Please try again.",
  );
  assert.equal(JSON.stringify(response.body).includes("evil.example"), false);
  assert.equal(JSON.stringify(response.body).includes("test-imgbb-key"), false);
});

test("HTTP integration: profile avatar upload requires authentication", async () => {
  const requestCountBefore = imgbbRequestCount;
  const response = await request(createTestApp())
    .post("/api/users/me/avatar")
    .attach("image", pngBuffer, {
      filename: "avatar.png",
      contentType: "image/png",
    });

  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, "UNAUTHENTICATED");
  assert.equal(imgbbRequestCount, requestCountBefore);
});

test("HTTP integration: authenticated profile avatar upload persists to the JWT identity only", async (t) => {
  const findOne = t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture()),
  );
  const updateQuery = queryReturning(
    profileFixture({ avatar: approvedAvatarUrl }),
  );
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => updateQuery,
  );
  const token = await createToken("authenticated-user");

  const response = await request(createTestApp())
    .post("/api/users/me/avatar")
    .set("Authorization", `Bearer ${token}`)
    .field("authUserId", "attacker-user")
    .attach("image", pngBuffer, {
      filename: "avatar.png",
      contentType: "image/png",
    });

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.url, approvedAvatarUrl);
  assert.equal(response.body.data.user.avatar, approvedAvatarUrl);
  assert.equal(JSON.stringify(response.body).includes("attacker-user"), false);
  assert.equal(JSON.stringify(response.body).includes("passwordHash"), false);
  assert.deepEqual(findOne.mock.calls[0].arguments[0], {
    authUserId: "authenticated-user",
  });
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments, [
    { authUserId: "authenticated-user" },
    { $set: { avatar: approvedAvatarUrl } },
    { new: true, runValidators: true },
  ]);
  assert.equal(
    updateQuery.selectedFields,
    "_id name email avatar bloodGroup district upazila role status volunteerApplication.status volunteerApplication.submittedAt volunteerApplication.reviewedAt createdAt updatedAt",
  );
});

test("HTTP integration: blocked user cannot upload a profile avatar", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture({ status: "blocked" })),
  );
  const requestCountBefore = imgbbRequestCount;
  const token = await createToken("blocked-user");

  const response = await request(createTestApp())
    .post("/api/users/me/avatar")
    .set("Authorization", `Bearer ${token}`)
    .attach("image", pngBuffer, {
      filename: "avatar.png",
      contentType: "image/png",
    });

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, "ACCOUNT_BLOCKED");
  assert.equal(imgbbRequestCount, requestCountBefore);
});

test("HTTP integration: provider failure during profile upload does not update the profile", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture()),
  );
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => queryReturning(profileFixture()),
  );
  imgbbResponseStatus = 500;
  imgbbResponseBody = { success: false };
  const token = await createToken("authenticated-user");

  const response = await request(createTestApp())
    .post("/api/users/me/avatar")
    .set("Authorization", `Bearer ${token}`)
    .attach("image", pngBuffer, {
      filename: "avatar.png",
      contentType: "image/png",
    });

  assert.equal(response.status, 502);
  assert.equal(response.body.error.code, "SERVICE_UNAVAILABLE");
  assert.equal(findOneAndUpdate.mock.callCount(), 0);
});

test("HTTP integration: public avatar upload is rate limited per client IP", async () => {
  const app = createTestApp();
  const requestCountBefore = imgbbRequestCount;

  for (
    let index = 0;
    index < AVATAR_UPLOAD_RATE_LIMIT_MAX_REQUESTS;
    index += 1
  ) {
    const response = await request(app).post("/api/uploads/avatar");
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, "VALIDATION_ERROR");
  }

  const limited = await request(app).post("/api/uploads/avatar");

  assert.equal(limited.status, 429);
  assert.equal(limited.body.error.code, "RATE_LIMITED");
  assert.equal(limited.body.message, AVATAR_UPLOAD_RATE_LIMIT_MESSAGE);

  const retryAfter = Number(limited.headers["retry-after"]);
  assert.ok(Number.isInteger(retryAfter));
  assert.ok(retryAfter >= 1 && retryAfter <= 600);
  assert.equal(imgbbRequestCount, requestCountBefore);
});
