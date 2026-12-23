import assert from "node:assert/strict";
import test from "node:test";

import { createDatabaseConnectionManager } from "../../src/config/database-connection.js";

const createLogger = () => {
  const entries = { log: [], error: [] };

  return {
    entries,
    log: (...args) => entries.log.push(args.join(" ")),
    error: (...args) => entries.error.push(args.join(" ")),
  };
};

const createFakeMongoose = () => {
  const connection = {
    readyState: 0,
    db: { databaseName: "blood-circle-tests" },
    getClient: () => ({ client: "fake-client" }),
  };
  const calls = {
    connect: 0,
    disconnect: 0,
    set: [],
  };
  let connectImplementation = async () => {
    connection.readyState = 1;
    return connection;
  };

  const mongoose = {
    connection,
    connect: async (...args) => {
      calls.connect += 1;
      return connectImplementation(...args);
    },
    disconnect: async () => {
      calls.disconnect += 1;
      connection.readyState = 0;
    },
    set: (key, value) => {
      calls.set.push([key, value]);
    },
  };

  return {
    mongoose,
    connection,
    calls,
    setConnectImplementation(implementation) {
      connectImplementation = implementation;
    },
  };
};

const createManager = (fake, overrides = {}) =>
  createDatabaseConnectionManager({
    mongoose: fake.mongoose,
    mongoUri: "mongodb://127.0.0.1/blood-circle-tests",
    dbName: "blood-circle-tests",
    logger: createLogger(),
    ...overrides,
  });

test("concurrent connectDatabase calls share a single in-flight connection", async () => {
  const fake = createFakeMongoose();
  let resolveConnection;
  const deferred = new Promise((resolve) => {
    resolveConnection = resolve;
  });

  fake.setConnectImplementation(async () => {
    await deferred;
    fake.connection.readyState = 1;
    return fake.connection;
  });

  const manager = createManager(fake);
  const firstConnect = manager.connect();
  const secondConnect = manager.connect();

  assert.strictEqual(firstConnect, secondConnect);
  await Promise.resolve();
  assert.equal(fake.calls.connect, 1);
  assert.equal(manager.isConnected, false);

  resolveConnection();

  const [firstConnection, secondConnection] = await Promise.all([
    firstConnect,
    secondConnect,
  ]);

  assert.strictEqual(firstConnection, fake.connection);
  assert.strictEqual(secondConnection, fake.connection);
  assert.equal(manager.isConnected, true);
  assert.deepEqual(fake.calls.set, [["strictQuery", true]]);
});

test("failed connection attempts clear the cached promise and allow retry", async () => {
  const fake = createFakeMongoose();
  const logger = createLogger();
  let attempt = 0;

  fake.setConnectImplementation(async () => {
    attempt += 1;

    if (attempt === 1) {
      throw new Error("database unavailable");
    }

    fake.connection.readyState = 1;
    return fake.connection;
  });

  const manager = createManager(fake, { logger });

  await assert.rejects(manager.connect(), /database unavailable/);
  assert.equal(manager.isConnected, false);
  assert.equal(logger.entries.error.length, 1);

  const connection = await manager.connect();

  assert.strictEqual(connection, fake.connection);
  assert.equal(fake.calls.connect, 2);
  assert.equal(manager.isConnected, true);
});

test("disconnect resets connection state so a later connect reconnects", async () => {
  const fake = createFakeMongoose();
  const manager = createManager(fake);

  await manager.connect();
  assert.equal(fake.calls.connect, 1);

  await manager.disconnect();
  assert.equal(fake.calls.disconnect, 1);
  assert.equal(manager.isConnected, false);

  await manager.disconnect();
  assert.equal(fake.calls.disconnect, 1);

  await manager.connect();
  assert.equal(fake.calls.connect, 2);
  assert.equal(manager.isConnected, true);
});

test("database accessors require a ready connection", async () => {
  const fake = createFakeMongoose();
  const manager = createManager(fake);

  assert.throws(() => manager.getDatabase(), /database connection is not ready/);
  assert.throws(() => manager.getMongoClient(), /connection is not ready/);

  await manager.connect();

  assert.strictEqual(manager.getDatabase(), fake.connection.db);
  assert.deepEqual(manager.getMongoClient(), { client: "fake-client" });

  manager.markDisconnected();
  assert.equal(manager.isConnected, false);
  manager.markConnected();
  assert.equal(manager.isConnected, true);
});

test("connection manager validates its required inputs", () => {
  const fake = createFakeMongoose();

  assert.throws(
    () =>
      createDatabaseConnectionManager({
        mongoose: null,
        mongoUri: "mongodb://127.0.0.1/test",
        dbName: "test",
      }),
    /mongoose instance/,
  );
  assert.throws(
    () =>
      createDatabaseConnectionManager({
        mongoose: fake.mongoose,
        mongoUri: "",
        dbName: "test",
      }),
    /connection URI/,
  );
  assert.throws(
    () =>
      createDatabaseConnectionManager({
        mongoose: fake.mongoose,
        mongoUri: "mongodb://127.0.0.1/test",
        dbName: "",
      }),
    /database name/,
  );
});
