import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import request from "supertest";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";
process.env.BETTER_AUTH_URL = "http://localhost:5000";
process.env.PAYMENT_ENABLED = "true";
process.env.STRIPE_SECRET_KEY = "sk_test_blood_circle_mock";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_blood_circle_mock";

const originalFetch = globalThis.fetch;
const { privateKey, publicKey } = await generateKeyPair("EdDSA");
const publicJwk = {
  ...(await exportJWK(publicKey)),
  kid: "funding-route-test-key",
  alg: "EdDSA",
  use: "sig",
};
const jwksUrl = new URL(
  "/api/auth/jwks",
  process.env.BETTER_AUTH_URL,
).href;

globalThis.fetch = async (resource, options) => {
  const url =
    typeof resource === "string"
      ? resource
      : resource instanceof URL
        ? resource.href
        : resource.url;

  if (url === jwksUrl) {
    return new Response(JSON.stringify({ keys: [publicJwk] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  return originalFetch(resource, options);
};

const [{ default: fundingsRouter }, { default: Payment }, { getStripeClient }] =
  await Promise.all([
    import("../../../src/modules/fundings/routes/fundings.routes.js"),
    import("../../../src/modules/fundings/models/payment.model.js"),
    import("../../../src/modules/fundings/services/stripe-client.service.js"),
  ]);
const { errorMiddleware } = await import(
  "../../../src/middleware/error.middleware.js"
);
const { requestIdMiddleware } = await import(
  "../../../src/middleware/request-id.middleware.js"
);
const { default: UserProfile } = await import(
  "../../../src/modules/users/models/user-profile.model.js"
);

test.after(() => {
  globalThis.fetch = originalFetch;
});

const createTestApp = () => {
  const app = express();
  app.use(requestIdMiddleware);
  app.use("/api/fundings", fundingsRouter);
  app.use(express.json({ limit: "1mb" }));
  app.use(errorMiddleware);
  return app;
};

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

const profileFixture = (role) => ({
  _id: "fedcba987654321001234567",
  authUserId: "authenticated-user",
  name: "Test User",
  email: "test@example.com",
  role,
  status: "active",
});

const createToken = async (userId, claimRole = "donor") => {
  const issuer = new URL(process.env.BETTER_AUTH_URL).origin;
  return new SignJWT({ role: claimRole })
    .setProtectedHeader({
      alg: "EdDSA",
      kid: "funding-route-test-key",
    })
    .setIssuer(issuer)
    .setAudience(issuer)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
};

test("HTTP integration: Checkout requires authentication", async () => {
  const response = await request(createTestApp())
    .post("/api/fundings/checkout-session")
    .send({ amountMinor: 2500 });

  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, "UNAUTHENTICATED");
});

test("HTTP integration: Checkout rejects invalid amounts and client currency", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture("donor")),
  );
  const token = await createToken("authenticated-user");
  const requests = [
    { amountMinor: 49 },
    { amountMinor: 2500, currency: "USD" },
    { amountMinor: 2500, userId: "another-user" },
    { amountMinor: 2500, returnPath: "https://evil.example/steal" },
    { amountMinor: 2500, returnPath: "//evil.example/funding" },
    { amountMinor: 2500, returnPath: "/dashboard/all-users" },
  ];

  for (const body of requests) {
    const response = await request(createTestApp())
      .post("/api/fundings/checkout-session")
      .set("Authorization", `Bearer ${token}`)
      .send(body);

    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, "VALIDATION_ERROR");
  }
});

test("HTTP integration: authenticated Checkout ignores contributor identity supplied by the browser", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture("donor")),
  );
  const paymentDoc = {
    _id: "0123456789abcdef01234567",
    toString() {
      return this._id;
    },
  };
  const create = t.mock.method(Payment, "create", async () => paymentDoc);
  t.mock.method(Payment, "findOneAndUpdate", () =>
    queryReturning(paymentDoc),
  );
  const stripe = getStripeClient();
  const stripeCreate = t.mock.method(
    stripe.checkout.sessions,
    "create",
    async () => ({
      id: "cs_test_checkout_route",
      url: "https://checkout.stripe.com/c/pay/cs_test_checkout_route",
    }),
  );
  const token = await createToken("authenticated-user");

  const response = await request(createTestApp())
    .post("/api/fundings/checkout-session")
    .set("Authorization", `Bearer ${token}`)
    .send({ amountMinor: 2500 });

  assert.equal(response.status, 201);
  assert.deepEqual(response.body.data, {
    checkoutUrl:
      "https://checkout.stripe.com/c/pay/cs_test_checkout_route",
  });
  assert.equal(create.mock.calls[0].arguments[0].userId, "authenticated-user");
  const [parameters] = stripeCreate.mock.calls[0].arguments;
  assert.equal(
    parameters.success_url,
    "http://localhost:3000/funding?session_id={CHECKOUT_SESSION_ID}",
  );
  assert.equal(
    parameters.cancel_url,
    "http://localhost:3000/funding?checkout=cancelled",
  );
});

