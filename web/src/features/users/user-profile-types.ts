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
  createdAt: string;
  updatedAt: string;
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
