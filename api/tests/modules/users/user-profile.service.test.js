import assert from "node:assert/strict";
import test from "node:test";

import UserProfile from "../../../src/modules/users/models/user-profile.model.js";
import {
  getOwnUserProfile,
  updateOwnUserAvatar,
  updateOwnUserProfile,
} from "../../../src/modules/users/services/user-profile.service.js";
import { AppError } from "../../../src/shared/errors/app-error.js";
import { ERROR_CODES } from "../../../src/shared/errors/error-codes.js";

const profileFixture = () => ({
  _id: { toString: () => "profile-document-id" },
  authUserId: "auth-user-1",
  name: "Donor One",
  email: "donor@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhamrai",
  role: "donor",
  status: "active",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  password: "must-not-escape",
  passwordHash: "must-not-escape",
  session: "must-not-escape",
  token: "must-not-escape",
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

test("retrieves and serializes only the authenticated user's safe profile", async (t) => {
  const query = queryReturning(profileFixture());
  const findOne = t.mock.method(UserProfile, "findOne", () => query);

  const profile = await getOwnUserProfile("auth-user-1");

  assert.deepEqual(findOne.mock.calls[0].arguments, [
    { authUserId: "auth-user-1" },
  ]);
  const expectedProjection =
    "_id name email avatar bloodGroup district upazila role status volunteerApplication.status volunteerApplication.submittedAt volunteerApplication.reviewedAt createdAt updatedAt";
  assert.equal(query.selectedFields, expectedProjection);
  assert.deepEqual(profile, {
    id: "profile-document-id",
    name: "Donor One",
    email: "donor@example.com",
    avatar: null,
    bloodGroup: "O+",
    district: "Dhaka",
    upazila: "Dhamrai",
    role: "donor",
    status: "active",
    volunteerApplication: {
      status: "not_applied",
      submittedAt: null,
      reviewedAt: null,
    },
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  });
  assert.equal(Object.hasOwn(profile, "authUserId"), false);
  assert.equal(Object.hasOwn(profile, "passwordHash"), false);
  assert.equal(Object.hasOwn(profile, "session"), false);
  assert.equal(Object.hasOwn(profile, "token"), false);
});

test("returns a not-found AppError when the user's profile is missing", async (t) => {
  t.mock.method(UserProfile, "findOne", () => queryReturning(null));

  await assert.rejects(getOwnUserProfile("auth-user-1"), (error) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 404);
    assert.equal(error.code, ERROR_CODES.USER_NOT_FOUND);
    return true;
  });
});

test("updates only allowlisted fields for the authenticated user's authUserId", async (t) => {
  const updatedProfile = profileFixture();
  const query = queryReturning(updatedProfile);
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => query,
  );

  const profile = await updateOwnUserProfile("auth-user-1", {
    name: "Updated Donor",
    bloodGroup: "A+",
    district: "Gazipur",
    upazila: "Gazipur Sadar",
  });

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments, [
    { authUserId: "auth-user-1" },
    {
      $set: {
        name: "Updated Donor",
        bloodGroup: "A+",
        district: "Gazipur",
        upazila: "Gazipur Sadar",
      },
    },
    { new: true, runValidators: true },
  ]);
  assert.equal(query.selectedFields, "_id name email avatar bloodGroup district upazila role status volunteerApplication.status volunteerApplication.submittedAt volunteerApplication.reviewedAt createdAt updatedAt");
  assert.equal(profile.id, "profile-document-id");
  assert.equal(Object.hasOwn(profile, "passwordHash"), false);
});

test("does not use a client identifier to select a different profile", async (t) => {
  const query = queryReturning(profileFixture());
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => query,
  );

  await updateOwnUserProfile("authenticated-user-id", {
    name: "Updated Donor",
  });

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    authUserId: "authenticated-user-id",
  });
});

test("rejects an empty direct service update", async () => {
  await assert.rejects(
    updateOwnUserProfile("auth-user-1", {}),
    (error) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.code, ERROR_CODES.VALIDATION_ERROR);
      return true;
    },
  );
});

test("does not expose database details from profile reads or updates", async (t) => {
  t.mock.method(UserProfile, "findOne", () => {
    throw new Error("private database detail");
  });
  t.mock.method(UserProfile, "findOneAndUpdate", () => {
    throw new Error("private database detail");
  });

  for (const operation of [
    getOwnUserProfile("auth-user-1"),
    updateOwnUserProfile("auth-user-1", { name: "Updated Donor" }),
    updateOwnUserAvatar(
      "auth-user-1",
      "https://i.ibb.co/abc123/avatar.png",
    ),
  ]) {
    await assert.rejects(operation, (error) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 500);
      assert.equal(error.code, ERROR_CODES.INTERNAL_SERVER_ERROR);
      assert.equal(error.message.includes("private database detail"), false);
      return true;
    });
  }
});

test("persists only an approved avatar URL for the authenticated profile", async (t) => {
  const avatarUrl = "https://i.ibb.co/abc123/avatar.png";
  const query = queryReturning({
    ...profileFixture(),
    avatar: avatarUrl,
  });
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => query,
  );

  const profile = await updateOwnUserAvatar("auth-user-1", avatarUrl);

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments, [
    { authUserId: "auth-user-1" },
    { $set: { avatar: avatarUrl } },
    { new: true, runValidators: true },
  ]);
  assert.equal(
    query.selectedFields,
    "_id name email avatar bloodGroup district upazila role status volunteerApplication.status volunteerApplication.submittedAt volunteerApplication.reviewedAt createdAt updatedAt",
  );
  assert.equal(profile.avatar, avatarUrl);
  assert.equal(Object.hasOwn(profile, "authUserId"), false);
});

test("rejects unapproved avatar URLs without updating the profile", async (t) => {
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => queryReturning(profileFixture()),
  );

  for (const avatarUrl of [
    "http://i.ibb.co/abc123/avatar.png",
    "https://evil.example/abc123/avatar.png",
    "https://sub.i.ibb.co/abc123/avatar.png",
    "https://user:password@i.ibb.co/abc123/avatar.png",
    "https://i.ibb.co:8443/abc123/avatar.png",
    "https://i.ibb.co/abc\\def/avatar.png",
    "https://i.ibb.co/abc123/avatar.png ",
  ]) {
    await assert.rejects(
      updateOwnUserAvatar("auth-user-1", avatarUrl),
      (error) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 400);
        assert.equal(error.code, ERROR_CODES.VALIDATION_ERROR);
        assert.equal(error.message, "Avatar URL is invalid.");
        return true;
      },
    );
  }

  assert.equal(findOneAndUpdate.mock.callCount(), 0);
});
