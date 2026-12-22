import assert from "node:assert/strict";
import test from "node:test";

import express from "express";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { toNodeHandler } from "better-auth/node";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import request from "supertest";

import { validateRegistrationRequest } from "../../../src/modules/users/validations/registration.validation.js";

const validRegistration = Object.freeze({
  name: "Test Donor",
  email: "donor@example.com",
  password: "valid-password",
  confirmPassword: "valid-password",
  bloodGroup: "O+",
  divisionCode: "BD30",
  district: "Dhaka",
  upazila: "Dhamrai",
});

const validate = (body) =>
  validateRegistrationRequest({
    path: "/sign-up/email",
    body,
  });

test("accepts valid registration fields", async () => {
  await assert.doesNotReject(() => validate(validRegistration));
});

test("accepts a valid HTTPS ImgBB avatar URL", async () => {
  await assert.doesNotReject(() =>
    validate({
      ...validRegistration,
      image: "https://i.ibb.co/abc123/avatar.png",
    }),
  );
});

test("accepts omitted and null avatar values", async () => {
  await assert.doesNotReject(() => validate(validRegistration));
  await assert.doesNotReject(() =>
    validate({ ...validRegistration, image: null }),
  );
});

test("validates the division, district, and upazila relationship", async () => {
  for (const changes of [
    { divisionCode: "not-a-division" },
    { divisionCode: "BD10" },
    { district: "not-a-district" },
    { upazila: "Gazipur Sadar" },
  ]) {
    await assert.rejects(
      () => validate({ ...validRegistration, ...changes }),
      APIError,
    );
  }
});

test("accepts legacy registration payloads without divisionCode when locations are valid", async () => {
  const legacyRegistration = { ...validRegistration };
  delete legacyRegistration.divisionCode;
  await assert.doesNotReject(() => validate(legacyRegistration));
});

test("accepts omitted image and native Better Auth sign-up options", async () => {
  await assert.doesNotReject(() =>
    validate({
      ...validRegistration,
      callbackURL: "https://blood-circle.example/callback",
      rememberMe: false,
    }),
  );
});

test("rejects an invalid email", async () => {
  await assert.rejects(
    () => validate({ ...validRegistration, email: "not-an-email" }),
    APIError,
  );
});

test("enforces the Better Auth password length limits", async () => {
  for (const password of ["a".repeat(7), "a".repeat(129)]) {
    await assert.rejects(
      () =>
        validate({
          ...validRegistration,
          password,
          confirmPassword: password,
        }),
      APIError,
    );
  }

  for (const password of ["a".repeat(8), "a".repeat(128)]) {
    await assert.doesNotReject(() =>
      validate({
        ...validRegistration,
        password,
        confirmPassword: password,
      }),
    );
  }
});

test("rejects a password confirmation mismatch", async () => {
  await assert.rejects(
    () =>
      validate({
        ...validRegistration,
        confirmPassword: "different-password",
      }),
    APIError,
  );
});

test("requires every registration field", async () => {
  for (const field of [
    "name",
    "email",
    "password",
    "confirmPassword",
    "bloodGroup",
    "district",
    "upazila",
  ]) {
    const registration = { ...validRegistration };
    delete registration[field];
    await assert.rejects(() => validate(registration), APIError, field);
  }
});

test("rejects leading or trailing whitespace in district and upazila", async () => {
  for (const [field, value] of [
    ["district", " Dhaka"],
    ["district", "Dhaka "],
    ["upazila", " Dhamrai"],
    ["upazila", "Dhamrai "],
  ]) {
    await assert.rejects(
      () => validate({ ...validRegistration, [field]: value }),
      APIError,
    );
  }
});

test("rejects unsupported blood groups", async () => {
  await assert.rejects(
    () => validate({ ...validRegistration, bloodGroup: "X+" }),
    APIError,
  );
});

