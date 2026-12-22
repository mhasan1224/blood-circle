// E2E test helpers for Blood Circle.
// Provides reusable registration, login, and safe provider-independent mocks.

import { expect, type Page, type Route } from "@playwright/test";

// Canonical location codes from shared/data/bangladesh-locations.json.
export const DHAKA_DIVISION_CODE = "BD30";
export const DHAKA_DISTRICT_CODE = "BD3026";
export const DHAMRAI_UPAZILA_CODE = "BD30260014";
export const GAZIPUR_DISTRICT_CODE = "BD3033";
export const GAZIPUR_SADAR_UPAZILA_CODE = "BD30330030";

const TEST_ORIGIN = "http://localhost:3000";

export const uniqueEmail = (prefix: string): string => {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 10_000)
    .toString()
    .padStart(4, "0");
  return `${prefix}.${timestamp}.${random}@blood-circle-e2e.test`;
};

/**
 * Waits until React has attached its event props to the target element.
 * Without this, interactions can race hydration and trigger native browser
 * behavior (for example, a native form submission) instead of app handlers.
 */
export const waitForHydration = async (
  page: Page,
  selector = "form",
): Promise<void> => {
  await page.waitForFunction(
    (targetSelector) => {
      const element = document.querySelector(targetSelector);

      return Boolean(
        element &&
          Object.keys(element).some((key) =>
            key.startsWith("__reactProps$"),
          ),
      );
    },
    selector,
    { timeout: 15_000 },
  );
};

/**
 * Navigates to an app route and waits for hydration to settle.
 */
export const gotoApp = async (
  page: Page,
  path: string,
  readySelector = "form",
): Promise<void> => {
  await page.goto(path, { waitUntil: "networkidle" });
  await waitForHydration(page, readySelector);
};

export type RegisteredDonor = {
  name: string;
  email: string;
  password: string;
  bloodGroup: string;
};

const corsHeaders = {
  "access-control-allow-origin": TEST_ORIGIN,
  "access-control-allow-credentials": "true",
  "access-control-allow-methods": "GET, POST, PATCH, OPTIONS",
  "access-control-allow-headers": "accept, authorization, content-type",
};

const fulfillJson = async (
  route: Route,
  body: unknown,
  status = 200,
): Promise<void> => {
  await route.fulfill({
    status,
    headers: {
      ...corsHeaders,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
};

const fulfillPreflight = async (route: Route): Promise<void> => {
  await route.fulfill({ status: 204, headers: corsHeaders });
};

/**
 * Registers a new donor through the frontend registration form.
 * Uses canonical location codes and a unique email for data isolation.
 */
export const registerDonor = async (
  page: Page,
  overrides: Partial<{
    name: string;
    email: string;
    password: string;
    bloodGroup: string;
  }> = {},
): Promise<RegisteredDonor> => {
  const email = overrides.email ?? uniqueEmail("donor");
  const password = overrides.password ?? "ValidPass123";
  const name = overrides.name ?? "E2E Test Donor";
  const bloodGroup = overrides.bloodGroup ?? "O+";

  await gotoApp(page, "/register");

  await page.fill('input[id="register-name"]', name);
  await page.fill('input[id="register-email"]', email);
  await page.fill('input[id="register-password"]', password);
  await page.fill('input[id="register-confirm-password"]', password);

  await page.selectOption('select[id="register-blood-group"]', bloodGroup);

  await page.selectOption("#register-division", DHAKA_DIVISION_CODE);

  const districtSelect = page.locator("#register-district");
  await expect(
    districtSelect.locator(`option[value="${DHAKA_DISTRICT_CODE}"]`),
  ).toHaveCount(1);
  await districtSelect.selectOption(DHAKA_DISTRICT_CODE);

  const upazilaSelect = page.locator("#register-upazila");
  await expect(
    upazilaSelect.locator(`option[value="${DHAMRAI_UPAZILA_CODE}"]`),
  ).toHaveCount(1);
  await upazilaSelect.selectOption(DHAMRAI_UPAZILA_CODE);

  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/dashboard\/profile$/, {
    timeout: 30_000,
  });
  await expect(getDashboardNav(page)).toBeVisible({ timeout: 20_000 });

  return { name, email, password, bloodGroup };
};

/**
 * Signs in through the frontend login form and waits for the dashboard.
 */
export const login = async (
  page: Page,
  email: string,
  password: string,
): Promise<void> => {
  await gotoApp(page, "/login");

  await page.fill('input[id="login-email"]', email);
  await page.fill('input[id="login-password"]', password);

  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
  await expect(getDashboardNav(page)).toBeVisible({ timeout: 20_000 });
};

export const getDashboardNav = (page: Page) =>
  page.getByRole("navigation", { name: "Dashboard navigation" });

/**
 * Checks for a Sonner toast containing the given text.
 */
export const expectToast = async (
  page: Page,
  message: string | RegExp,
): Promise<void> => {
  await expect(
    page.locator("[data-sonner-toast]").filter({ hasText: message }).first(),
  ).toBeVisible();
};

/**
 * Mocks the frontend-facing chat endpoint so the browser E2E test never
 * triggers a backend Gemini call. The backend-only provider request cannot be
 * intercepted with page.route, so the app API boundary is mocked instead.
 */
export const mockChatApi = async (
  page: Page,
  reply = "General blood donation education information.",
): Promise<void> => {
  await page.route("**/api/ai/chat", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await fulfillPreflight(route);
      return;
    }

    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }

    await fulfillJson(route, {
      success: true,
      message: "Response generated successfully.",
      data: { reply },
    });
  });
};

/**
 * Mocks the authenticated profile avatar endpoint so the browser E2E test
 * never triggers a backend ImgBB upload.
 */
export const mockProfileAvatarUpload = async (
  page: Page,
  donor: Omit<RegisteredDonor, "password">,
): Promise<void> => {
  const now = new Date().toISOString();
  const avatarUrl = "https://i.ibb.co/e2etest/avatar.png";

  await page.route("**/api/users/me/avatar", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await fulfillPreflight(route);
      return;
    }

    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }

    await fulfillJson(route, {
      success: true,
      message: "Avatar uploaded successfully.",
      data: {
        url: avatarUrl,
        user: {
          id: "e2e-profile-id",
          name: donor.name,
          email: donor.email,
          avatar: avatarUrl,
          bloodGroup: donor.bloodGroup,
          district: "Dhaka",
          upazila: "Dhamrai",
          role: "donor",
          status: "active",
          createdAt: now,
          updatedAt: now,
        },
      },
    });
  });
};

/**
 * Asserts that the browser was redirected to the login page.
 */
export const expectRedirectToLogin = async (page: Page): Promise<void> => {
  await expect(page).toHaveURL(/\/login$/);
};
