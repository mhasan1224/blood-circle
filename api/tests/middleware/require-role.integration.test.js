import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";

import { requireRole } from "../../src/middleware/require-role.middleware.js";
import { requestIdMiddleware } from "../../src/middleware/request-id.middleware.js";
import { errorMiddleware } from "../../src/middleware/error.middleware.js";

const createTestApp = (user) => {
  const app = express();

  app.use(requestIdMiddleware);

  app.get(
    "/admin",
    (req, res, next) => {
      if (user) {
        req.user = user;
      }

      next();
    },
    requireRole("admin"),
    (req, res) => {
      res.status(200).json({
        success: true,
        message: "Admin access granted.",
      });
    },
  );

  app.use(errorMiddleware);

  return app;
};

test("HTTP integration: admin receives access", async () => {
  const app = createTestApp({ role: "admin" });

  const response = await request(app).get("/admin");

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.message, "Admin access granted.");
});

test("HTTP integration: donor receives forbidden response", async () => {
  const app = createTestApp({ role: "donor" });

  const response = await request(app).get("/admin");

  assert.equal(response.status, 403);
  assert.equal(response.body.success, false);
  assert.equal(response.body.error.code, "FORBIDDEN");
  assert.ok(response.body.requestId);
});

test("HTTP integration: unauthenticated request is rejected", async () => {
  const app = createTestApp(undefined);

  const response = await request(app).get("/admin");

  assert.equal(response.status, 401);
  assert.equal(response.body.success, false);
  assert.equal(response.body.error.code, "UNAUTHENTICATED");
  assert.ok(response.body.requestId);
});
