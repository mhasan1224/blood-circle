import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import LoginPage from "./login/page";
import RegisterPage from "./register/page";

vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => <span aria-label={alt} role="img" />,
}));

vi.mock("@/components/themed-toaster", () => ({
  default: () => null,
}));

vi.mock("@/features/auth/login-form", () => ({
  default: () => <p>Login form</p>,
}));

vi.mock("@/features/auth/register-form", () => ({
  default: () => <p>Register form</p>,
}));

describe("non-dashboard auth routes", () => {
  it("does not render the floating donation assistant on login", () => {
    render(<LoginPage />);

    expect(screen.getByText("Login form")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Open donation assistant" }),
    ).toBeNull();
  });

  it("does not render the floating donation assistant on registration", () => {
    render(<RegisterPage />);

    expect(screen.getByText("Register form")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Open donation assistant" }),
    ).toBeNull();
  });
});
