// E2E tests: Chatbot authenticated access and interaction
import { test, expect } from "@playwright/test";
import {
  getDashboardNav,
  login,
  mockChatApi,
  registerDonor,
} from "./helpers/auth-helpers";

test.describe("Chatbot", () => {
  test("donor can access the chatbot page", async ({ page }) => {
    const { email, password } = await registerDonor(page);
    await login(page, email, password);

    await getDashboardNav(page)
      .getByRole("link", { name: "Donation assistant" })
      .click();
    await expect(page).toHaveURL(/\/dashboard\/chatbot$/);
    await expect(
      page.getByRole("heading", { name: "Donation assistant" }),
    ).toBeVisible();
    await expect(page.getByRole("note")).toContainText(
      /Educational information only .+ not medical advice\./,
    );
  });

  test("donor can send a message and receive a response (chat API mocked)", async ({
    page,
  }) => {
    await mockChatApi(page);

    const { email, password } = await registerDonor(page);
    await login(page, email, password);

    await getDashboardNav(page)
      .getByRole("link", { name: "Donation assistant" })
      .click();
    await expect(page).toHaveURL(/\/dashboard\/chatbot$/);

    await page.fill(
      'textarea[id="chatbot-message"]',
      "How should I prepare before donating blood?",
    );
    await page.getByRole("button", { name: "Send", exact: true }).click();

    await expect(
      page.getByText("General blood donation education information."),
    ).toBeVisible();
  });

  test("chatbot shows empty state before any messages", async ({ page }) => {
    const { email, password } = await registerDonor(page);
    await login(page, email, password);

    await getDashboardNav(page)
      .getByRole("link", { name: "Donation assistant" })
      .click();

    await expect(page.getByText("Ask about blood donation")).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: "What should I do to prepare before donating blood?",
      }),
    ).toBeVisible();
  });

  test("chatbot validates empty message before sending", async ({ page }) => {
    const { email, password } = await registerDonor(page);
    await login(page, email, password);

    await getDashboardNav(page)
      .getByRole("link", { name: "Donation assistant" })
      .click();

    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(
      page.getByText("Please enter a question before sending."),
    ).toBeVisible();
  });

  test("unauthenticated user cannot access chatbot", async ({ page }) => {
    await page.goto("/dashboard/chatbot");
    await expect(page).toHaveURL(/\/login$/);
  });
});
