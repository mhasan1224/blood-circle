import assert from "node:assert/strict";
import test from "node:test";

import UserProfile from "../../../src/modules/users/models/user-profile.model.js";
import {
  applyForVolunteer,
  getAdminVolunteerApplications,
  reviewVolunteerApplication,
} from "../../../src/modules/users/services/volunteer-application.service.js";
import { AppError } from "../../../src/shared/errors/app-error.js";
import { ERROR_CODES } from "../../../src/shared/errors/error-codes.js";

const PROFILE_ID = "0123456789abcdef01234567";
const ADMIN_PROFILE_ID = "fedcba987654321001234567";
const OTHER_PROFILE_ID = "aaaaaaaaaaaaaaaaaaaaaaaa";

const SAFE_PROJECTION =
  "_id name email avatar bloodGroup district upazila role status volunteerApplication.status volunteerApplication.submittedAt volunteerApplication.reviewedAt createdAt updatedAt";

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
  authUserId: "auth-user-1",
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
  passwordHash: "must-not-escape",
  session: "must-not-escape",
  ...overrides,
});

const donorActor = (overrides = {}) => ({
  id: "auth-user-1",
  profileId: PROFILE_ID,
  role: "donor",
  status: "active",
  ...overrides,
});

const adminActor = (overrides = {}) => ({
  id: "admin-auth-user",
  profileId: ADMIN_PROFILE_ID,
  role: "admin",
  status: "active",
  ...overrides,
});

const updateQueryReturning = (result) => {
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

const listQueryReturning = (result) => {
  const query = {
    selectedFields: undefined,
    sortFields: undefined,
    skipped: undefined,
    limited: undefined,
    select(fields) {
      this.selectedFields = fields;
      return this;
    },
    sort(fields) {
      this.sortFields = fields;
      return this;
    },
    skip(value) {
      this.skipped = value;
      return this;
    },
    limit(value) {
      this.limited = value;
      return this;
    },
    lean: async () => result,
  };

  return query;
};

const assertAppError = (error, statusCode, code) => {
  assert.ok(error instanceof AppError);
  assert.equal(error.statusCode, statusCode);
  if (code) {
    assert.equal(error.code, code);
  }
  return true;
};

test("active donor submits a pending volunteer application with history", async (t) => {
  const updated = profileFixture({
    volunteerApplication: applicationFixture({
      status: "pending",
      submittedAt: new Date("2026-01-03T00:00:00.000Z"),
      history: [
        {
          status: "pending",
          at: new Date("2026-01-03T00:00:00.000Z"),
          actorProfileId: null,
        },
      ],
    }),
  });
  const query = updateQueryReturning(updated);
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => query,
  );

  const profile = await applyForVolunteer(donorActor());

  const [filter, update, options] = findOneAndUpdate.mock.calls[0].arguments;
  assert.deepEqual(filter, {
    _id: PROFILE_ID,
    role: "donor",
    status: "active",
    $or: [
      {
        "volunteerApplication.status": {
          $in: ["not_applied", "rejected"],
        },
      },
      { volunteerApplication: { $exists: false } },
      { "volunteerApplication.status": { $exists: false } },
    ],
  });
  assert.equal(update.$set["volunteerApplication.status"], "pending");
  assert.ok(update.$set["volunteerApplication.submittedAt"] instanceof Date);
  assert.equal(update.$set["volunteerApplication.reviewedAt"], null);
  assert.equal(update.$set["volunteerApplication.reviewedByProfileId"], null);
  assert.equal(update.$push["volunteerApplication.history"].status, "pending");
  assert.equal(
    update.$push["volunteerApplication.history"].actorProfileId,
    null,
  );
  assert.ok(
    update.$push["volunteerApplication.history"].at instanceof Date,
  );
  assert.deepEqual(options, { new: true, runValidators: true });
  assert.equal(query.selectedFields, SAFE_PROJECTION);
  assert.equal(profile.role, "donor");
  assert.equal(profile.volunteerApplication.status, "pending");
  assert.equal(Object.hasOwn(profile, "passwordHash"), false);
  assert.equal(Object.hasOwn(profile, "session"), false);
});

