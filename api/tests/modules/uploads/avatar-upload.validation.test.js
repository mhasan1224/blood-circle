import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_AVATAR_IMAGE_BYTES,
  validateAvatarImage,
} from "../../../src/modules/uploads/validations/avatar-upload.validation.js";
import { AppError } from "../../../src/shared/errors/app-error.js";
import { ERROR_CODES } from "../../../src/shared/errors/error-codes.js";

const signatures = {
  "image/jpeg": Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  "image/png": Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]),
  "image/webp": Buffer.from("RIFF0000WEBP", "ascii"),
  "image/gif": Buffer.from("GIF89a", "ascii"),
};

const assertValidationError = (file, statusCode, messagePart) => {
  assert.throws(
    () => validateAvatarImage(file),
    (error) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, statusCode);
      assert.equal(error.code, ERROR_CODES.VALIDATION_ERROR);
      assert.match(error.message, messagePart);
      return true;
    },
  );
};

test("accepts supported image MIME types only with matching magic bytes", () => {
  for (const [mimeType, buffer] of Object.entries(signatures)) {
    const result = validateAvatarImage({
      buffer,
      mimetype: mimeType,
      originalname: "avatar.bin",
    });

    assert.equal(result.mimeType, mimeType);
    assert.equal(result.buffer, buffer);
    assert.ok(result.extension.length > 0);
  }
});

test("rejects missing, empty, unsupported, and spoofed image uploads", () => {
  assertValidationError(undefined, 400, /select an avatar image/);
  assertValidationError(
    { buffer: Buffer.alloc(0), mimetype: "image/png" },
    400,
    /select an avatar image/,
  );
  assertValidationError(
    { buffer: signatures["image/png"], mimetype: "image/svg+xml" },
    400,
    /JPEG, PNG, WebP, or GIF/,
  );
  assertValidationError(
    { buffer: Buffer.from("<svg></svg>"), mimetype: "image/png" },
    400,
    /JPEG, PNG, WebP, or GIF/,
  );
  assertValidationError(
    {
      buffer: Buffer.concat([
        Buffer.from("RIFF0000WEBP", "ascii"),
        Buffer.from([0x00]),
      ]),
      mimetype: "image/jpeg",
    },
    400,
    /JPEG, PNG, WebP, or GIF/,
  );
});

test("rejects files larger than the strict 2 MB avatar limit", () => {
  assertValidationError(
    {
      buffer: Buffer.alloc(MAX_AVATAR_IMAGE_BYTES + 1),
      mimetype: "image/png",
    },
    413,
    /2 MB or smaller/,
  );
});
