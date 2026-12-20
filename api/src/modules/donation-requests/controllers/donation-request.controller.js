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
} from "../services/donation-request.service.js";

export const createRequest = async (req, res) => {
  const donationRequest = await createDonationRequest(
    req.user,
    res.locals.donationRequestInput,
  );

  return res.status(201).json({
    success: true,
    message: "Donation request created successfully.",
    data: { request: donationRequest },
  });
};

export const getPublicRequests = async (_req, res) => {
  const result = await listPublicDonationRequests(
    res.locals.donationRequestQuery,
  );

  return res.status(200).json({
    success: true,
    message: "Donation requests retrieved successfully.",
    data: result,
  });
};

export const getOwnRequests = async (req, res) => {
  const result = await listOwnDonationRequests(
    req.user,
    res.locals.donationRequestQuery,
  );

  return res.status(200).json({
    success: true,
    message: "Your donation requests were retrieved successfully.",
    data: result,
  });
};

export const getAllRequests = async (req, res) => {
  const result = await listAllDonationRequests(
    req.user,
    res.locals.donationRequestQuery,
  );

  return res.status(200).json({
    success: true,
    message: "Donation requests retrieved successfully.",
    data: result,
  });
};

export const getRequest = async (req, res) => {
  const donationRequest = await getDonationRequest(
    req.user,
    res.locals.donationRequestId,
  );

  return res.status(200).json({
    success: true,
    message: "Donation request retrieved successfully.",
    data: { request: donationRequest },
  });
};

export const updateRequest = async (req, res) => {
  const donationRequest = await updateDonationRequest(
    req.user,
    res.locals.donationRequestId,
    res.locals.donationRequestInput,
  );

  return res.status(200).json({
    success: true,
    message: "Donation request updated successfully.",
    data: { request: donationRequest },
  });
};

export const removeRequest = async (req, res) => {
  const result = await deleteDonationRequest(
    req.user,
    res.locals.donationRequestId,
  );

  return res.status(200).json({
    success: true,
    message: "Donation request deleted successfully.",
    data: result,
  });
};

export const updateRequestStatus = async (req, res) => {
  const donationRequest = await updateDonationRequestStatus(
    req.user,
    res.locals.donationRequestId,
    res.locals.donationRequestStatus.status,
  );

  return res.status(200).json({
    success: true,
    message: "Donation request status updated successfully.",
    data: { request: donationRequest },
  });
};

export const confirmRequest = async (req, res) => {
  const donationRequest = await confirmDonationRequest(
    req.user,
    res.locals.donationRequestId,
  );

  return res.status(200).json({
    success: true,
    message: "Your donation confirmation was recorded.",
    data: { request: donationRequest },
  });
};
