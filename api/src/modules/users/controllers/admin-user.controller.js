import {
  getAdminUserList,
  promoteUserRole,
  updateUserStatus,
} from "../services/admin-user.service.js";

const logAdminUserChange = (req, event, user) => {
  console.info({
    event,
    requestId: req.requestId,
    actorProfileId: req.user.profileId.toString(),
    targetProfileId: user.id,
    role: user.role,
    status: user.status,
  });
};

export const listUsers = async (req, res) => {
  const result = await getAdminUserList(
    req.user,
    res.locals.adminUserFilters,
  );

  return res.status(200).json({
    success: true,
    message: "Users retrieved successfully.",
    data: result,
  });
};

export const updateManagedUserStatus = async (req, res) => {
  const user = await updateUserStatus(
    req.user,
    res.locals.adminUserId,
    res.locals.userStatusUpdate.status,
  );

  logAdminUserChange(req, "user.status.changed", user);

  return res.status(200).json({
    success: true,
    message: "User status updated successfully.",
    data: { user },
  });
};

export const promoteManagedUserRole = async (req, res) => {
  const user = await promoteUserRole(
    req.user,
    res.locals.adminUserId,
    res.locals.userRolePromotion.role,
  );

  logAdminUserChange(req, "user.role.promoted", user);

  return res.status(200).json({
    success: true,
    message: "User role updated successfully.",
    data: { user },
  });
};
