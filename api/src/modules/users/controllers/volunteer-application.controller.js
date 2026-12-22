import {
  applyForVolunteer,
  getAdminVolunteerApplications,
  reviewVolunteerApplication,
} from "../services/volunteer-application.service.js";

const logVolunteerApplicationEvent = (req, event, profile) => {
  console.info({
    event,
    requestId: req.requestId,
    actorProfileId: req.user.profileId.toString(),
    targetProfileId: profile.id,
    role: profile.role,
    applicationStatus: profile.volunteerApplication.status,
  });
};

export const submitVolunteerApplication = async (req, res) => {
  const profile = await applyForVolunteer(req.user);

  logVolunteerApplicationEvent(
    req,
    "volunteer-application.submitted",
    profile,
  );

  return res.status(201).json({
    success: true,
    message: "Volunteer application submitted successfully.",
    data: { user: profile },
  });
};

export const listVolunteerApplications = async (req, res) => {
  const result = await getAdminVolunteerApplications(
    req.user,
    res.locals.volunteerApplicationFilters,
  );

  return res.status(200).json({
    success: true,
    message: "Volunteer applications retrieved successfully.",
    data: result,
  });
};

export const reviewManagedVolunteerApplication = async (req, res) => {
  const profile = await reviewVolunteerApplication(
    req.user,
    res.locals.volunteerApplicationTargetId,
    res.locals.volunteerApplicationReview.decision,
  );

  logVolunteerApplicationEvent(
    req,
    "volunteer-application.reviewed",
    profile,
  );

  return res.status(200).json({
    success: true,
    message: "Volunteer application reviewed successfully.",
    data: { user: profile },
  });
};
