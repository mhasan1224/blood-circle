import {
  getProductionApiPath,
  getProductionAuthTokenPath,
  isProductionRuntime,
} from "./api-origin";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string | undefined;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  authentication?: "required" | "none";
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isFormData = (value: unknown): value is FormData =>
  typeof FormData !== "undefined" && value instanceof FormData;

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
};

const getConfiguredUrl = (value: string | undefined, variableName: string) => {
  if (!value) {
    throw new ApiClientError(
      `The ${variableName} environment variable is not configured.`,
      0,
    );
  }

  try {
    return new URL(value);
  } catch {
    throw new ApiClientError(
      `The ${variableName} environment variable is invalid.`,
      0,
    );
  }
};

const getErrorCode = (body: unknown): string | undefined => {
  if (!isRecord(body) || !isRecord(body.error)) {
    return undefined;
  }

  return typeof body.error.code === "string" ? body.error.code : undefined;
};

const getApiError = (response: Response, body: unknown) => {
  const code = getErrorCode(body);

  if (response.status === 401) {
    return new ApiClientError(
      "Your session is missing or has expired. Please sign in again.",
      response.status,
      code,
    );
  }

  if (code === "ACCOUNT_BLOCKED") {
    return new ApiClientError(
      "Your account is blocked. Please contact an administrator.",
      response.status,
      code,
    );
  }

  if (response.status >= 500) {
    return new ApiClientError(
      "The service is temporarily unavailable. Please try again.",
      response.status,
      code,
    );
  }

  const message =
    isRecord(body) && typeof body.message === "string"
      ? body.message
      : "The request could not be completed.";

  return new ApiClientError(message, response.status, code);
};

const resolveTokenUrl = (): URL | string => {
  if (isProductionRuntime()) {
    return getProductionAuthTokenPath();
  }

  const authBaseUrl = getConfiguredUrl(
    process.env.NEXT_PUBLIC_BETTER_AUTH_URL,
    "NEXT_PUBLIC_BETTER_AUTH_URL",
  );

  return new URL("/api/auth/token", authBaseUrl);
};

const resolveApiUrl = (path: string): URL | string => {
  if (isProductionRuntime()) {
    return getProductionApiPath(path);
  }

  const apiBaseUrl = getConfiguredUrl(
    process.env.NEXT_PUBLIC_API_URL,
    "NEXT_PUBLIC_API_URL",
  );

  return new URL(
    path.replace(/^\/+/, ""),
    apiBaseUrl.href.endsWith("/") ? apiBaseUrl : `${apiBaseUrl.href}/`,
  );
};

const getSignedJwt = async (signal?: AbortSignal) => {
  const tokenUrl = resolveTokenUrl();

  let response: Response;

  try {
    response = await fetch(tokenUrl, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal,
    });
  } catch {
    throw new ApiClientError(
      "Unable to verify your session. Please try again.",
      0,
    );
  }

  const body = await readJson(response);

  if (!response.ok || !isRecord(body) || typeof body.token !== "string") {
    throw new ApiClientError(
      "Your session is missing or has expired. Please sign in again.",
      response.status,
    );
  }

  return body.token;
};

export const requestApiData = async (
  path: string,
  options: RequestOptions = {},
): Promise<unknown> => {
  const apiUrl = resolveApiUrl(path);
  const token =
    options.authentication === "none"
      ? undefined
      : await getSignedJwt(options.signal);
  const headers = new Headers({ Accept: "application/json" });

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (options.body !== undefined && !isFormData(options.body)) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  try {
    response = await fetch(apiUrl, {
      method: options.method ?? "GET",
      headers,
      body:
        options.body === undefined
          ? undefined
          : isFormData(options.body)
            ? options.body
            : JSON.stringify(options.body),
      cache: "no-store",
      signal: options.signal,
    });
  } catch {
    throw new ApiClientError(
      "Unable to reach Blood Circle. Check your connection and try again.",
      0,
    );
  }

  const body = await readJson(response);

  if (!response.ok) {
    throw getApiError(response, body);
  }

  if (!isRecord(body) || body.success !== true || !isRecord(body.data)) {
    throw new ApiClientError(
      "The server returned an unexpected response.",
      response.status,
    );
  }

  return body.data;
};
