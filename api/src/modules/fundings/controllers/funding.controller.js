import { env } from "../../../config/env.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";
import {
  createCheckoutSession,
  getOwnFundingStatus,
  getPublicFundingSummary,
  listAllFundingContributions,
  listOwnFundingContributions,
  processStripeWebhook,
} from "../services/funding.service.js";
import { getStripeClient } from "../services/stripe-client.service.js";

const webhookUnavailable = () =>
  new AppError({
    message: "Stripe webhook processing is not configured.",
    statusCode: 503,
    code: ERROR_CODES.SERVICE_UNAVAILABLE,
  });

export const createFundingCheckout = async (req, res) => {
  const result = await createCheckoutSession(
    req.user,
    res.locals.amountMinor,
    getStripeClient(),
    res.locals.returnPath,
  );

  return res.status(201).json({
    success: true,
    message: "Checkout session created.",
    data: result,
  });
};

export const getOwnFundingHistory = async (req, res) => {
  const result = await listOwnFundingContributions(
    req.user,
    res.locals.fundingListQuery,
  );

  return res.status(200).json({
    success: true,
    message: "Your funding history was retrieved successfully.",
    data: result,
  });
};

export const getFundingHistory = async (_req, res) => {
  const result = await listAllFundingContributions(
    res.locals.fundingListQuery,
  );

  return res.status(200).json({
    success: true,
    message: "Funding history was retrieved successfully.",
    data: result,
  });
};

export const getFundingStatus = async (req, res) => {
  const result = await getOwnFundingStatus(
    req.user,
    res.locals.fundingStatusQuery.sessionId,
  );

  return res.status(200).json({
    success: true,
    message: "Funding status retrieved successfully.",
    data: result,
  });
};

export const getFundingSummary = async (_req, res) => {
  const result = await getPublicFundingSummary();

  return res.status(200).json({
    success: true,
    message: "Funding summary retrieved successfully.",
    data: result,
  });
};

export const receiveStripeWebhook = async (req, res) => {
  if (!env.PAYMENT_ENABLED || !env.STRIPE_WEBHOOK_SECRET) {
    throw webhookUnavailable();
  }

  const result = await processStripeWebhook(
    req.body,
    req.get("stripe-signature"),
    {
      stripe: getStripeClient(),
      webhookSecret: env.STRIPE_WEBHOOK_SECRET,
    },
  );

  return res.status(200).json({
    success: true,
    message: "Stripe event received.",
    data: result,
  });
};
