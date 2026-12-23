import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createAuthClient: vi.fn((options: unknown) => ({ options })),
}));

vi.mock("better-auth/react", () => ({
  createAuthClient: mocks.createAuthClient,
}));

beforeEach(() => {
  vi.resetModules();
  mocks.createAuthClient.mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("authClient configuration", () => {
  it("omits a cross-origin baseURL in production so auth calls use the same-origin proxy", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv(
      "NEXT_PUBLIC_BETTER_AUTH_URL",
      "https://blood-circle-api.vercel.app",
    );

    await import("./auth-client");

    expect(mocks.createAuthClient).toHaveBeenCalledWith({
      fetchOptions: { credentials: "include" },
    });
  });

  it("preserves the configured Better Auth URL during local development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_BETTER_AUTH_URL", "http://localhost:5000");

    await import("./auth-client");

    expect(mocks.createAuthClient).toHaveBeenCalledWith({
      baseURL: "http://localhost:5000",
      fetchOptions: { credentials: "include" },
    });
  });

  it("lets Better Auth use its same-origin default when local config is unset", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_BETTER_AUTH_URL", "");

    await import("./auth-client");

    expect(mocks.createAuthClient).toHaveBeenCalledWith({
      fetchOptions: { credentials: "include" },
    });
  });
});
