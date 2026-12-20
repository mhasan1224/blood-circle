type AuthFlow = "registration" | "sign-in";

const getErrorStatus = (error: unknown): number | undefined => {
  if (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number"
  ) {
    return error.status;
  }

  return undefined;
};

export const getAuthErrorMessage = (error: unknown, flow: AuthFlow) => {
  if (flow === "sign-in" && getErrorStatus(error) === 401) {
    return "Email or password is incorrect.";
  }

  return flow === "registration"
    ? "We couldn't create your account. Check your details and try again."
    : "We couldn't sign you in. Please try again.";
};
