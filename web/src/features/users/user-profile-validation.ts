import {
  BLOOD_GROUPS,
  type ProfileFieldErrors,
  type ProfileFormValues,
  type ProfileUpdate,
  type UserProfile,
} from "./user-profile-types";
import {
  getDivisionForDistrict,
  validateLocationSelection,
} from "@/features/location/location-data";

export const getProfileFormValues = (
  profile: UserProfile,
): ProfileFormValues => ({
  name: profile.name,
  bloodGroup: profile.bloodGroup ?? "",
  divisionCode: getDivisionForDistrict(profile.district ?? "")?.code ?? "",
  district: profile.district ?? "",
  upazila: profile.upazila ?? "",
});

export const getChangedProfileValues = (
  profile: UserProfile,
  values: ProfileFormValues,
): Partial<ProfileFormValues> => {
  const original = getProfileFormValues(profile);
  const changes: Partial<ProfileFormValues> = {};

  if (values.name !== original.name) {
    changes.name = values.name;
  }

  if (values.bloodGroup !== original.bloodGroup) {
    changes.bloodGroup = values.bloodGroup;
  }

  const locationChanged =
    values.divisionCode !== original.divisionCode ||
    values.district !== original.district ||
    values.upazila !== original.upazila;

  if (locationChanged) {
    changes.divisionCode = values.divisionCode;
    changes.district = values.district;
    changes.upazila = values.upazila;
  }

  return changes;
};

export type ProfileUpdateValidation =
  | { success: true; data: ProfileUpdate }
  | { success: false; errors: ProfileFieldErrors };

export const validateProfileUpdate = (
  changes: Partial<ProfileFormValues>,
): ProfileUpdateValidation => {
  const errors: ProfileFieldErrors = {};
  const data: ProfileUpdate = {};

  if (changes.name !== undefined) {
    if (changes.name.length < 2 || changes.name.length > 100) {
      errors.name = "Name must be between 2 and 100 characters.";
    } else if (changes.name !== changes.name.trim()) {
      errors.name = "Name cannot start or end with whitespace.";
    } else {
      data.name = changes.name;
    }
  }

  if (changes.bloodGroup !== undefined) {
    const bloodGroup = BLOOD_GROUPS.find(
      (candidate) => candidate === changes.bloodGroup,
    );

    if (!bloodGroup) {
      errors.bloodGroup = "Choose a supported blood group.";
    } else {
      data.bloodGroup = bloodGroup;
    }
  }

  for (const field of ["district", "upazila"] as const) {
    const value = changes[field];

    if (value === undefined) {
      continue;
    }

    if (value.length === 0) {
      errors[field] = `${field === "district" ? "District" : "Upazila"} is required.`;
    } else if (value !== value.trim()) {
      errors[field] = `${field === "district" ? "District" : "Upazila"} cannot start or end with whitespace.`;
    } else {
      data[field] = value;
    }
  }

  const hasLocationChange =
    changes.divisionCode !== undefined ||
    changes.district !== undefined ||
    changes.upazila !== undefined;
  const hasValidLocationText = (["district", "upazila"] as const).every(
    (field) => {
      const value = changes[field];
      return value === undefined || (value.length > 0 && value === value.trim());
    },
  );

  if (hasLocationChange && hasValidLocationText) {
    const district = changes.district ?? "";
    const location = validateLocationSelection({
      divisionCode:
        changes.divisionCode ??
        getDivisionForDistrict(district)?.code ??
        "",
      district,
      upazila: changes.upazila ?? "",
    });

    if (!location.success) {
      Object.assign(errors, location.errors);
    } else {
      data.divisionCode = location.data.divisionCode;
      data.district = location.data.district;
      data.upazila = location.data.upazila;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return { success: true, data };
};
