import assert from "node:assert/strict";
import test from "node:test";

import DonationRequest from "../../../src/modules/donation-requests/models/donation-request.model.js";
import { getBangladeshDateOnly } from "../../../src/modules/donation-requests/donation-request-date.js";
import {
  confirmDonationRequest,
  createDonationRequest,
  deleteDonationRequest,
  getDonationRequest,
  listAllDonationRequests,
  listOwnDonationRequests,
  listPublicDonationRequests,
  updateDonationRequest,
  updateDonationRequestStatus,
} from "../../../src/modules/donation-requests/services/donation-request.service.js";

const REQUEST_ID = "0123456789abcdef01234567";

const privateRequest = (overrides = {}) => ({
  _id: { toString: () => REQUEST_ID },
  requesterId: "donor-auth-id",
  requesterName: "Donor One",
  requesterEmail: "donor@example.com",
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

const queryReturning = (result) => {
  const query = {
    selectedFields: undefined,
    sortFields: undefined,
    skipCount: undefined,
    limitCount: undefined,
    select(fields) {
      this.selectedFields = fields;
      return this;
    },
    sort(fields) {
      this.sortFields = fields;
      return this;
    },
    skip(count) {
      this.skipCount = count;
      return this;
    },
    limit(count) {
      this.limitCount = count;
      return this;
    },
    lean: async () => result,
  };

  return query;
};

const donor = {
  id: "donor-auth-id",
  name: "Donor One",
  email: "donor@example.com",
  role: "donor",
};

const requestContent = {
  recipientName: "Recipient Name",
  recipientDistrict: "Dhaka",
  recipientUpazila: "Dhanmondi",
  hospitalName: "City Hospital",
  fullAddress: "12 Example Road, Dhaka",
  bloodGroup: "O+",
  donationDate: "2027-01-15",
  donationTime: "10:30",
  requestMessage: "A patient urgently needs a blood donation.",
};

test("creates pending requests using the authenticated profile, not client identity", async (t) => {
  const created = privateRequest();
  const create = t.mock.method(
    DonationRequest,
    "create",
    async () => created,
  );

  const request = await createDonationRequest(donor, requestContent);

  assert.equal(create.mock.calls.length, 1);
  assert.deepEqual(create.mock.calls[0].arguments[0], {
    recipientName: "Recipient Name",
    recipientDistrict: "Dhaka",
    recipientUpazila: "Dhanmondi",
    hospitalName: "City Hospital",
    fullAddress: "12 Example Road, Dhaka",
    bloodGroup: "O+",
    donationDate: new Date("2027-01-15T00:00:00.000Z"),
    donationTime: "10:30",
    requestMessage: "A patient urgently needs a blood donation.",
    requesterId: "donor-auth-id",
    requesterName: "Donor One",
    requesterEmail: "donor@example.com",
    status: "pending",
  });
  assert.equal(request.status, "pending");
  assert.equal(Object.hasOwn(request, "requesterId"), false);
});

test("rejects admin and volunteer request creation", async (t) => {
  const create = t.mock.method(
    DonationRequest,
    "create",
    async () => privateRequest(),
  );

  await assert.rejects(
    createDonationRequest(
      { id: "admin-id", name: "Admin", email: "admin@example.com", role: "admin" },
      requestContent,
    ),
    { statusCode: 403, code: "FORBIDDEN" },
  );

  await assert.rejects(
    createDonationRequest(
      { id: "volunteer-id", name: "Volunteer", email: "volunteer@example.com", role: "volunteer" },
      requestContent,
    ),
    { statusCode: 403, code: "FORBIDDEN" },
  );
  assert.equal(create.mock.calls.length, 0);
});

test("public listings query pending requests and serialize only approved fields", async (t) => {
  const query = queryReturning([
    privateRequest({
      recipientName: "Private Recipient",
      hospitalName: "Private Hospital",
      fullAddress: "Private Address",
      requestMessage: "Private request message.",
    }),
  ]);
  const find = t.mock.method(DonationRequest, "find", () => query);
  const countDocuments = t.mock.method(
    DonationRequest,
    "countDocuments",
    async () => 1,
  );

  const result = await listPublicDonationRequests({ page: 1, limit: 10 });

  assert.deepEqual(find.mock.calls[0].arguments, [
    { status: "pending", assignedDonorId: null },
  ]);
  assert.equal(
    query.selectedFields,
    "_id recipientDistrict recipientUpazila bloodGroup donationDate donationTime status createdAt",
  );
  assert.deepEqual(result, {
    requests: [
      {
        id: REQUEST_ID,
        recipientDistrict: "Dhaka",
        recipientUpazila: "Dhanmondi",
        bloodGroup: "O+",
        donationDate: "2027-01-15",
        donationTime: "10:30",
        status: "pending",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ],
    pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
  });
  assert.deepEqual(countDocuments.mock.calls[0].arguments[0], {
    status: "pending",
    assignedDonorId: null,
  });
});

test("own and all-request lists scope records by the authorized user role", async (t) => {
  const ownQuery = queryReturning([privateRequest()]);
  const ownFind = t.mock.method(DonationRequest, "find", () => ownQuery);
  t.mock.method(DonationRequest, "countDocuments", async () => 1);

  const ownResult = await listOwnDonationRequests(donor, {
    page: 2,
    limit: 5,
    status: "pending",
  });

  assert.deepEqual(ownFind.mock.calls[0].arguments[0], {
    requesterId: "donor-auth-id",
    status: "pending",
  });
  assert.equal(ownQuery.skipCount, 5);
  assert.equal(ownResult.pagination.page, 2);

  const adminQuery = queryReturning([]);
  const adminFind = t.mock.method(DonationRequest, "find", () => adminQuery);
  t.mock.method(DonationRequest, "countDocuments", async () => 0);

  await listAllDonationRequests(
    { id: "admin-id", role: "admin" },
    { page: 1, limit: 10, bloodGroup: "A+" },
  );

  assert.deepEqual(adminFind.mock.calls[0].arguments[0], {
    bloodGroup: "A+",
  });
});

test("donors cannot retrieve unrelated non-public requests", async (t) => {
  const findOne = t.mock.method(
    DonationRequest,
    "findOne",
    () => queryReturning(null),
  );

  await assert.rejects(getDonationRequest(donor, REQUEST_ID), {
    statusCode: 404,
    code: "DONATION_REQUEST_NOT_FOUND",
  });
  assert.deepEqual(findOne.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    $or: [
      { requesterId: "donor-auth-id" },
      { assignedDonorId: "donor-auth-id" },
      { status: "pending", assignedDonorId: null },
    ],
  });
});

test("eligible donors can retrieve a public pending request without unrelated requester identity", async (t) => {
  const request = privateRequest({
    requesterId: "request-owner",
    requesterName: "Private Requester",
    requesterEmail: "private-requester@example.com",
    status: "pending",
    assignedDonorId: null,
  });
  t.mock.method(DonationRequest, "findOne", () => queryReturning(request));

  const result = await getDonationRequest(donor, REQUEST_ID);

  assert.equal(result.id, REQUEST_ID);
  assert.equal(result.status, "pending");
  assert.equal(result.assignedDonor, null);
  assert.equal(result.recipientName, request.recipientName);
  assert.equal(result.hospitalName, request.hospitalName);
  assert.equal(result.fullAddress, request.fullAddress);
  assert.equal(result.requestMessage, request.requestMessage);
  assert.equal(Object.hasOwn(result, "requesterId"), false);
  assert.equal(Object.hasOwn(result, "requesterName"), false);
  assert.equal(Object.hasOwn(result, "requesterEmail"), false);
});

test("requesters retain full private details for their own request", async (t) => {
  const request = privateRequest({
    requesterId: donor.id,
    status: "pending",
  });
  t.mock.method(DonationRequest, "findOne", () => queryReturning(request));

  const result = await getDonationRequest(donor, REQUEST_ID);

  assert.equal(result.requesterName, request.requesterName);
  assert.equal(result.requesterEmail, request.requesterEmail);
  assert.equal(Object.hasOwn(result, "requesterId"), false);
});

test("defense-in-depth blocks unrelated donor reads when a non-pending or assigned record is returned", async (t) => {
  t.mock.method(DonationRequest, "findOne", () =>
    queryReturning(
      privateRequest({
        requesterId: "request-owner",
        status: "inprogress",
        assignedDonorId: "someone-else",
      }),
    ),
  );

  await assert.rejects(getDonationRequest(donor, REQUEST_ID), {
    statusCode: 404,
    code: "DONATION_REQUEST_NOT_FOUND",
  });
});

test("volunteers and admins can retrieve full private details for any request", async (t) => {
  const request = privateRequest({
    requesterId: "request-owner",
    status: "canceled",
  });
  const findOne = t.mock.method(
    DonationRequest,
    "findOne",
    () => queryReturning(request),
  );

  for (const role of ["volunteer", "admin"]) {
    const result = await getDonationRequest(
      { id: `${role}-id`, role },
      REQUEST_ID,
    );

    assert.equal(result.requesterName, request.requesterName);
    assert.equal(result.requesterEmail, request.requesterEmail);
    assert.equal(result.status, "canceled");
  }

  assert.deepEqual(findOne.mock.calls[0].arguments[0], { _id: REQUEST_ID });
  assert.deepEqual(findOne.mock.calls[1].arguments[0], { _id: REQUEST_ID });
});

test("assigned donors can retrieve authorized private request details", async (t) => {
  const request = privateRequest({
    requesterId: "request-owner",
    assignedDonorId: donor.id,
    assignedDonorName: donor.name,
    assignedDonorEmail: donor.email,
  });
  const findOne = t.mock.method(
    DonationRequest,
    "findOne",
    () => queryReturning(request),
  );

  const result = await getDonationRequest(donor, REQUEST_ID);

  assert.deepEqual(findOne.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    $or: [
      { requesterId: donor.id },
      { assignedDonorId: donor.id },
      { status: "pending", assignedDonorId: null },
    ],
  });
  assert.equal(result.requesterName, request.requesterName);
  assert.equal(result.requesterEmail, request.requesterEmail);
  assert.deepEqual(result.assignedDonor, {
    id: donor.id,
    name: donor.name,
    email: donor.email,
  });
});

test("donors may edit only their own pending request content", async (t) => {
  const query = queryReturning(privateRequest({ recipientName: "New Name" }));
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => query,
  );

  const updated = await updateDonationRequest(donor, REQUEST_ID, {
    recipientName: "New Name",
  });

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments, [
    { _id: REQUEST_ID, requesterId: "donor-auth-id", status: "pending" },
    { $set: { recipientName: "New Name" } },
    { new: true, runValidators: true },
  ]);
  assert.equal(updated.recipientName, "New Name");
  assert.equal(query.selectedFields.includes("requesterId"), true);
});

