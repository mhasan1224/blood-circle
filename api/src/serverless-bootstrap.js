/**
 * Initializes serverless dependencies in a deterministic order.
 *
 * Better Auth builds its MongoDB adapter when its module is evaluated, so the
 * database connection must be ready before the auth handler is loaded.
 */
export const initializeServerlessDependencies = async ({
  connectDatabase,
  loadAuthHandler,
}) => {
  if (typeof connectDatabase !== "function") {
    throw new TypeError("connectDatabase must be a function.");
  }

  if (typeof loadAuthHandler !== "function") {
    throw new TypeError("loadAuthHandler must be a function.");
  }

  await connectDatabase();

  const authHandler = await loadAuthHandler();

  if (typeof authHandler !== "function") {
    throw new TypeError("loadAuthHandler must return an auth handler function.");
  }

  return authHandler;
};
