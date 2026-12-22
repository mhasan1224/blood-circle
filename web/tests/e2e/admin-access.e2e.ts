// E2E tests: Admin-only route and role-based access (donor denied)
import { test, expect } from "@playwright/test";
import {
  getDashboardNav,
  gotoApp,
  login,
  registerDonor,
} from "./helpers/auth-helpers";

const registerAndLogin = async (page: import("@playwright/test").Page) => {
  const { email, password } = await registerDonor(page);
  await login(page, email, password);
};

test.describe("Admin Access and Role-Based Permissions", () => {
  test("donor cannot access admin user management page", async ({ page }) => {
    await registerAndLogin(page);

    await gotoApp(page, "/dashboard/all-users", "nav");
    await expect(getDashboardNav(page)).toBeVisible({ timeout: 15_000 });

    await expect(page).toHaveURL(/\/dashboard\/all-users$/);
    await expect(
      page.getByRole("heading", { name: "Admin access required" }),
    ).toBeVisible();
    await expect(
      page.getByText("Your account does not have permission to manage users."),
    ).toBeVisible();
  });

  test("donor cannot access all blood donation requests page", async ({
    page,
  }) => {
    await registerAndLogin(page);

    await gotoApp(page, "/dashboard/all-blood-donation-request", "nav");
    await expect(getDashboardNav(page)).toBeVisible({ timeout: 15_000 });

    await expect(page).toHaveURL(/\/dashboard\/all-blood-donation-request$/);
    await expect(
      page.getByRole("heading", { name: "Requests unavailable" }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByText("You do not have permission to perform this action."),
    ).toBeVisible();
  });

  test("donor cannot access manage requests page", async ({ page }) => {
    await registerAndLogin(page);

    await gotoApp(page, "/dashboard/requests", "nav");
    await expect(getDashboardNav(page)).toBeVisible({ timeout: 15_000 });

    await expect(page).toHaveURL(/\/dashboard\/requests$/);
    await expect(
      page.getByRole("heading", { name: "Requests unavailable" }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByText("You do not have permission to perform this action."),
    ).toBeVisible();
  });

  test("donor navigation does not show admin-only items", async ({ page }) => {
    await registerAndLogin(page);

    const nav = getDashboardNav(page);
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "All users" })).toHaveCount(0);
    await expect(
      nav.getByRole("link", { name: "All blood donation requests" }),
    ).toHaveCount(0);
    await expect(
      nav.getByRole("link", { name: "Manage requests" }),
    ).toHaveCount(0);
    await expect(
      nav.getByRole("link", { name: "Create a request" }),
    ).toBeVisible();
  });
});
