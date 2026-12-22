import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClientError } from "@/lib/api-client";
import type { ChatHistoryMessage } from "./chatbot-api";

const mocks = vi.hoisted(() => ({
  requestApiData: vi.fn(),
}));

vi.mock("@/lib/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api-client")>();

  return {
    ...actual,
    requestApiData: mocks.requestApiData,
  };
});

import { getChatErrorMessage, sendChatMessage } from "./chatbot-api";

describe("chatbot API client", () => {
  beforeEach(() => {
    mocks.requestApiData.mockReset();
    mocks.requestApiData.mockResolvedValue({ reply: "General answer." });
  });

  it("posts the message and bounded history through the centralized API client", async () => {
    const history: ChatHistoryMessage[] = [
      { role: "user", content: "First question" },
      { role: "assistant", content: "First answer" },
    ];
    const signal = new AbortController().signal;

    const reply = await sendChatMessage(
      { message: "Second question", history },
      signal,
    );

    expect(reply).toBe("General answer.");
    expect(mocks.requestApiData).toHaveBeenCalledWith("ai/chat", {
      method: "POST",
      body: { message: "Second question", history },
      signal,
    });
  });

  it("omits empty history from the request body", async () => {
    await sendChatMessage({ message: "Only question", history: [] });

    expect(mocks.requestApiData).toHaveBeenCalledWith("ai/chat", {
      method: "POST",
      body: { message: "Only question" },
      signal: undefined,
    });
  });

  it("rejects malformed assistant responses with a safe error", async () => {
    for (const data of [
      null,
      {},
      { reply: "" },
      { reply: "   " },
      { reply: 42 },
    ]) {
      mocks.requestApiData.mockResolvedValueOnce(data);

      await expect(sendChatMessage({ message: "Question" })).rejects.toThrow(
        "The server returned an invalid assistant response.",
      );
    }
  });

  it("surfaces ApiClientError messages and hides unexpected error details", () => {
    expect(
      getChatErrorMessage(
        new ApiClientError(
          "You are sending messages too quickly. Please wait a moment and try again.",
          429,
          "RATE_LIMITED",
        ),
      ),
    ).toBe(
      "You are sending messages too quickly. Please wait a moment and try again.",
    );
    expect(getChatErrorMessage(new Error("private network detail"))).toBe(
      "Unable to reach the donation assistant. Please try again.",
    );
    expect(getChatErrorMessage("unexpected")).toBe(
      "Unable to reach the donation assistant. Please try again.",
    );
  });
});
