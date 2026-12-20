import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import request from "supertest";

import { requestIdMiddleware } from "../../../src/middleware/request-id.middleware.js";
import { errorMiddleware } from "../../../src/middleware/error.middleware.js";
import UserProfile from "../../../src/modules/users/models/user-profile.model.js";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";
process.env.BETTER_AUTH_URL = "http://localhost:5000";

const { default: usersRouter } = await import(
  "../../../src/modules/users/routes/users.routes.js"
);

const createTestApp = () => {
  const app = express();

  app.use(requestIdMiddleware);
  app.use(express.json());
  app.use("/api/users", usersRouter);
  app.use(errorMiddleware);

  return app;
};

const listQueryReturning = (result) => ({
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

test("HTTP integration: public donor search returns only approved donor fields", async (t) => {
  const find = t.mock.method(UserProfile, "find", () =>
    listQueryReturning([
      {
        _id: "0123456789abcdef01234567",
        name: "Donor One",
        avatar: null,
        bloodGroup: "O+",
        district: "Dhaka",
        upazila: "Dhamrai",
        email: "private@example.com",
        authUserId: "private-auth-id",
        role: "donor",
        status: "active",
      },
    ]),
  );
  t.mock.method(UserProfile, "countDocuments", async () => 1);
  const findOne = t.mock.method(UserProfile, "findOne");

  const response = await request(createTestApp()).get(
    "/api/users/search-donors?bloodGroup=O%2B&divisionCode=BD30&district=dhaka&upazila=Dhamrai",
  );

  assert.equal(response.status, 200);
  assert.deepEqual(find.mock.calls[0].arguments[0], {
    role: "donor",
    status: "active",
    bloodGroup: "O+",
    district: /^Dhaka$/i,
    upazila: /^Dhamrai$/i,
  });
  assert.deepEqual(response.body.data.donors[0], {
    id: "0123456789abcdef01234567",
    name: "Donor One",
    avatar: null,
    bloodGroup: "O+",
    district: "Dhaka",
    upazila: "Dhamrai",
  });
  assert.deepEqual(response.body.data.pagination, {
    page: 1,
    limit: 10,
    totalItems: 1,
    totalPages: 1,
  });
  assert.equal(Object.hasOwn(response.body.data.donors[0], "email"), false);
  assert.equal(Object.hasOwn(response.body.data.donors[0], "authUserId"), false);
  assert.equal(Object.hasOwn(response.body.data.donors[0], "role"), false);
  assert.equal(Object.hasOwn(response.body.data.donors[0], "status"), false);
  assert.equal(findOne.mock.calls.length, 0);
});

test("HTTP integration: empty donor searches are rejected before database access", async (t) => {
  const find = t.mock.method(UserProfile, "find");
  const countDocuments = t.mock.method(UserProfile, "countDocuments");

  const response = await request(createTestApp()).get(
    "/api/users/search-donors",
  );

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, "VALIDATION_ERROR");
  assert.equal(find.mock.calls.length, 0);
  assert.equal(countDocuments.mock.calls.length, 0);
});
