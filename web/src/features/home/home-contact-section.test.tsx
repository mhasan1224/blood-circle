import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import HomeContactSection from "./home-contact-section";

const mocks = vi.hoisted(() => ({
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

describe("HomeContactSection", () => {
  beforeEach(() => {
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
  });

  it("validates fields before accepting a contact inquiry", async () => {
    const user = userEvent.setup();
    render(<HomeContactSection />);

    await user.click(screen.getByRole("button", { name: "Send message" }));

    expect(mocks.toastError).toHaveBeenCalledWith(
      "Please review the highlighted contact fields.",
    );
    expect(
      screen.getByText("Enter your name (at least 2 characters)."),
    ).toBeTruthy();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it("submits valid contact messages with toast feedback and resets fields", async () => {
    const user = userEvent.setup();
    render(<HomeContactSection />);

    await user.type(screen.getByLabelText("Your name"), "Samira Hasan");
    await user.type(
      screen.getByLabelText("Email address"),
      "samira@example.com",
    );
    await user.type(
      screen.getByLabelText("Message"),
      "How can I update my donor location?",
    );
    await user.click(screen.getByRole("button", { name: "Send message" }));

    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Thank you. Your inquiry has been noted.",
    );
    expect((screen.getByLabelText("Your name") as HTMLInputElement).value).toBe(
      "",
    );
  });
});
