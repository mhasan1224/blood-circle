import { env } from "../../../config/env.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";
import {
  GEMINI_API_BASE_URL,
  GEMINI_DEFAULT_MODEL,
  GEMINI_REQUEST_TIMEOUT_MS,
  GEMINI_SAFETY_FINISH_REASONS,
} from "../chat.constants.js";

const isRecord = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const createGeminiRequestTimeout = (
  timeoutMs = GEMINI_REQUEST_TIMEOUT_MS,
) => {
  if (typeof AbortSignal.timeout === "function") {
    return {
      signal: AbortSignal.timeout(timeoutMs),
      clear: () => {},
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort(
      new DOMException("The Gemini request timed out.", "TimeoutError"),
    );
  }, timeoutMs);
  timeoutId.unref?.();

  return {
    signal: controller.signal,
    clear: () => clearTimeout(timeoutId),
  };
};

const configurationError = () =>
  new AppError({
    message: "The donation assistant is not configured.",
    statusCode: 503,
    code: ERROR_CODES.SERVICE_UNAVAILABLE,
  });

const providerError = (cause) =>
  new AppError({
    message:
      "The donation assistant is temporarily unavailable. Please try again.",
    statusCode: 502,
    code: ERROR_CODES.SERVICE_UNAVAILABLE,
    cause,
  });

const timeoutError = (cause) =>
  new AppError({
    message:
      "The donation assistant took too long to respond. Please try again.",
    statusCode: 504,
    code: ERROR_CODES.SERVICE_UNAVAILABLE,
    cause,
  });

const isTimeoutFailure = (error, signal) =>
  error?.name === "TimeoutError" ||
  (signal?.aborted === true && signal?.reason?.name === "TimeoutError");

const resolveApiKey = (options) => {
  if (Object.prototype.hasOwnProperty.call(options, "apiKey")) {
    return options.apiKey;
  }

  return env.GEMINI_API_KEY;
};

const resolveModel = (options) => {
  const configured =
    options.model !== undefined ? options.model : env.GEMINI_MODEL;

  if (typeof configured !== "string" || configured.trim().length === 0) {
    return GEMINI_DEFAULT_MODEL;
  }

  return configured.trim();
};

export const isSafetyBlockedResponse = (body) => {
  if (!isRecord(body)) {
    return false;
  }

  if (
    isRecord(body.promptFeedback) &&
    typeof body.promptFeedback.blockReason === "string" &&
    body.promptFeedback.blockReason.length > 0 &&
    body.promptFeedback.blockReason !== "BLOCK_REASON_UNSPECIFIED"
  ) {
    return true;
  }

  if (!Array.isArray(body.candidates)) {
    return false;
  }

  return body.candidates.some(
    (candidate) =>
      isRecord(candidate) &&
      typeof candidate.finishReason === "string" &&
      GEMINI_SAFETY_FINISH_REASONS.has(candidate.finishReason),
  );
};

const extractReplyText = (body) => {
  if (!isRecord(body) || !Array.isArray(body.candidates)) {
    return "";
  }

  const candidate = body.candidates[0];

  if (
    !isRecord(candidate) ||
    !isRecord(candidate.content) ||
    !Array.isArray(candidate.content.parts)
  ) {
    return "";
  }

  return candidate.content.parts
    .filter(
      (part) =>
        isRecord(part) &&
        part.thought !== true &&
        typeof part.text === "string",
    )
    .map((part) => part.text)
    .join("")
    .trim();
};

/**
 * Calls the Gemini generateContent REST endpoint from the backend and returns
 * either extracted text or a safety-block signal. Provider details are never
 * included in thrown errors.
 */
export const generateGeminiReply = async (
  { systemInstruction, contents, maxOutputTokens } = {},
  options = {},
) => {
  const apiKey = resolveApiKey(options);

  if (typeof apiKey !== "string" || apiKey.trim().length === 0) {
    throw configurationError();
  }

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;

  if (typeof fetchImpl !== "function") {
    throw providerError(new Error("Fetch implementation is unavailable."));
  }

  const model = resolveModel(options);
  const requestUrl = `${GEMINI_API_BASE_URL}/models/${encodeURIComponent(model)}:generateContent`;
  const requestBody = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents,
    generationConfig: { maxOutputTokens },
  };

  const requestTimeout = createGeminiRequestTimeout(
    options.timeoutMs ?? GEMINI_REQUEST_TIMEOUT_MS,
  );
  let response;
  let body;

  try {
    try {
      response = await fetchImpl(requestUrl, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey.trim(),
        },
        body: JSON.stringify(requestBody),
        signal: requestTimeout.signal,
      });
    } catch (error) {
      if (isTimeoutFailure(error, requestTimeout.signal)) {
        throw timeoutError(error);
      }

      throw providerError(error);
    }

    if (
      !response ||
      typeof response.ok !== "boolean" ||
      typeof response.json !== "function"
    ) {
      throw providerError(new Error("Gemini returned an invalid response."));
    }

    try {
      body = await response.json();
    } catch (error) {
      if (isTimeoutFailure(error, requestTimeout.signal)) {
        throw timeoutError(error);
      }

      throw providerError(error);
    }

    if (!response.ok) {
      const statusCode = typeof response.status === "number" ? response.status : 0;
      console.error({
        provider: "gemini",
        statusCode,
        message: "Gemini returned an unsuccessful response.",
      });
      throw providerError(
        new Error(`Gemini returned HTTP ${statusCode}.`),
      );
    }
  } finally {
    requestTimeout.clear();
  }

  if (isSafetyBlockedResponse(body)) {
    return { status: "blocked" };
  }

  const replyText = extractReplyText(body);

  if (replyText.length === 0) {
    throw providerError(
      new Error("Gemini returned an empty or malformed response."),
    );
  }

  return { status: "ok", text: replyText };
};