test("donors cannot edit another request or a non-pending request; admins and volunteers cannot edit", async (t) => {
  t.mock.method(DonationRequest, "findOneAndUpdate", () =>
    queryReturning(null),
  );
  let current = privateRequest({ status: "inprogress" });
  t.mock.method(DonationRequest, "findById", () => queryReturning(current));

  await assert.rejects(
    updateDonationRequest(donor, REQUEST_ID, { recipientName: "New Name" }),
    { statusCode: 409, code: "CONFLICT" },
  );

  current = privateRequest({ requesterId: "other-donor" });
  await assert.rejects(
    updateDonationRequest(donor, REQUEST_ID, { recipientName: "New Name" }),
    { statusCode: 404, code: "DONATION_REQUEST_NOT_FOUND" },
  );

  await assert.rejects(
    updateDonationRequest(
      { id: "volunteer-id", role: "volunteer" },
      REQUEST_ID,
      { recipientName: "New Name" },
    ),
    { statusCode: 403, code: "FORBIDDEN" },
  );
  await assert.rejects(
    updateDonationRequest(
      { id: "admin-id", role: "admin" },
      REQUEST_ID,
      { recipientName: "New Name" },
    ),
    { statusCode: 403, code: "FORBIDDEN" },
  );
});

test("status updates use an atomic current-status and ownership filter", async (t) => {
  const query = queryReturning(
    privateRequest({ status: "done" }),
  );
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => query,
  );

  const updated = await updateDonationRequestStatus(
    { id: "volunteer-id", role: "volunteer" },
    REQUEST_ID,
    "done",
  );

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments, [
    { _id: REQUEST_ID, status: "inprogress" },
    { $set: { status: "done" } },
    { new: true, runValidators: true },
  ]);
  assert.equal(updated.status, "done");
});

