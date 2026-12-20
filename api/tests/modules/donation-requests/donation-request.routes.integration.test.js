import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import request from "supertest";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

import DonationRequest from "../../../src/modules/donation-requests/models/donation-request.model.js";
import UserProfile from "../../../src/modules/users/models/user-profile.model.js";
import { errorMiddleware } from "../../../src/middleware/error.middleware.js";
import { requestIdMiddleware } from "../../../src/middleware/request-id.middleware.js";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";
process.env.BETTER_AUTH_URL = "http://localhost:5000";

const originalFetch = globalThis.fetch;
const { privateKey, publicKey } = await generateKeyPair("EdDSA");
const publicJwk = {
  ...(await exportJWK(publicKey)),
  kid: "donation-requests-test-key",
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

const { default: donationRequestsRouter } = await import(
  "../../../src/modules/donation-requests/routes/donation-requests.routes.js"
);

test.after(() => {
  globalThis.fetch = originalFetch;
});

const REQUEST_ID = "0123456789abcdef01234567";

const createToken = async (userId) => {
  const issuer = new URL(process.env.BETTER_AUTH_URL).origin;

  return new SignJWT({})
    .setProtectedHeader({ alg: "EdDSA", kid: "donation-requests-test-key" })
    .setIssuer(issuer)
    .setAudience(issuer)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
};

const profileFixture = (overrides = {}) => ({
  _id: "fedcba987654321001234567",
  authUserId: "donor-one",
  name: "Donor One",
  email: "donor1@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhanmondi",
  role: "donor",
  status: "active",
  ...overrides,
});

const privateRecord = (overrides = {}) => ({
  _id: { toString: () => REQUEST_ID },
  requesterId: "donor-one",
  requesterName: "Donor One",
  requesterEmail: "donor1@example.com",
  assignedDonorId: null,
  assignedDonorName: null,
  assignedDonorEmail: null,
  recipientName: "Recipient Name",
  recipientDistrict: "Dhaka",
  recipientUpazila: "Dhanmondi",
  hospitalName: "City Hospital",
  fullAddress: "12 Example Road, Dhaka",
  bloodGroup: "O+",
  donationDate: new Date("2027-01-15T00:00:00.000Z"),
  donationTime: "10:30",
  requestMessage: "A patient urgently needs a blood donation.",
  status: "pending",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  ...overrides,
});

const createTestApp = () => {
  const app = express();
  app.use(requestIdMiddleware);
  app.use(express.json());
  app.use("/api/donation-requests", donationRequestsRouter);
  app.use(errorMiddleware);
  return app;
};

const queryReturning = (result) => ({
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
});

test("HTTP integration: public listing returns only approved pending fields", async (t) => {
  const record = {
    _id: { toString: () => "0123456789abcdef01234567" },
    recipientDistrict: "Dhaka",
    recipientUpazila: "Dhanmondi",
    bloodGroup: "O+",
    donationDate: new Date("2027-01-15T00:00:00.000Z"),
    donationTime: "10:30",
    status: "pending",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    requesterName: "Private Donor",
    requesterEmail: "private@example.com",
    fullAddress: "Private address",
    assignedDonorId: "assigned-donor-id",
    assignedDonorName: "Assigned Donor",
    assignedDonorEmail: "assigned@example.com",
  };

  t.mock.method(DonationRequest, "find", () =>
    queryReturning([record]),
  );
  t.mock.method(DonationRequest, "countDocuments", async () => 1);

  const response = await request(createTestApp())
    .get("/api/donation-requests/public")
    .expect(200);

  assert.equal(response.body.success, true);
  assert.deepEqual(Object.keys(response.body.data.requests[0]).sort(), [
    "bloodGroup",
    "createdAt",
    "donationDate",
    "donationTime",
    "id",
    "recipientDistrict",
    "recipientUpazila",
    "status",
  ]);
  assert.equal(response.body.data.requests[0].requesterEmail, undefined);
  assert.equal(response.body.data.pagination.totalItems, 1);
});

test("HTTP integration: private donation request routes require authentication", async () => {
  const app = createTestApp();
  const responses = await Promise.all([
    request(app).get("/api/donation-requests/my"),
    request(app).get("/api/donation-requests"),
    request(app).post("/api/donation-requests").send({}),
  ]);

  for (const response of responses) {
    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, "UNAUTHENTICATED");
    assert.ok(response.body.requestId);
  }
});

