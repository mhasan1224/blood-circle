import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClientError } from "@/lib/api-client";
import AvatarUploadField from "./avatar-upload-field";
import { MAX_AVATAR_FILE_SIZE_BYTES } from "./avatar-file";

const approvedAvatarUrl = "https://i.ibb.co/abc123/avatar.png";

const mocks = vi.hoisted(() => ({
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    <span aria-label={alt} data-src={src} role="img" />
  ),
}));

const makeFile = (
  type = "image/png",
  size = 8,
  name = "avatar.png",
): File => new File([new Uint8Array(size)], name, { type });

const renderField = (
  overrides: Partial<React.ComponentProps<typeof AvatarUploadField>> = {},
) => {
  const props: React.ComponentProps<typeof AvatarUploadField> = {
    id: "test-avatar",
    label: "Profile photo",
    value: null,
    uploadFile: vi.fn().mockResolvedValue(approvedAvatarUrl),
    ...overrides,
  };

  return {
    ...render(<AvatarUploadField {...props} />),
    uploadFile: props.uploadFile,
  };
};

describe("avatar upload field", () => {
  beforeEach(() => {
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
  });

  it("renders an approved preview when an avatar already exists", () => {
    renderField({ value: approvedAvatarUrl });

    const preview = screen.getByRole("img", {
      name: "Uploaded avatar preview",
    });
    expect(preview.getAttribute("data-src")).toBe(approvedAvatarUrl);
  });

  it("does not render an unapproved avatar URL as a preview", () => {
    renderField({ value: "https://evil.example/avatar.png" });

    expect(
      screen.queryByRole("img", { name: "Uploaded avatar preview" }),
    ).toBeNull();
    expect(screen.getByText("No photo")).toBeTruthy();
  });

  it("uploads a valid image with loading and disabled states before success feedback", async () => {
    const user = userEvent.setup();
    let resolveUpload!: (value: string) => void;
    const uploadFile = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    const onChange = vi.fn();
    const onUploadingChange = vi.fn();
    const { rerender } = render(
      <AvatarUploadField
        id="test-avatar"
        label="Profile photo"
        onChange={onChange}
        onUploadingChange={onUploadingChange}
        uploadFile={uploadFile}
        value={null}
      />,
    );

    const input = screen.getByLabelText("Profile photo") as HTMLInputElement;
    await user.upload(input, makeFile());

    await waitFor(() => {
      expect(uploadFile).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByRole("status").textContent).toContain(
      "Uploading avatar…",
    );
    expect(input.disabled).toBe(true);
    expect(input.getAttribute("aria-busy")).toBe("true");
    expect(onUploadingChange).toHaveBeenNthCalledWith(1, true);

    resolveUpload(approvedAvatarUrl);

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(approvedAvatarUrl);
    });
    expect(onUploadingChange).toHaveBeenLastCalledWith(false);
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Avatar uploaded successfully.",
    );
    expect(input.disabled).toBe(false);

    rerender(
      <AvatarUploadField
        id="test-avatar"
        label="Profile photo"
        onChange={onChange}
        onUploadingChange={onUploadingChange}
        uploadFile={uploadFile}
        value={approvedAvatarUrl}
      />,
    );
    expect(
      screen
        .getByRole("img", { name: "Uploaded avatar preview" })
        .getAttribute("data-src"),
    ).toBe(approvedAvatarUrl);
  });

  it("rejects unsupported and oversized files before uploading", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const uploadFile = vi.fn().mockResolvedValue(approvedAvatarUrl);
    renderField({ uploadFile });

    const input = screen.getByLabelText("Profile photo") as HTMLInputElement;
    await user.upload(input, makeFile("text/plain", 8, "avatar.txt"));

    expect(
      (await screen.findByRole("alert")).textContent,
    ).toContain("Choose a JPEG, PNG, WebP, or GIF image.");
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Choose a JPEG, PNG, WebP, or GIF image.",
    );
    expect(uploadFile).not.toHaveBeenCalled();

    await user.upload(
      input,
      makeFile("image/png", MAX_AVATAR_FILE_SIZE_BYTES + 1, "large.png"),
    );

    expect(
      (await screen.findByRole("alert")).textContent,
    ).toContain("Avatar image must be 2 MB or smaller.");
    expect(uploadFile).not.toHaveBeenCalled();
  });

  it("shows upload failures and unapproved returned URLs without changing the avatar", async () => {
    const user = userEvent.setup();
    const uploadFile = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiClientError(
          "The service is temporarily unavailable. Please try again.",
          502,
        ),
      )
      .mockResolvedValueOnce("https://evil.example/avatar.png");
    const onChange = vi.fn();
    const onUploadingChange = vi.fn();
    renderField({ onChange, onUploadingChange, uploadFile });

    const input = screen.getByLabelText("Profile photo") as HTMLInputElement;
    await user.upload(input, makeFile());

    expect((await screen.findByRole("alert")).textContent).toContain(
      "The service is temporarily unavailable. Please try again.",
    );
    expect(mocks.toastError).toHaveBeenCalledWith(
      "The service is temporarily unavailable. Please try again.",
    );
    expect(onUploadingChange).toHaveBeenLastCalledWith(false);
    expect(onChange).not.toHaveBeenCalled();
    expect(input.disabled).toBe(false);

    await user.upload(input, makeFile());

    expect((await screen.findByRole("alert")).textContent).toContain(
      "The server returned an invalid avatar URL.",
    );
    expect(mocks.toastError).toHaveBeenLastCalledWith(
      "The server returned an invalid avatar URL.",
    );
    expect(onChange).not.toHaveBeenCalled();
  });
});
