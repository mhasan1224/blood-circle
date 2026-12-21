import multer from "multer";

import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";

export const MAX_AVATAR_IMAGE_BYTES = 2 * 1024 * 1024;

export const ACCEPTED_AVATAR_MIME_TYPES = Object.freeze([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const MIME_EXTENSIONS = Object.freeze({
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
});

const invalidImageError = () =>
  new AppError({
    message: "Avatar must be a valid JPEG, PNG, WebP, or GIF image.",
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
  });

const missingImageError = () =>
  new AppError({
    message: "Please select an avatar image to upload.",
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
  });

const oversizedImageError = () =>
  new AppError({
    message: "Avatar image must be 2 MB or smaller.",
    statusCode: 413,
    code: ERROR_CODES.VALIDATION_ERROR,
  });

const invalidUploadInputError = () =>
  new AppError({
    message: "Avatar upload input is invalid.",
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
  });

const startsWithBytes = (buffer, bytes) =>
  buffer.length >= bytes.length &&
  bytes.every((byte, index) => buffer[index] === byte);

const hasSupportedSignature = (mimeType, buffer) => {
  if (mimeType === "image/jpeg") {
    return startsWithBytes(buffer, [0xff, 0xd8, 0xff]);
  }

  if (mimeType === "image/png") {
    return startsWithBytes(
      buffer,
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    );
  }

  if (mimeType === "image/gif") {
    const signature = buffer.subarray(0, 6).toString("ascii");
    return signature === "GIF87a" || signature === "GIF89a";
  }

  if (mimeType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }

  return false;
};

export const validateAvatarImage = (file) => {
  if (
    !file ||
    !Buffer.isBuffer(file.buffer) ||
    file.buffer.length === 0
  ) {
    throw missingImageError();
  }

  if (file.buffer.length > MAX_AVATAR_IMAGE_BYTES) {
    throw oversizedImageError();
  }

  const mimeType =
    typeof file.mimetype === "string" ? file.mimetype.toLowerCase() : "";

  if (
    !ACCEPTED_AVATAR_MIME_TYPES.includes(mimeType) ||
    !hasSupportedSignature(mimeType, file.buffer)
  ) {
    throw invalidImageError();
  }

  return {
    buffer: file.buffer,
    mimeType,
    extension: MIME_EXTENSIONS[mimeType],
  };
};

const mapUploadError = (error) => {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return oversizedImageError();
    }

    return invalidUploadInputError();
  }

  return invalidUploadInputError();
};

const singleAvatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AVATAR_IMAGE_BYTES,
    files: 1,
    fields: 4,
    parts: 6,
    fieldSize: 1024,
  },
  fileFilter: (_request, file, callback) => {
    const mimeType =
      typeof file.mimetype === "string" ? file.mimetype.toLowerCase() : "";

    if (!ACCEPTED_AVATAR_MIME_TYPES.includes(mimeType)) {
      callback(invalidImageError());
      return;
    }

    callback(null, true);
  },
}).single("image");

export const handleAvatarUpload = (req, res, next) => {
  singleAvatarUpload(req, res, (error) => {
    if (error) {
      return next(mapUploadError(error));
    }

    try {
      res.locals.avatarImage = validateAvatarImage(req.file);
      return next();
    } catch (validationError) {
      return next(validationError);
    }
  });
};
