import { describe, expect, it } from "vitest";

import {
  ACCEPTED_AVATAR_MIME_TYPES,
  MAX_AVATAR_FILE_SIZE_BYTES,
  validateAvatarFile,
} from "./avatar-file";

const makeFile = (
  type: string,
  size = 4,
  name = "avatar.bin",
): File => {
  const bytes = new Uint8Array(size);
  return new File([bytes], name, { type });
};

describe("avatar file validation", () => {
  it("accepts supported image types up to 2 MB", () => {
    for (const mimeType of ACCEPTED_AVATAR_MIME_TYPES) {
      expect(validateAvatarFile(makeFile(mimeType))).toBeNull();
    }

    expect(
      validateAvatarFile(
        makeFile("image/png", MAX_AVATAR_FILE_SIZE_BYTES, "avatar.png"),
      ),
    ).toBeNull();
  });

  it("rejects unsupported, empty, and oversized files", () => {
    expect(validateAvatarFile(makeFile("image/svg+xml"))).toBe(
      "Choose a JPEG, PNG, WebP, or GIF image.",
    );
    expect(validateAvatarFile(makeFile("text/plain"))).toBe(
      "Choose a JPEG, PNG, WebP, or GIF image.",
    );
    expect(validateAvatarFile(makeFile("image/png", 0, "empty.png"))).toBe(
      "The selected image is empty. Choose another file.",
    );
    expect(
      validateAvatarFile(
        makeFile(
          "image/png",
          MAX_AVATAR_FILE_SIZE_BYTES + 1,
          "oversized.png",
        ),
      ),
    ).toBe("Avatar image must be 2 MB or smaller.");
  });
});
