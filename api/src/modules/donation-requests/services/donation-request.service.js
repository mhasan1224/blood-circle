import DonationRequest from "../models/donation-request.model.js";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";

const REQUEST_CONTENT_FIELDS = [
  "recipientName",
  "recipientDistrict",
  "recipientUpazila",
  "hospitalName",
  "fullAddress",
  "bloodGroup",
  "donationDate",
  "donationTime",
  "requestMessage",
];

const PRIVATE_PROJECTION =
  "_id requesterId requesterName requesterEmail assignedDonorId assignedDonorName assignedDonorEmail recipientName recipientDistrict recipientUpazila hospitalName fullAddress bloodGroup donationDate donationTime requestMessage status createdAt updatedAt";
const PUBLIC_PROJECTION =
  "_id recipientDistrict recipientUpazila bloodGroup donationDate donationTime status createdAt";

const requestNotFound = () =>
  new AppError({
    message: "Donation request was not found.",
    statusCode: 404,
    code: ERROR_CODES.DONATION_REQUEST_NOT_FOUND,
  });

const forbidden = () =>
  new AppError({
    message: "You do not have permission to perform this action.",
    statusCode: 403,
    code: ERROR_CODES.FORBIDDEN,
  });

const conflict = (message = "The donation request status has changed.") =>
  new AppError({
    message,
    statusCode: 409,
    code: ERROR_CODES.CONFLICT,
  });

const validationError = () =>
  new AppError({
    message: "Donation request input is invalid.",
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
  });

const internalError = (message, cause) =>
  new AppError({
    message,
    statusCode: 500,
    code: ERROR_CODES.INTERNAL_SERVER_ERROR,
    cause,
  });

const rethrowOrWrap = (error, message) => {
  if (error instanceof AppError) {
    throw error;
  }

  throw internalError(message, error);
};

const dateOnly = (value) => value.toISOString().slice(0, 10);
const isoDateTime = (value) => value.toISOString();

const toPrivateRequest = (request) => ({
  id: request._id.toString(),
  requesterName: request.requesterName,
  requesterEmail: request.requesterEmail,
  assignedDonor: request.assignedDonorId
    ? {
        id: request.assignedDonorId,
        name: request.assignedDonorName,
        email: request.assignedDonorEmail,
      }
    : null,
  recipientName: request.recipientName,
  recipientDistrict: request.recipientDistrict,
  recipientUpazila: request.recipientUpazila,
  hospitalName: request.hospitalName,
  fullAddress: request.fullAddress,
  bloodGroup: request.bloodGroup,
  donationDate: dateOnly(request.donationDate),
  donationTime: request.donationTime,
  requestMessage: request.requestMessage,
  status: request.status,
  createdAt: isoDateTime(request.createdAt),
  updatedAt: isoDateTime(request.updatedAt),
});

const toDonorPendingRequest = (request) => ({
  id: request._id.toString(),
  assignedDonor: null,
  recipientName: request.recipientName,
  recipientDistrict: request.recipientDistrict,
  recipientUpazila: request.recipientUpazila,
  hospitalName: request.hospitalName,
  fullAddress: request.fullAddress,
  bloodGroup: request.bloodGroup,
  donationDate: dateOnly(request.donationDate),
  donationTime: request.donationTime,
  requestMessage: request.requestMessage,
  status: request.status,
  createdAt: isoDateTime(request.createdAt),
  updatedAt: isoDateTime(request.updatedAt),
});

const isAuthorizedPrivateViewer = (user, request) =>
  user.role === "volunteer" ||
  user.role === "admin" ||
  request.requesterId === user.id ||
  request.assignedDonorId === user.id;

const toPublicRequest = (request) => ({
  id: request._id.toString(),
  recipientDistrict: request.recipientDistrict,
  recipientUpazila: request.recipientUpazila,
  bloodGroup: request.bloodGroup,
  donationDate: dateOnly(request.donationDate),
  donationTime: request.donationTime,
  status: request.status,
  createdAt: isoDateTime(request.createdAt),
});

const toPagination = (page, limit, totalItems) => ({
  page,
  limit,
  totalItems,
  totalPages: Math.ceil(totalItems / limit),
});

