import { describe, expect, it } from "vitest";

import {
  validateLogin,
  validateRegistration,
  type RegistrationValues,
} from "./auth-validation";
import { BANGLADESH_DIVISIONS } from "@/features/location/location-data";

const dhakaDivision = BANGLADESH_DIVISIONS.find(
  (division) => division.name === "Dhaka",
);

const validRegistration: RegistrationValues = {
  name: "Samira Hasan",
  email: "samira@example.com",
  password: "example-password",
  confirmPassword: "example-password",
  bloodGroup: "O+",
  divisionCode: dhakaDivision?.code ?? "",
  district: "Dhaka",
  upazila: "Dhamrai",
  registrationRole: "donor",
};

describe("authentication form validation", () => {
  it("accepts registration values that satisfy the backend constraints", () => {
    expect(validateRegistration(validRegistration)).toEqual({});
    expect(
      validateRegistration({
        ...validRegistration,
        registrationRole: "volunteer",
      }),
    ).toEqual({});
  });

  it("rejects unsupported registration roles", () => {
    for (const registrationRole of ["admin", "", undefined]) {
      expect(
        validateRegistration({
          ...validRegistration,
          registrationRole: registrationRole as unknown as "donor",
        }),
      ).toMatchObject({
        registrationRole: "Choose a valid registration role.",
      });
    }
  });

  it("rejects padded names and locations without normalizing them", () => {
    expect(
      validateRegistration({
        ...validRegistration,
        divisionCode: "BD00",
        name: " Samira Hasan",
        district: "Dhaka ",
        upazila: " Dhamrai",
      }),
    ).toMatchObject({
      divisionCode: "Choose a valid division.",
      name: "Name cannot start or end with whitespace.",
      district: "District cannot start or end with whitespace.",
      upazila: "Upazila cannot start or end with whitespace.",
    });
  });

  it("rejects a district or upazila outside the selected hierarchy", () => {
    expect(
      validateRegistration({
        ...validRegistration,
        divisionCode: BANGLADESH_DIVISIONS.find(
          (division) => division.name === "Barishal",
        )?.code ?? "",
      }),
    ).toMatchObject({
      district: "Choose a district in the selected division.",
      upazila: "Choose an upazila in the selected district.",
    });

    expect(
      validateRegistration({
        ...validRegistration,
        upazila: "Gazipur Sadar",
      }),
    ).toMatchObject({
      upazila: "Choose an upazila in the selected district.",
    });
  });

  it("rejects invalid email addresses and out-of-range passwords", () => {
    expect(
      validateRegistration({
        ...validRegistration,
        email: "not-an-email",
        password: "short",
        confirmPassword: "short",
      }),
    ).toMatchObject({
      email: "Enter a valid email address.",
      password: "Password must be at least 8 characters.",
    });
  });

  it("requires a valid email and a non-empty password for login", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({
      email: "Email is required.",
      password: "Password is required.",
    });
  });
});
