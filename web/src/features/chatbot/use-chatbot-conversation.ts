"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { toast } from "sonner";

import {
  CHAT_MAX_HISTORY_MESSAGES,
  CHAT_MAX_MESSAGE_LENGTH,
  getChatErrorMessage,
  sendChatMessage,
  type ChatHistoryMessage,
  type ChatRole,
} from "./chatbot-api";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
};

export type ChatbotConversationController = {
  messages: ChatMessage[];
  draft: string;
  pendingMessage: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  validationError: string | null;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  logEndRef: RefObject<HTMLDivElement | null>;
  hasConversationActivity: boolean;
  handleDraftChange: (value: string) => void;
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void;
  handleComposerKeyDown: (
    event: KeyboardEvent<HTMLTextAreaElement>,
  ) => void;
  handleRetry: () => void;
  handleNewConversation: () => void;
  handleSuggestion: (question: string) => void;
};

const getRecentHistory = (
  completedMessages: ChatMessage[],
): ChatHistoryMessage[] =>
  completedMessages
    .slice(-CHAT_MAX_HISTORY_MESSAGES)
    .map(({ role, content }) => ({ role, content }));

export const useChatbotConversation = (): ChatbotConversationController => {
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

  const handleDraftChange = (value: string) => {
    setDraft(value);

    if (validationError) {
      setValidationError(null);
    }
  };

  const handleSuggestion = (question: string) => {
    setDraft(question);
    setValidationError(null);
    inputRef.current?.focus();
  };

  const hasConversationActivity =
    messages.length > 0 || pendingMessage !== null || errorMessage !== null;

  return {
    messages,
    draft,
    pendingMessage,
    isLoading,
    errorMessage,
    validationError,
    inputRef,
    logEndRef,
    hasConversationActivity,
    handleDraftChange,
    handleSubmit,
    handleComposerKeyDown,
    handleRetry,
    handleNewConversation,
    handleSuggestion,
  };
};