test("HTTP integration: requester cannot confirm their own pending request", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture({ authUserId: "donor-one", role: "donor" })),
  );
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => queryReturning(null),
  );
  t.mock.method(DonationRequest, "findById", () =>
    queryReturning(privateRecord({ requesterId: "donor-one", status: "pending" })),
  );
  const token = await createToken("donor-one");

  const response = await request(createTestApp())
    .post(`/api/donation-requests/${REQUEST_ID}/confirm-donation`)
    .set("Authorization", `Bearer ${token}`)
    .expect(403);

  assert.equal(response.body.success, false);
  assert.equal(response.body.error.code, "FORBIDDEN");
  assert.equal(
    response.body.message,
    "You cannot confirm your own donation request.",
  );
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    status: "pending",
    requesterId: { $ne: "donor-one" },
    assignedDonorId: null,
  });
});

test("HTTP integration: another eligible donor can confirm a pending request", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(
      profileFixture({
        authUserId: "donor-two",
        name: "Donor Two",
        email: "donor2@example.com",
        role: "donor",
      }),
    ),
  );
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () =>
      queryReturning(
        privateRecord({
          requesterId: "donor-one",
          status: "inprogress",
          assignedDonorId: "donor-two",
          assignedDonorName: "Donor Two",
          assignedDonorEmail: "donor2@example.com",
        }),
      ),
  );
  const token = await createToken("donor-two");

  const response = await request(createTestApp())
    .post(`/api/donation-requests/${REQUEST_ID}/confirm-donation`)
    .set("Authorization", `Bearer ${token}`)
    .expect(200);

  assert.equal(response.body.success, true);
  assert.equal(response.body.data.request.status, "inprogress");
  assert.deepEqual(response.body.data.request.assignedDonor, {
    id: "donor-two",
    name: "Donor Two",
    email: "donor2@example.com",
  });
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    status: "pending",
    requesterId: { $ne: "donor-two" },
    assignedDonorId: null,
  });
});

test("HTTP integration: second confirmation returns conflict without overwriting assigned donor", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(
      profileFixture({
        authUserId: "donor-three",
        name: "Donor Three",
        email: "donor3@example.com",
        role: "donor",
      }),
    ),
  );
  t.mock.method(DonationRequest, "findOneAndUpdate", () =>
    queryReturning(null),
  );
  t.mock.method(DonationRequest, "findById", () =>
    queryReturning(
      privateRecord({
        requesterId: "donor-one",
        status: "inprogress",
        assignedDonorId: "donor-two",
        assignedDonorName: "Donor Two",
        assignedDonorEmail: "donor2@example.com",
      }),
    ),
  );
  const token = await createToken("donor-three");

  const response = await request(createTestApp())
    .post(`/api/donation-requests/${REQUEST_ID}/confirm-donation`)
    .set("Authorization", `Bearer ${token}`)
    .expect(409);

  assert.equal(response.body.success, false);
  assert.equal(response.body.error.code, "CONFLICT");
});

for (const role of ["admin", "volunteer"]) {
  test(`HTTP integration: ${role} cannot confirm a pending request`, async (t) => {
    t.mock.method(UserProfile, "findOne", () =>
      queryReturning(profileFixture({ authUserId: `${role}-one`, role })),
    );
    const findOneAndUpdate = t.mock.method(
      DonationRequest,
      "findOneAndUpdate",
      () => queryReturning(privateRecord()),
    );
    const token = await createToken(`${role}-one`);

    const response = await request(createTestApp())
      .post(`/api/donation-requests/${REQUEST_ID}/confirm-donation`)
      .set("Authorization", `Bearer ${token}`)
      .expect(403);

    assert.equal(response.body.error.code, "FORBIDDEN");
    assert.equal(findOneAndUpdate.mock.calls.length, 0);
  });
}

