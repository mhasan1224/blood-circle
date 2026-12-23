export const DEFAULT_DEV_API_PROXY_TARGET = "http://localhost:5000";

type ApiProxyConfigInput = {
  nodeEnv: string | undefined;
  apiProxyTarget: string | undefined;
};

export const resolveApiProxyTarget = ({
  nodeEnv,
  apiProxyTarget,
}: ApiProxyConfigInput): string => {
  const configuredTarget = apiProxyTarget?.trim();

  if (!configuredTarget) {
    if (nodeEnv === "production") {
      throw new Error(
        "API_PROXY_TARGET is required in production so /api requests can be proxied to the deployed backend.",
      );
    }

    return DEFAULT_DEV_API_PROXY_TARGET;
  }

  let targetUrl: URL;

  try {
    targetUrl = new URL(configuredTarget);
  } catch {
    throw new Error(
      "API_PROXY_TARGET must be a valid absolute HTTP(S) URL.",
    );
  }

  if (targetUrl.protocol !== "http:" && targetUrl.protocol !== "https:") {
    throw new Error("API_PROXY_TARGET must use HTTP or HTTPS.");
  }

  if (targetUrl.username || targetUrl.password) {
    throw new Error("API_PROXY_TARGET must not include credentials.");
  }

  if (
    targetUrl.pathname !== "/" ||
    targetUrl.search ||
    targetUrl.hash
  ) {
    throw new Error(
      "API_PROXY_TARGET must be an origin without a path, query, or hash.",
    );
  }

  return targetUrl.origin;
};

export const createApiProxyRewrite = (input: ApiProxyConfigInput) => ({
  source: "/api/:path*",
  destination: `${resolveApiProxyTarget(input)}/api/:path*`,
});
