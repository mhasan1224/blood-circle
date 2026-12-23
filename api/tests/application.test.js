import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import request from "supertest";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";
process.env.BETTER_AUTH_URL = "http://localhost:5000";
process.env.SERVER_URL = "http://localhost:5000";
process.env.PAYMENT_ENABLED = "false";

const { configureApplication } = await import("../src/application.js");

test("application mounts the Better Auth handler before JSON body parsing", async () => {
  const calls = [];
  const authHandler = (req, res) => {
    calls.push({ path: req.path, body: req.body });
    res.status(200).json({ success: true, data: { handledByAuth: true } });
  };
  const app = configureApplication(express(), { authHandler });

  const response = await request(app)
    .post("/api/auth/callback/google")
    .send({ code: "test-code" });

  assert.equal(response.status, 200);
  assert.equal(response.body.data.handledByAuth, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, "/api/auth/callback/google");
  assert.equal(calls[0].body, undefined);
});

test("application mounts Stripe webhook routes under the fundings prefix", async () => {
  const app = configureApplication(express(), {
    authHandler: (_req, res) => res.status(200).end(),
  });

  const response = await request(app)
    .post("/api/fundings/webhook/stripe")
    .set("Content-Type", "application/json")
    .send({ type: "checkout.session.completed" });

  assert.equal(response.status, 503);
  assert.equal(response.body.error.code, "SERVICE_UNAVAILABLE");
});

test("application configuration validates its inputs", () => {
  assert.throws(
    () => configureApplication(null, { authHandler: () => {} }),
    /Express application instance/,
  );
  assert.throws(
    () => configureApplication(express(), { authHandler: null }),
    /auth handler function/,
  );
});
