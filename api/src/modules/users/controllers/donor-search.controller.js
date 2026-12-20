import { searchPublicDonors } from "../services/donor-search.service.js";

export const searchDonors = async (req, res) => {
  const result = await searchPublicDonors(res.locals.donorSearchQuery);

  return res.status(200).json({
    success: true,
    message: "Donors retrieved successfully.",
    data: result,
  });
};
