export const isProductionRuntime = () =>
  process.env.NODE_ENV === "production";

export const getProductionApiPath = (path: string) =>
  `/api/${path.replace(/^\/+/, "")}`;

export const getProductionAuthTokenPath = () => "/api/auth/token";

export const getAuthClientBaseURL = (): string | undefined => {
  if (isProductionRuntime()) {
    return undefined;
  }

  const configuredBaseUrl = process.env.NEXT_PUBLIC_BETTER_AUTH_URL?.trim();

  return configuredBaseUrl ? configuredBaseUrl : undefined;
};
