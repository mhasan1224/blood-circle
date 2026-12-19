
import { betterAuth } from "better-auth";
import { jwt } from "better-auth/plugins";
import { mongodbAdapter } from "@better-auth/mongo-adapter";

import { env } from "./env.js";
import { getDatabase, getMongoClient } from "./database.js";
import { syncUserProfile } from "../modules/users/services/user-profile-sync.service.js";

export const auth = betterAuth({
  appName: "Blood Circle",

  database: mongodbAdapter(getDatabase(), {
    client: getMongoClient(),
  }),

  secret: env.BETTER_AUTH_SECRET,

  baseURL: env.BETTER_AUTH_URL,

  trustedOrigins: [env.CLIENT_URL],

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },

  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await syncUserProfile(user);
        },
      },
    },
  },

  plugins: [jwt()],
});
