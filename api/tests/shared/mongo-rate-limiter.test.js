import assert from "node:assert/strict";
import test from "node:test";

import {
  buildRateLimitResult,
  createMongoRateLimiter,
} from "../../src/shared/rate-limit/mongo-rate-limiter.js";
import RateLimitBucket from "../../src/shared/rate-limit/rate-limit-bucket.model.js";
import { createInMemoryRateLimitModelMock } from "../helpers/in-memory-rate-limit-model.js";

test("rate-limit result reports remaining requests and Retry-After", () => {
  assert.deepEqual(
    buildRateLimitResult({
      count: 1,
      resetAtMs: 60_000,
      nowMs: 1_000,
      maxRequests: 10,
    }),
    { allowed: true, remaining: 9, retryAfterSeconds: 0 },
  );
  assert.deepEqual(
    buildRateLimitResult({
      count: 10,
      resetAtMs: 60_000,
      nowMs: 1_000,
      maxRequests: 10,
    }),
    { allowed: true, remaining: 0, retryAfterSeconds: 0 },
  );
  assert.deepEqual(
    buildRateLimitResult({
      count: 11,
      resetAtMs: 60_000,
      nowMs: 1_000,
      maxRequests: 10,
    }),
    { allowed: false, remaining: 0, retryAfterSeconds: 59 },
  );
  assert.deepEqual(
    buildRateLimitResult({
      count: 2,
      resetAtMs: 1_200,
      nowMs: 1_000,
      maxRequests: 1,
    }),
    { allowed: false, remaining: 0, retryAfterSeconds: 1 },
  );
});

test("fixed-window limiter allows requests up to the limit and rejects the next", async () => {
  let currentTime = 1_000;
  const model = createInMemoryRateLimitModelMock();
  const limiter = createMongoRateLimiter({
    model,
    keyPrefix: "chat",
    maxRequests: 10,
    windowMs: 60_000,
    now: () => currentTime,
  });

  for (let index = 0; index < 10; index += 1) {
    const result = await limiter.consume("user-1");
    assert.equal(result.allowed, true);
    assert.equal(result.remaining, 9 - index);
    assert.equal(result.retryAfterSeconds, 0);
  }

  const rejected = await limiter.consume("user-1");
  assert.equal(rejected.allowed, false);
  assert.equal(rejected.remaining, 0);
  assert.equal(rejected.retryAfterSeconds, 60);
  assert.equal(model.buckets.has("chat:user-1"), true);
  assert.equal(model.buckets.get("chat:user-1").count, 11);
});

test("fixed-window limiter resets a key after the window expires", async () => {
  let currentTime = 5_000;
  const model = createInMemoryRateLimitModelMock();
  const limiter = createMongoRateLimiter({
    model,
    keyPrefix: "chat",
    maxRequests: 2,
    windowMs: 1_000,
    now: () => currentTime,
  });

  assert.equal((await limiter.consume("user-1")).allowed, true);
  assert.equal((await limiter.consume("user-1")).allowed, true);
  assert.equal((await limiter.consume("user-1")).allowed, false);

  currentTime += 1_000;

  const afterReset = await limiter.consume("user-1");
  assert.equal(afterReset.allowed, true);
  assert.equal(afterReset.remaining, 1);
  assert.equal(model.buckets.get("chat:user-1").count, 1);
  assert.equal(model.buckets.get("chat:user-1").resetAt.getTime(), 7_000);
});

test("fixed-window limiter isolates keys from each other", async () => {
  const model = createInMemoryRateLimitModelMock();
  const limiter = createMongoRateLimiter({
    model,
    keyPrefix: "chat",
    maxRequests: 1,
    windowMs: 60_000,
    now: () => 0,
  });

  assert.equal((await limiter.consume("user-1")).allowed, true);
  assert.equal((await limiter.consume("user-1")).allowed, false);
  assert.equal((await limiter.consume("user-2")).allowed, true);
  assert.equal(model.buckets.size, 2);
});

test("fixed-window limiter retries duplicate-key upsert races", async () => {
  let calls = 0;
  const model = {
    async findOneAndUpdate() {
      calls += 1;

      if (calls === 1) {
        const error = new Error("duplicate key");
        error.code = 11000;
        throw error;
      }

      return {
        count: 1,
        resetAt: new Date(60_000),
      };
    },
  };
  const limiter = createMongoRateLimiter({
    model,
    keyPrefix: "chat",
    maxRequests: 10,
    windowMs: 60_000,
    now: () => 0,
  });

  const result = await limiter.consume("user-1");

  assert.equal(calls, 2);
  assert.deepEqual(result, {
    allowed: true,
    remaining: 9,
    retryAfterSeconds: 0,
  });
});

test("fixed-window limiter propagates non-duplicate store failures", async () => {
  const model = {
    async findOneAndUpdate() {
      throw new Error("store offline");
    },
  };
  const limiter = createMongoRateLimiter({
    model,
    keyPrefix: "chat",
    maxRequests: 10,
    windowMs: 60_000,
  });

  await assert.rejects(limiter.consume("user-1"), /store offline/);
});

test("fixed-window limiter validates configuration and keys", async () => {
  const model = createInMemoryRateLimitModelMock();

  assert.throws(
    () =>
      createMongoRateLimiter({
        model,
        maxRequests: 0,
        windowMs: 1_000,
      }),
    /maxRequests/,
  );
  assert.throws(
    () =>
      createMongoRateLimiter({
        model,
        maxRequests: 1,
        windowMs: 0,
      }),
    /windowMs/,
  );
  assert.throws(
    () =>
      createMongoRateLimiter({
        model: {},
        maxRequests: 1,
        windowMs: 1_000,
      }),
    /rate-limit model/,
  );

  const limiter = createMongoRateLimiter({
    model,
    maxRequests: 1,
    windowMs: 1_000,
  });

  await assert.rejects(limiter.consume(""), /non-empty string/);
  await assert.rejects(limiter.consume("   "), /non-empty string/);
});

test("rate-limit bucket model expires old buckets with a TTL index", () => {
  assert.equal(RateLimitBucket.collection.collectionName, "rateLimitBuckets");
  assert.deepEqual(RateLimitBucket.schema.indexes(), [
    [{ resetAt: 1 }, { expireAfterSeconds: 0 }],
  ]);
});
