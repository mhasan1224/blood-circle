
import mongoose from "mongoose";

export const getHealth = (req, res) => {
  const isDatabaseConnected = mongoose.connection.readyState === 1;

  const healthStatus = isDatabaseConnected ? "healthy" : "unhealthy";

  return res.status(isDatabaseConnected ? 200 : 503).json({
    success: isDatabaseConnected,
    message: isDatabaseConnected
      ? "Blood Circle API is running."
      : "Blood Circle database is unavailable.",
    data: {
      status: healthStatus,
      service: "blood-circle-api",
      database: {
        status: healthStatus,
        connected: isDatabaseConnected,
      },
      timestamp: new Date().toISOString(),
    },
  });
};

export const getAuthenticatedHealth = (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Authentication verified successfully.",
    data: {
      authenticated: true,
      user: {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        status: req.user.status,
      },
    },
  });
};
