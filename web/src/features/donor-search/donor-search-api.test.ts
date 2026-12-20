import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requestApiData: vi.fn(),
}));

vi.mock("@/lib/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api-client")>();

  return {
    ...actual,
    requestApiData: mocks.requestApiData,
  };
});

import { ApiClientError } from "@/lib/api-client";
import { searchDonors } from "./donor-search-api";
import { BANGLADESH_DIVISIONS } from "@/features/location/location-data";

const dhakaDivision = BANGLADESH_DIVISIONS.find(
  (division) => division.name === "Dhaka",
);

const donor = {
  id: "0123456789abcdef01234567",
  name: "Samira Hasan",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhamrai",
};

const pagination = {
  page: 1,
  limit: 10,
  totalItems: 1,
  totalPages: 1,
};

describe("donor search API", () => {
  beforeEach(() => {
    mocks.requestApiData.mockReset();
    mocks.requestApiData.mockResolvedValue({
      donors: [donor],
      pagination,
    });
  });

  it("uses the public endpoint without fetching a JWT and includes only selected filters", async () => {
    const signal = new AbortController().signal;

    await searchDonors({
      bloodGroup: "O+",
      page: 1,
      limit: 10,
      signal,
    });

    expect(mocks.requestApiData).toHaveBeenCalledWith(
      "users/search-donors?page=1&limit=10&bloodGroup=O%2B",
      { authentication: "none", signal },
    );
  });

  it("encodes district and upazila filters together", async () => {
    await searchDonors({
      divisionCode: dhakaDivision?.code,
      district: "Dhaka",
      upazila: "Dhamrai",
      page: 2,
      limit: 10,
    });

    expect(mocks.requestApiData).toHaveBeenCalledWith(
      `users/search-donors?page=2&limit=10&divisionCode=${dhakaDivision?.code}&district=Dhaka&upazila=Dhamrai`,
      { authentication: "none", signal: undefined },
    );
  });

  it("returns only allowlisted public donor fields", async () => {
    const result = await searchDonors({ page: 1, limit: 10, district: "Dhaka" });

    expect(result).toEqual({
      donors: [donor],
      pagination,
    });
    expect(Object.keys(result.donors[0] ?? {}).sort()).toEqual(
      ["id", "name", "avatar", "bloodGroup", "district", "upazila"].sort(),
    );
  });

  it("rejects private or malformed donor fields and invalid pagination", async () => {
    mocks.requestApiData.mockResolvedValueOnce({
      donors: [{ ...donor, email: "private@example.com" }],
      pagination,
    });

    await expect(
      searchDonors({ page: 1, limit: 10, bloodGroup: "O+" }),
    ).rejects.toMatchObject({
      name: "ApiClientError",
      status: 502,
      message: "The server returned an invalid donor result.",
    });

    mocks.requestApiData.mockResolvedValueOnce({
      donors: [donor],
      pagination: { ...pagination, totalItems: -1 },
    });

    await expect(
      searchDonors({ page: 1, limit: 10, bloodGroup: "O+" }),
    ).rejects.toBeInstanceOf(ApiClientError);
  });
});
