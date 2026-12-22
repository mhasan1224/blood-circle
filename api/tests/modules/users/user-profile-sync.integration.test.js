import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { toNodeHandler } from "better-auth/node";
import request from "supertest";

import UserProfile from "../../../src/modules/users/models/user-profile.model.js";
import { syncUserProfile } from "../../../src/modules/users/services/user-profile-sync.service.js";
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

const createTestMongo = () => {
  const collections = new Map();
  const database = {
    collection(name) {
      if (!collections.has(name)) {
        collections.set(name, []);
      }

      const documents = collections.get(name);

      return {
        createIndex: async () => "test-index",
        aggregate: () => ({ toArray: async () => [] }),
        insertOne: async (document) => {
          const storedDocument = {
            ...document,
            _id: document._id ?? "test-user-id",
          };
          documents.push(storedDocument);

          return { insertedId: storedDocument._id };
        },
      };
    },
  };
  const client = {
    startSession: () => ({
      withTransaction: async (callback) => callback(),
      endSession: async () => {},
    }),
    db: () => ({ command: async () => {} }),
  };

  return {
    database,
    client,
    getDocuments: (collection) => collections.get(collection) ?? [],
  };
};

const createTestApp = ({ database, client }) => {
  const auth = betterAuth({
    appName: "Blood Circle registration test",
    database: mongodbAdapter(database, { client }),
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
    databaseHooks: {
      user: {
        create: {
          after: async (user, context) => syncUserProfile(user, context),
        },
      },
    },
  });
  const app = express();
  app.all("/api/auth/{*any}", toNodeHandler(auth));

  return app;
};

test("HTTP integration: successful registration synchronizes the application profile", async (t) => {
  const mongo = createTestMongo();
  const updateOne = t.mock.method(UserProfile, "updateOne", async () => ({}));
  const app = createTestApp(mongo);

  const response = await request(app)
    .post("/api/auth/sign-up/email")
    .send(validRegistration);

  assert.equal(response.status, 200);
  assert.equal(response.body.user.email, validRegistration.email);
  assert.equal(mongo.getDocuments("user").length, 1);
  assert.equal(updateOne.mock.callCount(), 1);

  const [, update] = updateOne.mock.calls[0].arguments;
  assert.deepEqual(update.$setOnInsert, {
    authUserId: response.body.user.id,
    name: validRegistration.name,
    email: validRegistration.email,
    avatar: null,
    bloodGroup: validRegistration.bloodGroup,
    district: validRegistration.district,
    upazila: validRegistration.upazila,
    role: "donor",
    status: "active",
    volunteerApplication: {
      status: "not_applied",
      submittedAt: null,
      reviewedAt: null,
      reviewedByProfileId: null,
      history: [],
    },
  });
});

test("HTTP integration: after-commit profile failure returns an error and leaves identity committed", async (t) => {
  const mongo = createTestMongo();
  t.mock.method(UserProfile, "updateOne", async () => {
    throw new Error("database write failed");
  });
  const app = createTestApp(mongo);

  const response = await request(app)
    .post("/api/auth/sign-up/email")
    .send(validRegistration);

  assert.equal(response.status, 500);
  assert.equal(mongo.getDocuments("user").length, 1);
  assert.equal(response.text.includes(validRegistration.password), false);
});
