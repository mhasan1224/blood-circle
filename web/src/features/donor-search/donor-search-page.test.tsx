import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import DonorSearchPage from "./donor-search-page";
import type { DonorSearchResult, PublicDonor } from "./donor-search-api";
import { BANGLADESH_DIVISIONS } from "@/features/location/location-data";

const dhakaDivision = BANGLADESH_DIVISIONS.find(
  (division) => division.name === "Dhaka",
);
const dhakaDistrict = dhakaDivision?.districts.find(
  (district) => district.name === "Dhaka",
);
const dhamrai = dhakaDistrict?.upazilas.find(
  (upazila) => upazila.name === "Dhamrai",
);

const mocks = vi.hoisted(() => ({
  searchDonors: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("./donor-search-api", () => ({
  searchDonors: mocks.searchDonors,
}));

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
  },
}));

vi.mock("next/image", async () => {
  const { createElement } = await import("react");

  return {
    default: ({
      alt,
      onError,
      src,
    }: {
      alt: string;
      onError?: React.ReactEventHandler<HTMLImageElement>;
      src: string;
    }) => createElement("img", { alt, onError, src }),
  };
});

const donor: PublicDonor = {
  id: "0123456789abcdef01234567",
  name: "Samira Hasan",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhamrai",
};

const searchResult = (
  donors: PublicDonor[] = [donor],
  page = 1,
  totalItems = donors.length,
  totalPages = totalItems > 0 ? 1 : 0,
): DonorSearchResult => ({
  donors,
  pagination: {
    page,
    limit: 10,
    totalItems,
    totalPages,
  },
});

