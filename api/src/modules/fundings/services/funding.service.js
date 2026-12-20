import Payment from "../models/payment.model.js";
import { env } from "../../../config/env.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";

const paymentError = (message, statusCode, code, cause) =>
  new AppError({ message, statusCode, code, cause });

const internalError = (message, cause) =>
  paymentError(message, 500, ERROR_CODES.INTERNAL_SERVER_ERROR, cause);

const notFound = () =>
  paymentError("Funding record was not found.", 404, ERROR_CODES.NOT_FOUND);

const invalidWebhook = () =>
  paymentError(
    "Stripe webhook signature or payload is invalid.",
    400,
    ERROR_CODES.BAD_REQUEST,
  );

const stripeUnavailable = (cause) =>
  paymentError(
    "Unable to start Stripe Checkout. Please try again.",
    502,
    ERROR_CODES.PAYMENT_FAILED,
    cause,
  );

const toFundingRecord = (payment) => ({
  id: payment._id.toString(),
  amountMinor: payment.amountMinor,
  currency: payment.currency,
  createdAt: payment.createdAt.toISOString(),
  paidAt: payment.paidAt.toISOString(),
});

const toPagination = (page, limit, totalItems) => ({
  page,
  limit,
  totalItems,
  totalPages: Math.ceil(totalItems / limit),
});

const runDatabaseOperation = async (message, operation) => {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw internalError(message, error);
  }
};

const isValidCheckoutUrl = (value) => {
  if (typeof value !== "string") {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "checkout.stripe.com";
  } catch {
    return false;
  }
};

const ALLOWED_RETURN_PATHS = new Set(["/funding", "/dashboard/funding"]);

const resolveReturnPath = (value) =>
  typeof value === "string" && ALLOWED_RETURN_PATHS.has(value)
    ? value
    : "/funding";

export const createCheckoutSession = async (
  user,
  amountMinor,
  stripe,
  returnPath,
) => {
  if (
    !user?.id ||
    !Number.isSafeInteger(amountMinor) ||
    amountMinor < env.STRIPE_MIN_AMOUNT_MINOR ||
    amountMinor > env.STRIPE_MAX_AMOUNT_MINOR
  ) {
    throw paymentError(
      "Funding input is invalid.",
      400,
      ERROR_CODES.VALIDATION_ERROR,
    );
  }

  const checkoutReturnPath = resolveReturnPath(returnPath);
  const payment = await runDatabaseOperation(
    "Unable to create the funding record.",
    () =>
      Payment.create({
        userId: user.id,
        amountMinor,
        currency: "USD",
        provider: "stripe",
        status: "pending",
      }),
  );
  const paymentId = payment._id.toString();
  const clientUrl = env.CLIENT_URL.replace(/\/$/, "");

  let session;

  try {
    session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        allowed_payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: { name: "Blood Circle contribution" },
              unit_amount: amountMinor,
            },
            quantity: 1,
          },
        ],
        client_reference_id: paymentId,
        metadata: { paymentId },
        payment_intent_data: {
          metadata: { paymentId },
        },
        success_url: `${clientUrl}${checkoutReturnPath}?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${clientUrl}${checkoutReturnPath}?checkout=cancelled`,
      },
      { idempotencyKey: `blood-circle-funding-${paymentId}` },
    );
  } catch (error) {
    await runDatabaseOperation(
      "Unable to mark the unstarted funding record as failed.",
      () =>
        Payment.updateOne(
          {
            _id: payment._id,
            status: "pending",
            providerSessionId: null,
          },
          { $set: { status: "failed" } },
        ),
    );
    throw stripeUnavailable(error);
  }

  if (
    !session ||
    typeof session.id !== "string" ||
    !session.id ||
    !isValidCheckoutUrl(session.url)
  ) {
    await runDatabaseOperation(
      "Unable to mark the invalid Checkout session as failed.",
      () =>
        Payment.updateOne(
          {
            _id: payment._id,
            status: "pending",
            providerSessionId: null,
          },
          { $set: { status: "failed" } },
        ),
    );
    throw stripeUnavailable(new Error("Stripe returned an invalid session."));
  }

  await runDatabaseOperation(
    "Unable to associate the funding record with its Checkout session.",
    () =>
      Payment.findOneAndUpdate(
        {
          _id: payment._id,
          status: "pending",
          providerSessionId: null,
        },
        { $set: { providerSessionId: session.id } },
        { new: true, runValidators: true },
      ),
  );

  return { checkoutUrl: session.url };
};

