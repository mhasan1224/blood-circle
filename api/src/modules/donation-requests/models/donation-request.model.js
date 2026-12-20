import mongoose from "mongoose";
import { isTodayOrFutureDonationDate } from "../donation-request-date.js";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const REQUEST_STATUSES = ["pending", "inprogress", "done", "canceled"];
const getAssignedDonorValue = (context, field) =>
  typeof context?.get === "function"
    ? context.get(field)
    : context?.[field];

const donationRequestSchema = new mongoose.Schema(
  {
    requesterId: {
      type: String,
      required: true,
      trim: true,
    },
    requesterName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    requesterEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    assignedDonorId: {
      type: String,
      default: null,
      trim: true,
      validate: {
        validator(value) {
          return (
            value === null ||
            (Boolean(value) &&
              Boolean(getAssignedDonorValue(this, "assignedDonorName")) &&
              Boolean(getAssignedDonorValue(this, "assignedDonorEmail")))
          );
        },
        message: "Assigned donor identity must be complete.",
      },
    },
    assignedDonorName: {
      type: String,
      default: null,
      trim: true,
      maxlength: 100,
      validate: {
        validator(value) {
          return (
            value === null ||
            (Boolean(value) &&
              Boolean(getAssignedDonorValue(this, "assignedDonorId")) &&
              Boolean(getAssignedDonorValue(this, "assignedDonorEmail")))
          );
        },
        message: "Assigned donor identity must be complete.",
      },
    },
    assignedDonorEmail: {
      type: String,
      default: null,
      lowercase: true,
      trim: true,
      maxlength: 254,
      validate: {
        validator(value) {
          return (
            value === null ||
            (Boolean(value) &&
              Boolean(getAssignedDonorValue(this, "assignedDonorId")) &&
              Boolean(getAssignedDonorValue(this, "assignedDonorName")))
          );
        },
        message: "Assigned donor identity must be complete.",
      },
    },
    recipientName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    recipientDistrict: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    recipientUpazila: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    hospitalName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    fullAddress: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 300,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    donationDate: {
      type: Date,
      required: true,
      validate: {
        validator(value) {
          return (
            value instanceof Date &&
            Number.isFinite(value.getTime()) &&
            isTodayOrFutureDonationDate(value.toISOString().slice(0, 10))
          );
        },
        message: "Donation date must be today or a future date.",
      },
    },
    donationTime: {
      type: String,
      required: true,
      match: /^(?:[01]\d|2[0-3]):[0-5]\d$/,
    },
    requestMessage: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: "pending",
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "donationRequests",
  },
);

donationRequestSchema.index({ requesterId: 1, createdAt: -1 });
donationRequestSchema.index({ status: 1, createdAt: -1 });
donationRequestSchema.index({ bloodGroup: 1, status: 1 });
donationRequestSchema.index({
  recipientDistrict: 1,
  recipientUpazila: 1,
  status: 1,
  createdAt: -1,
});

const DonationRequest =
  mongoose.models.DonationRequest ||
  mongoose.model("DonationRequest", donationRequestSchema);

export default DonationRequest;
