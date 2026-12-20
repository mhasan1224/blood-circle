import { describe, expect, it } from "vitest";

import {
  getBangladeshDateOnly,
  validateDonationRequest,
} from "./donation-request-validation";
import type { DonationRequestFormValues } from "./donation-request-types";

const validValues: DonationRequestFormValues = {
  recipientName: "Recipient Name",
  recipientDistrict: "Dhaka",
  recipientUpazila: "Dhamrai",
  hospitalName: "City Hospital",
  fullAddress: "12 Example Road, Dhaka",
  bloodGroup: "O+",
  donationDate: "2999-12-31",
  donationTime: "10:30",
  requestMessage: "A patient urgently needs a blood donation.",
};

describe("donation request validation", () => {
  it("accepts valid request fields in the API's expected shape", () => {
    expect(validateDonationRequest(validValues)).toEqual({
      success: true,
      data: validValues,
    });
  });

  it("rejects malformed dates, out-of-range times, and unsupported blood groups", () => {
    for (const invalidValues of [
      { ...validValues, donationDate: "2027-02-30" },
      { ...validValues, donationDate: "1900-01-01" },
      { ...validValues, donationTime: "25:61" },
      { ...validValues, bloodGroup: "C+" },
    ]) {
      expect(validateDonationRequest(invalidValues)).toMatchObject({
        success: false,
        errors: expect.any(Object),
      });
    }
  });

  it("accepts the current Bangladesh calendar date", () => {
    expect(
      validateDonationRequest({
        ...validValues,
        donationDate: getBangladeshDateOnly(),
      }),
    ).toMatchObject({ success: true });
  });

  it("enforces field lengths and rejects padded values", () => {
    expect(
      validateDonationRequest({
        ...validValues,
        recipientName: "x".repeat(101),
      }),
    ).toMatchObject({ success: false });

    expect(
      validateDonationRequest({
        ...validValues,
        recipientDistrict: " Dhaka ",
      }),
    ).toMatchObject({ success: false });
  });

  it("rejects unknown or mismatched canonical locations and supports skipping unchanged legacy location validation", () => {
    expect(
      validateDonationRequest(
        {
          ...validValues,
          recipientDistrict: "Gazipur",
          recipientUpazila: "Dhamrai",
        },
        { divisionCode: "BD30" },
      ),
    ).toMatchObject({
      success: false,
      errors: {
        recipientUpazila: "Choose an upazila in the selected district.",
      },
    });

    expect(
      validateDonationRequest(
        {
          ...validValues,
          recipientDistrict: "Dhaka",
          recipientUpazila: "Dhanmondi",
        },
        { divisionCode: "BD30" },
      ),
    ).toMatchObject({
      success: false,
      errors: {
        recipientUpazila: "Choose an upazila in the selected district.",
      },
    });

    expect(
      validateDonationRequest(
        {
          ...validValues,
          recipientDistrict: "Dhaka",
          recipientUpazila: "Dhanmondi",
        },
        { divisionCode: "BD30", skipLocationValidation: true },
      ),
    ).toMatchObject({
      success: true,
      data: {
        recipientDistrict: "Dhaka",
        recipientUpazila: "Dhanmondi",
      },
    });
  });
});
