// E2E tests: Authenticated dashboard access and profile management
import { test, expect } from "@playwright/test";
import {
  expectToast,
  getDashboardNav,
  login,
  mockProfileAvatarUpload,
  registerDonor,
} from "./helpers/auth-helpers";

test.describe("Dashboard Access", () => {
  test("donor can access dashboard after login", async ({ page }) => {
    const { email, password } = await registerDonor(page);
    await login(page, email, password);

    await expect(
      page.getByRole("heading", { name: "Your dashboard" }),
    ).toBeVisible();
    await expect(
      page.getByRole("main").getByText("Welcome back", { exact: true }),
    ).toBeVisible();
  });

  test("donor can view their profile page", async ({ page }) => {
    const { email, password } = await registerDonor(page);
    await login(page, email, password);

    await getDashboardNav(page).getByRole("link", { name: "Profile" }).click();
    await expect(page).toHaveURL(/\/dashboard\/profile$/);
    await expect(
      page.getByRole("heading", { name: "Your profile" }),
    ).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
  });

  test("donor can update their profile (name and blood group)", async ({
    page,
  }) => {
    const { email, password } = await registerDonor(page);
    await login(page, email, password);

    await getDashboardNav(page).getByRole("link", { name: "Profile" }).click();
    await expect(page.getByRole("heading", { name: "Your profile" })).toBeVisible();
    await expect(page.locator('input[id="profile-name"]')).toBeVisible({
      timeout: 15_000,
    });

    await page.fill('input[id="profile-name"]', "Updated Donor Name");
    await page.selectOption('select[id="profile-blood-group"]', "A-");
    await page.getByRole("button", { name: "Save changes" }).click();

    await expectToast(page, "Your profile has been updated.");
  });

  test("donor can upload an avatar (avatar endpoint mocked)", async ({
    page,
  }) => {
    const donor = await registerDonor(page);
    await mockProfileAvatarUpload(page, {
      name: donor.name,
      email: donor.email,
      bloodGroup: donor.bloodGroup,
    });
    await login(page, donor.email, donor.password);

    await getDashboardNav(page).getByRole("link", { name: "Profile" }).click();
    await expect(page.getByRole("heading", { name: "Your profile" })).toBeVisible();
    await expect(page.locator('input[id="profile-avatar"]')).toBeVisible({
      timeout: 15_000,
    });

    await page.setInputFiles('input[id="profile-avatar"]', {
      name: "avatar.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        "base64",
      ),
    });

    await expectToast(page, "Avatar uploaded successfully.");
  });

  test("session persists across page navigation", async ({ page }) => {
    const { email, password } = await registerDonor(page);
    await login(page, email, password);

    await getDashboardNav(page).getByRole("link", { name: "Profile" }).click();
    await expect(page).toHaveURL(/\/dashboard\/profile$/);

    await getDashboardNav(page).getByRole("link", { name: "Overview" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