const listRequests = async ({
  filter,
  page,
  limit,
  projection,
  serialize,
}) => {
  const skip = (page - 1) * limit;
  const [records, totalItems] = await Promise.all([
    DonationRequest.find(filter)
      .select(projection)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    DonationRequest.countDocuments(filter),
  ]);

  return {
    requests: records.map(serialize),
    pagination: toPagination(page, limit, totalItems),
  };
};

const findPrivateRequest = async (filter) =>
  DonationRequest.findOne(filter).select(PRIVATE_PROJECTION).lean();

const findPrivateRequestById = async (id) =>
  DonationRequest.findById(id).select(PRIVATE_PROJECTION).lean();

const requireRole = (user, roles) => {
  if (!user || !roles.includes(user.role)) {
    throw forbidden();
  }
};

const getUpdatePayload = (updates) => {
  if (
    !updates ||
    typeof updates !== "object" ||
    Array.isArray(updates)
  ) {
    throw validationError();
  }

  const payload = {};

  for (const field of REQUEST_CONTENT_FIELDS) {
    if (updates[field] !== undefined) {
      payload[field] =
        field === "donationDate"
          ? new Date(`${updates[field]}T00:00:00.000Z`)
          : updates[field];
    }
  }

  if (Object.keys(payload).length === 0) {
    throw validationError();
  }

  if (
    Object.keys(updates).some(
      (field) => !REQUEST_CONTENT_FIELDS.includes(field),
    )
  ) {
    throw validationError();
  }

  return payload;
};

export const createDonationRequest = async (user, input) => {
  requireRole(user, ["donor"]);

  const payload = getUpdatePayload(input);

  try {
    const request = await DonationRequest.create({
      ...payload,
      requesterId: user.id,
      requesterName: user.name,
      requesterEmail: user.email,
      status: "pending",
    });

    return toPrivateRequest(request);
  } catch (error) {
    rethrowOrWrap(error, "Unable to create the donation request.");
  }
};

export const listPublicDonationRequests = async ({ page, limit }) => {
  try {
    return await listRequests({
      filter: { status: "pending", assignedDonorId: null },
      page,
      limit,
      projection: PUBLIC_PROJECTION,
      serialize: toPublicRequest,
    });
  } catch (error) {
    rethrowOrWrap(error, "Unable to retrieve donation requests.");
  }
};

export const listOwnDonationRequests = async (user, options) => {
  requireRole(user, ["donor"]);

  const filter = { requesterId: user.id };

  if (options.status) {
    filter.status = options.status;
  }

  try {
    return await listRequests({
      filter,
      ...options,
      projection: PRIVATE_PROJECTION,
      serialize: toPrivateRequest,
    });
  } catch (error) {
    rethrowOrWrap(error, "Unable to retrieve your donation requests.");
  }
};

export const listAllDonationRequests = async (user, options) => {
  requireRole(user, ["volunteer", "admin"]);

  const filter = {};

  if (options.status) {
    filter.status = options.status;
  }

  if (options.bloodGroup) {
    filter.bloodGroup = options.bloodGroup;
  }

  try {
    return await listRequests({
      filter,
      ...options,
      projection: PRIVATE_PROJECTION,
      serialize: toPrivateRequest,
    });
  } catch (error) {
    rethrowOrWrap(error, "Unable to retrieve donation requests.");
  }
};

export const getDonationRequest = async (user, id) => {
  let filter = { _id: id };

  if (user?.role === "donor") {
    filter.$or = [
      { requesterId: user.id },
      { assignedDonorId: user.id },
      { status: "pending", assignedDonorId: null },
    ];
  } else if (user?.role !== "volunteer" && user?.role !== "admin") {
    throw forbidden();
  }

  try {
    const request = await findPrivateRequest(filter);

    if (!request) {
      throw requestNotFound();
    }

    if (isAuthorizedPrivateViewer(user, request)) {
      return toPrivateRequest(request);
    }

    if (request.status !== "pending" || request.assignedDonorId !== null) {
      throw requestNotFound();
    }

    return toDonorPendingRequest(request);
  } catch (error) {
    rethrowOrWrap(error, "Unable to retrieve the donation request.");
  }
};

