import assert from "node:assert/strict";
import test from "node:test";

import UserProfile from "../../../src/modules/users/models/user-profile.model.js";
import {
  getMyProfile,
  updateMyProfile,
} from "../../../src/modules/users/controllers/user-profile.controller.js";

const profileFixture = () => ({
  _id: { toString: () => "profile-document-id" },
  name: "Donor One",
  email: "donor@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhanmondi",
  role: "donor",
  status: "active",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
});

const queryReturning = (result) => ({
  select() {
    return this;
  },
  lean: async () => result,
});

const createResponse = () => ({
  statusCode: undefined,
  body: undefined,
  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("GET controller identifies the owner from req.user and returns safe data", async (t) => {
  const findOne = t.mock.method(
    UserProfile,
    "findOne",
    () => queryReturning(profileFixture()),
  );
  const res = createResponse();

  await getMyProfile(
    {
      user: { id: "authenticated-user-id" },
      query: { authUserId: "another-user-id" },
    },
    res,
  );

  assert.deepEqual(findOne.mock.calls[0].arguments[0], {
    authUserId: "authenticated-user-id",
  });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(Object.keys(res.body.data.user), [
    "id",
    "name",
    "email",
    "avatar",
    "bloodGroup",
    "district",
    "upazila",
    "role",
    "status",
    "volunteerApplication",
    "createdAt",
    "updatedAt",
  ]);
});

test("PATCH controller updates only the authenticated user's validated fields", async (t) => {
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () =>
      queryReturning({
        ...profileFixture(),
        name: "Updated Donor",
        bloodGroup: "A+",
      }),
  );
  const res = createResponse();
  res.locals = {
    profileUpdate: {
      name: "Updated Donor",
      bloodGroup: "A+",
    },
  };

  await updateMyProfile(
    {
      user: { id: "authenticated-user-id" },
      body: { authUserId: "another-user-id", role: "admin" },
    },
    res,
  );

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    authUserId: "authenticated-user-id",
  });
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[1], {
    $set: {
      name: "Updated Donor",
      bloodGroup: "A+",
    },
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.user.name, "Updated Donor");
  assert.equal(res.body.data.user.bloodGroup, "A+");
});
