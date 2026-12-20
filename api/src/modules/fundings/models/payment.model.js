import mongoose from "mongoose";

const PAYMENT_STATUSES = ["pending", "succeeded", "failed", "canceled"];

const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      trim: true,
    },
    amountMinor: {
      type: Number,
      required: true,
      min: 50,
      max: 99_999_999,
      validate: {
        validator: Number.isSafeInteger,
        message: "Payment amount must be a safe integer in USD cents.",
      },
    },
    currency: {
      type: String,
      enum: ["USD"],
      default: "USD",
      required: true,
    },
    provider: {
      type: String,
      enum: ["stripe"],
      default: "stripe",
      required: true,
    },
    providerSessionId: {
      type: String,
      default: null,
      trim: true,
    },
    providerPaymentIntentId: {
      type: String,
      default: null,
      trim: true,
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "pending",
      required: true,
    },
    eventIds: {
      type: [String],
      default: undefined,
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "payments",
  },
);

paymentSchema.index(
  { providerSessionId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerSessionId: { $type: "string" } },
  },
);
paymentSchema.index(
  { providerPaymentIntentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      providerPaymentIntentId: { $type: "string" },
    },
  },
);
paymentSchema.index({ userId: 1, createdAt: -1 });
paymentSchema.index(
  { eventIds: 1 },
  {
    unique: true,
    sparse: true,
  },
);
paymentSchema.index({ status: 1, currency: 1, paidAt: -1 });

const Payment =
  mongoose.models.Payment || mongoose.model("Payment", paymentSchema);

export default Payment;