test("rejected donor can reapply without losing previous history", async (t) => {
  const query = updateQueryReturning(
    profileFixture({
      volunteerApplication: applicationFixture({
        status: "pending",
        history: [
          { status: "pending", at: new Date("2026-01-01") },
          { status: "rejected", at: new Date("2026-01-02") },
          { status: "pending", at: new Date("2026-01-03") },
        ],
      }),
    }),
  );
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => query,
  );

  const profile = await applyForVolunteer(donorActor());

  const [filter, update] = findOneAndUpdate.mock.calls[0].arguments;
  assert.deepEqual(filter.$or[0], {
    "volunteerApplication.status": { $in: ["not_applied", "rejected"] },
  });
  assert.deepEqual(Object.keys(update).sort(), ["$push", "$set"]);
  assert.equal(update.$set["volunteerApplication.status"], "pending");
  assert.equal(update.$push["volunteerApplication.history"].status, "pending");
  assert.equal(profile.volunteerApplication.status, "pending");
});

test("only active donor actors may submit volunteer applications", async (t) => {
  const findOneAndUpdate = t.mock.method(UserProfile, "findOneAndUpdate");

  for (const actor of [
    null,
    donorActor({ profileId: undefined }),
    donorActor({ role: "volunteer" }),
    donorActor({ role: "admin" }),
    donorActor({ status: "blocked" }),
  ]) {
    await assert.rejects(
      applyForVolunteer(actor),
      (error) => assertAppError(error, 403, ERROR_CODES.FORBIDDEN),
    );
  }

  assert.equal(findOneAndUpdate.mock.callCount(), 0);
});

test("pending, approved, volunteer, blocked, and missing profiles cannot apply", async (t) => {
  t.mock.method(UserProfile, "findOneAndUpdate", () =>
    updateQueryReturning(null),
  );

  const cases = [
    [profileFixture({ volunteerApplication: applicationFixture({ status: "pending" }) }), 409, /already awaiting admin approval/],
    [profileFixture({ volunteerApplication: applicationFixture({ status: "approved" }) }), 409, /cannot be submitted again/],
    [profileFixture({ role: "volunteer" }), 409, /only available to donor accounts/],
    [profileFixture({ status: "blocked" }), 409, /Only active donor accounts/],
    [null, 404, /not found/],
  ];

  for (const [currentProfile, statusCode, messagePattern] of cases) {
    t.mock.method(
      UserProfile,
      "findById",
      () => updateQueryReturning(currentProfile),
    );

    await assert.rejects(
      applyForVolunteer(donorActor()),
      (error) => {
        assertAppError(error, statusCode);
        assert.match(error.message, messagePattern);
        return true;
      },
    );
  }
});

test("application persistence failures are mapped to safe internal errors", async (t) => {
  t.mock.method(UserProfile, "findOneAndUpdate", () => {
    throw new Error("private database detail");
  });

  await assert.rejects(applyForVolunteer(donorActor()), (error) => {
    assertAppError(error, 500, ERROR_CODES.INTERNAL_SERVER_ERROR);
    assert.equal(error.message.includes("private database detail"), false);
    return true;
  });
});

test("active admin lists applications filtered by status with pagination", async (t) => {
  const query = listQueryReturning([
    profileFixture({
      _id: OTHER_PROFILE_ID,
      volunteerApplication: applicationFixture({
        status: "pending",
        submittedAt: new Date("2026-01-03T00:00:00.000Z"),
      }),
    }),
  ]);
  const find = t.mock.method(UserProfile, "find", () => query);
  const countDocuments = t.mock.method(
    UserProfile,
    "countDocuments",
    async () => 12,
  );

  const result = await getAdminVolunteerApplications(adminActor(), {
    status: "pending",
    page: 2,
    limit: 5,
  });

  assert.deepEqual(find.mock.calls[0].arguments[0], {
    "volunteerApplication.status": "pending",
  });
  assert.deepEqual(countDocuments.mock.calls[0].arguments[0], {
    "volunteerApplication.status": "pending",
  });
  assert.equal(query.selectedFields, SAFE_PROJECTION);
  assert.deepEqual(query.sortFields, {
    "volunteerApplication.submittedAt": -1,
    _id: -1,
  });
  assert.equal(query.skipped, 5);
  assert.equal(query.limited, 5);
  assert.deepEqual(result.pagination, {
    page: 2,
    limit: 5,
    totalItems: 12,
    totalPages: 3,
  });
  assert.equal(result.applications[0].id, OTHER_PROFILE_ID);
  assert.equal(result.applications[0].volunteerApplication.status, "pending");
  assert.equal(Object.hasOwn(result.applications[0], "passwordHash"), false);
});

