import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import UserProfilePage from "./user-profile-page";
import type { UserProfile } from "./user-profile-types";
import {
  getOwnUserProfile,
  updateOwnUserProfile,
} from "./user-profile-api";
import { BANGLADESH_DIVISIONS } from "@/features/location/location-data";

const dhakaDivision = BANGLADESH_DIVISIONS.find(
  (division) => division.name === "Dhaka",
);
const gazipurDistrict = dhakaDivision?.districts.find(
  (district) => district.name === "Gazipur",
);
const gazipurSadar = gazipurDistrict?.upazilas.find(
  (upazila) => upazila.name === "Gazipur Sadar",
);

vi.mock("./user-profile-api", () => ({
  getOwnUserProfile: vi.fn(),
  updateOwnUserProfile: vi.fn(),
}));

const profile: UserProfile = {
  id: "profile-1",
  name: "Samira Hasan",
  email: "samira@example.com",
  avatar: null,
  bloodGroup: "O+",
  district: "Dhaka",
  upazila: "Dhamrai",
  role: "donor",
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("user profile page", () => {
  beforeEach(() => {
    vi.mocked(getOwnUserProfile).mockResolvedValue(profile);
    vi.mocked(updateOwnUserProfile).mockResolvedValue({
      ...profile,
      name: "Samira Ahmed",
    });
  });

  it("renders email as read-only and account role/status as display-only", async () => {
    render(<UserProfilePage />);

    const email = await screen.findByLabelText("Email address");
    expect((email as HTMLInputElement).readOnly).toBe(true);
    expect(screen.getByText("donor")).toBeTruthy();
    expect(screen.getByText("active")).toBeTruthy();
    expect(screen.queryByLabelText("Role")).toBeNull();
    expect(screen.queryByLabelText("Status")).toBeNull();
  });

  it("submits only changed editable profile fields", async () => {
    const user = userEvent.setup();
    render(<UserProfilePage />);

    const name = await screen.findByLabelText("Full name");
    await user.clear(name);
    await user.type(name, "Samira Ahmed");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateOwnUserProfile).toHaveBeenCalledWith({
        name: "Samira Ahmed",
      });
    });
  });

  it("updates a verified location and sends division only for validation", async () => {
    const user = userEvent.setup();
    vi.mocked(updateOwnUserProfile).mockResolvedValueOnce({
      ...profile,
      district: "Gazipur",
      upazila: "Gazipur Sadar",
    });
    render(<UserProfilePage />);

    await screen.findByLabelText("Full name");
    await user.selectOptions(
      screen.getByLabelText("District"),
      gazipurDistrict?.code ?? "",
    );
    await user.selectOptions(
      screen.getByLabelText("Upazila"),
      gazipurSadar?.code ?? "",
    );
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateOwnUserProfile).toHaveBeenCalledWith({
        divisionCode: dhakaDivision?.code,
        district: "Gazipur",
        upazila: "Gazipur Sadar",
      });
    });
  });

  it("blocks padded input before sending a patch", async () => {
    const user = userEvent.setup();
    render(<UserProfilePage />);

    const name = await screen.findByLabelText("Full name");
    await user.clear(name);
    await user.type(name, " Samira Hasan");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("Name cannot start or end with whitespace."),
    ).toBeTruthy();
    expect(updateOwnUserProfile).not.toHaveBeenCalled();
  });

  it("shows a profile loading error and allows retry", async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnUserProfile).mockRejectedValueOnce(
      new Error("network failure"),
    );

    render(<UserProfilePage />);

    expect(
      await screen.findByText("Unable to load your profile. Please try again."),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByLabelText("Full name")).toBeTruthy();
    expect(getOwnUserProfile).toHaveBeenCalledTimes(2);
  });

  it("shows an update error toast and preserves unsaved input", async () => {
    const user = userEvent.setup();
    vi.mocked(updateOwnUserProfile).mockRejectedValueOnce(
      new Error("network failure"),
    );
    render(<UserProfilePage />);

    const name = await screen.findByLabelText("Full name");
    await user.clear(name);
    await user.type(name, "Samira Ahmed");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("Unable to update your profile. Please try again."),
    ).toBeTruthy();
    expect((name as HTMLInputElement).value).toBe("Samira Ahmed");
  });

  it("prevents repeated saves while an update is pending", async () => {
    const user = userEvent.setup();
    let resolveUpdate!: (value: UserProfile) => void;
    const pendingUpdate = new Promise<UserProfile>((resolve) => {
      resolveUpdate = resolve;
    });
    vi.mocked(updateOwnUserProfile).mockReturnValueOnce(pendingUpdate);
    render(<UserProfilePage />);

    const name = await screen.findByLabelText("Full name");
    await user.clear(name);
    await user.type(name, "Samira Ahmed");

    const saveButton = screen.getByRole("button", { name: "Save changes" });
    await user.click(saveButton);

    expect((saveButton as HTMLButtonElement).disabled).toBe(true);
    expect(updateOwnUserProfile).toHaveBeenCalledTimes(1);

    await user.click(saveButton);
    expect(updateOwnUserProfile).toHaveBeenCalledTimes(1);

    resolveUpdate({ ...profile, name: "Samira Ahmed" });
    await waitFor(() => {
      expect((name as HTMLInputElement).value).toBe("Samira Ahmed");
    });
  });
});
