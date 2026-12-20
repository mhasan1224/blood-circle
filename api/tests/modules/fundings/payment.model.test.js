import assert from "node:assert/strict";
import test from "node:test";

import Payment from "../../../src/modules/fundings/models/payment.model.js";

test("payment model enforces USD integer cents and declares idempotency indexes", async () => {
  const payment = new Payment({
    userId: "authenticated-user",
    amountMinor: 1250,
    currency: "USD",
    provider: "stripe",
    status: "pending",
  });

  await payment.validate();
  assert.deepEqual(
    Payment.schema.indexes().map(([fields, options]) => ({
      fields,
      unique: options.unique ?? false,
    })),
    [
      { fields: { providerSessionId: 1 }, unique: true },
      { fields: { providerPaymentIntentId: 1 }, unique: true },
      { fields: { userId: 1, createdAt: -1 }, unique: false },
      { fields: { eventIds: 1 }, unique: true },
      { fields: { status: 1, currency: 1, paidAt: -1 }, unique: false },
    ],
  );
});

test("payment model rejects unsafe amounts, unsupported currency, and client success defaults", async () => {
  const payment = new Payment({
    userId: "authenticated-user",
    amountMinor: 100.5,
    currency: "BDT",
    provider: "stripe",
    status: "successful",
  });
  await assert.rejects(payment.validate(), (error) => {
    assert.ok(error.errors.amountMinor);
    assert.ok(error.errors.currency);
    assert.ok(error.errors.status);
    return true;
  });
});
