import { Router } from "express";

import { authenticate } from "../../../middleware/authenticate.middleware.js";
import { chatWithAssistant } from "../controllers/ai.controller.js";
import { chatRateLimitMiddleware } from "../chat-rate-limit.js";
import { validateChatRequest } from "../validations/chat.validation.js";

const aiRouter = Router();

aiRouter.post(
  "/chat",
  authenticate,
  chatRateLimitMiddleware,
  validateChatRequest,
  chatWithAssistant,
);

export default aiRouter;