test("HTTP integration: eligible donor can retrieve a public pending request without requester PII", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(
      profileFixture({
        authUserId: "donor-two",
        name: "Donor Two",
        email: "donor2@example.com",
        role: "donor",
      }),
    ),
  );
  const findOne = t.mock.method(DonationRequest, "findOne", () =>
    queryReturning(
      privateRecord({
        requesterId: "donor-one",
        requesterName: "Donor One",
        requesterEmail: "donor1@example.com",
        status: "pending",
        assignedDonorId: null,
      }),
    ),
  );
  const token = await createToken("donor-two");

  const response = await request(createTestApp())
    .get(`/api/donation-requests/${REQUEST_ID}`)
    .set("Authorization", `Bearer ${token}`)
    .expect(200);

  assert.equal(response.body.success, true);
  assert.equal(response.body.data.request.id, REQUEST_ID);
  assert.equal(response.body.data.request.status, "pending");
  assert.equal(response.body.data.request.assignedDonor, null);
  assert.equal(response.body.data.request.recipientName, "Recipient Name");
  assert.equal(response.body.data.request.hospitalName, "City Hospital");
  assert.equal(
    Object.hasOwn(response.body.data.request, "requesterId"),
    false,
  );
  assert.equal(
    Object.hasOwn(response.body.data.request, "requesterName"),
    false,
  );
  assert.equal(
    Object.hasOwn(response.body.data.request, "requesterEmail"),
    false,
  );
  assert.deepEqual(findOne.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    $or: [
      { requesterId: "donor-two" },
      { assignedDonorId: "donor-two" },
      { status: "pending", assignedDonorId: null },
    ],
  });
});

test("HTTP integration: requester and assigned donor receive full private request details", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture({ authUserId: "donor-one", role: "donor" })),
  );
  t.mock.method(DonationRequest, "findOne", () =>
    queryReturning(privateRecord({ requesterId: "donor-one", status: "done" })),
  );
  const requesterToken = await createToken("donor-one");

  const requesterResponse = await request(createTestApp())
    .get(`/api/donation-requests/${REQUEST_ID}`)
    .set("Authorization", `Bearer ${requesterToken}`)
    .expect(200);

  assert.equal(requesterResponse.body.data.request.requesterName, "Donor One");
  assert.equal(
    requesterResponse.body.data.request.requesterEmail,
    "donor1@example.com",
  );
  assert.equal(
    Object.hasOwn(requesterResponse.body.data.request, "requesterId"),
    false,
  );

  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(
      profileFixture({
        authUserId: "donor-two",
        name: "Donor Two",
        email: "donor2@example.com",
        role: "donor",
      }),
    ),
  );
  t.mock.method(DonationRequest, "findOne", () =>
    queryReturning(
      privateRecord({
        requesterId: "donor-one",
        status: "inprogress",
        assignedDonorId: "donor-two",
        assignedDonorName: "Donor Two",
        assignedDonorEmail: "donor2@example.com",
      }),
    ),
  );
  const assignedToken = await createToken("donor-two");

  const assignedResponse = await request(createTestApp())
    .get(`/api/donation-requests/${REQUEST_ID}`)
    .set("Authorization", `Bearer ${assignedToken}`)
    .expect(200);

  assert.equal(assignedResponse.body.data.request.requesterName, "Donor One");
  assert.equal(
    assignedResponse.body.data.request.requesterEmail,
    "donor1@example.com",
  );
  assert.deepEqual(assignedResponse.body.data.request.assignedDonor, {
    id: "donor-two",
    name: "Donor Two",
    email: "donor2@example.com",
  });
});

test("HTTP integration: donor cannot retrieve unrelated non-public requests", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(
      profileFixture({
        authUserId: "donor-three",
        name: "Donor Three",
        email: "donor3@example.com",
        role: "donor",
      }),
    ),
  );
  const findOne = t.mock.method(DonationRequest, "findOne", () =>
    queryReturning(null),
  );
  const token = await createToken("donor-three");

  const response = await request(createTestApp())
    .get(`/api/donation-requests/${REQUEST_ID}`)
    .set("Authorization", `Bearer ${token}`)
    .expect(404);

  assert.equal(response.body.error.code, "DONATION_REQUEST_NOT_FOUND");
  assert.deepEqual(findOne.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    $or: [
      { requesterId: "donor-three" },
      { assignedDonorId: "donor-three" },
      { status: "pending", assignedDonorId: null },
    ],
  });
});

