import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import UserProfilePage from "./user-profile-page";
import type { UserProfile } from "./user-profile-types";
import {
  getOwnUserProfile,
  submitOwnVolunteerApplication,
  updateOwnUserProfile,
} from "./user-profile-api";
import { BANGLADESH_DIVISIONS } from "@/features/location/location-data";

const approvedAvatarUrl = "https://i.ibb.co/abc123/avatar.png";

const uploadMocks = vi.hoisted(() => ({
  uploadOwnProfileAvatar: vi.fn(),
}));

vi.mock("@/features/uploads/avatar-upload-api", () => ({
  uploadOwnProfileAvatar: uploadMocks.uploadOwnProfileAvatar,
}));

vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    <span aria-label={alt} data-src={src} role="img" />
  ),
}));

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
  submitOwnVolunteerApplication: vi.fn(),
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

const makeAvatarFile = () =>
  new File(
    [
      new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ]),
    ],
    "avatar.png",
    { type: "image/png" },
  );

describe("user profile page", () => {
  beforeEach(() => {
    vi.mocked(getOwnUserProfile).mockResolvedValue(profile);
    vi.mocked(updateOwnUserProfile).mockResolvedValue({
      ...profile,
      name: "Samira Ahmed",
    });
    vi.mocked(submitOwnVolunteerApplication).mockReset();
    vi.mocked(submitOwnVolunteerApplication).mockResolvedValue({
      ...profile,
      volunteerApplication: {
        status: "pending",
        submittedAt: "2026-01-02T00:00:00.000Z",
        reviewedAt: null,
      },
    });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    uploadMocks.uploadOwnProfileAvatar.mockReset();
    uploadMocks.uploadOwnProfileAvatar.mockResolvedValue({
      url: approvedAvatarUrl,
      user: { ...profile, avatar: approvedAvatarUrl },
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

  it("uploads an avatar, updates the displayed image, and preserves unsaved edits", async () => {
    const user = userEvent.setup();
    render(<UserProfilePage />);

    const name = await screen.findByLabelText("Full name");
    await user.clear(name);
    await user.type(name, "Samira Ahmed");
    await user.upload(
      screen.getByLabelText("Profile photo"),
      makeAvatarFile(),
    );

    await waitFor(() => {
      expect(uploadMocks.uploadOwnProfileAvatar).toHaveBeenCalledTimes(1);
    });
    const avatar = await screen.findByRole("img", {
      name: "Samira Hasan's avatar",
    });
    expect(avatar.getAttribute("data-src")).toBe(approvedAvatarUrl);
    expect(
      screen
        .getByRole("img", { name: "Uploaded avatar preview" })
        .getAttribute("data-src"),
    ).toBe(approvedAvatarUrl);
    expect((name as HTMLInputElement).value).toBe("Samira Ahmed");
    expect(
      (
        screen.getByRole("button", {
          name: "Save changes",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it("disables profile saves while an avatar upload is pending", async () => {
    const user = userEvent.setup();
    let resolveUpload!: (value: {
      url: string;
      user: UserProfile;
    }) => void;
    uploadMocks.uploadOwnProfileAvatar.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveUpload = resolve;
      }),
    );
    render(<UserProfilePage />);

    const name = await screen.findByLabelText("Full name");
    await user.clear(name);
    await user.type(name, "Samira Ahmed");
    await user.upload(
      screen.getByLabelText("Profile photo"),
      makeAvatarFile(),
    );

    const save = screen.getByRole("button", {
      name: "Save changes",
    }) as HTMLButtonElement;
    await waitFor(() => {
      expect(save.disabled).toBe(true);
    });
    expect(screen.getByRole("status").textContent).toContain(
      "Uploading avatar…",
    );

    resolveUpload({
      url: approvedAvatarUrl,
      user: { ...profile, avatar: approvedAvatarUrl },
    });

    await waitFor(() => {
      expect(save.disabled).toBe(false);
    });
  });

  it("shows a safe avatar upload error and leaves the existing avatar unchanged", async () => {
    const user = userEvent.setup();
    uploadMocks.uploadOwnProfileAvatar.mockRejectedValueOnce(
      new Error("private provider details"),
    );
    render(<UserProfilePage />);

    await screen.findByLabelText("Full name");
    await user.upload(
      screen.getByLabelText("Profile photo"),
      makeAvatarFile(),
    );

    const errors = await screen.findAllByText(
      "Unable to upload your avatar. Please try again.",
    );
    expect(errors.length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("img", { name: "Samira Hasan's avatar" }),
    ).toBeNull();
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

  it("lets a donor apply to volunteer and shows pending status without a reapply action", async () => {
    const user = userEvent.setup();
    render(<UserProfilePage />);

    expect(await screen.findByText("Not applied")).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Apply to volunteer" }),
    );

    await waitFor(() => {
      expect(submitOwnVolunteerApplication).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText("Pending review")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /apply to volunteer/i }),
    ).toBeNull();
  });

  it("lets a rejected donor reapply to volunteer", async () => {
    const user = userEvent.setup();
    vi.mocked(getOwnUserProfile).mockResolvedValueOnce({
      ...profile,
      volunteerApplication: {
        status: "rejected",
        submittedAt: "2026-01-02T00:00:00.000Z",
        reviewedAt: "2026-01-03T00:00:00.000Z",
      },
    });
    render(<UserProfilePage />);

    expect(await screen.findByText("Rejected")).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Reapply to volunteer" }),
    );

    await waitFor(() => {
      expect(submitOwnVolunteerApplication).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText("Pending review")).toBeTruthy();
  });

  it("does not apply when the donor cancels the confirmation", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    render(<UserProfilePage />);

    await user.click(
      await screen.findByRole("button", { name: "Apply to volunteer" }),
    );

    expect(submitOwnVolunteerApplication).not.toHaveBeenCalled();
  });
});
