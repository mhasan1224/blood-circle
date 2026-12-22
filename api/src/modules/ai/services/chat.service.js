import {
  CHAT_MAX_OUTPUT_TOKENS,
  CHAT_MEDICAL_DISCLAIMER,
  CHAT_SAFETY_BLOCK_REPLY,
  CHAT_SYSTEM_INSTRUCTION,
} from "../chat.constants.js";
import { generateGeminiReply } from "./gemini-client.service.js";

const PROVIDER_OPTION_KEYS = ["apiKey", "fetchImpl", "model", "timeoutMs"];

const pickProviderOptions = (options = {}) => {
  const picked = {};

  for (const key of PROVIDER_OPTION_KEYS) {
    if (options[key] !== undefined) {
      picked[key] = options[key];
    }
  }

  return picked;
};

export const buildGeminiContents = ({ message, history = [] }) => {
  const historyContents = (Array.isArray(history) ? history : []).map(
    (entry) => ({
      role: entry.role === "assistant" ? "model" : "user",
      parts: [{ text: entry.content }],
    }),
  );

  return [...historyContents, { role: "user", parts: [{ text: message }] }];
};

export const appendMedicalDisclaimer = (reply) => {
  const trimmedReply = reply.trim();

  if (trimmedReply.endsWith(CHAT_MEDICAL_DISCLAIMER)) {
    return trimmedReply;
  }

  return `${trimmedReply}\n\n${CHAT_MEDICAL_DISCLAIMER}`;
};

export const generateChatReply = async (
  { message, history = [] } = {},
  options = {},
) => {
  const result = await generateGeminiReply(
    {
      systemInstruction: CHAT_SYSTEM_INSTRUCTION,
      contents: buildGeminiContents({ message, history }),
      maxOutputTokens: CHAT_MAX_OUTPUT_TOKENS,
    },
    pickProviderOptions(options),
  );

  const reply =
    result.status === "blocked" ? CHAT_SAFETY_BLOCK_REPLY : result.text;

  return appendMedicalDisclaimer(reply);
};
