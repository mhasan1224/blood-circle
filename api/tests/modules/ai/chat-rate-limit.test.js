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
import { RATE_LIMIT_STORE_UNAVAILABLE_MESSAGE } from "../../../src/shared/rate-limit/rate-limit.middleware.js";
import { AppError } from "../../../src/shared/errors/app-error.js";
import { ERROR_CODES } from "../../../src/shared/errors/error-codes.js";
import { createInMemoryRateLimitModelMock } from "../../helpers/in-memory-rate-limit-model.js";

test("rate limiter defaults match the approved chat limits", () => {
  assert.equal(CHAT_RATE_LIMIT_MAX_REQUESTS, 10);
  assert.equal(CHAT_RATE_LIMIT_WINDOW_MS, 60_000);
});

test("chat limiter uses shared fixed-window buckets keyed by chat user", async () => {
  let currentTime = 1_000;
  const model = createInMemoryRateLimitModelMock();
  const limiter = createChatRateLimiter({
    model,
    now: () => currentTime,
  });

  for (let index = 0; index < 10; index += 1) {
    const result = await limiter.consume("user-1");
    assert.equal(result.allowed, true);
    assert.equal(result.remaining, 9 - index);
  }

  const rejected = await limiter.consume("user-1");
  assert.equal(rejected.allowed, false);
  assert.equal(rejected.remaining, 0);
  assert.equal(rejected.retryAfterSeconds, 60);
  assert.equal(model.buckets.has("chat:user-1"), true);

  currentTime += 60_000;

  const afterReset = await limiter.consume("user-1");
  assert.equal(afterReset.allowed, true);
  assert.equal(afterReset.remaining, 9);
});

test("rate limit middleware rejects missing authenticated identity with 401", async () => {
  const middleware = createChatRateLimitMiddleware({
    consume: async () => {
      throw new Error("should not consume without identity");
    },
  });
  let nextError;

  await middleware({ user: undefined }, { set() {} }, (error) => {
    nextError = error;
  });

  assert.ok(nextError instanceof AppError);
  assert.equal(nextError.statusCode, 401);
  assert.equal(nextError.code, ERROR_CODES.UNAUTHENTICATED);
});

test("rate limit middleware calls next without error while under the limit", async () => {
  const consumedKeys = [];
  const middleware = createChatRateLimitMiddleware({
    consume: async (key) => {
      consumedKeys.push(key);
      return { allowed: true, remaining: 9, retryAfterSeconds: 0 };
    },
  });
  let nextError = "not-called";

  await middleware({ user: { id: "user-1" } }, { set() {} }, (error) => {
    nextError = error;
  });

  assert.equal(nextError, undefined);
  assert.deepEqual(consumedKeys, ["user-1"]);
});

test("rate limit middleware sets Retry-After and returns 429 when exceeded", async () => {
  const middleware = createChatRateLimitMiddleware({
    consume: async () => ({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 30,
    }),
  });
  const headers = {};
  const res = {
    set(name, value) {
      headers[name] = value;
    },
  };
  let nextError;

  await middleware({ user: { id: "user-1" } }, res, (error) => {
    nextError = error;
  });

  assert.ok(nextError instanceof AppError);
  assert.equal(nextError.statusCode, 429);
  assert.equal(nextError.code, ERROR_CODES.RATE_LIMITED);
  assert.equal(nextError.message, CHAT_RATE_LIMIT_MESSAGE);
  assert.equal(headers["Retry-After"], "30");
  assert.equal(JSON.stringify(nextError).includes("user-1"), false);
});

test("rate limit middleware returns a safe 503 when the store is unavailable", async () => {
  const middleware = createChatRateLimitMiddleware({
    consume: async () => {
      throw new Error("database credentials leaked here");
    },
  });
  let nextError;

  await middleware({ user: { id: "user-1" } }, { set() {} }, (error) => {
    nextError = error;
  });

  assert.ok(nextError instanceof AppError);
  assert.equal(nextError.statusCode, 503);
  assert.equal(nextError.code, ERROR_CODES.SERVICE_UNAVAILABLE);
  assert.equal(nextError.message, RATE_LIMIT_STORE_UNAVAILABLE_MESSAGE);
  assert.equal(JSON.stringify(nextError.message).includes("database"), false);
});