export const updateDonationRequest = async (user, id, updates) => {
  requireRole(user, ["donor"]);

  const payload = getUpdatePayload(updates);
  const filter = { _id: id };

  if (user.role === "donor") {
    filter.requesterId = user.id;
    filter.status = "pending";
  }

  try {
    const request = await DonationRequest.findOneAndUpdate(
      filter,
      { $set: payload },
      { new: true, runValidators: true },
    )
      .select(PRIVATE_PROJECTION)
      .lean();

    if (request) {
      return toPrivateRequest(request);
    }

    const current = await findPrivateRequestById(id);

    if (!current || (user.role === "donor" && current.requesterId !== user.id)) {
      throw requestNotFound();
    }

    if (user.role === "donor" && current.status !== "pending") {
      throw conflict("Only pending requests can be edited.");
    }

    throw requestNotFound();
  } catch (error) {
    rethrowOrWrap(error, "Unable to update the donation request.");
  }
};

export const deleteDonationRequest = async (user, id) => {
  requireRole(user, ["donor", "admin"]);

  const filter = { _id: id };

  if (user.role === "donor") {
    filter.requesterId = user.id;
    filter.status = "pending";
  }

  try {
    const deleted = await DonationRequest.findOneAndDelete(filter)
      .select("_id")
      .lean();

    if (deleted) {
      return { id: deleted._id.toString() };
    }

    const current = await findPrivateRequestById(id);

    if (
      !current ||
      (user.role === "donor" &&
        current.requesterId !== user.id &&
        current.assignedDonorId !== user.id)
    ) {
      throw requestNotFound();
    }

    if (user.role === "donor" && current.status !== "pending") {
      throw conflict("Only pending requests can be deleted.");
    }

    throw requestNotFound();
  } catch (error) {
    rethrowOrWrap(error, "Unable to delete the donation request.");
  }
};

const getStatusUpdateFilter = (user, id, nextStatus) => {
  if (user.role === "donor") {
    if (!["done", "canceled"].includes(nextStatus)) {
      throw conflict("Donors may only complete or cancel in-progress requests.");
    }

    const authorizedDonors =
      nextStatus === "done"
        ? [{ assignedDonorId: user.id }]
        : [
            { requesterId: user.id },
            { assignedDonorId: user.id },
          ];

    return {
      _id: id,
      status: "inprogress",
      $or: authorizedDonors,
    };
  }

  if (user.role === "volunteer") {
    if (!["done", "canceled"].includes(nextStatus)) {
      throw conflict("Volunteers may only complete or cancel in-progress requests.");
    }

    return { _id: id, status: "inprogress" };
  }

  if (user.role === "admin") {
    if (nextStatus === "inprogress") {
      return { _id: id, status: "pending" };
    }

    if (["done", "canceled"].includes(nextStatus)) {
      return { _id: id, status: "inprogress" };
    }

    throw conflict("Completed or canceled requests cannot be reopened.");
  }

  throw forbidden();
};

export const updateDonationRequestStatus = async (user, id, nextStatus) => {
  requireRole(user, ["donor", "volunteer", "admin"]);

  const filter = getStatusUpdateFilter(user, id, nextStatus);

  try {
    const request = await DonationRequest.findOneAndUpdate(
      filter,
      { $set: { status: nextStatus } },
      { new: true, runValidators: true },
    )
      .select(PRIVATE_PROJECTION)
      .lean();

    if (request) {
      return toPrivateRequest(request);
    }

    const current = await findPrivateRequestById(id);

    if (!current || (user.role === "donor" && current.requesterId !== user.id)) {
      throw requestNotFound();
    }

    throw conflict();
  } catch (error) {
    rethrowOrWrap(error, "Unable to update the donation request status.");
  }
};

export const confirmDonationRequest = async (user, id) => {
  requireRole(user, ["donor"]);

  try {
    const request = await DonationRequest.findOneAndUpdate(
      {
        _id: id,
        status: "pending",
        requesterId: { $ne: user.id },
        assignedDonorId: null,
      },
      {
        $set: {
          status: "inprogress",
          assignedDonorId: user.id,
          assignedDonorName: user.name,
          assignedDonorEmail: user.email,
        },
      },
      { new: true, runValidators: true },
    )
      .select(PRIVATE_PROJECTION)
      .lean();

    if (request) {
      return toPrivateRequest(request);
    }

    const current = await findPrivateRequestById(id);

    if (!current) {
      throw requestNotFound();
    }

    if (current.requesterId === user.id) {
      throw new AppError({
        message: "You cannot confirm your own donation request.",
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
      });
    }

    throw conflict("This request is no longer available for confirmation.");
  } catch (error) {
    rethrowOrWrap(error, "Unable to confirm this donation request.");
  }
};
