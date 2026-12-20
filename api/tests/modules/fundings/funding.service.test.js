import assert from "node:assert/strict";
import test from "node:test";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";

const [
  { default: Payment },
  { AppError },
  {
    createCheckoutSession,
    getOwnFundingStatus,
    getPublicFundingSummary,
    getVerifiedFundingTotal,
    listOwnFundingContributions,
    processStripeWebhook,
  },
] = await Promise.all([
  import("../../../src/modules/fundings/models/payment.model.js"),
  import("../../../src/shared/errors/app-error.js"),
  import("../../../src/modules/fundings/services/funding.service.js"),
]);

const queryReturning = (result) => ({
  select() {
    return this;
  },
  sort() {
    return this;
  },
  skip() {
    return this;
  },
  limit() {
    return this;
  },
  lean: async () => result,
});

const eventFor = (type, object, id = "evt_123") => ({
  id,
  type,
  created: 1_798_000_000,
  livemode: false,
  data: { object },
});

const completedSession = (overrides = {}) => ({
  id: "cs_test_123",
  object: "checkout.session",
  mode: "payment",
  status: "complete",
  payment_status: "paid",
  amount_total: 2500,
  currency: "usd",
  payment_intent: "pi_123",
  client_reference_id: "0123456789abcdef01234567",
  metadata: { paymentId: "0123456789abcdef01234567" },
  ...overrides,
});

const existingPayment = (overrides = {}) => ({
  _id: "0123456789abcdef01234567",
  userId: "authenticated-user",
  amountMinor: 2500,
  currency: "USD",
  provider: "stripe",
  providerSessionId: "cs_test_123",
  providerPaymentIntentId: null,
  status: "pending",
  ...overrides,
});

const processEvent = (stripe, event) =>
  processStripeWebhook(Buffer.from("{}"), "sig_test", {
    stripe: {
      webhooks: {
        constructEvent: stripe,
      },
    },
    webhookSecret: "whsec_test",
  });

test("creates pending USD Checkout with server-owned identity, Stripe idempotency, and default /funding return URLs", async (t) => {
  const paymentDoc = {
    _id: "0123456789abcdef01234567",
    toString() {
      return this._id;
    },
  };
  const create = t.mock.method(Payment, "create", async () => paymentDoc);
  const update = t.mock.method(Payment, "findOneAndUpdate", () =>
    queryReturning(paymentDoc),
  );
  const sessionCreate = async () => ({
    id: "cs_test_123",
    url: "https://checkout.stripe.com/c/pay/cs_test_123",
  });
  const sessionCreateSpy = t.mock.method(
    { create: sessionCreate },
    "create",
    sessionCreate,
  );
  const result = await createCheckoutSession(
    { id: "authenticated-user" },
    2500,
    { checkout: { sessions: { create: sessionCreateSpy } } },
  );

  assert.deepEqual(result, {
    checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_123",
  });
  assert.deepEqual(create.mock.calls[0].arguments[0], {
    userId: "authenticated-user",
    amountMinor: 2500,
    currency: "USD",
    provider: "stripe",
    status: "pending",
  });
  const [parameters, options] = sessionCreateSpy.mock.calls[0].arguments;
  assert.equal(parameters.line_items[0].price_data.currency, "usd");
  assert.equal(parameters.line_items[0].price_data.unit_amount, 2500);
  assert.equal(parameters.client_reference_id, paymentDoc._id);
  assert.deepEqual(parameters.metadata, { paymentId: paymentDoc._id });
  assert.equal(options.idempotencyKey, `blood-circle-funding-${paymentDoc._id}`);
  assert.equal(
    parameters.success_url,
    "http://localhost:3000/funding?session_id={CHECKOUT_SESSION_ID}",
  );
  assert.equal(
    parameters.cancel_url,
    "http://localhost:3000/funding?checkout=cancelled",
  );
  assert.deepEqual(update.mock.calls[0].arguments[0], {
    _id: paymentDoc._id,
    status: "pending",
    providerSessionId: null,
  });
});

