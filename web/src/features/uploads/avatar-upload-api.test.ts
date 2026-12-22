import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  uploadOwnProfileAvatar,
  uploadRegistrationAvatar,
} from "./avatar-upload-api";

const approvedAvatarUrl = "https://i.ibb.co/abc123/avatar.png";

const profile = {
  id: "profile-1",
  name: "Samira Hasan",
  email: "samira@example.com",
  avatar: approvedAvatarUrl,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhamrai",
  role: "donor",
  status: "active",
  volunteerApplication: {
    status: "not_applied",
    submittedAt: null,
    reviewedAt: null,
  },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const makeFile = () =>
  new File(
    [
      new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ]),
    ],
    "avatar.png",
    { type: "image/png" },
  );

const fetchMock = vi.fn<typeof fetch>();

describe("avatar upload API client", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:5000/api");
    vi.stubEnv("NEXT_PUBLIC_BETTER_AUTH_URL", "http://localhost:5000");
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uploads registration avatars publicly as multipart form data", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: { url: approvedAvatarUrl },
      }),
    );

    await expect(uploadRegistrationAvatar(makeFile())).resolves.toBe(
      approvedAvatarUrl,
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toBe("http://localhost:5000/api/uploads/avatar");
    expect(options.method).toBe("POST");
    expect(options.cache).toBe("no-store");
    const headers = new Headers(options.headers);
    expect(headers.get("Accept")).toBe("application/json");
    expect(headers.has("Content-Type")).toBe(false);
    expect(headers.has("Authorization")).toBe(false);
    expect(options.body).toBeInstanceOf(FormData);
    const uploaded = (options.body as FormData).get("image");
    expect(uploaded).toBeInstanceOf(File);
    expect((uploaded as File).name).toBe("avatar.png");
  });

  it("rejects unapproved provider URLs returned to registration", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: { url: "https://evil.example/avatar.png" },
      }),
    );

    await expect(uploadRegistrationAvatar(makeFile())).rejects.toMatchObject({
      status: 502,
      message: "The server returned an invalid avatar URL.",
    });
  });

  it("uploads profile avatars with a signed JWT and returns the persisted profile", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { url: approvedAvatarUrl, user: profile },
        }),
      );

    await expect(uploadOwnProfileAvatar(makeFile())).resolves.toEqual({
      url: approvedAvatarUrl,
      user: profile,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "http://localhost:5000/api/auth/token",
    );
    const [url, options] = fetchMock.mock.calls[1] as [URL, RequestInit];
    expect(String(url)).toBe("http://localhost:5000/api/users/me/avatar");
    expect(options.method).toBe("POST");
    const headers = new Headers(options.headers);
    expect(headers.get("Authorization")).toBe("Bearer test-signed-jwt");
    expect(headers.has("Content-Type")).toBe(false);
    expect(options.body).toBeInstanceOf(FormData);
    expect((options.body as FormData).get("image")).toBeInstanceOf(File);
  });

  it("rejects malformed profile avatar responses without returning unsafe data", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            url: approvedAvatarUrl,
            user: { id: "profile-1", name: "Incomplete" },
          },
        }),
      );

    await expect(uploadOwnProfileAvatar(makeFile())).rejects.toMatchObject({
      status: 502,
      message: "The server returned an invalid profile.",
    });
  });
});