test("request creator may cancel in progress but cannot mark done", async (t) => {
  const query = queryReturning(privateRequest({ status: "canceled" }));
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => query,
  );

  await updateDonationRequestStatus(donor, REQUEST_ID, "canceled");
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    status: "inprogress",
    $or: [
      { requesterId: donor.id },
      { assignedDonorId: donor.id },
    ],
  });
});

test("request creator cannot mark an unassigned request done", async (t) => {
  const current = privateRequest({
    status: "inprogress",
    assignedDonorId: "another-donor",
    assignedDonorName: "Another Donor",
    assignedDonorEmail: "another@example.com",
  });
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => queryReturning(null),
  );
  t.mock.method(DonationRequest, "findById", () => queryReturning(current));

  await assert.rejects(
    updateDonationRequestStatus(donor, REQUEST_ID, "done"),
    { statusCode: 409, code: "CONFLICT" },
  );
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    status: "inprogress",
    $or: [{ assignedDonorId: donor.id }],
  });
});

test("only the assigned donor can complete an in-progress request", async (t) => {
  const query = queryReturning(privateRequest({ status: "done" }));
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => query,
  );
  const assignedDonor = { ...donor, id: "assigned-id" };

  await updateDonationRequestStatus(assignedDonor, REQUEST_ID, "done");
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    status: "inprogress",
    $or: [{ assignedDonorId: assignedDonor.id }],
  });
});

