import { APIError } from "better-auth/api";

export const GOOGLE_PROVIDER_ID = "google";
export const GOOGLE_OAUTH_CALLBACK_PATH = `/api/auth/callback/${GOOGLE_PROVIDER_ID}`;

export const getGoogleSocialProviders = ({ clientId, clientSecret }) => {
  if (!clientId || !clientSecret) {
    return {};
  }

  return {
    google: {
      clientId,
      clientSecret,
      requireEmailVerification: true,
    },
  };
};

export const getAccountLinkingOptions = () => ({
  enabled: true,
  trustedProviders: [],
  requireLocalEmailVerified: true,
  allowDifferentEmails: false,
  disableImplicitLinking: true,
});

export const isGoogleOAuthContext = (context) =>
  context?.path === "/callback/:id" &&
  context?.params?.id === GOOGLE_PROVIDER_ID;

export const hasVerifiedGoogleEmail = (user) =>
  Boolean(
    user &&
      user.emailVerified === true &&
      typeof user.email === "string" &&
      user.email.trim(),
  );

export const assertVerifiedGoogleEmail = (user, context) => {
  if (!isGoogleOAuthContext(context) || hasVerifiedGoogleEmail(user)) {
    return;
  }

  throw new APIError("FORBIDDEN", {
    code: "GOOGLE_EMAIL_NOT_VERIFIED",
    message: "Google account email must be verified.",
  });
};

export const getGoogleOAuthCallbackUrl = (betterAuthUrl) =>
  new URL(GOOGLE_OAUTH_CALLBACK_PATH, betterAuthUrl).href;