describe("donor search page", () => {
  beforeEach(() => {
    mocks.searchDonors.mockReset();
    mocks.searchDonors.mockResolvedValue(searchResult());
    mocks.toastError.mockReset();
  });

  it("explains how to search without fetching donor data initially", () => {
    render(<DonorSearchPage />);

    expect(screen.getByText("Start with a search")).toBeTruthy();
    expect(mocks.searchDonors).not.toHaveBeenCalled();
  });

  it("searches by blood group and renders only public donor details", async () => {
    const user = userEvent.setup();
    render(<DonorSearchPage />);

    await user.selectOptions(screen.getByLabelText("Blood group"), "O+");
    await user.click(screen.getByRole("button", { name: "Search donors" }));

    await screen.findByRole("heading", { name: "Samira Hasan" });
    expect(mocks.searchDonors).toHaveBeenCalledWith(
      expect.objectContaining({ bloodGroup: "O+", page: 1, limit: 10 }),
    );
    expect(screen.getByText("Dhamrai")).toBeTruthy();
    expect(screen.getByText("Dhaka", { selector: "dd" })).toBeTruthy();
    expect(screen.queryByText("samira@example.com")).toBeNull();
    expect(screen.queryByText(/authUserId|role|status/i)).toBeNull();
  });

  it("combines blood group, district, and upazila filters", async () => {
    const user = userEvent.setup();
    render(<DonorSearchPage />);

    await user.selectOptions(screen.getByLabelText("Blood group"), "O+");
    await user.selectOptions(
      screen.getByLabelText("Division"),
      dhakaDivision?.code ?? "",
    );
    await user.selectOptions(
      screen.getByLabelText("District"),
      dhakaDistrict?.code ?? "",
    );
    await user.selectOptions(
      screen.getByLabelText("Upazila"),
      dhamrai?.code ?? "",
    );
    await user.click(screen.getByRole("button", { name: "Search donors" }));

    await screen.findByRole("heading", { name: "Samira Hasan" });
    expect(mocks.searchDonors).toHaveBeenCalledWith(
      expect.objectContaining({
        bloodGroup: "O+",
        divisionCode: dhakaDivision?.code,
        district: "Dhaka",
        upazila: "Dhamrai",
        page: 1,
        limit: 10,
      }),
    );
  });

  it("rejects an empty search without calling the API", async () => {
    const user = userEvent.setup();
    render(<DonorSearchPage />);

    await user.click(screen.getByRole("button", { name: "Search donors" }));

    expect(
      screen.getByText("Choose at least one filter to search for donors."),
    ).toBeTruthy();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Choose at least one filter to search for donors.",
    );
    expect(mocks.searchDonors).not.toHaveBeenCalled();
  });

  it("shows a safe avatar and falls back to initials when the image fails", async () => {
    const user = userEvent.setup();
    mocks.searchDonors.mockResolvedValue(
      searchResult([
        {
          ...donor,
          avatar: "https://i.ibb.co/example/avatar.jpg",
        },
      ]),
    );
    render(<DonorSearchPage />);

    await user.selectOptions(screen.getByLabelText("Blood group"), "O+");
    await user.click(screen.getByRole("button", { name: "Search donors" }));

    const avatar = await screen.findByRole("img", {
      name: "Avatar of Samira Hasan",
    });
    expect(avatar.querySelector("img")?.getAttribute("src")).toBe(
      "https://i.ibb.co/example/avatar.jpg",
    );
    fireEvent.error(avatar.querySelector("img") as HTMLImageElement);

    expect(await screen.findByText("SH")).toBeTruthy();
  });

  it("uses initials for an invalid avatar URL", async () => {
    const user = userEvent.setup();
    mocks.searchDonors.mockResolvedValue(
      searchResult([{ ...donor, avatar: "http://example.com/avatar.jpg" }]),
    );
    render(<DonorSearchPage />);

    await user.selectOptions(screen.getByLabelText("Blood group"), "O+");
    await user.click(screen.getByRole("button", { name: "Search donors" }));

    expect(await screen.findByText("SH")).toBeTruthy();
    expect(
      screen.getByRole("img", { name: "Profile initials SH" }).querySelector("img"),
    ).toBeNull();
  });

  it("shows an empty state when no donors match", async () => {
    const user = userEvent.setup();
    mocks.searchDonors.mockResolvedValue(searchResult([], 1, 0, 0));
    render(<DonorSearchPage />);

    await user.selectOptions(screen.getByLabelText("Blood group"), "O+");
    await user.click(screen.getByRole("button", { name: "Search donors" }));

    expect(await screen.findByText("No donors found")).toBeTruthy();
  });

  it("shows loading state while the request is pending", async () => {
    const user = userEvent.setup();
    mocks.searchDonors.mockReturnValue(new Promise(() => {}));
    render(<DonorSearchPage />);

    await user.selectOptions(screen.getByLabelText("Blood group"), "O+");
    await user.click(screen.getByRole("button", { name: "Search donors" }));

    expect(await screen.findByLabelText("Loading donors")).toBeTruthy();
  });

  it("shows an API error toast and retries the failed search", async () => {
    const user = userEvent.setup();
    mocks.searchDonors.mockRejectedValueOnce(new Error("network failure"));
    render(<DonorSearchPage />);

    await user.selectOptions(screen.getByLabelText("Blood group"), "O+");
    await user.click(screen.getByRole("button", { name: "Search donors" }));

    expect(
      await screen.findByText("Unable to search donors. Please try again."),
    ).toBeTruthy();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Unable to search donors. Please try again.",
    );

    await user.click(screen.getByRole("button", { name: "Retry search" }));
    await screen.findByRole("heading", { name: "Samira Hasan" });
    expect(mocks.searchDonors).toHaveBeenCalledTimes(2);
  });

  it("requests the next page when pagination is used", async () => {
    const user = userEvent.setup();
    mocks.searchDonors
      .mockResolvedValueOnce(searchResult([donor], 1, 11, 2))
      .mockResolvedValueOnce(
        searchResult([{ ...donor, id: "1123456789abcdef01234567" }], 2, 11, 2),
      );
    render(<DonorSearchPage />);

    await user.selectOptions(screen.getByLabelText("Blood group"), "O+");
    await user.click(screen.getByRole("button", { name: "Search donors" }));
    expect(await screen.findByText("Page 1 of 2")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => {
      expect(mocks.searchDonors).toHaveBeenLastCalledWith(
        expect.objectContaining({
          bloodGroup: "O+",
          page: 2,
          limit: 10,
        }),
      );
    });
    expect(await screen.findByText("Page 2 of 2")).toBeTruthy();
  });
});
