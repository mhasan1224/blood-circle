import { AppError } from "../shared/errors/app-error.js";
import { ERROR_CODES } from "../shared/errors/error-codes.js";

const VALID_ROLES = new Set(["admin", "volunteer", "donor"]);

/**
 * Restricts access to users with one of the allowed roles.
 *
 * Must be used after authenticate middleware.
 *
 * @param {...string} allowedRoles
 * @returns {import("express").RequestHandler}
 */
export const requireRole = (...allowedRoles) => {
  if (
    allowedRoles.length === 0 ||
    allowedRoles.some((role) => !VALID_ROLES.has(role))
  ) {
    throw new Error("requireRole must receive at least one valid role.");
  }

  return (req, res, next) => {
    if (!req.user) {
      return next(
        new AppError({
          message: "Authentication is required before checking permissions.",
          statusCode: 401,
          code: ERROR_CODES.UNAUTHENTICATED,
        }),
      );
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError({
          message: "You do not have permission to perform this action.",
          statusCode: 403,
          code: ERROR_CODES.FORBIDDEN,
        }),
      );
    }

    return next();
  };
};
