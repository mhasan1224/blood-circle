import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import FloatingChatbot from "./floating-chatbot";

const mocks = vi.hoisted(() => ({
  sendChatMessage: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("./chatbot-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./chatbot-api")>();

  return {
    ...actual,
    sendChatMessage: mocks.sendChatMessage,
  };
});

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
  },
}));

const DISCLAIMER =
  "Educational information only — not medical advice. Consult a qualified healthcare professional for personal decisions.";

describe("floating donation assistant", () => {
  beforeEach(() => {
    mocks.sendChatMessage.mockReset();
    mocks.sendChatMessage.mockResolvedValue("General donation information.");
    mocks.toastError.mockReset();
  });

  it("renders a fixed, safe-area-aware launcher at the bottom-right without an open panel", () => {
    render(<FloatingChatbot />);

    const launcher = screen.getByRole("button", {
      name: "Open donation assistant",
    });
    const overlay = launcher.parentElement?.parentElement;

    expect(launcher.getAttribute("aria-expanded")).toBe("false");
    expect(launcher.getAttribute("aria-controls")).toBe(
      "dashboard-chatbot-panel",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(overlay?.className).toContain("fixed");
    expect(overlay?.className).toContain("bottom-0");
    expect(overlay?.className).toContain("z-30");
    expect(overlay?.className).toContain("safe-area-inset-bottom");
    expect(overlay?.className).toContain("safe-area-inset-right");
  });

  it("opens the chatbot panel, constrains it responsively, and closes via the close control", async () => {
    const user = userEvent.setup();
    render(<FloatingChatbot />);

    const launcher = screen.getByRole("button", {
      name: "Open donation assistant",
    });
    await user.click(launcher);

    const dialog = screen.getByRole("dialog", {
      name: "Donation assistant",
    });

    expect(launcher.getAttribute("aria-expanded")).toBe("true");
    expect(dialog.className).toContain("dashboard-chatbot-panel");
    expect(dialog.className).toContain("w-full");
    expect(dialog.className).toContain("overflow-hidden");
    expect(document.activeElement).toBe(dialog);
    expect(within(dialog).getByRole("note").textContent).toBe(DISCLAIMER);
    expect(within(dialog).getByLabelText("Your question")).toBeTruthy();
    expect(
      within(dialog).getByRole("log", {
        name: "Conversation with the donation assistant",
      }),
    ).toBeTruthy();
    expect(
      (
        within(dialog).getByRole("button", {
          name: "New conversation",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    await user.click(
      within(dialog).getByRole("button", {
        name: "Close donation assistant",
      }),
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(launcher.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(launcher);
  });

  it("closes on Escape and returns focus to the launcher", async () => {
    const user = userEvent.setup();
    render(<FloatingChatbot />);

    const launcher = screen.getByRole("button", {
      name: "Open donation assistant",
    });
    await user.click(launcher);
    expect(screen.getByRole("dialog")).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(launcher.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(launcher);
  });

  it("preserves the existing sending behavior and conversation across close and reopen", async () => {
    const user = userEvent.setup();
    render(<FloatingChatbot />);

    await user.click(
      screen.getByRole("button", { name: "Open donation assistant" }),
    );

    const dialog = screen.getByRole("dialog", {
      name: "Donation assistant",
    });
    await user.type(
      within(dialog).getByLabelText("Your question"),
      "How should I prepare?",
    );
    await user.click(within(dialog).getByRole("button", { name: "Send" }));

    expect(mocks.sendChatMessage).toHaveBeenCalledWith(
      { message: "How should I prepare?", history: [] },
      expect.any(AbortSignal),
    );
    expect(
      await within(dialog).findByText("General donation information."),
    ).toBeTruthy();

    await user.click(
      within(dialog).getByRole("button", {
        name: "Close donation assistant",
      }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();

    await user.click(
      screen.getByRole("button", { name: "Open donation assistant" }),
    );

    const reopenedDialog = screen.getByRole("dialog", {
      name: "Donation assistant",
    });
    expect(
      within(reopenedDialog).getByText("General donation information."),
    ).toBeTruthy();
    expect(
      within(reopenedDialog).getByText("How should I prepare?"),
    ).toBeTruthy();
  });
});
