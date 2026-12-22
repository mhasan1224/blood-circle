import { ApiClientError, requestApiData } from "@/lib/api-client";

export const CHAT_MAX_MESSAGE_LENGTH = 1_000;
export const CHAT_MAX_HISTORY_MESSAGES = 6;

export type ChatRole = "user" | "assistant";

export type ChatHistoryMessage = {
  role: ChatRole;
  content: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const sendChatMessage = async (
  input: { message: string; history?: ChatHistoryMessage[] },
  signal?: AbortSignal,
): Promise<string> => {
  const body: { message: string; history?: ChatHistoryMessage[] } = {
    message: input.message,
  };

  if (input.history && input.history.length > 0) {
    body.history = input.history;
  }

  const data = await requestApiData("ai/chat", {
    method: "POST",
    body,
    signal,
  });

  if (
    !isRecord(data) ||
    typeof data.reply !== "string" ||
    data.reply.trim().length === 0
  ) {
    throw new ApiClientError(
      "The server returned an invalid assistant response.",
      502,
    );
  }

  return data.reply;
};

export const getChatErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to reach the donation assistant. Please try again.";
