"use client";

import { MotionConfig, motion } from "framer-motion";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { toast } from "sonner";

import ThemedToaster from "@/components/themed-toaster";
import {
  CHAT_MAX_HISTORY_MESSAGES,
  CHAT_MAX_MESSAGE_LENGTH,
  getChatErrorMessage,
  sendChatMessage,
  type ChatHistoryMessage,
  type ChatRole,
} from "./chatbot-api";

const MEDICAL_DISCLAIMER =
  "Educational information only — not medical advice. Consult a qualified healthcare professional for personal decisions.";

const SUGGESTED_QUESTIONS = [
  "What should I do to prepare before donating blood?",
  "What happens during a blood donation?",
  "How should I take care of myself after donating?",
];

type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
};

const getRecentHistory = (
  completedMessages: ChatMessage[],
): ChatHistoryMessage[] =>
  completedMessages
    .slice(-CHAT_MAX_HISTORY_MESSAGES)
    .map(({ role, content }) => ({ role, content }));

function MessageBubble({ role, content }: { role: ChatRole; content: string }) {
  const isUser = role === "user";

  return (
    <motion.li
      animate={{ opacity: 1, y: 0 }}
      className={`flex ${isUser ? "justify-end" : "justify-start"}`}
      initial={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
    >
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm sm:max-w-[75%] ${
          isUser
            ? "bg-[#142B4A] text-white dark:bg-slate-700"
            : "border border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        }`}
      >
        <p
          className={`mb-1 text-[0.7rem] font-semibold uppercase tracking-wide ${
            isUser
              ? "text-slate-200"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          {isUser ? "You" : "Assistant"}
        </p>
        <p className="whitespace-pre-wrap break-words">{content}</p>
      </div>
    </motion.li>
  );
}

function LoadingBubble() {
  return (
    <motion.li
      animate={{ opacity: 1, y: 0 }}
      className="flex justify-start"
      initial={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
    >
      <div
        aria-busy="true"
        className="max-w-[85%] rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 sm:max-w-[75%]"
        role="status"
      >
        <p className="mb-1 text-[0.7rem] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Assistant
        </p>
        <p className="flex items-center gap-2">
          <span aria-hidden="true" className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E84D5B] motion-reduce:animate-none" />
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E84D5B] [animation-delay:150ms] motion-reduce:animate-none" />
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E84D5B] [animation-delay:300ms] motion-reduce:animate-none" />
          </span>
          <span>Looking up general donation information…</span>
        </p>
      </div>
    </motion.li>
  );
}

export default function ChatbotPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const messageIdCounter = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(
    () => () => {
      activeRequest.current?.abort();
    },
    [],
  );

  useEffect(() => {
    logEndRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages.length, pendingMessage, isLoading, errorMessage]);

  const createMessageId = () => {
    messageIdCounter.current += 1;
    return `chat-message-${messageIdCounter.current}`;
  };

  const sendMessage = async (rawMessage: string) => {
    const trimmedMessage = rawMessage.trim();

    if (trimmedMessage.length === 0) {
      setValidationError("Please enter a question before sending.");
      inputRef.current?.focus();
      return;
    }

    if (trimmedMessage.length > CHAT_MAX_MESSAGE_LENGTH) {
      setValidationError(
        `Please keep your message to ${CHAT_MAX_MESSAGE_LENGTH.toLocaleString("en-US")} characters or fewer.`,
      );
      inputRef.current?.focus();
      return;
    }

    if (isLoading) {
      return;
    }

    const history = getRecentHistory(messages);
    setValidationError(null);
    setErrorMessage(null);
    setPendingMessage(trimmedMessage);
    setDraft("");
    setIsLoading(true);

    const controller = new AbortController();
    activeRequest.current = controller;

    try {
      const reply = await sendChatMessage(
        { message: trimmedMessage, history },
        controller.signal,
      );

      if (controller.signal.aborted) {
        return;
      }

      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: createMessageId(),
          role: "user",
          content: trimmedMessage,
        },
        {
          id: createMessageId(),
          role: "assistant",
          content: reply,
        },
      ]);
      setPendingMessage(null);
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      const message = getChatErrorMessage(error);
      setErrorMessage(message);
      toast.error(message);
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setIsLoading(false);
      }
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(draft);
  };

  const handleComposerKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();

      if (!isLoading) {
        void sendMessage(draft);
      }
    }
  };

  const handleRetry = () => {
    if (pendingMessage !== null && !isLoading) {
      void sendMessage(pendingMessage);
    }
  };

  const handleNewConversation = () => {
    activeRequest.current?.abort();
    activeRequest.current = null;
    setMessages([]);
    setPendingMessage(null);
    setErrorMessage(null);
    setValidationError(null);
    setDraft("");
    setIsLoading(false);
    inputRef.current?.focus();
  };

  const handleSuggestion = (question: string) => {
    setDraft(question);
    setValidationError(null);
    inputRef.current?.focus();
  };

  const hasConversationActivity =
    messages.length > 0 || pendingMessage !== null || errorMessage !== null;
  const describedBy = `chatbot-disclaimer chatbot-message-hint${
    validationError ? " chatbot-message-error" : ""
  }`;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-full bg-[#F4F7FA] px-4 py-6 text-slate-950 dark:bg-slate-950 dark:text-slate-50 sm:px-6 sm:py-8">
        <ThemedToaster />
        <section
          aria-labelledby="chatbot-heading"
          className="mx-auto flex w-full max-w-4xl flex-col gap-4"
        >
          <header>
            <p className="text-sm font-semibold uppercase tracking-wide text-[#E84D5B]">
              Blood donation education
            </p>
            <h1
              className="mt-1 text-2xl font-semibold tracking-tight text-[#142B4A] dark:text-white sm:text-3xl"
              id="chatbot-heading"
            >
              Donation assistant
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
              Ask general questions about blood donation eligibility basics,
              preparation, the donation process, and aftercare. The assistant
              does not diagnose conditions or decide whether you can donate.
            </p>
          </header>

          <div
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100"
            id="chatbot-disclaimer"
            role="note"
          >
            <p className="font-medium">{MEDICAL_DISCLAIMER}</p>
          </div>

          <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 dark:border-slate-800 sm:px-6">
              <div>
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                  Conversation
                </h2>
                <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  Conversation history stays in this browser tab only and is
                  not saved.
                </p>
              </div>
              <button
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                disabled={!hasConversationActivity}
                onClick={handleNewConversation}
                type="button"
              >
                New conversation
              </button>
            </div>

            <div
              aria-label="Conversation with the donation assistant"
              aria-live="polite"
              aria-relevant="additions text"
              className="max-h-[55vh] min-h-72 flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-4 dark:bg-slate-950/40 sm:p-6"
              role="log"
            >
              {messages.length === 0 && pendingMessage === null ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center dark:border-slate-700 dark:bg-slate-900 sm:p-8">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Ask about blood donation
                  </p>
                  <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-400">
                    Get general educational information about preparing to
                    donate, what happens during donation, and aftercare. For
                    personal medical decisions, talk with a qualified
                    healthcare professional.
                  </p>
                  <ul className="mt-4 flex list-none flex-col gap-2 p-0 sm:items-center">
                    {SUGGESTED_QUESTIONS.map((question) => (
                      <li className="w-full sm:w-auto" key={question}>
                        <button
                          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-700 transition hover:border-[#E84D5B] hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-visible:ring-offset-slate-900 sm:w-auto"
                          onClick={() => handleSuggestion(question)}
                          type="button"
                        >
                          {question}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <ul
                  aria-label="Chat messages"
                  className="flex list-none flex-col gap-4 p-0"
                >
                  <MotionConfig reducedMotion="user">
                    {messages.map((message) => (
                      <MessageBubble
                        content={message.content}
                        key={message.id}
                        role={message.role}
                      />
                    ))}
                    {pendingMessage !== null ? (
                      <MessageBubble
                        content={pendingMessage}
                        key="pending-user-message"
                        role="user"
                      />
                    ) : null}
                    {isLoading ? <LoadingBubble key="assistant-loading" /> : null}
                  </MotionConfig>
                </ul>
              )}
              <div ref={logEndRef} />
            </div>

            {errorMessage ? (
              <div
                className="mx-4 mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-950 dark:bg-rose-950/40 sm:mx-6"
                role="alert"
              >
                <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">
                  The assistant couldn&apos;t reply
                </p>
                <p className="mt-1 text-sm leading-6 text-rose-700 dark:text-rose-300">
                  {errorMessage}
                </p>
                <button
                  className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white transition hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-slate-900"
                  disabled={isLoading || pendingMessage === null}
                  onClick={handleRetry}
                  type="button"
                >
                  Retry
                </button>
              </div>
            ) : null}

            <form
              className="border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-900 sm:px-6"
              noValidate
              onSubmit={handleSubmit}
            >
              <label
                className="text-sm font-medium text-slate-800 dark:text-slate-200"
                htmlFor="chatbot-message"
              >
                Your question
              </label>
              <textarea
                aria-describedby={describedBy}
                aria-invalid={validationError ? true : undefined}
                className="mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm leading-6 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 focus-visible:border-[#E84D5B] focus-visible:ring-2 focus-visible:ring-[#E84D5B]/30 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                disabled={isLoading}
                id="chatbot-message"
                maxLength={CHAT_MAX_MESSAGE_LENGTH}
                onChange={(event) => {
                  setDraft(event.target.value);

                  if (validationError) {
                    setValidationError(null);
                  }
                }}
                onKeyDown={handleComposerKeyDown}
                placeholder="Ask about blood donation preparation, process, or aftercare…"
                ref={inputRef}
                value={draft}
              />
              <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <p
                  className="text-xs leading-5 text-slate-500 dark:text-slate-400"
                  id="chatbot-message-hint"
                >
                  Up to {CHAT_MAX_MESSAGE_LENGTH.toLocaleString("en-US")}{" "}
                  characters. Press Enter to send and Shift+Enter for a new
                  line.
                </p>
                <p
                  aria-hidden="true"
                  className="text-xs tabular-nums text-slate-500 dark:text-slate-400"
                >
                  {draft.length}/{CHAT_MAX_MESSAGE_LENGTH}
                </p>
              </div>
              {validationError ? (
                <p
                  className="mt-2 text-sm font-medium text-rose-700 dark:text-rose-300"
                  id="chatbot-message-error"
                  role="alert"
                >
                  {validationError}
                </p>
              ) : null}
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                  Personal eligibility decisions belong with a healthcare
                  professional or your local blood bank.
                </p>
                <button
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#E84D5B] px-5 text-sm font-semibold text-white transition hover:bg-[#cf3f4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-slate-900"
                  disabled={isLoading}
                  type="submit"
                >
                  {isLoading ? "Sending…" : "Send"}
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </MotionConfig>
  );
}
