import { describe, expect, it } from "vitest";

import { isApprovedAvatarUrl } from "./avatar-url";

describe("approved avatar URL policy", () => {
  it("accepts exact HTTPS i.ibb.co URLs", () => {
    expect(isApprovedAvatarUrl("https://i.ibb.co/abc123/avatar.png")).toBe(
      true,
    );
    expect(
      isApprovedAvatarUrl("https://i.ibb.co:443/abc123/avatar.png?size=large"),
    ).toBe(true);
  });

  it("rejects unapproved hosts, protocols, credentials, and malformed values", () => {
    for (const value of [
      null,
      "",
      "http://i.ibb.co/abc123/avatar.png",
      "https://example.com/abc123/avatar.png",
      "https://sub.i.ibb.co/abc123/avatar.png",
      "https://i.ibb.co.evil.example/abc123/avatar.png",
      "https://i.ibb.co:8443/abc123/avatar.png",
      "https://user:password@i.ibb.co/abc123/avatar.png",
      "https://@i.ibb.co/abc123/avatar.png",
      "https://i.ibb.co\\abc123/avatar.png",
      "https://i.ibb.co/abc\\def/avatar.png",
      "https://i.ibb.co/abc123/avatar.png ",
      "https://i.ibb.co/abc123/avatar\n.png",
      "not a URL",
    ]) {
      expect(isApprovedAvatarUrl(value)).toBe(false);
    }
  });
});
