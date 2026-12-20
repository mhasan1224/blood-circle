import DonationRequest from "../../donation-requests/models/donation-request.model.js";
import { getVerifiedFundingTotal } from "../../fundings/services/funding.service.js";
import UserProfile from "../../users/models/user-profile.model.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { ERROR_CODES } from "../../../shared/errors/error-codes.js";

export const getDashboardStatistics = async () => {
  try {
    const [totalUsers, totalDonationRequests, amountMinor] = await Promise.all([
      UserProfile.countDocuments({}),
      DonationRequest.countDocuments({}),
      getVerifiedFundingTotal(),
    ]);

    return {
      totalUsers,
      totalFunding: { amountMinor, currency: "USD" },
      totalDonationRequests,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError({
      message: "Unable to retrieve dashboard statistics.",
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      cause: error,
    });
  }
};
