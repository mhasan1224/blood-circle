"use client";

import { MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ChatbotConversationView } from "./chatbot-conversation-view";
import { useChatbotConversation } from "./use-chatbot-conversation";

const PANEL_ID = "dashboard-chatbot-panel";
const ID_PREFIX = "floating-chatbot";

export default function FloatingChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const conversation = useChatbotConversation();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    panelRef.current?.focus();

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }

      event.preventDefault();
      setIsOpen(false);
      launcherRef.current?.focus();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const closePanel = () => {
    setIsOpen(false);
    launcherRef.current?.focus();
  };

  const togglePanel = () => {
    setIsOpen((current) => !current);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-end pb-[max(1rem,env(safe-area-inset-bottom))] pl-3 pr-[max(0.75rem,env(safe-area-inset-right))] sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pl-6 sm:pr-[max(1.5rem,env(safe-area-inset-right))]">
      <div className="pointer-events-auto flex w-full max-w-[26rem] flex-col items-end gap-3">
        {isOpen ? (
          <section
            aria-labelledby={`${ID_PREFIX}-heading`}
            aria-modal="false"
            className="dashboard-chatbot-panel flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            id={PANEL_ID}
            ref={panelRef}
            role="dialog"
            tabIndex={-1}
          >
            <ChatbotConversationView
              conversation={conversation}
              idPrefix={ID_PREFIX}
              onClose={closePanel}
              variant="panel"
            />
          </section>
        ) : null}

        <button
          aria-controls={PANEL_ID}
          aria-expanded={isOpen}
          aria-label={
            isOpen ? "Close donation assistant panel" : "Open donation assistant"
          }
          className="inline-flex min-h-14 min-w-14 items-center justify-center gap-2 rounded-full bg-[#E84D5B] px-4 text-sm font-semibold text-white shadow-lg shadow-slate-950/20 transition-colors hover:bg-[#cf3f4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 sm:px-5"
          onClick={togglePanel}
          ref={launcherRef}
          type="button"
        >
          <MessageCircle aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span className="hidden sm:inline">
            {isOpen ? "Close assistant" : "Donation assistant"}
          </span>
        </button>
      </div>
    </div>
  );
}
