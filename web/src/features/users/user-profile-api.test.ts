import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getAdminUsers,
  getAdminVolunteerApplications,
  getOwnUserProfile,
  promoteManagedUserRole,
  reviewManagedVolunteerApplication,
  submitOwnVolunteerApplication,
  updateManagedUserStatus,
  updateOwnUserProfile,
} from "./user-profile-api";

const profile = {
  id: "profile-1",
  name: "Samira Hasan",
  email: "samira@example.com",
  avatar: null,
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

const fetchMock = vi.fn<typeof fetch>();

describe("user profile API client", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:5000/api");
    vi.stubEnv("NEXT_PUBLIC_BETTER_AUTH_URL", "http://localhost:5000");
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("fetches a session JWT and uses it for the safe profile endpoint", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({ success: true, data: { user: profile } }),
      );

    await expect(getOwnUserProfile()).resolves.toEqual(profile);

    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "http://localhost:5000/api/auth/token",
    );
    expect(fetchMock.mock.calls[0]?.[1]?.credentials).toBe("include");
    expect(String(fetchMock.mock.calls[1]?.[0])).toBe(
      "http://localhost:5000/api/users/me",
    );
    expect(
      new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get("Authorization"),
    ).toBe("Bearer test-signed-jwt");
  });

  it("sends only the explicitly supplied editable fields", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { user: { ...profile, name: "Samira Ahmed" } },
        }),
      );

    await updateOwnUserProfile({ name: "Samira Ahmed" });

    const request = fetchMock.mock.calls[1]?.[1];
    expect(request?.method).toBe("PATCH");
    expect(JSON.parse(String(request?.body))).toEqual({
      name: "Samira Ahmed",
    });
  });

  it("sends division validation context without changing profile responses", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { user: profile },
        }),
      );

    await updateOwnUserProfile({
      divisionCode: "BD30",
      district: "Dhaka",
      upazila: "Dhamrai",
    });

    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      divisionCode: "BD30",
      district: "Dhaka",
      upazila: "Dhamrai",
    });
  });

  it("retrieves a validated, filtered page of managed users", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            users: [profile],
            pagination: {
              page: 2,
              limit: 5,
              totalItems: 6,
              totalPages: 2,
            },
          },
        }),
      );

    await expect(
      getAdminUsers({
        status: "blocked",
        role: "donor",
        page: 2,
        limit: 5,
      }),
    ).resolves.toEqual({
      users: [profile],
      pagination: {
        page: 2,
        limit: 5,
        totalItems: 6,
        totalPages: 2,
      },
    });

    expect(String(fetchMock.mock.calls[1]?.[0])).toBe(
      "http://localhost:5000/api/users?page=2&limit=5&status=blocked&role=donor",
    );
  });

  it("sends status and role changes only to their admin endpoints", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { user: { ...profile, status: "blocked" } },
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { user: { ...profile, role: "volunteer" } },
        }),
      );

    await updateManagedUserStatus(profile.id, "blocked");
    await promoteManagedUserRole(profile.id, "volunteer");

    expect(String(fetchMock.mock.calls[1]?.[0])).toBe(
      "http://localhost:5000/api/users/profile-1/status",
    );
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      status: "blocked",
    });
    expect(String(fetchMock.mock.calls[3]?.[0])).toBe(
      "http://localhost:5000/api/users/profile-1/role",
    );
    expect(JSON.parse(String(fetchMock.mock.calls[3]?.[1]?.body))).toEqual({
      role: "volunteer",
    });
  });

  it("rejects malformed admin user-list responses", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            users: [profile],
            pagination: { page: 1, limit: 10, totalItems: -1, totalPages: 1 },
          },
        }),
      );

    await expect(getAdminUsers({ page: 1, limit: 10 })).rejects.toMatchObject({
      status: 502,
      message: "The server returned an invalid user list.",
    });
  });

  it("maps blocked-account errors to a safe user-facing message", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: false,
            message: "Your account is blocked. Please contact an administrator.",
            error: { code: "ACCOUNT_BLOCKED" },
          },
          403,
        ),
      );

    await expect(getOwnUserProfile()).rejects.toMatchObject({
      status: 403,
      code: "ACCOUNT_BLOCKED",
      message: "Your account is blocked. Please contact an administrator.",
    });
  });

  it("handles an unauthenticated Better Auth token response safely", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: "Authentication is required." }, 401),
    );

    await expect(getOwnUserProfile()).rejects.toMatchObject({
      status: 401,
      message: "Your session is missing or has expired. Please sign in again.",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects malformed profile responses without exposing response details", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { user: { id: "profile-1", name: "Incomplete profile" } },
        }),
      );

    await expect(getOwnUserProfile()).rejects.toMatchObject({
      status: 502,
      message: "The server returned an invalid profile.",
    });
  });

  it("defaults a missing volunteer application field to not applied", async () => {
    const { volunteerApplication: _ignored, ...legacyProfile } = profile;
    void _ignored;
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({ success: true, data: { user: legacyProfile } }),
      );

    await expect(getOwnUserProfile()).resolves.toEqual(profile);
  });

  it("submits the signed-in donor's own volunteer application", async () => {
    const pendingProfile = {
      ...profile,
      volunteerApplication: {
        status: "pending",
        submittedAt: "2026-01-02T00:00:00.000Z",
        reviewedAt: null,
      },
    };
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({ success: true, data: { user: pendingProfile } }),
      );

    await expect(submitOwnVolunteerApplication()).resolves.toEqual(
      pendingProfile,
    );

    expect(String(fetchMock.mock.calls[1]?.[0])).toBe(
      "http://localhost:5000/api/users/me/volunteer-application",
    );
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe("POST");
    expect(fetchMock.mock.calls[1]?.[1]?.body).toBeUndefined();
  });

  it("loads filtered admin volunteer applications with pagination", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            applications: [profile],
            pagination: {
              page: 2,
              limit: 10,
              totalItems: 12,
              totalPages: 2,
            },
          },
        }),
      );

    await expect(
      getAdminVolunteerApplications({
        status: "pending",
        page: 2,
        limit: 10,
      }),
    ).resolves.toEqual({
      applications: [profile],
      pagination: {
        page: 2,
        limit: 10,
        totalItems: 12,
        totalPages: 2,
      },
    });

    expect(String(fetchMock.mock.calls[1]?.[0])).toBe(
      "http://localhost:5000/api/users/volunteer-applications?status=pending&page=2&limit=10",
    );
  });

  it("reviews an admin volunteer application with a decision body", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { user: { ...profile, role: "volunteer" } },
        }),
      );

    await reviewManagedVolunteerApplication(profile.id, "approve");

    expect(String(fetchMock.mock.calls[1]?.[0])).toBe(
      "http://localhost:5000/api/users/volunteer-applications/profile-1/review",
    );
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      decision: "approve",
    });
  });

  it("rejects malformed volunteer application responses", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            user: {
              ...profile,
              volunteerApplication: {
                status: "unknown",
                submittedAt: null,
                reviewedAt: null,
              },
            },
          },
        }),
      );

    await expect(getOwnUserProfile()).rejects.toMatchObject({
      status: 502,
      message: "The server returned an invalid profile.",
    });
  });

  it("rejects unapproved avatar URLs in profile responses", async () => {
    for (const avatar of [
      "https://evil.example/avatar.png",
      "https://i.ibb.co/abc\\def/avatar.png",
    ]) {
      fetchMock
        .mockResolvedValueOnce(jsonResponse({ token: "test-signed-jwt" }))
        .mockResolvedValueOnce(
          jsonResponse({
            success: true,
            data: { user: { ...profile, avatar } },
          }),
        );

      await expect(getOwnUserProfile()).rejects.toMatchObject({
        status: 502,
        message: "The server returned an invalid profile.",
      });
    }
  });
});
