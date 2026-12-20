import Stripe from "stripe";

import { env } from "../../../config/env.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";

let stripeClient;

export const getStripeClient = () => {
  if (
    !env.PAYMENT_ENABLED ||
    !env.STRIPE_SECRET_KEY ||
    !env.STRIPE_SECRET_KEY.startsWith("sk_test_")
  ) {
    throw new AppError({
      message: "Stripe test payments are not configured.",
      statusCode: 503,
      code: ERROR_CODES.SERVICE_UNAVAILABLE,
    });
  }

  stripeClient ??= new Stripe(env.STRIPE_SECRET_KEY, {
    maxNetworkRetries: 2,
  });

  return stripeClient;
};
