
import test from "node:test";
import assert from "node:assert/strict";

import { requireRole } from "../../src/middleware/require-role.middleware.js";

const executeMiddleware = (middleware, user) => {
  let nextCalled = false;
  let nextError = null;

  middleware(
    { user },
    {},
    (error) => {
      nextCalled = true;
      nextError = error ?? null;
    },
  );

  return { nextCalled, nextError };
};

test("allows an admin with the admin role", () => {
  const result = executeMiddleware(
    requireRole("admin"),
    { role: "admin" },
  );

  assert.equal(result.nextCalled, true);
  assert.equal(result.nextError, null);
});

test("allows a volunteer with the volunteer role", () => {
  const result = executeMiddleware(
    requireRole("volunteer"),
    { role: "volunteer" },
  );

  assert.equal(result.nextCalled, true);
  assert.equal(result.nextError, null);
});

test("allows a donor with the donor role", () => {
  const result = executeMiddleware(
    requireRole("donor"),
    { role: "donor" },
  );

  assert.equal(result.nextCalled, true);
  assert.equal(result.nextError, null);
});

test("rejects a user whose role is not allowed", () => {
  const result = executeMiddleware(
    requireRole("admin"),
    { role: "donor" },
  );

  assert.equal(result.nextCalled, true);
  assert.equal(result.nextError.statusCode, 403);
  assert.equal(result.nextError.code, "FORBIDDEN");
});

test("rejects an unauthenticated user", () => {
  const result = executeMiddleware(
    requireRole("admin"),
    undefined,
  );

  assert.equal(result.nextCalled, true);
  assert.equal(result.nextError.statusCode, 401);
  assert.equal(result.nextError.code, "UNAUTHENTICATED");
});

test("supports multiple allowed roles", () => {
  const result = executeMiddleware(
    requireRole("admin", "volunteer"),
    { role: "volunteer" },
  );

  assert.equal(result.nextCalled, true);
  assert.equal(result.nextError, null);
});

test("rejects an empty allowed-role configuration", () => {
  assert.throws(
    () => requireRole(),
    /at least one valid role/,
  );
});

test("rejects an invalid allowed-role configuration", () => {
  assert.throws(
    () => requireRole("superadmin"),
    /at least one valid role/,
  );
});
