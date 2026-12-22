import { z } from "zod";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";
import {
  CHAT_MAX_HISTORY_CONTENT_LENGTH,
  CHAT_MAX_HISTORY_MESSAGES,
  CHAT_MAX_MESSAGE_LENGTH,
  CHAT_VALIDATION_MESSAGE,
} from "../chat.constants.js";

const chatHistoryItemSchema = z.strictObject({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .trim()
    .min(1)
    .max(CHAT_MAX_HISTORY_CONTENT_LENGTH),
});

export const chatRequestSchema = z.strictObject({
  message: z.string().trim().min(1).max(CHAT_MAX_MESSAGE_LENGTH),
  history: z
    .array(chatHistoryItemSchema)
    .max(CHAT_MAX_HISTORY_MESSAGES)
    .optional(),
});

const invalidChatInput = () =>
  new AppError({
    message: CHAT_VALIDATION_MESSAGE,
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
  });

export const validateChatRequest = (req, res, next) => {
  const result = chatRequestSchema.safeParse(req.body);

  if (!result.success) {
    return next(invalidChatInput());
  }

  res.locals.chatRequest = {
    message: result.data.message,
    history: result.data.history ?? [],
  };
  return next();
};