test("assigned donors may cancel their in-progress request", async (t) => {
  const query = queryReturning(privateRequest({ status: "canceled" }));
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => query,
  );
  const assignedDonor = { ...donor, id: "assigned-id" };

  await updateDonationRequestStatus(assignedDonor, REQUEST_ID, "canceled");
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    status: "inprogress",
    $or: [
      { requesterId: assignedDonor.id },
      { assignedDonorId: assignedDonor.id },
    ],
  });
});

test("unassigned donors cannot update another donor's assigned request", async (t) => {
  t.mock.method(DonationRequest, "findOneAndUpdate", () =>
    queryReturning(null),
  );
  t.mock.method(DonationRequest, "findById", () =>
    queryReturning(
      privateRequest({
        requesterId: "request-owner",
        assignedDonorId: "assigned-id",
        status: "inprogress",
      }),
    ),
  );

  await assert.rejects(
    updateDonationRequestStatus(donor, REQUEST_ID, "canceled"),
    { statusCode: 404, code: "DONATION_REQUEST_NOT_FOUND" },
  );
});

test("enforces volunteer and admin status transitions", async (t) => {
  const query = queryReturning(privateRequest({ status: "inprogress" }));
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => query,
  );

  await updateDonationRequestStatus(
    { ...donor, role: "admin" },
    REQUEST_ID,
    "inprogress",
  );

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    status: "pending",
  });

  await updateDonationRequestStatus(
    { id: "admin-id", role: "admin" },
    REQUEST_ID,
    "done",
  );
  assert.deepEqual(findOneAndUpdate.mock.calls[1].arguments[0], {
    _id: REQUEST_ID,
    status: "inprogress",
  });

  await assert.rejects(
    updateDonationRequestStatus(donor, REQUEST_ID, "inprogress"),
    { statusCode: 409, code: "CONFLICT" },
  );
  await assert.rejects(
    updateDonationRequestStatus(
      { id: "admin-id", role: "admin" },
      REQUEST_ID,
      "pending",
    ),
    { statusCode: 409, code: "CONFLICT" },
  );

  await updateDonationRequestStatus(
    { id: "admin-id", role: "admin" },
    REQUEST_ID,
    "canceled",
  );
  assert.deepEqual(findOneAndUpdate.mock.calls[2].arguments[0], {
    _id: REQUEST_ID,
    status: "inprogress",
  });

  await assert.rejects(
    updateDonationRequestStatus(
      { id: "volunteer-id", role: "volunteer" },
      REQUEST_ID,
      "inprogress",
    ),
    { statusCode: 409, code: "CONFLICT" },
  );
  await assert.rejects(
    confirmDonationRequest(
      { id: "volunteer-id", role: "volunteer" },
      REQUEST_ID,
    ),
    { statusCode: 403, code: "FORBIDDEN" },
  );
});

test("donors may delete only their own pending requests; admins may delete any status", async (t) => {
  const query = queryReturning({ _id: { toString: () => REQUEST_ID } });
  const findOneAndDelete = t.mock.method(
    DonationRequest,
    "findOneAndDelete",
    () => query,
  );

  const deleted = await deleteDonationRequest(donor, REQUEST_ID);

  assert.deepEqual(findOneAndDelete.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    requesterId: "donor-auth-id",
    status: "pending",
  });
  assert.deepEqual(deleted, { id: REQUEST_ID });

  await deleteDonationRequest(
    { id: "admin-id", role: "admin" },
    REQUEST_ID,
  );
  assert.deepEqual(findOneAndDelete.mock.calls[1].arguments[0], {
    _id: REQUEST_ID,
  });

  await assert.rejects(
    deleteDonationRequest(
      { id: "volunteer-id", role: "volunteer" },
      REQUEST_ID,
    ),
    { statusCode: 403, code: "FORBIDDEN" },
  );
});

test("donors cannot delete another user's request or a non-pending request", async (t) => {
  t.mock.method(DonationRequest, "findOneAndDelete", () =>
    queryReturning(null),
  );
  let current = privateRequest({ status: "inprogress" });
  t.mock.method(DonationRequest, "findById", () => queryReturning(current));

  await assert.rejects(deleteDonationRequest(donor, REQUEST_ID), {
    statusCode: 409,
    code: "CONFLICT",
  });

  current = privateRequest({
    requesterId: "someone-else",
    status: "pending",
  });

  await assert.rejects(deleteDonationRequest(donor, REQUEST_ID), {
    statusCode: 404,
    code: "DONATION_REQUEST_NOT_FOUND",
  });
});