const getSuccessfulFundingFilter = (userId) => ({
  ...(userId ? { userId } : {}),
  provider: "stripe",
  status: "succeeded",
  currency: "USD",
  paidAt: { $type: "date" },
});

const listFundingContributions = async (filter, { page, limit }) => {
  const skip = (page - 1) * limit;

  return runDatabaseOperation(
    "Unable to retrieve funding history.",
    async () => {
      const [payments, totalItems] = await Promise.all([
        Payment.find(filter)
          .select("_id amountMinor currency createdAt paidAt")
          .sort({ createdAt: -1, _id: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Payment.countDocuments(filter),
      ]);

      return {
        fundings: payments.map(toFundingRecord),
        pagination: toPagination(page, limit, totalItems),
      };
    },
  );
};

export const listOwnFundingContributions = (user, pagination) =>
  listFundingContributions(getSuccessfulFundingFilter(user.id), pagination);

export const listAllFundingContributions = (pagination) =>
  listFundingContributions(getSuccessfulFundingFilter(), pagination);

export const getVerifiedFundingTotal = async () =>
  runDatabaseOperation("Unable to calculate verified funding.", async () => {
    const [result] = await Payment.aggregate([
      {
        $match: {
          ...getSuccessfulFundingFilter(),
        },
      },
      {
        $group: {
          _id: null,
          amountMinor: { $sum: { $toDecimal: "$amountMinor" } },
        },
      },
    ]);

    if (!result) {
      return 0;
    }

    const amountText = result.amountMinor?.toString();
    if (!amountText || !/^\d+$/.test(amountText)) {
      throw internalError(
        "Verified funding total is not an integer amount.",
        new Error("Invalid aggregated payment total."),
      );
    }

    const amountMinor = BigInt(amountText);
    if (amountMinor > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw internalError(
        "Verified funding total exceeds the supported safe integer range.",
        new Error("Aggregated payment total exceeds Number.MAX_SAFE_INTEGER."),
      );
    }

    return Number(amountMinor);
  });

export const getPublicFundingSummary = async () => ({
  totalFunding: {
    amountMinor: await getVerifiedFundingTotal(),
    currency: "USD",
  },
});

export const getOwnFundingStatus = async (user, sessionId) =>
  runDatabaseOperation("Unable to retrieve funding status.", async () => {
    const payment = await Payment.findOne({
      userId: user.id,
      provider: "stripe",
      providerSessionId: sessionId,
    })
      .select("_id status")
      .lean();

    if (!payment) {
      throw notFound();
    }

    return { status: payment.status };
  });

const isObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getPaymentId = (metadata, clientReferenceId) => {
  const paymentId = metadata?.paymentId;

  if (
    typeof paymentId !== "string" ||
    !/^[a-f\d]{24}$/i.test(paymentId) ||
    clientReferenceId !== paymentId
  ) {
    return null;
  }

  return paymentId;
};

const getPayment = async (paymentId) =>
  runDatabaseOperation("Unable to retrieve the funding record.", async () =>
    Payment.findById(paymentId).lean(),
  );

const updatePaymentFromEvent = async ({ filter, update, message }) =>
  runDatabaseOperation(message, () =>
    Payment.findOneAndUpdate(filter, update, {
      new: true,
      runValidators: true,
    }).lean(),
  );

const processCompletedSession = async (event, session) => {
  if (
    !isObject(session) ||
    session.object !== "checkout.session" ||
    session.mode !== "payment" ||
    session.status !== "complete" ||
    session.payment_status !== "paid" ||
    typeof session.id !== "string" ||
    !Number.isSafeInteger(session.amount_total) ||
    session.currency !== "usd"
  ) {
    return;
  }

  const paymentId = getPaymentId(session.metadata, session.client_reference_id);
  if (!paymentId) {
    return;
  }

  const payment = await getPayment(paymentId);
  if (
    !payment ||
    payment.provider !== "stripe" ||
    payment.currency !== "USD" ||
    payment.amountMinor !== session.amount_total ||
    (payment.providerSessionId && payment.providerSessionId !== session.id)
  ) {
    return;
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : isObject(session.payment_intent) &&
          typeof session.payment_intent.id === "string"
        ? session.payment_intent.id
        : null;

  if (!paymentIntentId) {
    return;
  }

  await updatePaymentFromEvent({
    filter: {
      _id: payment._id,
      provider: "stripe",
      currency: "USD",
      amountMinor: session.amount_total,
      status: { $in: ["pending", "failed"] },
      eventIds: { $ne: event.id },
      $or: [{ providerSessionId: session.id }, { providerSessionId: null }],
    },
    update: {
      $set: {
        providerSessionId: session.id,
        providerPaymentIntentId: paymentIntentId,
        status: "succeeded",
        paidAt: new Date(event.created * 1000),
      },
      $addToSet: { eventIds: event.id },
    },
    message: "Unable to confirm the successful payment.",
  });
};

const processExpiredSession = async (event, session) => {
  if (
    !isObject(session) ||
    session.object !== "checkout.session" ||
    session.status !== "expired" ||
    typeof session.id !== "string"
  ) {
    return;
  }

  const paymentId = getPaymentId(session.metadata, session.client_reference_id);
  if (!paymentId) {
    return;
  }

  const payment = await getPayment(paymentId);
  if (
    !payment ||
    payment.provider !== "stripe" ||
    (payment.providerSessionId && payment.providerSessionId !== session.id)
  ) {
    return;
  }

  await updatePaymentFromEvent({
    filter: {
      _id: payment._id,
      provider: "stripe",
      status: "pending",
      eventIds: { $ne: event.id },
      $or: [{ providerSessionId: session.id }, { providerSessionId: null }],
    },
    update: {
      $set: {
        providerSessionId: session.id,
        status: "canceled",
      },
      $addToSet: { eventIds: event.id },
    },
    message: "Unable to update the expired Checkout session.",
  });
};

const processFailedPaymentIntent = async (event, intent) => {
  if (
    !isObject(intent) ||
    intent.object !== "payment_intent" ||
    typeof intent.id !== "string" ||
    intent.currency !== "usd" ||
    !Number.isSafeInteger(intent.amount)
  ) {
    return;
  }

  const paymentId = intent.metadata?.paymentId;
  if (typeof paymentId !== "string" || !/^[a-f\d]{24}$/i.test(paymentId)) {
    return;
  }

  const payment = await getPayment(paymentId);
  if (
    !payment ||
    payment.provider !== "stripe" ||
    payment.currency !== "USD" ||
    payment.amountMinor !== intent.amount ||
    (payment.providerPaymentIntentId &&
      payment.providerPaymentIntentId !== intent.id)
  ) {
    return;
  }

  await updatePaymentFromEvent({
    filter: {
      _id: payment._id,
      provider: "stripe",
      currency: "USD",
      amountMinor: intent.amount,
      status: { $in: ["pending", "failed"] },
      eventIds: { $ne: event.id },
      $or: [
        { providerPaymentIntentId: intent.id },
        { providerPaymentIntentId: null },
      ],
    },
    update: {
      $set: {
        providerPaymentIntentId: intent.id,
        status: "failed",
      },
      $addToSet: { eventIds: event.id },
    },
    message: "Unable to record the failed payment event.",
  });
};

export const processStripeWebhook = async (
  rawBody,
  signature,
  { stripe, webhookSecret },
) => {
  if (
    !Buffer.isBuffer(rawBody) ||
    typeof signature !== "string" ||
    !webhookSecret
  ) {
    throw invalidWebhook();
  }

  let event;

  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch {
    throw invalidWebhook();
  }

  if (
    !isObject(event) ||
    event.livemode !== false ||
    typeof event.id !== "string" ||
    !event.id ||
    !Number.isSafeInteger(event.created) ||
    !isObject(event.data) ||
    !("object" in event.data)
  ) {
    throw invalidWebhook();
  }

  switch (event.type) {
    case "checkout.session.completed":
      await processCompletedSession(event, event.data.object);
      break;
    case "checkout.session.expired":
      await processExpiredSession(event, event.data.object);
      break;
    case "payment_intent.payment_failed":
      await processFailedPaymentIntent(event, event.data.object);
      break;
    default:
      break;
  }

  return { received: true };
};
