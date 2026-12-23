import assert from "node:assert/strict";
import test from "node:test";

import { initializeServerlessDependencies } from "../../src/serverless-bootstrap.js";

test("serverless bootstrap connects MongoDB before loading the auth handler", async () => {
  const events = [];
  const authHandler = () => "auth-handler";

  const result = await initializeServerlessDependencies({
    connectDatabase: async () => {
      events.push("connect");
    },
    loadAuthHandler: async () => {
      events.push("load-auth");
      return authHandler;
    },
  });

  assert.deepEqual(events, ["connect", "load-auth"]);
  assert.strictEqual(result, authHandler);
});

test("serverless bootstrap does not load auth when the database connection fails", async () => {
  let loadCalls = 0;

  await assert.rejects(
    initializeServerlessDependencies({
      connectDatabase: async () => {
        throw new Error("connection failed");
      },
      loadAuthHandler: async () => {
        loadCalls += 1;
        return () => {};
      },
    }),
    /connection failed/,
  );

  assert.equal(loadCalls, 0);
});

test("serverless bootstrap rejects invalid dependencies and auth handlers", async () => {
  await assert.rejects(
    initializeServerlessDependencies({
      connectDatabase: null,
      loadAuthHandler: async () => () => {},
    }),
    /connectDatabase must be a function/,
  );
  await assert.rejects(
    initializeServerlessDependencies({
      connectDatabase: async () => {},
      loadAuthHandler: null,
    }),
    /loadAuthHandler must be a function/,
  );
  await assert.rejects(
    initializeServerlessDependencies({
      connectDatabase: async () => {},
      loadAuthHandler: async () => ({ not: "a function" }),
    }),
    /loadAuthHandler must return an auth handler function/,
  );
});