test("donation confirmation atomically assigns another eligible donor and prevents overwriting", async (t) => {
  const eligibleDonor = {
    id: "other-donor-auth-id",
    name: "Donor Two",
    email: "donor2@example.com",
    role: "donor",
  };
  const updatedQuery = queryReturning(
    privateRequest({
      status: "inprogress",
      assignedDonorId: eligibleDonor.id,
      assignedDonorName: eligibleDonor.name,
      assignedDonorEmail: eligibleDonor.email,
    }),
  );
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => updatedQuery,
  );

  const result = await confirmDonationRequest(eligibleDonor, REQUEST_ID);

  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments, [
    {
      _id: REQUEST_ID,
      status: "pending",
      requesterId: { $ne: eligibleDonor.id },
      assignedDonorId: null,
    },
    {
      $set: {
        status: "inprogress",
        assignedDonorId: eligibleDonor.id,
        assignedDonorName: eligibleDonor.name,
        assignedDonorEmail: eligibleDonor.email,
      },
    },
    { new: true, runValidators: true },
  ]);
  assert.equal(result.status, "inprogress");
  assert.deepEqual(result.assignedDonor, {
    id: eligibleDonor.id,
    name: eligibleDonor.name,
    email: eligibleDonor.email,
  });

  const secondUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => queryReturning(null),
  );
  t.mock.method(DonationRequest, "findById", () =>
    queryReturning(
      privateRequest({
        status: "inprogress",
        assignedDonorId: eligibleDonor.id,
        assignedDonorName: eligibleDonor.name,
        assignedDonorEmail: eligibleDonor.email,
      }),
    ),
  );

  const thirdDonor = {
    id: "third-donor-auth-id",
    name: "Donor Three",
    email: "donor3@example.com",
    role: "donor",
  };

  await assert.rejects(confirmDonationRequest(thirdDonor, REQUEST_ID), {
    statusCode: 409,
    code: "CONFLICT",
  });
  assert.deepEqual(secondUpdate.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    status: "pending",
    requesterId: { $ne: thirdDonor.id },
    assignedDonorId: null,
  });
});

test("donation confirmation rejects self-confirmation by the requester at the database and service layers", async (t) => {
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => queryReturning(null),
  );
  t.mock.method(DonationRequest, "findById", () =>
    queryReturning(privateRequest({ requesterId: donor.id, status: "pending" })),
  );

  await assert.rejects(confirmDonationRequest(donor, REQUEST_ID), {
    statusCode: 403,
    code: "FORBIDDEN",
    message: "You cannot confirm your own donation request.",
  });
  assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
    _id: REQUEST_ID,
    status: "pending",
    requesterId: { $ne: donor.id },
    assignedDonorId: null,
  });
});

test("donation confirmation rejects admin and volunteer roles", async (t) => {
  const findOneAndUpdate = t.mock.method(
    DonationRequest,
    "findOneAndUpdate",
    () => queryReturning(privateRequest({ status: "inprogress" })),
  );

  await assert.rejects(
    confirmDonationRequest({ id: "admin-id", role: "admin" }, REQUEST_ID),
    { statusCode: 403, code: "FORBIDDEN" },
  );
  await assert.rejects(
    confirmDonationRequest(
      { id: "volunteer-id", role: "volunteer" },
      REQUEST_ID,
    ),
    { statusCode: 403, code: "FORBIDDEN" },
  );
  assert.equal(findOneAndUpdate.mock.calls.length, 0);
});

test("donation validation uses Bangladesh calendar dates and rejects the past", async () => {
  const { validateCreateDonationRequest } = await import(
    "../../../src/modules/donation-requests/validations/donation-request.validation.js"
  );
  const runValidation = (donationDate) => {
    const req = {
      body: {
        ...requestContent,
        recipientUpazila: "Dhamrai",
        donationDate,
      },
    };
    const res = { locals: {} };
    let error;
    validateCreateDonationRequest(req, res, (nextError) => {
      error = nextError;
    });
    return error;
  };
  const today = getBangladeshDateOnly();

  assert.equal(runValidation(today), undefined);
  assert.equal(runValidation("2999-12-31"), undefined);
  assert.equal(runValidation("1900-01-01")?.code, "VALIDATION_ERROR");
  assert.equal(runValidation("2027-02-30")?.code, "VALIDATION_ERROR");
});
