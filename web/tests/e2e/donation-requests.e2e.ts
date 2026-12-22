// E2E tests: Donation request creation (donor workflow)
import { test, expect } from "@playwright/test";
import {
  GAZIPUR_DISTRICT_CODE,
  GAZIPUR_SADAR_UPAZILA_CODE,
  DHAKA_DIVISION_CODE,
  expectToast,
  getDashboardNav,
  login,
  registerDonor,
} from "./helpers/auth-helpers";

const futureDate = () => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 30);
  return date.toISOString().slice(0, 10);
};

test.describe("Donation Request Creation", () => {
  test("donor can create a new donation request", async ({ page }) => {
    const { email, password } = await registerDonor(page);
    await login(page, email, password);

    await getDashboardNav(page)
      .getByRole("link", { name: "Create a request" })
      .click();
    await expect(page).toHaveURL(/\/dashboard\/create-donation-request$/);
    await expect(
      page.getByRole("heading", { name: "Create a donation request" }),
    ).toBeVisible();

    await page.fill('input[id="recipientName"]', "John Recipient");
    await page.fill('input[id="hospitalName"]', "City Hospital");

    await page.selectOption(
      "#donation-request-division",
      DHAKA_DIVISION_CODE,
    );
    await page.selectOption("#donation-request-district", GAZIPUR_DISTRICT_CODE);
    await page.selectOption(
      "#donation-request-upazila",
      GAZIPUR_SADAR_UPAZILA_CODE,
    );

    await page.fill('input[id="fullAddress"]', "123 Main Street, Gazipur");
    await page.selectOption('select[id="bloodGroup"]', "A+");
    await page.fill('input[id="donationDate"]', futureDate());
    await page.fill('input[id="donationTime"]', "10:30");
    await page.fill(
      'textarea[id="requestMessage"]',
      "Urgently need blood donation for surgery patient.",
    );

    await page.getByRole("button", { name: "Create request" }).click();

    await expectToast(page, "Donation request created.");
    await expect(page).toHaveURL(
      /\/dashboard\/donation-requests\/[^/]+$/,
    );
  });

  test("donor can view their own donation requests", async ({ page }) => {
    const { email, password } = await registerDonor(page);
    await login(page, email, password);

    await getDashboardNav(page)
      .getByRole("link", { name: "My requests" })
      .click();
    await expect(page).toHaveURL(/\/dashboard\/my-donation-requests$/);
    await expect(
      page.getByRole("heading", { name: "My donation requests" }),
    ).toBeVisible();
  });

  test("donor request form validates required fields", async ({ page }) => {
    const { email, password } = await registerDonor(page);
    await login(page, email, password);

    await getDashboardNav(page)
      .getByRole("link", { name: "Create a request" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Create a donation request" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Create request" }).click();

    await expectToast(page, "Please review the highlighted request fields.");
    await expect(
      page.locator('input[id="recipientName"]'),
    ).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText(/Recipient name:/)).toBeVisible();
  });

  test("unauthenticated user cannot access donation request creation", async ({
    page,
  }) => {
    await page.goto("/dashboard/create-donation-request");
    await expect(page).toHaveURL(/\/login$/);
  });
});
