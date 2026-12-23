"use client";

import { createAuthClient } from "better-auth/react";

import { getAuthClientBaseURL } from "./api-origin";

const authClientBaseURL = getAuthClientBaseURL();

export const authClient = createAuthClient({
  ...(authClientBaseURL ? { baseURL: authClientBaseURL } : {}),
  fetchOptions: {
    credentials: "include",
  },
});
