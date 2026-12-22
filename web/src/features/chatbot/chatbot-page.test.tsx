import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClientError } from "@/lib/api-client";
import ChatbotPage from "./chatbot-page";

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
  Toaster: () => null,
  toast: {
    error: mocks.toastError,
  },
}));

const DISCLAIMER =
  "Educational information only — not medical advice. Consult a qualified healthcare professional for personal decisions.";

describe("donation assistant page", () => {
  beforeEach(() => {
    mocks.sendChatMessage.mockReset();
    mocks.sendChatMessage.mockResolvedValue("General donation information.");
    mocks.toastError.mockReset();
  });

  it("shows the empty state, persistent medical disclaimer, and suggested questions", () => {
    render(<ChatbotPage />);

    expect(
      screen.getByRole("heading", { name: "Donation assistant" }),
    ).toBeTruthy();
    expect(screen.getByText(DISCLAIMER)).toBeTruthy();
    expect(
      screen.getByRole("log", {
        name: "Conversation with the donation assistant",
      }),
    ).toBeTruthy();
    expect(screen.getByText("Ask about blood donation")).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "What should I do to prepare before donating blood?",
      }),
    ).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "New conversation" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(mocks.sendChatMessage).not.toHaveBeenCalled();
  });

  it("sends a trimmed message, shows a loading state, and renders the reply as plain text", async () => {
    const user = userEvent.setup();
    let resolveReply: (reply: string) => void = () => {};
    mocks.sendChatMessage.mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          resolveReply = resolve;
        }),
    );

    render(<ChatbotPage />);

    await user.type(
      screen.getByLabelText("Your question"),
      "  What should I know before donating?  ",
    );
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(mocks.sendChatMessage).toHaveBeenCalledWith(
      { message: "What should I know before donating?", history: [] },
      expect.any(AbortSignal),
    );
    expect(
      (screen.getByRole("button", { name: "Sending…" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      screen.getByText("Looking up general donation information…"),
    ).toBeTruthy();

    resolveReply("General info.\n<script>alert('x')</script>");

    await waitFor(() => {
      const replyParagraph = screen.getByText(
        "General info. <script>alert('x')</script>",
      );

      expect(replyParagraph.textContent).toBe(
        "General info.\n<script>alert('x')</script>",
      );
    });
    expect(document.querySelector("script")).toBeNull();
    expect(
      (screen.getByRole("button", { name: "Send" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    expect(
      (screen.getByRole("button", { name: "New conversation" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    expect(screen.getAllByText(DISCLAIMER)).toHaveLength(1);
  });

  it("sends at most six completed history messages and does not keep failed attempts", async () => {
    const user = userEvent.setup();
    render(<ChatbotPage />);

    for (let index = 0; index < 4; index += 1) {
      mocks.sendChatMessage.mockResolvedValueOnce(`Answer ${index}`);
      await user.type(
        screen.getByLabelText("Your question"),
        `Question ${index}`,
      );
      await user.click(screen.getByRole("button", { name: "Send" }));
      await screen.findByText(`Answer ${index}`);
    }

    mocks.sendChatMessage.mockResolvedValue("Answer 4");
    await user.type(screen.getByLabelText("Your question"), "Question 4");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("Answer 4");

    mocks.sendChatMessage.mockResolvedValueOnce("Answer 5");
    await user.type(screen.getByLabelText("Your question"), "Question 5");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("Answer 5");

    const finalCall = mocks.sendChatMessage.mock.calls.at(-1);
    expect(finalCall?.[0].message).toBe("Question 5");
    expect(finalCall?.[0].history).toHaveLength(6);
    expect(finalCall?.[0].history).toEqual([
      { role: "user", content: "Question 2" },
      { role: "assistant", content: "Answer 2" },
      { role: "user", content: "Question 3" },
      { role: "assistant", content: "Answer 3" },
      { role: "user", content: "Question 4" },
      { role: "assistant", content: "Answer 4" },
    ]);
  });

  it("validates empty and overlong messages on the client without calling the API", async () => {
    const user = userEvent.setup();
    render(<ChatbotPage />);

    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(
      screen.getByText("Please enter a question before sending."),
    ).toBeTruthy();
    expect(mocks.sendChatMessage).not.toHaveBeenCalled();

    const input = screen.getByLabelText("Your question");
    fireEvent.change(input, { target: { value: "a".repeat(1001) } });
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(
      screen.getByText(
        "Please keep your message to 1,000 characters or fewer.",
      ),
    ).toBeTruthy();
    expect(mocks.sendChatMessage).not.toHaveBeenCalled();
  });

  it("shows an error alert with a toast and supports retrying the same message", async () => {
    const user = userEvent.setup();
    mocks.sendChatMessage
      .mockRejectedValueOnce(
        new ApiClientError(
          "You are sending messages too quickly. Please wait a moment and try again.",
          429,
          "RATE_LIMITED",
        ),
      )
      .mockResolvedValueOnce("Retried answer.");

    render(<ChatbotPage />);

    await user.type(screen.getByLabelText("Your question"), "Retry question");
    await user.click(screen.getByRole("button", { name: "Send" }));

    const alert = await screen.findByRole("alert");
    expect(
      await screen.findByText(
        "You are sending messages too quickly. Please wait a moment and try again.",
      ),
    ).toBeTruthy();
    expect(
      withinAlert(alert).getByText("The assistant couldn't reply"),
    ).toBeTruthy();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "You are sending messages too quickly. Please wait a moment and try again.",
    );
    expect(mocks.sendChatMessage).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Retry" }));

    await screen.findByText("Retried answer.");
    expect(mocks.sendChatMessage).toHaveBeenCalledTimes(2);
    expect(mocks.sendChatMessage.mock.calls[1]?.[0]).toEqual({
      message: "Retry question",
      history: [],
    });
    expect(screen.queryByText("The assistant couldn't reply")).toBeNull();
  });

  it("starts a fresh conversation without persisting to browser storage", async () => {
    const user = userEvent.setup();
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    render(<ChatbotPage />);

    await user.type(screen.getByLabelText("Your question"), "First question");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("General donation information.");

    await user.click(
      screen.getByRole("button", { name: "New conversation" }),
    );

    expect(screen.getByText("Ask about blood donation")).toBeTruthy();
    expect(screen.queryByText("General donation information.")).toBeNull();
    expect(screen.queryByText("First question")).toBeNull();
    expect(
      (screen.getByLabelText("Your question") as HTMLTextAreaElement).value,
    ).toBe("");
    expect(mocks.sendChatMessage).toHaveBeenCalledTimes(1);
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    setItemSpy.mockRestore();
  });

  it("sends on Enter, keeps Shift+Enter as a newline, and lets suggestion buttons fill the composer", async () => {
    const user = userEvent.setup();
    render(<ChatbotPage />);

    await user.click(
      screen.getByRole("button", {
        name: "What should I do to prepare before donating blood?",
      }),
    );
    const input = screen.getByLabelText("Your question");
    expect((input as HTMLTextAreaElement).value).toBe(
      "What should I do to prepare before donating blood?",
    );

    await user.clear(input);
    await user.type(input, "Line one{Shift>}{Enter}{/Shift}Line two");
    expect((input as HTMLTextAreaElement).value).toBe("Line one\nLine two");
    expect(mocks.sendChatMessage).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, "Question{Enter}");
    await screen.findByText("General donation information.");
    expect(mocks.sendChatMessage).toHaveBeenCalledTimes(1);
  });
});

const withinAlert = (alert: HTMLElement) => {
  const getByText = (text: string) => {
    const match = Array.from(alert.querySelectorAll("p")).find(
      (element) => element.textContent === text,
    );
    if (!match) {
      throw new Error(`Expected alert to contain text: ${text}`);
    }
    return match;
  };

  return { getByText };
};
