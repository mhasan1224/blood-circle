import type { DashboardStatistics } from "./dashboard-api";

const formatFunding = (amountMinor: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amountMinor / 100);

export default function DashboardStatisticsCards({
  statistics,
}: {
  statistics: DashboardStatistics;
}) {
  return (
    <section aria-labelledby="dashboard-statistics-heading" className="mt-8">
      <h2
        className="mb-4 text-xl font-semibold text-[#142B4A] dark:text-white"
        id="dashboard-statistics-heading"
      >
        Platform statistics
      </h2>
      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <dt className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Total Users
          </dt>
          <dd className="mt-2 text-3xl font-semibold text-[#142B4A] dark:text-white">
            {statistics.totalUsers.toLocaleString("en-US")}
          </dd>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <dt className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Total Funding
          </dt>
          <dd className="mt-2 text-3xl font-semibold text-[#142B4A] dark:text-white">
            {statistics.totalFunding
              ? formatFunding(statistics.totalFunding.amountMinor)
              : "Unavailable"}
          </dd>
          {statistics.totalFunding === null ? (
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Verified payment records are not available yet.
            </p>
          ) : null}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <dt className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Total Donation Requests
          </dt>
          <dd className="mt-2 text-3xl font-semibold text-[#142B4A] dark:text-white">
            {statistics.totalDonationRequests.toLocaleString("en-US")}
          </dd>
        </div>
      </dl>
    </section>
  );
}
