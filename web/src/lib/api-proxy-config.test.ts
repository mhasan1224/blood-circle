// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";

import nextConfig from "../../next.config";
import {
  createApiProxyRewrite,
  DEFAULT_DEV_API_PROXY_TARGET,
  resolveApiProxyTarget,
} from "./api-proxy-config";

const getNextRewrites = nextConfig.rewrites as unknown as () => Promise<
  Array<{ source: string; destination: string }>
>;

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("API proxy target configuration", () => {
  it("defaults to localhost outside production when no target is configured", () => {
    expect(
      resolveApiProxyTarget({
        nodeEnv: "development",
        apiProxyTarget: undefined,
      }),
    ).toBe(DEFAULT_DEV_API_PROXY_TARGET);
    expect(
      createApiProxyRewrite({
        nodeEnv: "test",
        apiProxyTarget: "",
      }),
    ).toEqual({
      source: "/api/:path*",
      destination: "http://localhost:5000/api/:path*",
    });
  });

  it("normalizes the configured production backend origin", () => {
    expect(
      createApiProxyRewrite({
        nodeEnv: "production",
        apiProxyTarget: "https://blood-circle-api.vercel.app/",
      }),
    ).toEqual({
      source: "/api/:path*",
      destination: "https://blood-circle-api.vercel.app/api/:path*",
    });
  });

  it("requires API_PROXY_TARGET in production", () => {
    expect(() =>
      resolveApiProxyTarget({
        nodeEnv: "production",
        apiProxyTarget: undefined,
      }),
    ).toThrow(/API_PROXY_TARGET is required in production/);
    expect(() =>
      resolveApiProxyTarget({
        nodeEnv: "production",
        apiProxyTarget: "   ",
      }),
    ).toThrow(/API_PROXY_TARGET is required in production/);
  });

  it("rejects invalid proxy targets", () => {
    for (const target of [
      "not-a-url",
      "ftp://backend.example.com",
      "https://user:pass@backend.example.com",
      "https://backend.example.com/api",
      "https://backend.example.com?debug=true",
      "https://backend.example.com#fragment",
    ]) {
      expect(() =>
        resolveApiProxyTarget({
          nodeEnv: "production",
          apiProxyTarget: target,
        }),
      ).toThrow(/API_PROXY_TARGET/);
    }
  });

  it("wires the /api rewrite into Next.js using API_PROXY_TARGET", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("API_PROXY_TARGET", "https://blood-circle-api.vercel.app");

    await expect(getNextRewrites()).resolves.toEqual([
      {
        source: "/api/:path*",
        destination: "https://blood-circle-api.vercel.app/api/:path*",
      },
    ]);
  });

  it("uses the localhost proxy target for development rewrites", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("API_PROXY_TARGET", "");

    await expect(getNextRewrites()).resolves.toEqual([
      {
        source: "/api/:path*",
        destination: "http://localhost:5000/api/:path*",
      },
    ]);
  });
});
