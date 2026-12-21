import assert from "node:assert/strict";
import test from "node:test";

import {
  configureServerTimeouts,
  SERVER_HEADERS_TIMEOUT_MS,
  SERVER_KEEP_ALIVE_TIMEOUT_MS,
  SERVER_REQUEST_TIMEOUT_MS,
} from "../../src/config/server-timeouts.js";

test("configures explicit inbound request, header, and keep-alive timeouts", () => {
  const server = {};

  configureServerTimeouts(server);

  assert.deepEqual(server, {
    requestTimeout: SERVER_REQUEST_TIMEOUT_MS,
    headersTimeout: SERVER_HEADERS_TIMEOUT_MS,
    keepAliveTimeout: SERVER_KEEP_ALIVE_TIMEOUT_MS,
  });
  assert.equal(SERVER_REQUEST_TIMEOUT_MS, 30_000);
  assert.equal(SERVER_HEADERS_TIMEOUT_MS, 15_000);
  assert.equal(SERVER_KEEP_ALIVE_TIMEOUT_MS, 5_000);
  assert.ok(SERVER_HEADERS_TIMEOUT_MS < SERVER_REQUEST_TIMEOUT_MS);
});
