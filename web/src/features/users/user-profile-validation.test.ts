import { describe, expect, it } from "vitest";

import {
  getChangedProfileValues,
  getProfileFormValues,
  validateProfileUpdate,
} from "./user-profile-validation";
import type { UserProfile } from "./user-profile-types";

const profile: UserProfile = {
  id: "profile-1",
  name: "Samira Hasan",
  email: "samira@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhamrai",
  role: "donor",
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("profile update validation", () => {
  it("builds a patch from only changed editable fields", () => {
    const changes = getChangedProfileValues(profile, {
      ...getProfileFormValues(profile),
      name: "Samira Ahmed",
    });

    expect(changes).toEqual({ name: "Samira Ahmed" });
    expect(validateProfileUpdate(changes)).toEqual({
      success: true,
      data: { name: "Samira Ahmed" },
    });
  });

  it("includes the selected division as validation context when location changes", () => {
    const values = {
      ...getProfileFormValues(profile),
      district: "Gazipur",
      upazila: "Gazipur Sadar",
    };

    const changes = getChangedProfileValues(profile, values);

    expect(changes).toEqual({
      divisionCode: getProfileFormValues(profile).divisionCode,
      district: "Gazipur",
      upazila: "Gazipur Sadar",
    });
    expect(validateProfileUpdate(changes)).toEqual({
      success: true,
      data: {
        divisionCode: getProfileFormValues(profile).divisionCode,
        district: "Gazipur",
        upazila: "Gazipur Sadar",
      },
    });
  });

  it("rejects a district and upazila from different parents", () => {
    const result = validateProfileUpdate({
      divisionCode: getProfileFormValues(profile).divisionCode,
      district: "Dhaka",
      upazila: "Gazipur Sadar",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.upazila).toBe(
        "Choose an upazila in the selected district.",
      );
    }
  });

  it("rejects padded text instead of silently trimming it", () => {
    const result = validateProfileUpdate({
      name: " Samira Hasan",
      district: " Dhaka",
      upazila: "Dhamrai ",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors).toMatchObject({
        name: "Name cannot start or end with whitespace.",
        district: "District cannot start or end with whitespace.",
        upazila: "Upazila cannot start or end with whitespace.",
      });
    }
  });

  it("rejects unsupported blood groups and empty location values", () => {
    const result = validateProfileUpdate({
      bloodGroup: "X+",
      district: "",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors).toMatchObject({
        bloodGroup: "Choose a supported blood group.",
        district: "District is required.",
      });
    }
  });
});
