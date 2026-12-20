import type { BloodGroup } from "@/features/users/user-profile-types";

export type DonationRequestStatus =
  | "pending"
  | "inprogress"
  | "done"
  | "canceled";

export type DonationRequestFields = {
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddress: string;
  bloodGroup: BloodGroup;
  donationDate: string;
  donationTime: string;
  requestMessage: string;
};

export type DonationRequest = DonationRequestFields & {
  id: string;
  requesterName: string;
  requesterEmail: string;
  assignedDonor: {
    id: string;
    name: string;
    email: string;
  } | null;
  status: DonationRequestStatus;
  createdAt: string;
  updatedAt: string;
};

export type DonationRequestDetails = Omit<
  DonationRequest,
  "requesterName" | "requesterEmail"
> &
  Partial<Pick<DonationRequest, "requesterName" | "requesterEmail">>;

export type PublicDonationRequest = {
  id: string;
  recipientDistrict: string;
  recipientUpazila: string;
  bloodGroup: BloodGroup;
  donationDate: string;
  donationTime: string;
  status: "pending";
  createdAt: string;
};

export type DonationRequestPagination = {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
};

export type DonationRequestList<T> = {
  requests: T[];
  pagination: DonationRequestPagination;
};

export type DonationRequestFilters = {
  page?: number;
  limit?: number;
  status?: DonationRequestStatus;
  bloodGroup?: BloodGroup;
  signal?: AbortSignal;
};

export type DonationRequestFormValues = {
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddress: string;
  bloodGroup: string;
  donationDate: string;
  donationTime: string;
  requestMessage: string;
};

export type DonationRequestFieldErrors = Partial<
  Record<keyof DonationRequestFormValues | "divisionCode", string>
>;
