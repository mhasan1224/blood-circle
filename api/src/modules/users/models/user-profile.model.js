
import mongoose from "mongoose";

const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

const USER_ROLES = ["donor", "volunteer", "admin"];

const ACCOUNT_STATUSES = ["active", "blocked"];

const userProfileSchema = new mongoose.Schema(
  {
    authUserId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },

    avatar: {
      type: String,
      default: null,
      trim: true,
    },

    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      default: null,
    },

    district: {
      type: String,
      default: null,
      trim: true,
    },

    upazila: {
      type: String,
      default: null,
      trim: true,
    },

    role: {
      type: String,
      enum: USER_ROLES,
      default: "donor",
      required: true,
    },

    status: {
      type: String,
      enum: ACCOUNT_STATUSES,
      default: "active",
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "userProfiles",
  },
);

const UserProfile =
  mongoose.models.UserProfile ||
  mongoose.model("UserProfile", userProfileSchema);

export default UserProfile;