test("HTTP integration: Checkout forwards allowlisted public and dashboard returnPath values to Stripe", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture("donor")),
  );
  const paymentDoc = {
    _id: "0123456789abcdef01234569",
    toString() {
      return this._id;
    },
  };
  t.mock.method(Payment, "create", async () => paymentDoc);
  t.mock.method(Payment, "findOneAndUpdate", () =>
    queryReturning(paymentDoc),
  );
  const stripe = getStripeClient();
  const stripeCreate = t.mock.method(
    stripe.checkout.sessions,
    "create",
    async () => ({
      id: "cs_test_dashboard_route",
      url: "https://checkout.stripe.com/c/pay/cs_test_dashboard_route",
    }),
  );
  const token = await createToken("authenticated-user");

  for (const [index, returnPath] of [
    "/funding",
    "/dashboard/funding",
  ].entries()) {
    const response = await request(createTestApp())
      .post("/api/fundings/checkout-session")
      .set("Authorization", `Bearer ${token}`)
      .send({ amountMinor: 2500, returnPath });

    assert.equal(response.status, 201);
    const [parameters] = stripeCreate.mock.calls[index].arguments;
    assert.equal(
      parameters.success_url,
      `http://localhost:3000${returnPath}?session_id={CHECKOUT_SESSION_ID}`,
    );
    assert.equal(
      parameters.cancel_url,
      `http://localhost:3000${returnPath}?checkout=cancelled`,
    );
  }
});

test("HTTP integration: contributor history requires authentication", async () => {
  const response = await request(createTestApp()).get("/api/fundings/my");

  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, "UNAUTHENTICATED");
});

test("HTTP integration: public summary returns only verified aggregate funding", async (t) => {
  const aggregate = t.mock.method(Payment, "aggregate", async () => [
    { amountMinor: { toString: () => "9750" } },
  ]);
  const response = await request(createTestApp()).get(
    "/api/fundings/summary",
  );

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data, {
    totalFunding: { amountMinor: 9750, currency: "USD" },
  });
  assert.deepEqual(aggregate.mock.calls[0].arguments[0][0], {
    $match: {
      provider: "stripe",
      status: "succeeded",
      currency: "USD",
      paidAt: { $type: "date" },
    },
  });
});

test("HTTP integration: volunteers cannot access all funding history", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture("volunteer")),
  );
  const token = await createToken("authenticated-user", "admin");
  const response = await request(createTestApp())
    .get("/api/fundings")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, "FORBIDDEN");
});

test("HTTP integration: webhook receives the raw JSON body before JSON parsing", async (t) => {
  const stripe = getStripeClient();
  let receivedBody;
  let receivedSignature;
  const event = {
    id: "evt_ignored",
    type: "some.unhandled.event",
    created: 1_798_000_000,
    livemode: false,
    data: { object: {} },
  };
  t.mock.method(stripe.webhooks, "constructEvent", (body, signature, secret) => {
    receivedBody = body;
    receivedSignature = signature;
    assert.equal(secret, process.env.STRIPE_WEBHOOK_SECRET);
    return event;
  });
  const rawBody = Buffer.from('{"unchanged": "payload"}');

  const response = await request(createTestApp())
    .post("/api/fundings/webhook/stripe")
    .set("Content-Type", "application/json")
    .set("Stripe-Signature", "t=1,v1=mock")
    .send(rawBody.toString("utf8"));

  assert.equal(response.status, 200);
  assert.equal(Buffer.isBuffer(receivedBody), true);
  assert.deepEqual(receivedBody, rawBody);
  assert.equal(receivedSignature, "t=1,v1=mock");
});

test("HTTP integration: webhook rejects invalid signatures", async (t) => {
  const stripe = getStripeClient();
  t.mock.method(stripe.webhooks, "constructEvent", () => {
    throw new Error("signature invalid");
  });

  const response = await request(createTestApp())
    .post("/api/fundings/webhook/stripe")
    .set("Content-Type", "application/json")
    .set("Stripe-Signature", "invalid")
    .send(Buffer.from("{}"));

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, "BAD_REQUEST");
});

test("HTTP integration: contributor payment status is scoped to the current identity", async (t) => {
  t.mock.method(UserProfile, "findOne", () =>
    queryReturning(profileFixture("donor")),
  );
  const findOne = t.mock.method(Payment, "findOne", () =>
    queryReturning({ status: "pending" }),
  );
  const token = await createToken("authenticated-user");

  const response = await request(createTestApp())
    .get("/api/fundings/my/status?sessionId=cs_test_123")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data, { status: "pending" });
  assert.deepEqual(findOne.mock.calls[0].arguments[0], {
    userId: "authenticated-user",
    provider: "stripe",
    providerSessionId: "cs_test_123",
  });
});
