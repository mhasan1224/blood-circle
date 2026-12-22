import assert from "node:assert/strict";
import test from "node:test";

import { assertVerifiedGoogleEmail } from "../../src/config/auth-providers.js";
import {
  getAccountLinkingOptions,
  getGoogleOAuthCallbackUrl,
  getGoogleSocialProviders,
  GOOGLE_OAUTH_CALLBACK_PATH,
  GOOGLE_PROVIDER_ID,
  hasVerifiedGoogleEmail,
  isGoogleOAuthContext,
} from "../../src/config/auth-providers.js";

test("Google OAuth provider is optional when credentials are absent", () => {
  assert.deepEqual(
    getGoogleSocialProviders({ clientId: undefined, clientSecret: undefined }),
    {},
  );
  assert.deepEqual(
    getGoogleSocialProviders({ clientId: "", clientSecret: "" }),
    {},
  );
  assert.deepEqual(getGoogleSocialProviders({}), {});
});

test("Google OAuth provider requires verified provider emails when configured", () => {
  const providers = getGoogleSocialProviders({
    clientId: "google-client-id",
    clientSecret: "google-client-secret",
  });

  assert.deepEqual(providers, {
    google: {
      clientId: "google-client-id",
      clientSecret: "google-client-secret",
      requireEmailVerification: true,
    },
  });
  assert.equal(GOOGLE_PROVIDER_ID, "google");
  assert.equal(
    GOOGLE_OAUTH_CALLBACK_PATH,
    "/api/auth/callback/google",
  );
  assert.equal(
    getGoogleOAuthCallbackUrl("http://localhost:5000"),
    "http://localhost:5000/api/auth/callback/google",
  );
});

test("account linking disables implicit and untrusted linking", () => {
  assert.deepEqual(getAccountLinkingOptions(), {
    enabled: true,
    trustedProviders: [],
    requireLocalEmailVerified: true,
    allowDifferentEmails: false,
    disableImplicitLinking: true,
  });
});

test("Google OAuth context is limited to the Google callback route", () => {
  assert.equal(
    isGoogleOAuthContext({
      path: "/callback/:id",
      params: { id: "google" },
    }),
    true,
  );

  for (const context of [
    null,
    {},
    { path: "/callback/:id", params: { id: "github" } },
    { path: "/sign-up/email", params: { id: "google" } },
  ]) {
    assert.equal(isGoogleOAuthContext(context), false);
  }
});

test("verified Google emails require a verified boolean and non-empty email", () => {
  assert.equal(
    hasVerifiedGoogleEmail({
      emailVerified: true,
      email: "donor@example.com",
    }),
    true,
  );

  for (const user of [
    null,
    {},
    { emailVerified: false, email: "donor@example.com" },
    { emailVerified: "true", email: "donor@example.com" },
    { emailVerified: true, email: "" },
    { emailVerified: true, email: "   " },
    { emailVerified: true, email: null },
  ]) {
    assert.equal(hasVerifiedGoogleEmail(user), false);
  }
});

test("unverified Google sign-ins are rejected before profile creation", () => {
  const googleContext = {
    path: "/callback/:id",
    params: { id: "google" },
  };

  assert.doesNotThrow(() =>
    assertVerifiedGoogleEmail(
      { emailVerified: true, email: "donor@example.com" },
      googleContext,
    ),
  );
  assert.doesNotThrow(() =>
    assertVerifiedGoogleEmail(
      { emailVerified: false, email: "donor@example.com" },
      { path: "/sign-up/email" },
    ),
  );

  assert.throws(
    () =>
      assertVerifiedGoogleEmail(
        { emailVerified: false, email: "donor@example.com" },
        googleContext,
      ),
    (error) => {
      assert.equal(error.body?.code, "GOOGLE_EMAIL_NOT_VERIFIED");
      assert.equal(error.status, "FORBIDDEN");
      assert.equal(error.message, "Google account email must be verified.");
      return true;
    },
  );
});