test("uses allowlisted public and dashboard return paths and falls back to /funding for invalid values", async (t) => {
  const paymentDoc = {
    _id: "0123456789abcdef01234568",
    toString() {
      return this._id;
    },
  };
  t.mock.method(Payment, "create", async () => paymentDoc);
  t.mock.method(Payment, "findOneAndUpdate", () => queryReturning(paymentDoc));
  const sessionCreate = async () => ({
    id: "cs_test_return_paths",
    url: "https://checkout.stripe.com/c/pay/cs_test_return_paths",
  });
  const sessionCreateSpy = t.mock.method(
    { create: sessionCreate },
    "create",
    sessionCreate,
  );

  const createWithReturnPath = (returnPath) =>
    createCheckoutSession(
      { id: "authenticated-user" },
      2500,
      { checkout: { sessions: { create: sessionCreateSpy } } },
      returnPath,
    );

  await createWithReturnPath("/funding");
  await createWithReturnPath("/dashboard/funding");

  const invalidPaths = [
    "https://evil.example/steal",
    "//evil.example/funding",
    "/dashboard/all-users",
    "",
    null,
    undefined,
  ];

  for (const invalidPath of invalidPaths) {
    await createWithReturnPath(invalidPath);
  }

  const expectedPaths = [
    "/funding",
    "/dashboard/funding",
    ...invalidPaths.map(() => "/funding"),
  ];

  expectedPaths.forEach((path, index) => {
    const [parameters] = sessionCreateSpy.mock.calls[index].arguments;

    assert.equal(
      parameters.success_url,
      `http://localhost:3000${path}?session_id={CHECKOUT_SESSION_ID}`,
    );
    assert.equal(
      parameters.cancel_url,
      `http://localhost:3000${path}?checkout=cancelled`,
    );
  });
});

test("rejects amounts outside Stripe's supported USD bounds before persistence", async (t) => {
  const create = t.mock.method(Payment, "create");

  await assert.rejects(
    createCheckoutSession(
      { id: "authenticated-user" },
      49,
      { checkout: { sessions: { create: async () => ({}) } } },
    ),
    (error) => error instanceof AppError && error.statusCode === 400,
  );
  assert.equal(create.mock.callCount(), 0);
});

test("marks a pending record failed when Stripe Checkout creation fails", async (t) => {
  const paymentDoc = {
    _id: "0123456789abcdef01234567",
  };
  t.mock.method(Payment, "create", async () => paymentDoc);
  const markFailed = t.mock.method(Payment, "updateOne", async () => ({
    modifiedCount: 1,
  }));

  await assert.rejects(
    createCheckoutSession(
      { id: "authenticated-user" },
      2500,
      {
        checkout: {
          sessions: {
            create: async () => {
              throw new Error("provider details");
            },
          },
        },
      },
    ),
    (error) => error instanceof AppError && error.statusCode === 502,
  );
  assert.deepEqual(markFailed.mock.calls[0].arguments[0], {
    _id: paymentDoc._id,
    status: "pending",
    providerSessionId: null,
  });
  assert.deepEqual(markFailed.mock.calls[0].arguments[1], {
    $set: { status: "failed" },
  });
});

test("accepts a verified paid Checkout event and atomically records event and intent IDs", async (t) => {
  t.mock.method(Payment, "findById", () =>
    queryReturning(existingPayment()),
  );
  const update = t.mock.method(Payment, "findOneAndUpdate", () =>
    queryReturning(existingPayment({ status: "succeeded" })),
  );
  const event = eventFor("checkout.session.completed", completedSession());

  await processEvent(() => event, event);

  const [filter, operation] = update.mock.calls[0].arguments;
  assert.equal(filter.status.$in.includes("pending"), true);
  assert.deepEqual(filter.eventIds, { $ne: event.id });
  assert.equal(operation.$set.status, "succeeded");
  assert.equal(operation.$set.providerPaymentIntentId, "pi_123");
  assert.ok(operation.$set.paidAt instanceof Date);
  assert.deepEqual(operation.$addToSet, { eventIds: event.id });
});

test("replayed completion events are idempotent and do not update a succeeded payment", async (t) => {
  t.mock.method(Payment, "findById", () =>
    queryReturning(existingPayment({ status: "succeeded" })),
  );
  const update = t.mock.method(Payment, "findOneAndUpdate", () =>
    queryReturning(null),
  );
  const event = eventFor("checkout.session.completed", completedSession());

  await processEvent(() => event, event);
  await processEvent(() => event, event);

  assert.equal(update.mock.callCount(), 2);
  for (const call of update.mock.calls) {
    assert.deepEqual(call.arguments[0].status, { $in: ["pending", "failed"] });
    assert.deepEqual(call.arguments[0].eventIds, { $ne: event.id });
  }
});

test("ignores an unpaid Checkout completion and mismatched amount", async (t) => {
  const findPayment = t.mock.method(Payment, "findById", () =>
    queryReturning(existingPayment()),
  );
  const update = t.mock.method(Payment, "findOneAndUpdate");

  await processEvent(
    () =>
      eventFor(
        "checkout.session.completed",
        completedSession({ payment_status: "unpaid" }),
      ),
    eventFor("checkout.session.completed", completedSession()),
  );
  await processEvent(
    () =>
      eventFor(
        "checkout.session.completed",
        completedSession({ amount_total: 2501 }),
      ),
    eventFor("checkout.session.completed", completedSession()),
  );

  assert.equal(findPayment.mock.callCount(), 1);
  assert.equal(update.mock.callCount(), 0);
});

