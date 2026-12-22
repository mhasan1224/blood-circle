
import { betterAuth } from "better-auth";
import { jwt } from "better-auth/plugins";
import { mongodbAdapter } from "@better-auth/mongo-adapter";

import { env } from "./env.js";
import { getDatabase, getMongoClient } from "./database.js";
import {
  assertVerifiedGoogleEmail,
  getAccountLinkingOptions,
  getGoogleSocialProviders,
} from "./auth-providers.js";
import { syncUserProfile } from "../modules/users/services/user-profile-sync.service.js";
import { validateRegistrationRequest } from "../modules/users/validations/registration.validation.js";

const socialProviders = getGoogleSocialProviders({
  clientId: env.GOOGLE_CLIENT_ID,
  clientSecret: env.GOOGLE_CLIENT_SECRET,
});

export const auth = betterAuth({
  appName: "Blood Circle",

  database: mongodbAdapter(getDatabase(), {
    client: getMongoClient(),
  }),

  secret: env.BETTER_AUTH_SECRET,

  baseURL: env.BETTER_AUTH_URL,

  trustedOrigins: [env.CLIENT_URL],

  socialProviders,

  account: {
    accountLinking: getAccountLinkingOptions(),
  },

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },

  hooks: {
    before: validateRegistrationRequest,
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user, context) => {
          assertVerifiedGoogleEmail(user, context);
        },
        after: async (user, context) => {
          await syncUserProfile(user, context);
        },
      },
    },
  },

  plugins: [jwt()],
});