test("admin all-status filter includes every application status", async (t) => {
  const query = listQueryReturning([]);
  const find = t.mock.method(UserProfile, "find", () => query);
  t.mock.method(UserProfile, "countDocuments", async () => 0);

  await getAdminVolunteerApplications(adminActor(), {
    status: "all",
    page: 1,
    limit: 10,
  });

  assert.deepEqual(find.mock.calls[0].arguments[0], {
    "volunteerApplication.status": {
      $in: ["pending", "approved", "rejected"],
    },
  });
});

test("admin application listing enforces active admin and valid filters", async (t) => {
  const find = t.mock.method(UserProfile, "find");

  for (const admin of [
    null,
    adminActor({ role: "donor" }),
    adminActor({ role: "volunteer" }),
    adminActor({ status: "blocked" }),
    adminActor({ profileId: undefined }),
  ]) {
    await assert.rejects(
      getAdminVolunteerApplications(admin, {
        status: "pending",
        page: 1,
        limit: 10,
      }),
      (error) => assertAppError(error, 403, ERROR_CODES.FORBIDDEN),
    );
  }

  for (const status of ["not_applied", "unknown", ""]) {
    await assert.rejects(
      getAdminVolunteerApplications(adminActor(), {
        status,
        page: 1,
        limit: 10,
      }),
      (error) =>
        assertAppError(error, 400, ERROR_CODES.VALIDATION_ERROR),
    );
  }

  assert.equal(find.mock.callCount(), 0);
});

test("approval atomically grants volunteer role and records the decision", async (t) => {
  const reviewedAt = new Date("2026-01-04T00:00:00.000Z");
  const query = updateQueryReturning(
    profileFixture({
      role: "volunteer",
      volunteerApplication: applicationFixture({
        status: "approved",
        reviewedAt,
        reviewedByProfileId: ADMIN_PROFILE_ID,
      }),
    }),
  );
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => query,
  );

  const profile = await reviewVolunteerApplication(
    adminActor(),
    PROFILE_ID,
    "approve",
  );

  const [filter, update, options] = findOneAndUpdate.mock.calls[0].arguments;
  assert.deepEqual(filter, {
    _id: PROFILE_ID,
    role: "donor",
    "volunteerApplication.status": "pending",
    status: "active",
  });
  assert.equal(update.$set.role, "volunteer");
  assert.equal(update.$set["volunteerApplication.status"], "approved");
  assert.ok(update.$set["volunteerApplication.reviewedAt"] instanceof Date);
  assert.equal(
    update.$set["volunteerApplication.reviewedByProfileId"],
    ADMIN_PROFILE_ID,
  );
  assert.equal(update.$push["volunteerApplication.history"].status, "approved");
  assert.equal(
    update.$push["volunteerApplication.history"].actorProfileId,
    ADMIN_PROFILE_ID,
  );
  assert.ok(
    update.$push["volunteerApplication.history"].at instanceof Date,
  );
  assert.deepEqual(options, { new: true, runValidators: true });
  assert.equal(query.selectedFields, SAFE_PROJECTION);
  assert.equal(profile.role, "volunteer");
  assert.equal(profile.volunteerApplication.status, "approved");
});

