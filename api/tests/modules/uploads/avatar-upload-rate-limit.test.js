import assert from "node:assert/strict";
import test from "node:test";

import {
  AVATAR_UPLOAD_RATE_LIMIT_MAX_REQUESTS,
  AVATAR_UPLOAD_RATE_LIMIT_MESSAGE,
  AVATAR_UPLOAD_RATE_LIMIT_WINDOW_MS,
} from "../../../src/modules/uploads/avatar-upload.constants.js";
import {
  createAvatarUploadRateLimiter,
  getClientIp,
} from "../../../src/modules/uploads/avatar-upload-rate-limit.js";
import { createInMemoryRateLimitModelMock } from "../../helpers/in-memory-rate-limit-model.js";

test("avatar upload rate-limit defaults are conservative and documented", () => {
  assert.equal(AVATAR_UPLOAD_RATE_LIMIT_MAX_REQUESTS, 10);
  assert.equal(AVATAR_UPLOAD_RATE_LIMIT_WINDOW_MS, 600_000);
  assert.match(AVATAR_UPLOAD_RATE_LIMIT_MESSAGE, /too many avatar upload/i);
});

test("client IP resolution ignores forwarding headers outside trusted proxies", () => {
  const request = {
    headers: {
      "x-real-ip": "203.0.113.10",
      "x-forwarded-for": "198.51.100.20, 10.0.0.1",
    },
    ip: "127.0.0.1",
    socket: { remoteAddress: "127.0.0.1" },
  };

  assert.equal(
    getClientIp(request, { trustForwardedHeaders: false }),
    "127.0.0.1",
  );
});

test("client IP resolution uses Vercel forwarding headers when trusted", () => {
  assert.equal(
    getClientIp(
      {
        headers: { "x-real-ip": "203.0.113.10" },
        ip: "10.0.0.1",
      },
      { trustForwardedHeaders: true },
    ),
    "203.0.113.10",
  );
  assert.equal(
    getClientIp(
      {
        headers: {
          "x-vercel-forwarded-for": "198.51.100.30, 10.0.0.1",
        },
      },
      { trustForwardedHeaders: true },
    ),
    "198.51.100.30",
  );
  assert.equal(
    getClientIp(
      {
        headers: {
          "x-forwarded-for": "192.0.2.40, 10.0.0.2",
        },
      },
      { trustForwardedHeaders: true },
    ),
    "192.0.2.40",
  );
});

test("client IP resolution falls back to socket data and a safe placeholder", () => {
  assert.equal(
    getClientIp(
      { headers: {}, socket: { remoteAddress: "::ffff:127.0.0.1" } },
      { trustForwardedHeaders: false },
    ),
    "::ffff:127.0.0.1",
  );
  assert.equal(
    getClientIp({ headers: {} }, { trustForwardedHeaders: true }),
    "unknown",
  );
});

test("avatar upload limiter uses the shared fixed window keyed by IP", async () => {
  let currentTime = 2_000;
  const model = createInMemoryRateLimitModelMock();
  const limiter = createAvatarUploadRateLimiter({
    model,
    now: () => currentTime,
  });

  for (let index = 0; index < 10; index += 1) {
    const result = await limiter.consume("203.0.113.10");
    assert.equal(result.allowed, true);
  }

  const rejected = await limiter.consume("203.0.113.10");
  assert.equal(rejected.allowed, false);
  assert.equal(rejected.retryAfterSeconds, 600);
  assert.equal(model.buckets.has("avatar-upload:203.0.113.10"), true);

  currentTime += 600_000;

  assert.equal((await limiter.consume("203.0.113.10")).allowed, true);
});
