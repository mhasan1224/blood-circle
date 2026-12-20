import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import request from "supertest";

import DonationRequest from "../../../src/modules/donation-requests/models/donation-request.model.js";
import { errorMiddleware } from "../../../src/middleware/error.middleware.js";
import { requestIdMiddleware } from "../../../src/middleware/request-id.middleware.js";
import donationRequestsRouter from "../../../src/modules/donation-requests/routes/donation-requests.routes.js";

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
