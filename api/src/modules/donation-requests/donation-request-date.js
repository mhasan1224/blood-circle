const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const getBangladeshDateOnly = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map(({ type, value }) => [type, value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
};

export const isTodayOrFutureDonationDate = (date) =>
  DATE_ONLY_PATTERN.test(date) && date >= getBangladeshDateOnly();