test("rejection keeps donor role and records the decision", async (t) => {
  const query = updateQueryReturning(
    profileFixture({
      role: "donor",
      volunteerApplication: applicationFixture({
        status: "rejected",
        reviewedAt: new Date("2026-01-04T00:00:00.000Z"),
        reviewedByProfileId: ADMIN_PROFILE_ID,
      }),
    }),
  );
  const findOneAndUpdate = t.mock.method(
    UserProfile,
    "findOneAndUpdate",
    () => query,
  );

  const profile = await reviewVolunteerApplication(
    adminActor(),
    PROFILE_ID,
    "reject",
  );

  const [filter, update] = findOneAndUpdate.mock.calls[0].arguments;
  assert.deepEqual(filter, {
    _id: PROFILE_ID,
    role: "donor",
    "volunteerApplication.status": "pending",
  });
  assert.equal(update.$set.role, undefined);
  assert.equal(update.$set["volunteerApplication.status"], "rejected");
  assert.equal(update.$set["volunteerApplication.reviewedByProfileId"], ADMIN_PROFILE_ID);
  assert.equal(update.$push["volunteerApplication.history"].status, "rejected");
  assert.equal(profile.role, "donor");
  assert.equal(profile.volunteerApplication.status, "rejected");
});

test("review requires an active admin other than the applicant", async (t) => {
  const findOneAndUpdate = t.mock.method(UserProfile, "findOneAndUpdate");

  for (const admin of [
    null,
    adminActor({ role: "donor" }),
    adminActor({ role: "volunteer" }),
    adminActor({ status: "blocked" }),
    adminActor({ profileId: undefined }),
  ]) {
    await assert.rejects(
      reviewVolunteerApplication(admin, PROFILE_ID, "approve"),
      (error) => assertAppError(error, 403, ERROR_CODES.FORBIDDEN),
    );
  }

  await assert.rejects(
    reviewVolunteerApplication(adminActor(), ADMIN_PROFILE_ID, "approve"),
    (error) => {
      assertAppError(error, 403, ERROR_CODES.FORBIDDEN);
      assert.match(error.message, /cannot review your own/);
      return true;
    },
  );

  for (const decision of ["approved", "pending", "", null]) {
    await assert.rejects(
      reviewVolunteerApplication(adminActor(), PROFILE_ID, decision),
      (error) => assertAppError(error, 409, ERROR_CODES.CONFLICT),
    );
  }

  assert.equal(findOneAndUpdate.mock.callCount(), 0);
});

test("conflicting, repeated, blocked, volunteer, and missing reviews are rejected", async (t) => {
  t.mock.method(UserProfile, "findOneAndUpdate", () =>
    updateQueryReturning(null),
  );

  const cases = [
    [profileFixture({ role: "volunteer", volunteerApplication: applicationFixture({ status: "approved" }) }), "approve", 409, /Only donor accounts/],
    [profileFixture({ volunteerApplication: applicationFixture({ status: "approved" }) }), "approve", 409, /Only pending/],
    [profileFixture({ volunteerApplication: applicationFixture({ status: "rejected" }) }), "reject", 409, /Only pending/],
    [profileFixture({ status: "blocked", volunteerApplication: applicationFixture({ status: "pending" }) }), "approve", 409, /Only active applicants/],
    [null, "approve", 404, /not found/],
  ];

  for (const [currentProfile, decision, statusCode, messagePattern] of cases) {
    t.mock.method(
      UserProfile,
      "findById",
      () => updateQueryReturning(currentProfile),
    );

    await assert.rejects(
      reviewVolunteerApplication(adminActor(), PROFILE_ID, decision),
      (error) => {
        assertAppError(error, statusCode);
        assert.match(error.message, messagePattern);
        return true;
      },
    );
  }
});

test("review database failures are mapped to safe internal errors", async (t) => {
  t.mock.method(UserProfile, "findOneAndUpdate", () => {
    throw new Error("private database detail");
  });

  await assert.rejects(
    reviewVolunteerApplication(adminActor(), PROFILE_ID, "approve"),
    (error) => {
      assertAppError(error, 500, ERROR_CODES.INTERNAL_SERVER_ERROR);
      assert.equal(error.message.includes("private database detail"), false);
      return true;
    },
  );
});
