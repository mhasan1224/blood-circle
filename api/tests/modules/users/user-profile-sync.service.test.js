import assert from "node:assert/strict";
import test from "node:test";

import UserProfile from "../../../src/modules/users/models/user-profile.model.js";
import { syncUserProfile } from "../../../src/modules/users/services/user-profile-sync.service.js";

const authUser = Object.freeze({
  id: "better-auth-user-id",
  name: "Blood Circle Donor",
  email: "Donor@Example.com",
  image: "https://i.ibb.co/abc123/avatar.png",
});

const registrationContext = (overrides = {}) => ({
  path: "/sign-up/email",
  body: {
    name: "Blood Circle Donor",
    email: "donor@example.com",
    password: "registration-password",
    confirmPassword: "registration-password",
    bloodGroup: "O+",
    divisionCode: "BD30",
    district: "Dhaka",
    upazila: "Dhamrai",
    ...overrides,
  },
});

test("maps registration fields to an allowlisted profile with server defaults", async (t) => {
  const updateOne = t.mock.method(UserProfile, "updateOne", async () => ({}));

  await syncUserProfile(authUser, registrationContext());

  assert.equal(updateOne.mock.callCount(), 1);
  assert.deepEqual(updateOne.mock.calls[0].arguments, [
    { authUserId: "better-auth-user-id" },
    {
      $setOnInsert: {
        authUserId: "better-auth-user-id",
        name: "Blood Circle Donor",
        email: "donor@example.com",
        avatar: "https://i.ibb.co/abc123/avatar.png",
        bloodGroup: "O+",
        district: "Dhaka",
        upazila: "Dhamrai",
        role: "donor",
        status: "active",
        volunteerApplication: {
          status: "not_applied",
          submittedAt: null,
          reviewedAt: null,
          reviewedByProfileId: null,
          history: [],
        },
      },
    },
    {
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  ]);
});

test("stores a pending volunteer application when registering as a volunteer", async (t) => {
  const updateOne = t.mock.method(UserProfile, "updateOne", async () => ({}));

  await syncUserProfile(
    authUser,
    registrationContext({ registrationRole: "volunteer" }),
  );

  const { $setOnInsert: fields } = updateOne.mock.calls[0].arguments[1];
  assert.equal(fields.role, "donor");
  assert.equal(fields.volunteerApplication.status, "pending");
  assert.ok(fields.volunteerApplication.submittedAt instanceof Date);
  assert.equal(fields.volunteerApplication.reviewedAt, null);
  assert.equal(fields.volunteerApplication.reviewedByProfileId, null);
  assert.equal(fields.volunteerApplication.history.length, 1);
  assert.equal(fields.volunteerApplication.history[0].status, "pending");
  assert.equal(fields.volunteerApplication.history[0].actorProfileId, null);
  assert.ok(fields.volunteerApplication.history[0].at instanceof Date);
});

test("maps a Google OAuth create to safe donor defaults without storing provider images", async (t) => {
  const updateOne = t.mock.method(UserProfile, "updateOne", async () => ({}));

  await syncUserProfile(
    {
      id: "google-user-id",
      name: "Google Donor",
      email: "Google.Donor@Example.com",
      emailVerified: true,
      image: "https://lh3.googleusercontent.com/a/photo",
    },
    { path: "/callback/:id", params: { id: "google" }, body: {} },
  );

  const { $setOnInsert: fields } = updateOne.mock.calls[0].arguments[1];
  assert.deepEqual(fields, {
    authUserId: "google-user-id",
    name: "Google Donor",
    email: "google.donor@example.com",
    avatar: null,
    bloodGroup: null,
    district: null,
    upazila: null,
    role: "donor",
    status: "active",
    volunteerApplication: {
      status: "not_applied",
      submittedAt: null,
      reviewedAt: null,
      reviewedByProfileId: null,
      history: [],
    },
  });
});

test("rejects Google profile creation when the provider email is not verified", async (t) => {
  const updateOne = t.mock.method(UserProfile, "updateOne", async () => ({}));

  for (const emailVerified of [false, undefined, null, "true"]) {
    await assert.rejects(
      syncUserProfile(
        {
          id: "google-user-id",
          name: "Google Donor",
          email: "google.donor@example.com",
          emailVerified,
        },
        { path: "/callback/:id", params: { id: "google" }, body: {} },
      ),
      /Google account email must be verified\./,
    );
  }

  assert.equal(updateOne.mock.callCount(), 0);
});

test("rejects other OAuth callback contexts", async (t) => {
  const updateOne = t.mock.method(UserProfile, "updateOne", async () => ({}));

  await assert.rejects(
    syncUserProfile(authUser, {
      path: "/callback/:id",
      params: { id: "github" },
      body: {},
    }),
    /Registration context is missing or invalid\./,
  );
  assert.equal(updateOne.mock.callCount(), 0);
});

test("never includes credentials, sessions, or tokens in the profile write", async (t) => {
  const updateOne = t.mock.method(UserProfile, "updateOne", async () => ({}));

  await syncUserProfile(authUser, registrationContext());

  const profileFields = updateOne.mock.calls[0].arguments[1].$setOnInsert;
  for (const sensitiveField of [
    "password",
    "confirmPassword",
    "session",
    "token",
    "jwt",
    "cookie",
  ]) {
    assert.equal(Object.hasOwn(profileFields, sensitiveField), false);
  }
});

test("stores null when Better Auth omits or provides a null image", async (t) => {
  const updateOne = t.mock.method(UserProfile, "updateOne", async () => ({}));

  await syncUserProfile({ ...authUser, image: undefined }, registrationContext());
  await syncUserProfile({ ...authUser, image: null }, registrationContext());

  assert.equal(updateOne.mock.callCount(), 2);
  for (const call of updateOne.mock.calls) {
    assert.equal(call.arguments[1].$setOnInsert.avatar, null);
  }
});

test("rejects invalid Better Auth image URLs before writing a profile", async (t) => {
  const updateOne = t.mock.method(UserProfile, "updateOne", async () => ({}));

  for (const image of [
    "http://i.ibb.co/abc123/avatar.png",
    "https://example.com/avatar.png",
    "https://sub.i.ibb.co/abc123/avatar.png",
    "https://user:password@i.ibb.co/abc123/avatar.png",
    "https://@i.ibb.co/abc123/avatar.png",
    "https://i.ibb.co:8443/abc123/avatar.png",
    "https://i.ibb.co/abc\\def/avatar.png",
    "malformed URL",
  ]) {
    await assert.rejects(
      syncUserProfile({ ...authUser, image }, registrationContext()),
      /Better Auth user image URL is invalid\./,
    );
  }

  assert.equal(updateOne.mock.callCount(), 0);
});

test("enforces the ImgBB URL policy in the user profile model", async () => {
  const validProfile = new UserProfile({
    authUserId: "better-auth-user-id",
    name: "Blood Circle Donor",
    email: "donor@example.com",
    avatar: "https://i.ibb.co/abc123/avatar.png",
  });
  await assert.doesNotReject(() => validProfile.validate());

  const profileWithoutAvatar = new UserProfile({
    authUserId: "better-auth-user-id",
    name: "Blood Circle Donor",
    email: "donor@example.com",
    avatar: null,
  });
  await assert.doesNotReject(() => profileWithoutAvatar.validate());

  const invalidProfile = new UserProfile({
    authUserId: "better-auth-user-id",
    name: "Blood Circle Donor",
    email: "donor@example.com",
    avatar: "https://example.com/avatar.png",
  });
  await assert.rejects(invalidProfile.validate(), (error) =>
    Boolean(error.errors.avatar),
  );
});

test("repeated and concurrent synchronization preserves the existing profile", async (t) => {
  let insertedProfile;
  const updateOne = t.mock.method(
    UserProfile,
    "updateOne",
    async (_filter, update) => {
      if (!insertedProfile) {
        insertedProfile = { ...update.$setOnInsert };
      }

      return {};
    },
  );

  await Promise.all([
    syncUserProfile(authUser, registrationContext()),
    syncUserProfile(
      { ...authUser, name: "Changed Name", email: "changed@example.com" },
      registrationContext({
        name: "Changed Name",
        email: "changed@example.com",
        bloodGroup: "A+",
        divisionCode: "BD20",
        district: "Chattogram",
        upazila: "Raozan",
      }),
    ),
  ]);

  assert.equal(updateOne.mock.callCount(), 2);
  assert.deepEqual(insertedProfile, {
    authUserId: "better-auth-user-id",
    name: "Blood Circle Donor",
    email: "donor@example.com",
    avatar: "https://i.ibb.co/abc123/avatar.png",
    bloodGroup: "O+",
    district: "Dhaka",
    upazila: "Dhamrai",
    role: "donor",
    status: "active",
    volunteerApplication: {
      status: "not_applied",
      submittedAt: null,
      reviewedAt: null,
      reviewedByProfileId: null,
      history: [],
    },
  });
  for (const call of updateOne.mock.calls) {
    assert.deepEqual(Object.keys(call.arguments[1]), ["$setOnInsert"]);
  }
});

test("rejects missing or invalid registration context before writing", async (t) => {
  const updateOne = t.mock.method(UserProfile, "updateOne", async () => ({}));

  for (const context of [
    null,
    { path: "/sign-in/email", body: registrationContext().body },
    {
      path: "/sign-up/email",
      body: { ...registrationContext().body, role: "admin" },
    },
  ]) {
    await assert.rejects(
      syncUserProfile(authUser, context),
      /Registration context is missing or invalid\./,
    );
  }

  assert.equal(updateOne.mock.callCount(), 0);
});

test("treats a duplicate-key race as success only when this profile exists", async (t) => {
  const duplicateKeyError = Object.assign(new Error("duplicate key"), {
    code: 11000,
  });
  t.mock.method(UserProfile, "updateOne", async () => {
    throw duplicateKeyError;
  });
  const exists = t.mock.method(UserProfile, "exists", async () => ({
    _id: "existing-profile",
  }));

  await syncUserProfile(authUser, registrationContext());

  assert.deepEqual(exists.mock.calls[0].arguments, [
    { authUserId: "better-auth-user-id" },
  ]);
});

test("reports a duplicate email conflict belonging to another profile", async (t) => {
  const duplicateKeyError = Object.assign(new Error("duplicate key"), {
    code: 11000,
  });
  t.mock.method(UserProfile, "updateOne", async () => {
    throw duplicateKeyError;
  });
  t.mock.method(UserProfile, "exists", async () => null);

  await assert.rejects(
    syncUserProfile(authUser, registrationContext()),
    /An application profile conflicts with an existing record\./,
  );
});

test("surfaces profile persistence failures without exposing database errors", async (t) => {
  t.mock.method(UserProfile, "updateOne", async () => {
    throw new Error("database failure with private details");
  });

  await assert.rejects(
    syncUserProfile(authUser, registrationContext()),
    (error) => {
      assert.equal(error.message, "Unable to synchronize the application profile.");
      assert.equal(error.message.includes("private details"), false);
      return true;
    },
  );
});
