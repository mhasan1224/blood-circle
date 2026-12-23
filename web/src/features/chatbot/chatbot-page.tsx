"use client";

import ThemedToaster from "@/components/themed-toaster";
import { ChatbotConversationView } from "./chatbot-conversation-view";
import { useChatbotConversation } from "./use-chatbot-conversation";

export default function ChatbotPage() {
  const conversation = useChatbotConversation();

  return (
    <div className="min-h-full bg-[#F4F7FA] px-4 py-6 text-slate-950 dark:bg-slate-950 dark:text-slate-50 sm:px-6 sm:py-8">
      <ThemedToaster />
      <ChatbotConversationView
        conversation={conversation}
        idPrefix="chatbot"
        variant="page"
      />
    </div>
  );
}
