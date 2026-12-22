// E2E tests: Authentication (registration, login, public/private access)
import { test, expect } from "@playwright/test";
import {
  expectRedirectToLogin,
  expectToast,
  gotoApp,
  login,
  registerDonor,
  uniqueEmail,
} from "./helpers/auth-helpers";

test.describe("Authentication", () => {
  test("registers a new donor and is redirected to the profile page", async ({
    page,
  }) => {
    const { email } = await registerDonor(page);

    await expect(
      page.getByRole("heading", { name: "Your profile" }),
    ).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
  });

  test("logs in an existing user and is redirected to the dashboard", async ({
    page,
  }) => {
    const { email, password } = await registerDonor(page);

    await page.getByRole("button", { name: "Sign out" }).click();
    await expectRedirectToLogin(page);

    await login(page, email, password);
    await expect(
      page.getByRole("heading", { name: "Your dashboard" }),
    ).toBeVisible();
  });

  test("rejects login with invalid credentials", async ({ page }) => {
    await gotoApp(page, "/login");

    await page.fill('input[id="login-email"]', uniqueEmail("unknown"));
    await page.fill('input[id="login-password"]', "WrongPassword123");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expectToast(page, "Email or password is incorrect.");
  });

  test("redirects unauthenticated users to login when accessing protected dashboard", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expectRedirectToLogin(page);
  });

  test("allows access to public pages without authentication", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Be ready to give\./ }),
    ).toBeVisible();
  });

  test("allows access to public donor search without authentication", async ({
    page,
  }) => {
    await page.goto("/search-donors");
    await expect(
      page.getByRole("heading", { name: "Search blood donors" }),
    ).toBeVisible();
  });

  test("allows access to public donation requests without authentication", async ({
    page,
  }) => {
    await page.goto("/donation-requests");
    await expect(
      page.getByRole("heading", { name: "Pending requests" }),
    ).toBeVisible();
  });
});