for (const role of ["volunteer", "admin"]) {
  test(`HTTP integration: ${role} receives full private details for any request status`, async (t) => {
    t.mock.method(UserProfile, "findOne", () =>
      queryReturning(profileFixture({ authUserId: `${role}-one`, role })),
    );
    const findOne = t.mock.method(DonationRequest, "findOne", () =>
      queryReturning(
        privateRecord({ requesterId: "donor-one", status: "canceled" }),
      ),
    );
    const token = await createToken(`${role}-one`);

    const response = await request(createTestApp())
      .get(`/api/donation-requests/${REQUEST_ID}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    assert.equal(response.body.data.request.requesterName, "Donor One");
    assert.equal(
      response.body.data.request.requesterEmail,
      "donor1@example.com",
    );
    assert.equal(response.body.data.request.status, "canceled");
    assert.deepEqual(findOne.mock.calls[0].arguments[0], { _id: REQUEST_ID });
  });
}

test("HTTP integration: rejects non-canonical location on create and incomplete location on patch", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture({ authUserId: "donor-one", role: "donor" })),
  );
  const create = t.mock.method(DonationRequest, "create", async () =>
    privateRecord(),
  );
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => queryReturning(privateRecord()),
  );
  const token = await createToken("donor-one");

  await request(createTestApp())
    .post("/api/donation-requests")
    .set("Authorization", `Bearer ${token}`)
    .send({
      recipientName: "Recipient Name",
      recipientDistrict: "Dhaka",
      recipientUpazila: "Dhanmondi",
      hospitalName: "City Hospital",
      fullAddress: "12 Example Road, Dhaka",
      bloodGroup: "O+",
      donationDate: "2027-01-15",
      donationTime: "10:30",
      requestMessage: "A patient urgently needs a blood donation.",
    })
    .expect(400);

  await request(createTestApp())
    .patch(`/api/donation-requests/${REQUEST_ID}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ recipientDistrict: "Dhaka" })
    .expect(400);

  assert.equal(create.mock.callCount(), 0);
  assert.equal(findOneAndUpdate.mock.callCount(), 0);
});

test("HTTP integration: allows updating unrelated fields on a legacy-location request without altering its location", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture({ authUserId: "donor-one", role: "donor" })),
  );
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () =>
      queryReturning(
        privateRecord({
          recipientDistrict: "Dhaka",
          recipientUpazila: "Dhanmondi",
          hospitalName: "Updated Hospital",
        }),
      ),
  );
  const token = await createToken("donor-one");

  const response = await request(createTestApp())
    .patch(`/api/donation-requests/${REQUEST_ID}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ hospitalName: "Updated Hospital" })
    .expect(200);

  assert.equal(response.body.data.request.hospitalName, "Updated Hospital");
  assert.equal(response.body.data.request.recipientDistrict, "Dhaka");
  assert.equal(response.body.data.request.recipientUpazila, "Dhanmondi");
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[1], {
    $set: { hospitalName: "Updated Hospital" },
  });
});

test("HTTP integration: GET /my scopes results to requesterId across all statuses", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture({ authUserId: "donor-one", role: "donor" })),
  );
  const allOwnRecords = [
    privateRecord({ requesterId: "donor-one", status: "pending" }),
    privateRecord({ requesterId: "donor-one", status: "inprogress" }),
    privateRecord({ requesterId: "donor-one", status: "done" }),
    privateRecord({ requesterId: "donor-one", status: "canceled" }),
  ];
  const find = t.mock.method(DonationRequest, "find", () =>
    queryReturning(allOwnRecords),
  );
  t.mock.method(DonationRequest, "countDocuments", async () => 4);
  const token = await createToken("donor-one");

  const allResponse = await request(createTestApp())
    .get("/api/donation-requests/my")
    .set("Authorization", `Bearer ${token}`)
    .expect(200);

  assert.equal(allResponse.body.data.requests.length, 4);
  assert.deepEqual(
    allResponse.body.data.requests.map((item) => item.status),
    ["pending", "inprogress", "done", "canceled"],
  );
  assert.deepEqual(find.mock.calls[0].arguments[0], {
    requesterId: "donor-one",
  });

  await request(createTestApp())
    .get("/api/donation-requests/my?status=done")
    .set("Authorization", `Bearer ${token}`)
    .expect(200);

  assert.deepEqual(find.mock.calls[1].arguments[0], {
    requesterId: "donor-one",
    status: "done",
  });
});
