import { afterEach, describe, expect, it, vi } from "vitest";

import { requestApiData } from "./api-client";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("requestApiData", () => {
  it("calls public APIs without requesting or sending a session JWT", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:5000/api");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: { requests: [] },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await requestApiData("donation-requests/public", {
      authentication: "none",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, options] = fetchMock.mock.calls[0] as [
      URL,
      RequestInit,
    ];
    expect(options.method).toBe("GET");
    expect(new Headers(options.headers).has("Authorization")).toBe(false);
    expect(options.credentials).toBeUndefined();
  });

  it("uses the existing JWT flow for POST requests", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:5000/api");
    vi.stubEnv("NEXT_PUBLIC_BETTER_AUTH_URL", "http://localhost:3000");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ token: "test-jwt" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          success: true,
          data: { request: {} },
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await requestApiData("donation-requests", {
      method: "POST",
      body: { recipientName: "Recipient" },
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, apiOptions] = fetchMock.mock.calls[1] as [
      URL,
      RequestInit,
    ];
    expect(apiOptions.method).toBe("POST");
    expect(new Headers(apiOptions.headers).get("Authorization")).toBe(
      "Bearer test-jwt",
    );
  });
});
