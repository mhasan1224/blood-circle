import assert from "node:assert/strict";
import test from "node:test";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";

const [
  { default: DonationRequest },
  { default: Payment },
  { default: UserProfile },
  { AppError },
  { getDashboardStatistics },
] = await Promise.all([
  import("../../../src/modules/donation-requests/models/donation-request.model.js"),
  import("../../../src/modules/fundings/models/payment.model.js"),
  import("../../../src/modules/users/models/user-profile.model.js"),
  import("../../../src/shared/errors/app-error.js"),
  import("../../../src/modules/analytics/services/analytics.service.js"),
]);

test("counts all user profiles and donation requests without status filters", async (t) => {
  const userCount = t.mock.method(
    UserProfile,
    "countDocuments",
    async () => 17,
  );
  const requestCount = t.mock.method(
    DonationRequest,
    "countDocuments",
    async () => 9,
  );
  t.mock.method(Payment, "aggregate", async () => [
    { amountMinor: { toString: () => "12500" } },
  ]);

  const statistics = await getDashboardStatistics();

  assert.deepEqual(statistics, {
    totalUsers: 17,
    totalFunding: { amountMinor: 12500, currency: "USD" },
    totalDonationRequests: 9,
  });
  assert.deepEqual(userCount.mock.calls[0].arguments[0], {});
  assert.deepEqual(requestCount.mock.calls[0].arguments[0], {});
});

test("returns actual zero counts when the collections are empty", async (t) => {
  t.mock.method(UserProfile, "countDocuments", async () => 0);
  t.mock.method(DonationRequest, "countDocuments", async () => 0);
  t.mock.method(Payment, "aggregate", async () => []);

  assert.deepEqual(await getDashboardStatistics(), {
    totalUsers: 0,
    totalFunding: { amountMinor: 0, currency: "USD" },
    totalDonationRequests: 0,
  });
});

test("wraps database failures in the shared application error", async (t) => {
  const databaseError = new Error("database details");
  t.mock.method(UserProfile, "countDocuments", async () => {
    throw databaseError;
  });
  t.mock.method(DonationRequest, "countDocuments", async () => 0);
  t.mock.method(Payment, "aggregate", async () => []);

  await assert.rejects(getDashboardStatistics(), (error) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 500);
    assert.equal(error.message, "Unable to retrieve dashboard statistics.");
    assert.equal(error.cause, databaseError);
    return true;
  });
});
