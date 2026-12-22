export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];
export type UserRole = "donor" | "volunteer" | "admin";
export type AccountStatus = "active" | "blocked";

export const VOLUNTEER_APPLICATION_STATUSES = [
  "not_applied",
  "pending",
  "approved",
  "rejected",
] as const;

export type VolunteerApplicationStatus =
  (typeof VOLUNTEER_APPLICATION_STATUSES)[number];

export type VolunteerApplication = {
  status: VolunteerApplicationStatus;
  submittedAt: string | null;
  reviewedAt: string | null;
};

export type VolunteerApplicationDecision = "approve" | "reject";

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  bloodGroup: BloodGroup | null;
  district: string | null;
  upazila: string | null;
  role: UserRole;
  status: AccountStatus;
  volunteerApplication?: VolunteerApplication;
  createdAt: string;
  updatedAt: string;
};

export const getVolunteerApplication = (
  profile: Pick<UserProfile, "volunteerApplication">,
): VolunteerApplication =>
  profile.volunteerApplication ?? {
    status: "not_applied",
    submittedAt: null,
    reviewedAt: null,
  };

export type ProfileFormValues = {
  name: string;
  bloodGroup: string;
  divisionCode: string;
  district: string;
  upazila: string;
};

export type ProfileUpdate = Partial<{
  name: string;
  bloodGroup: BloodGroup;
  divisionCode: string;
  district: string;
  upazila: string;
}>;

export type ProfileField = keyof ProfileFormValues;
export type ProfileFieldErrors = Partial<Record<ProfileField, string>>;
