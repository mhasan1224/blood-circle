// E2E tests: Donor search
import { test, expect } from "@playwright/test";
import {
  DHAKA_DISTRICT_CODE,
  DHAKA_DIVISION_CODE,
  DHAMRAI_UPAZILA_CODE,
  expectToast,
  gotoApp,
  login,
  registerDonor,
} from "./helpers/auth-helpers";

const expectSearchFinished = async (page: import("@playwright/test").Page) => {
  const results = page.locator(
    'section[aria-label="Donor search results"]',
  );
  await expect(
    results.getByText(/No donors found|\d+ donors? found/),
  ).toBeVisible();
};

test.describe("Donor Search", () => {
  test("public user can search donors by blood group", async ({ page }) => {
    await gotoApp(page, "/search-donors");
    await expect(
      page.getByRole("heading", { name: "Search blood donors" }),
    ).toBeVisible();

    await page.selectOption("#donor-search-blood-group", "O+");
    await page.getByRole("button", { name: "Search donors" }).click();

    await expectSearchFinished(page);
  });

  test("authenticated user can search donors by location", async ({
    page,
  }) => {
    const { email, password } = await registerDonor(page, {
      bloodGroup: "O+",
    });
    await login(page, email, password);

    await gotoApp(page, "/search-donors");
    await expect(
      page.getByRole("heading", { name: "Search blood donors" }),
    ).toBeVisible();

    await page.selectOption("#donor-search-blood-group", "O+");
    await page.selectOption("#donor-search-division", DHAKA_DIVISION_CODE);
    await page.selectOption("#donor-search-district", DHAKA_DISTRICT_CODE);
    await page.selectOption("#donor-search-upazila", DHAMRAI_UPAZILA_CODE);
    await page.getByRole("button", { name: "Search donors" }).click();

    await expectSearchFinished(page);
  });

  test("donor search requires at least one filter", async ({ page }) => {
    await gotoApp(page, "/search-donors");

    await page.getByRole("button", { name: "Search donors" }).click();

    await expect(
      page
        .getByRole("form", { name: "Donor search filters" })
        .getByText("Choose at least one filter to search for donors."),
    ).toBeVisible();
    await expectToast(page, "Choose at least one filter to search for donors.");
  });
});