test("accepts donor and volunteer registration metadata roles only", async () => {
  for (const registrationRole of ["donor", "volunteer"]) {
    await assert.doesNotReject(() =>
      validate({ ...validRegistration, registrationRole }),
    );
  }

  for (const registrationRole of ["admin", "moderator", "", null, 1]) {
    await assert.rejects(
      () => validate({ ...validRegistration, registrationRole }),
      APIError,
    );
  }
});

test("rejects client-controlled role, status, and unknown fields", async () => {
  for (const extraField of [
    { role: "admin" },
    { role: "volunteer" },
    { status: "blocked" },
    { unexpected: "value" },
  ]) {
    await assert.rejects(
      () => validate({ ...validRegistration, ...extraField }),
      APIError,
    );
  }
});

test("rejects non-HTTPS, non-exact ImgBB hosts, credentials, and unexpected ports", async () => {
  for (const image of [
    "http://i.ibb.co/avatar.png",
    "https://i.ibb.co.evil.example/avatar.png",
    "https://evil-i.ibb.co/avatar.png",
    "https://sub.i.ibb.co/avatar.png",
    "https://example.com/avatar.png",
    "https://user:password@i.ibb.co/avatar.png",
    "https://@i.ibb.co/avatar.png",
    "https://i.ibb.co:8443/avatar.png",
  ]) {
    await assert.rejects(
      () => validate({ ...validRegistration, image }),
      APIError,
    );
  }
});

test("rejects malformed avatar URLs", async () => {
  for (const image of [
    "not a URL",
    "https://i.ibb.co:invalid/avatar.png",
    "https://i.ibb.co\\avatar.png",
    "https://i.ibb.co/abc\\def/avatar.png",
  ]) {
    await assert.rejects(
      () => validate({ ...validRegistration, image }),
      APIError,
    );
  }
});

test("accepts the default HTTPS port", async () => {
  await assert.doesNotReject(() =>
    validate({
      ...validRegistration,
      image: "https://i.ibb.co:443/abc123/avatar.png",
    }),
  );
});

test("rejects the removed avatar alias", async () => {
  await assert.rejects(
    () =>
      validate({
        ...validRegistration,
        avatar: "https://i.ibb.co/avatar.png",
      }),
    APIError,
  );
});

test("does not echo submitted credentials in validation errors", async () => {
  const password = "do-not-echo-this-password";
  await assert.rejects(
    () =>
      validate({
        ...validRegistration,
        password,
        confirmPassword: "different-password",
      }),
    (error) => {
      assert.ok(error instanceof APIError);
      assert.equal(error.message, "Registration input is invalid.");
      assert.equal(JSON.stringify(error.body).includes(password), false);
      return true;
    },
  );
});

test("does not validate or mutate non-registration Better Auth requests", async () => {
  const body = { unrelated: "value" };

  await assert.doesNotReject(() =>
    validateRegistrationRequest({
      path: "/sign-in/email",
      body,
    }),
  );
  assert.deepEqual(body, { unrelated: "value" });
});

test("validates registration without mutating or returning submitted fields", async () => {
  const body = { ...validRegistration };

  assert.equal(await validate(body), undefined);
  assert.deepEqual(body, validRegistration);
});

test("HTTP integration: invalid sign-up input is rejected by the Better Auth hook", async () => {
  const testDatabase = {
    collection: () => ({
      createIndex: async () => "test-index",
    }),
  };
  const testAuth = betterAuth({
    appName: "Blood Circle test",
    database: mongodbAdapter(testDatabase),
    secret: "test-secret-that-is-long-enough-for-better-auth",
    baseURL: "http://localhost",
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    hooks: {
      before: validateRegistrationRequest,
    },
  });
  const app = express();
  app.all("/api/auth/{*any}", toNodeHandler(testAuth));

  const response = await request(app)
    .post("/api/auth/sign-up/email")
    .send({
      ...validRegistration,
      role: "admin",
    });

  assert.equal(response.status, 400);
  assert.equal(response.body.code, "INVALID_REGISTRATION_INPUT");
});
