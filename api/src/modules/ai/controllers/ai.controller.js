import { generateChatReply } from "../services/chat.service.js";

export const chatWithAssistant = async (_req, res) => {
  const { message, history } = res.locals.chatRequest;
  const reply = await generateChatReply({ message, history });

  return res.status(200).json({
    success: true,
    message: "Response generated successfully.",
    data: { reply },
  });
};
