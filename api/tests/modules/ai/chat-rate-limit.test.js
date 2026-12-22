import assert from "node:assert/strict";
import test from "node:test";

import {
  createChatRateLimitMiddleware,
  createChatRateLimiter,
} from "../../../src/modules/ai/chat-rate-limit.js";
import {
  CHAT_RATE_LIMIT_MAX_REQUESTS,
  CHAT_RATE_LIMIT_MESSAGE,
  CHAT_RATE_LIMIT_WINDOW_MS,
} from "../../../src/modules/ai/chat.constants.js";
import { AppError } from "../../../src/shared/errors/app-error.js";
import { ERROR_CODES } from "../../../src/shared/errors/error-codes.js";

test("rate limiter defaults match the approved chat limits", () => {
  assert.equal(CHAT_RATE_LIMIT_MAX_REQUESTS, 10);
  assert.equal(CHAT_RATE_LIMIT_WINDOW_MS, 60_000);
});

test("rate limiter allows ten requests per user per window and rejects the eleventh", () => {
  let currentTime = 1_000;
  const limiter = createChatRateLimiter({ now: () => currentTime });

  for (let index = 0; index < 10; index += 1) {
    const result = limiter.consume("user-1");
    assert.equal(result.allowed, true);
    assert.equal(result.remaining, 9 - index);
  }

  const rejected = limiter.consume("user-1");
  assert.equal(rejected.allowed, false);
  assert.equal(rejected.remaining, 0);
  assert.equal(rejected.retryAfterSeconds, 60);
  assert.equal(limiter.trackedUserCount, 1);
});

test("rate limiter resets a user after the window expires", () => {
  let currentTime = 5_000;
  const limiter = createChatRateLimiter({
    maxRequests: 2,
    windowMs: 1_000,
    now: () => currentTime,
  });

  assert.equal(limiter.consume("user-1").allowed, true);
  assert.equal(limiter.consume("user-1").allowed, true);
  assert.equal(limiter.consume("user-1").allowed, false);

  currentTime += 1_000;

  const afterReset = limiter.consume("user-1");
  assert.equal(afterReset.allowed, true);
  assert.equal(afterReset.remaining, 1);
});

test("rate limiter isolates buckets per authenticated user", () => {
  let currentTime = 0;
  const limiter = createChatRateLimiter({
    maxRequests: 1,
    windowMs: 60_000,
    now: () => currentTime,
  });

  assert.equal(limiter.consume("user-1").allowed, true);
  assert.equal(limiter.consume("user-1").allowed, false);
  assert.equal(limiter.consume("user-2").allowed, true);
  assert.equal(limiter.trackedUserCount, 2);
});

test("rate limiter purges expired buckets and keeps memory bounded", () => {
  let currentTime = 0;
  const limiter = createChatRateLimiter({
    maxRequests: 5,
    windowMs: 1_000,
    maxEntries: 2,
    now: () => currentTime,
  });

  limiter.consume("user-1");
  limiter.consume("user-2");
  limiter.consume("user-3");

  assert.equal(limiter.trackedUserCount, 2);

  currentTime += 1_000;
  limiter.consume("user-4");

  assert.equal(limiter.trackedUserCount, 1);
});

test("rate limit middleware rejects missing authenticated identity with 401", () => {
  const middleware = createChatRateLimitMiddleware(
    createChatRateLimiter({ now: () => 0 }),
  );
  let nextError;

  middleware(
    { user: undefined },
    { set() {} },
    (error) => {
      nextError = error;
    },
  );

  assert.ok(nextError instanceof AppError);
  assert.equal(nextError.statusCode, 401);
  assert.equal(nextError.code, ERROR_CODES.UNAUTHENTICATED);
});

test("rate limit middleware calls next without error while under the limit", () => {
  const middleware = createChatRateLimitMiddleware(
    createChatRateLimiter({ maxRequests: 1, now: () => 0 }),
  );
  let nextError = "not-called";

  middleware({ user: { id: "user-1" } }, { set() {} }, (error) => {
    nextError = error;
  });

  assert.equal(nextError, undefined);
});

test("rate limit middleware sets Retry-After and returns 429 when exceeded", () => {
  let currentTime = 10_000;
  const middleware = createChatRateLimitMiddleware(
    createChatRateLimiter({
      maxRequests: 1,
      windowMs: 30_000,
      now: () => currentTime,
    }),
  );
  const headers = {};
  const res = {
    set(name, value) {
      headers[name] = value;
    },
  };

  middleware({ user: { id: "user-1" } }, res, () => {});
  let nextError;

  middleware({ user: { id: "user-1" } }, res, (error) => {
    nextError = error;
  });

  assert.ok(nextError instanceof AppError);
  assert.equal(nextError.statusCode, 429);
  assert.equal(nextError.code, ERROR_CODES.RATE_LIMITED);
  assert.equal(nextError.message, CHAT_RATE_LIMIT_MESSAGE);
  assert.equal(headers["Retry-After"], "30");
  assert.equal(JSON.stringify(nextError).includes("user-1"), false);
});
