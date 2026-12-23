"use client";

import { MotionConfig, motion } from "framer-motion";
import { X } from "lucide-react";

import {
  CHAT_MAX_MESSAGE_LENGTH,
  type ChatRole,
} from "./chatbot-api";
import type {
  ChatMessage,
  ChatbotConversationController,
} from "./use-chatbot-conversation";

export const MEDICAL_DISCLAIMER =
  "Educational information only — not medical advice. Consult a qualified healthcare professional for personal decisions.";

export const SUGGESTED_QUESTIONS = [
  "What should I do to prepare before donating blood?",
  "What happens during a blood donation?",
  "How should I take care of myself after donating?",
];

type ChatbotVariant = "page" | "panel";

type ChatbotConversationViewProps = {
  conversation: ChatbotConversationController;
  idPrefix: string;
  onClose?: () => void;
  variant: ChatbotVariant;
};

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

function EmptyConversation({
  compact,
  onSuggestion,
}: {
  compact: boolean;
  onSuggestion: (question: string) => void;
}) {
  return (
    <div
      className={`rounded-xl border border-dashed border-slate-300 bg-white text-center dark:border-slate-700 dark:bg-slate-900 ${
        compact ? "p-4" : "p-5 sm:p-8"
      }`}
    >
      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        Ask about blood donation
      </p>
      <p
        className={`mx-auto mt-2 max-w-lg text-slate-600 dark:text-slate-400 ${
          compact ? "text-xs leading-5" : "text-sm leading-6"
        }`}
      >
        Get general educational information about preparing to donate, what
        happens during donation, and aftercare. For personal medical decisions,
        talk with a qualified healthcare professional.
      </p>
      <ul
        className={`mt-4 flex list-none flex-col gap-2 p-0 ${
          compact ? "sm:items-stretch" : "sm:items-center"
        }`}
      >
        {SUGGESTED_QUESTIONS.map((question) => (
          <li className="w-full sm:w-auto" key={question}>
            <button
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-700 transition hover:border-[#E84D5B] hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-visible:ring-offset-slate-900 sm:w-auto"
              onClick={() => onSuggestion(question)}
              type="button"
            >
              {question}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ConversationLog({
  compact,
  conversation,
}: {
  compact: boolean;
  conversation: ChatbotConversationController;
}) {
  const {
    isLoading,
    logEndRef,
    messages,
    pendingMessage,
    handleSuggestion,
  } = conversation;

  return (
    <div
      aria-label="Conversation with the donation assistant"
      aria-live="polite"
      aria-relevant="additions text"
      className={`overflow-y-auto bg-slate-50/70 dark:bg-slate-950/40 ${
        compact
          ? "min-h-40 flex-1 space-y-3 p-3 sm:p-4"
          : "max-h-[55vh] min-h-72 flex-1 space-y-4 p-4 sm:p-6"
      }`}
      role="log"
    >
      {messages.length === 0 && pendingMessage === null ? (
        <EmptyConversation
          compact={compact}
          onSuggestion={handleSuggestion}
        />
      ) : (
        <ul
          aria-label="Chat messages"
          className="flex list-none flex-col gap-4 p-0"
        >
          <MotionConfig reducedMotion="user">
            {messages.map((message: ChatMessage) => (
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
  );
}

function ConversationError({
  compact,
  conversation,
}: {
  compact: boolean;
  conversation: ChatbotConversationController;
}) {
  const { errorMessage, handleRetry, isLoading, pendingMessage } = conversation;

  if (!errorMessage) {
    return null;
  }

  return (
    <div
      className={`rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-950 dark:bg-rose-950/40 ${
        compact ? "mx-3 my-3" : "mx-4 mb-4 sm:mx-6"
      }`}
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
  );
}

function ConversationComposer({
  compact,
  conversation,
  describedBy,
  errorId,
  hintId,
  messageId,
}: {
  compact: boolean;
  conversation: ChatbotConversationController;
  describedBy: string;
  errorId: string;
  hintId: string;
  messageId: string;
}) {
  const {
    draft,
    handleComposerKeyDown,
    handleDraftChange,
    handleSubmit,
    inputRef,
    isLoading,
    validationError,
  } = conversation;

  return (
    <form
      className={`border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 ${
        compact ? "shrink-0 px-3 py-3 sm:px-4" : "px-4 py-4 sm:px-6"
      }`}
      noValidate
      onSubmit={handleSubmit}
    >
      <label
        className={
          compact
            ? "sr-only"
            : "text-sm font-medium text-slate-800 dark:text-slate-200"
        }
        htmlFor={messageId}
      >
        Your question
      </label>
      <textarea
        aria-describedby={describedBy}
        aria-invalid={validationError ? true : undefined}
        className={`w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm leading-6 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 focus-visible:border-[#E84D5B] focus-visible:ring-2 focus-visible:ring-[#E84D5B]/30 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
          compact ? "min-h-16" : "mt-2 min-h-24"
        }`}
        disabled={isLoading}
        id={messageId}
        maxLength={CHAT_MAX_MESSAGE_LENGTH}
        onChange={(event) => handleDraftChange(event.target.value)}
        onKeyDown={handleComposerKeyDown}
        placeholder="Ask about blood donation preparation, process, or aftercare…"
        ref={inputRef}
        value={draft}
      />
      <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <p
          className="text-xs leading-5 text-slate-500 dark:text-slate-400"
          id={hintId}
        >
          Up to {CHAT_MAX_MESSAGE_LENGTH.toLocaleString("en-US")} characters.
          Press Enter to send and Shift+Enter for a new line.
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
          id={errorId}
          role="alert"
        >
          {validationError}
        </p>
      ) : null}
      <div
        className={`flex flex-col gap-3 sm:flex-row sm:items-center ${
          compact ? "mt-3 sm:justify-end" : "mt-4 sm:justify-between"
        }`}
      >
        {compact ? null : (
          <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
            Personal eligibility decisions belong with a healthcare professional
            or your local blood bank.
          </p>
        )}
        <button
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#E84D5B] px-5 text-sm font-semibold text-white transition hover:bg-[#cf3f4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-slate-900"
          disabled={isLoading}
          type="submit"
        >
          {isLoading ? "Sending…" : "Send"}
        </button>
      </div>
    </form>
  );
}

export function ChatbotConversationView({
  conversation,
  idPrefix,
  onClose,
  variant,
}: ChatbotConversationViewProps) {
  const isPanel = variant === "panel";
  const headingId = `${idPrefix}-heading`;
  const disclaimerId = `${idPrefix}-disclaimer`;
  const messageId = `${idPrefix}-message`;
  const hintId = `${idPrefix}-message-hint`;
  const validationId = `${idPrefix}-message-error`;
  const describedBy = `${disclaimerId} ${hintId}${
    conversation.validationError ? ` ${validationId}` : ""
  }`;

  if (isPanel) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="min-w-0">
              <p className="text-[0.65rem] font-semibold uppercase tracking-wide text-[#E84D5B]">
                Blood donation education
              </p>
              <h2
                className="mt-0.5 text-base font-semibold text-[#142B4A] dark:text-white"
                id={headingId}
              >
                Donation assistant
              </h2>
            </div>
            {onClose ? (
              <button
                aria-label="Close donation assistant"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:focus-visible:ring-offset-slate-900"
                onClick={onClose}
                type="button"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            ) : null}
          </header>

          <div
            className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs leading-5 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100"
            id={disclaimerId}
            role="note"
          >
            {MEDICAL_DISCLAIMER}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Conversation
            </p>
            <button
              className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              disabled={!conversation.hasConversationActivity}
              onClick={conversation.handleNewConversation}
              type="button"
            >
              New conversation
            </button>
          </div>

          <ConversationLog compact conversation={conversation} />
          <ConversationError compact conversation={conversation} />
          <ConversationComposer
            compact
            conversation={conversation}
            describedBy={describedBy}
            errorId={validationId}
            hintId={hintId}
            messageId={messageId}
          />
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-labelledby={headingId}
        className="mx-auto flex w-full max-w-4xl flex-col gap-4"
      >
        <header>
          <p className="text-sm font-semibold uppercase tracking-wide text-[#E84D5B]">
            Blood donation education
          </p>
          <h1
            className="mt-1 text-2xl font-semibold tracking-tight text-[#142B4A] dark:text-white sm:text-3xl"
            id={headingId}
          >
            Donation assistant
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
            Ask general questions about blood donation eligibility basics,
            preparation, the donation process, and aftercare. The assistant does
            not diagnose conditions or decide whether you can donate.
          </p>
        </header>

        <div
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100"
          id={disclaimerId}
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
                Conversation history stays in this browser tab only and is not
                saved.
              </p>
            </div>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              disabled={!conversation.hasConversationActivity}
              onClick={conversation.handleNewConversation}
              type="button"
            >
              New conversation
            </button>
          </div>

          <ConversationLog compact={false} conversation={conversation} />
          <ConversationError compact={false} conversation={conversation} />
          <ConversationComposer
            compact={false}
            conversation={conversation}
            describedBy={describedBy}
            errorId={validationId}
            hintId={hintId}
            messageId={messageId}
          />
        </div>
      </section>
    </MotionConfig>
  );
}