test("expires only pending records and does not overwrite successful payments", async (t) => {
  t.mock.method(Payment, "findById", () =>
    queryReturning(existingPayment({ status: "succeeded" })),
  );
  const update = t.mock.method(Payment, "findOneAndUpdate", () =>
    queryReturning(null),
  );
  const session = completedSession({
    status: "expired",
    payment_status: "unpaid",
  });
  const event = eventFor("checkout.session.expired", session, "evt_expired");

  await processEvent(() => event, event);

  assert.deepEqual(update.mock.calls[0].arguments[0].status, "pending");
  assert.equal(update.mock.calls[0].arguments[1].$set.status, "canceled");
});

test("failed payment intent events cannot overwrite a succeeded payment", async (t) => {
  t.mock.method(Payment, "findById", () =>
    queryReturning(
      existingPayment({
        status: "succeeded",
        providerPaymentIntentId: "pi_123",
      }),
    ),
  );
  const update = t.mock.method(Payment, "findOneAndUpdate", () =>
    queryReturning(null),
  );
  const intent = {
    id: "pi_123",
    object: "payment_intent",
    amount: 2500,
    currency: "usd",
    metadata: { paymentId: "0123456789abcdef01234567" },
  };
  const event = eventFor(
    "payment_intent.payment_failed",
    intent,
    "evt_failed",
  );

  await processEvent(() => event, event);

  assert.deepEqual(update.mock.calls[0].arguments[0].status, {
    $in: ["pending", "failed"],
  });
  assert.equal(update.mock.calls[0].arguments[1].$set.status, "failed");
});

test("rejects an invalid webhook signature", async () => {
  await assert.rejects(
    processEvent(() => {
      throw new Error("invalid signature");
    }),
    (error) => error instanceof AppError && error.statusCode === 400,
  );
});

test("returns only successful USD funding records for the authenticated contributor", async (t) => {
  const find = t.mock.method(Payment, "find", () =>
    queryReturning([
      {
        _id: "0123456789abcdef01234567",
        amountMinor: 2500,
        currency: "USD",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        paidAt: new Date("2026-01-02T00:00:00.000Z"),
      },
    ]),
  );
  const count = t.mock.method(Payment, "countDocuments", async () => 1);

  const result = await listOwnFundingContributions(
    { id: "authenticated-user" },
    { page: 1, limit: 10 },
  );

  assert.deepEqual(find.mock.calls[0].arguments[0], {
    userId: "authenticated-user",
    provider: "stripe",
    status: "succeeded",
    currency: "USD",
    paidAt: { $type: "date" },
  });
  assert.deepEqual(count.mock.calls[0].arguments[0], find.mock.calls[0].arguments[0]);
  assert.deepEqual(result.fundings[0], {
    id: "0123456789abcdef01234567",
    amountMinor: 2500,
    currency: "USD",
    createdAt: "2026-01-01T00:00:00.000Z",
    paidAt: "2026-01-02T00:00:00.000Z",
  });
  assert.equal("userId" in result.fundings[0], false);
});

test("computes only verified funding and safely handles empty totals", async (t) => {
  let result = [{ amountMinor: { toString: () => "3750" } }];
  const aggregate = t.mock.method(Payment, "aggregate", async () => result);
  assert.equal(await getVerifiedFundingTotal(), 3750);
  assert.deepEqual(aggregate.mock.calls[0].arguments[0][0], {
    $match: {
      provider: "stripe",
      status: "succeeded",
      currency: "USD",
      paidAt: { $type: "date" },
    },
  });

  result = [];
  assert.equal(await getVerifiedFundingTotal(), 0);
  assert.deepEqual(await getPublicFundingSummary(), {
    totalFunding: { amountMinor: 0, currency: "USD" },
  });
});

test("rejects a funding sum outside the safe integer range", async (t) => {
  t.mock.method(Payment, "aggregate", async () => [
    {
      amountMinor: {
        toString: () => "9007199254740992",
      },
    },
  ]);

  await assert.rejects(
    getVerifiedFundingTotal(),
    (error) => error instanceof AppError && error.statusCode === 500,
  );
});

test("funding status lookup is scoped to the authenticated user", async (t) => {
  const findOne = t.mock.method(Payment, "findOne", () =>
    queryReturning({ status: "pending" }),
  );

  assert.deepEqual(
    await getOwnFundingStatus(
      { id: "authenticated-user" },
      "cs_test_123",
    ),
    { status: "pending" },
  );
  assert.deepEqual(findOne.mock.calls[0].arguments[0], {
    userId: "authenticated-user",
    provider: "stripe",
    providerSessionId: "cs_test_123",
  });
});
