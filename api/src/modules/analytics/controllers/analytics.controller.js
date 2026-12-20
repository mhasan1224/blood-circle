import { getDashboardStatistics } from "../services/analytics.service.js";

export const getDashboardSummary = async (_req, res) => {
  const statistics = await getDashboardStatistics();

  return res.status(200).json({
    success: true,
    message: "Dashboard statistics retrieved successfully.",
    data: statistics,
  });
};
