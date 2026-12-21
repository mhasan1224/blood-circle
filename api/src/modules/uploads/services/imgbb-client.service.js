import { env } from "../../../config/env.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";
import { isApprovedAvatarUrl } from "../../users/avatar-url.js";

const IMGBB_UPLOAD_URL = "https://api.imgbb.com/1/upload";
export const IMGBB_REQUEST_TIMEOUT_MS = 15_000;

export const createRequestTimeout = (timeoutMs = IMGBB_REQUEST_TIMEOUT_MS) => {
  if (typeof AbortSignal.timeout === "function") {
    return {
      signal: AbortSignal.timeout(timeoutMs),
      clear: () => {},
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort(
      new DOMException("The avatar upload timed out.", "TimeoutError"),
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
    message: "Avatar uploads are not configured.",
    statusCode: 503,
    code: ERROR_CODES.SERVICE_UNAVAILABLE,
  });

const providerError = (cause) =>
  new AppError({
    message: "Unable to upload your avatar right now. Please try again.",
    statusCode: 502,
    code: ERROR_CODES.SERVICE_UNAVAILABLE,
    cause,
  });

const resolveApiKey = (options) => {
  if (Object.prototype.hasOwnProperty.call(options, "apiKey")) {
    return options.apiKey;
  }

  return env.IMGBB_API_KEY;
};

export const uploadImageToImgBB = async (image, options = {}) => {
  const apiKey = resolveApiKey(options);

  if (typeof apiKey !== "string" || apiKey.trim().length === 0) {
    throw configurationError();
  }

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;

  if (typeof fetchImpl !== "function") {
    throw providerError(new Error("Fetch implementation is unavailable."));
  }

  const formData = new FormData();
  formData.append("key", apiKey.trim());
  formData.append(
    "image",
    new Blob([image.buffer], { type: image.mimeType }),
    `avatar.${image.extension}`,
  );

  const requestTimeout = createRequestTimeout();
  let response;
  let body;

  try {
    try {
      response = await fetchImpl(IMGBB_UPLOAD_URL, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: formData,
        signal: requestTimeout.signal,
      });
    } catch (error) {
      throw providerError(error);
    }

    if (
      !response ||
      typeof response.ok !== "boolean" ||
      typeof response.json !== "function"
    ) {
      throw providerError(new Error("ImgBB returned an invalid response."));
    }

    try {
      body = await response.json();
    } catch (error) {
      throw providerError(error);
    }
  } finally {
    requestTimeout.clear();
  }

  if (
    !response.ok ||
    body?.success !== true ||
    typeof body?.data?.url !== "string" ||
    !isApprovedAvatarUrl(body.data.url)
  ) {
    throw providerError(new Error("ImgBB upload did not return an approved URL."));
  }

  return body.data.url;
};
