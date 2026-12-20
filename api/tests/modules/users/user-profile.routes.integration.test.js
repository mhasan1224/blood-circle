import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import request from "supertest";

import { requestIdMiddleware } from "../../../src/middleware/request-id.middleware.js";
import { errorMiddleware } from "../../../src/middleware/error.middleware.js";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??= "test-secret-that-is-long-enough-for-better-auth";

const { default: usersRouter } = await import(
  "../../../src/modules/users/routes/users.routes.js"
);

const createTestApp = () => {
  const app = express();

  app.use(requestIdMiddleware);
  app.use(express.json());
  app.use("/api/users", usersRouter);
  app.use(errorMiddleware);

  return app;
};

test("HTTP integration: own-profile routes require authentication", async () => {
  const app = createTestApp();

  for (const response of [
    await request(app).get("/api/users/me"),
    await request(app).patch("/api/users/me").send({ name: "Updated Donor" }),
  ]) {
    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, "UNAUTHENTICATED");
    assert.ok(response.body.requestId);
  }
});
