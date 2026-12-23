import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import RegisterForm from "./register-form";
import { BANGLADESH_DIVISIONS } from "@/features/location/location-data";

const dhakaDivision = BANGLADESH_DIVISIONS.find(
  (division) => division.name === "Dhaka",
);
const dhakaDistrict = dhakaDivision?.districts.find(
  (district) => district.name === "Dhaka",
);
const dhamrai = dhakaDistrict?.upazilas.find(
  (upazila) => upazila.name === "Dhamrai",
);

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  hydrateSession: vi.fn(),
  replace: vi.fn(),
  signUpEmail: vi.fn(),
  signInSocial: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  uploadRegistrationAvatar: vi.fn(),
}));

const approvedAvatarUrl = "https://i.ibb.co/abc123/avatar.png";

const makeAvatarFile = () =>
  new File(
    [
      new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ]),
    ],
    "avatar.png",
    { type: "image/png" },
  );

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    getSession: mocks.getSession,
    hydrateSession: mocks.hydrateSession,
    signUp: { email: mocks.signUpEmail },
    signIn: { social: mocks.signInSocial },
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("@/features/uploads/avatar-upload-api", () => ({
  uploadRegistrationAvatar: mocks.uploadRegistrationAvatar,
}));

vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    <span aria-label={alt} data-src={src} role="img" />
  ),
}));

vi.mock("sonner", () => ({
  Toaster: () => null,
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

const setTextValue = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const fillRegistrationForm = async (
  user: ReturnType<typeof userEvent.setup>,
  overrides: Partial<{
    email: string;
    password: string;
    confirmPassword: string;
  }> = {},
) => {
  setTextValue("Full name", "Samira Hasan");
  setTextValue("Email address", overrides.email ?? "samira@example.com");
  setTextValue("Password", overrides.password ?? "example-password");
  setTextValue(
    "Confirm password",
    overrides.confirmPassword ?? overrides.password ?? "example-password",
  );
  await user.selectOptions(screen.getByLabelText("Blood group"), "O+");
  await user.selectOptions(
    screen.getByLabelText("Division"),
    dhakaDivision?.code ?? "",
  );
  await user.selectOptions(
    screen.getByLabelText("District"),
    dhakaDistrict?.code ?? "",
  );
  await user.selectOptions(
    screen.getByLabelText("Upazila"),
    dhamrai?.code ?? "",
  );
};

describe("registration form", () => {
  beforeEach(() => {
    mocks.getSession.mockReset();
    mocks.hydrateSession.mockReset();
    mocks.replace.mockReset();
    mocks.signUpEmail.mockReset();
    mocks.signInSocial.mockReset();
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.uploadRegistrationAvatar.mockReset();
    window.history.replaceState({}, "", "/register");
    mocks.signUpEmail.mockResolvedValue({ data: { user: {} }, error: null });
    mocks.signInSocial.mockResolvedValue({
      data: {
        url: "https://accounts.google.com/o/oauth2/v2/auth",
        redirect: true,
      },
      error: null,
    });
    mocks.uploadRegistrationAvatar.mockResolvedValue(approvedAvatarUrl);
    mocks.getSession.mockResolvedValue({
      data: { session: {}, user: {} },
      error: null,
    });
  });

  it("submits the Better Auth payload with registration-only profile fields", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    await fillRegistrationForm(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(mocks.signUpEmail).toHaveBeenCalledTimes(1);
    });
    const payload = mocks.signUpEmail.mock.calls[0]?.[0] as
      | Record<string, unknown>
      | undefined;

    expect(payload).toMatchObject({
      name: "Samira Hasan",
      email: "samira@example.com",
      bloodGroup: "O+",
      divisionCode: dhakaDivision?.code,
      district: "Dhaka",
      upazila: "Dhamrai",
    });
    expect(Object.keys(payload ?? {}).sort()).toEqual(
      [
        "bloodGroup",
        "confirmPassword",
        "district",
        "divisionCode",
        "email",
        "name",
        "password",
        "registrationRole",
        "upazila",
      ].sort(),
    );
    expect(payload?.registrationRole).toBe("donor");
    expect(typeof payload?.password).toBe("string");
    expect(typeof payload?.confirmPassword).toBe("string");
    expect(payload?.password === payload?.confirmPassword).toBe(true);
    expect(mocks.getSession).toHaveBeenCalledTimes(1);
    expect(mocks.hydrateSession).toHaveBeenCalledWith({
      session: {},
      user: {},
    });
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard/profile");
  });

  it("defaults to a donor registration and offers only donor and volunteer roles", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    const donor = screen.getByRole("radio", { name: /^Donor/ });
    const volunteer = screen.getByRole("radio", { name: /^Volunteer/ });
    expect((donor as HTMLInputElement).checked).toBe(true);
    expect((volunteer as HTMLInputElement).checked).toBe(false);
    expect(screen.getAllByRole("radio")).toHaveLength(2);

    await user.click(volunteer);
    expect((volunteer as HTMLInputElement).checked).toBe(true);
    expect((donor as HTMLInputElement).checked).toBe(false);

    await fillRegistrationForm(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(mocks.signUpEmail).toHaveBeenCalledTimes(1);
    });
    expect(mocks.signUpEmail.mock.calls[0]?.[0]).toMatchObject({
      registrationRole: "volunteer",
    });
  });

  it("uploads an optional avatar and includes the approved image URL in registration", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.upload(screen.getByLabelText("Profile photo"), makeAvatarFile());

    await waitFor(() => {
      expect(mocks.uploadRegistrationAvatar).toHaveBeenCalledTimes(1);
    });
    expect(
      (
        await screen.findByRole("img", {
          name: "Uploaded avatar preview",
        })
      ).getAttribute("data-src"),
    ).toBe(approvedAvatarUrl);
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Avatar uploaded successfully.",
    );

    await fillRegistrationForm(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(mocks.signUpEmail).toHaveBeenCalledTimes(1);
    });
    expect(mocks.signUpEmail.mock.calls[0]?.[0]).toMatchObject({
      name: "Samira Hasan",
      email: "samira@example.com",
      image: approvedAvatarUrl,
    });
  });

  it("keeps the avatar optional when its upload fails", async () => {
    const user = userEvent.setup();
    mocks.uploadRegistrationAvatar.mockRejectedValueOnce(
      new Error("upload failed"),
    );
    render(<RegisterForm />);

    await user.upload(screen.getByLabelText("Profile photo"), makeAvatarFile());

    expect(
      (await screen.findByRole("alert")).textContent,
    ).toContain("Unable to upload your avatar. Please try again.");
    expect(
      screen.queryByRole("img", { name: "Uploaded avatar preview" }),
    ).toBeNull();

    await fillRegistrationForm(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(mocks.signUpEmail).toHaveBeenCalledTimes(1);
    });
    const payload = mocks.signUpEmail.mock.calls[0]?.[0] as Record<
      string,
      unknown
    >;
    expect(Object.hasOwn(payload, "image")).toBe(false);
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard/profile");
  });

  it("disables registration while an avatar upload is pending", async () => {
    const user = userEvent.setup();
    let resolveUpload!: (value: string) => void;
    mocks.uploadRegistrationAvatar.mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    render(<RegisterForm />);

    await user.upload(screen.getByLabelText("Profile photo"), makeAvatarFile());

    const submit = screen.getByRole("button", {
      name: "Create account",
    }) as HTMLButtonElement;
    await waitFor(() => {
      expect(submit.disabled).toBe(true);
    });

    resolveUpload(approvedAvatarUrl);

    await waitFor(() => {
      expect(submit.disabled).toBe(false);
    });
  });

  it("rejects missing required fields before making an API request", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Full name is required.")).toBeTruthy();
    expect(screen.getByText("Email is required.")).toBeTruthy();
    expect(screen.getByText("Division is required.")).toBeTruthy();
    expect(screen.getByText("District is required.")).toBeTruthy();
    expect(screen.getByText("Upazila is required.")).toBeTruthy();
    expect(mocks.signUpEmail).not.toHaveBeenCalled();
  });

  it("rejects mismatched passwords before making an API request", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    await fillRegistrationForm(user, { confirmPassword: "different-value" });
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Passwords do not match.")).toBeTruthy();
    expect(mocks.signUpEmail).not.toHaveBeenCalled();
  });

  it("rejects invalid email and password values before making an API request", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    await fillRegistrationForm(user, {
      email: "not-an-email",
      password: "short",
      confirmPassword: "short",
    });
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Enter a valid email address.")).toBeTruthy();
    expect(
      screen.getByText("Password must be at least 8 characters."),
    ).toBeTruthy();
    expect(mocks.signUpEmail).not.toHaveBeenCalled();
  });

  it("shows a safe error when registration fails", async () => {
    const user = userEvent.setup();
    mocks.signUpEmail.mockResolvedValueOnce({
      data: null,
      error: { status: 500, message: "private backend details" },
    });
    render(<RegisterForm />);

    await fillRegistrationForm(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "We couldn't create your account. Check your details and try again.",
      );
    });
    expect(mocks.toastError).not.toHaveBeenCalledWith(
      expect.stringContaining("private backend details"),
    );
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("prevents repeated submissions while registration is pending", async () => {
    const user = userEvent.setup();
    let resolveRegistration!: (result: unknown) => void;
    mocks.signUpEmail.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRegistration = resolve;
        }),
    );
    render(<RegisterForm />);

    await fillRegistrationForm(user);
    const submit = screen.getByRole("button", { name: "Create account" });
    await user.click(submit);
    await user.click(submit);

    expect(mocks.signUpEmail).toHaveBeenCalledTimes(1);
    expect((submit as HTMLButtonElement).disabled).toBe(true);

    resolveRegistration({ data: { user: {} }, error: null });
    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/dashboard/profile");
    });
  });

  it("shows a Continue with Google option separated from the email registration form", () => {
    render(<RegisterForm />);

    expect(
      screen.getByRole("button", { name: "Continue with Google" }),
    ).toBeTruthy();
    expect(screen.getByRole("separator", { name: "or" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create account" })).toBeTruthy();
  });

  it("starts Google signup with absolute frontend callbacks without submitting an email registration", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );

    await waitFor(() => {
      expect(mocks.signInSocial).toHaveBeenCalledTimes(1);
    });
    const payload = mocks.signInSocial.mock.calls[0]?.[0] as
      | Record<string, unknown>
      | undefined;
    const origin = window.location.origin;
    expect(payload).toEqual({
      provider: "google",
      callbackURL: `${origin}/dashboard`,
      newUserCallbackURL: `${origin}/dashboard/profile`,
      errorCallbackURL: `${origin}/register`,
      fetchOptions: { signal: expect.any(AbortSignal) },
    });
    for (const key of [
      "callbackURL",
      "newUserCallbackURL",
      "errorCallbackURL",
    ]) {
      expect(new URL(String(payload?.[key])).origin).toBe(origin);
    }
    expect(mocks.signUpEmail).not.toHaveBeenCalled();
    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("shows a loading state and prevents duplicate Google requests", async () => {
    const user = userEvent.setup();
    let resolveGoogle!: (result: unknown) => void;
    mocks.signInSocial.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveGoogle = resolve;
        }),
    );
    render(<RegisterForm />);

    const googleButton = screen.getByRole("button", {
      name: "Continue with Google",
    });
    expect((googleButton as HTMLButtonElement).disabled).toBe(false);
    expect(googleButton.getAttribute("aria-busy")).toBe("false");

    await user.click(googleButton);
    await user.click(googleButton);

    expect(mocks.signInSocial).toHaveBeenCalledTimes(1);
    expect((googleButton as HTMLButtonElement).disabled).toBe(true);
    expect(googleButton.getAttribute("aria-busy")).toBe("true");
    expect(
      (screen.getByRole("button", { name: "Create account" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      (screen.getByLabelText("Full name") as HTMLInputElement).matches(
        ":disabled",
      ),
    ).toBe(true);

    resolveGoogle({
      data: {
        url: "https://accounts.google.com/o/oauth2/v2/auth",
        redirect: true,
      },
      error: null,
    });

    await waitFor(() => {
      expect(
        (screen.getByRole("button", { name: "Continue with Google" }) as HTMLButtonElement)
          .disabled,
      ).toBe(false);
    });
    expect(mocks.signUpEmail).not.toHaveBeenCalled();
  });

  it("shows a safe error when Google signup fails", async () => {
    const user = userEvent.setup();
    mocks.signInSocial.mockResolvedValueOnce({
      data: null,
      error: { message: "provider secret detail" },
    });
    render(<RegisterForm />);

    await user.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "We couldn't sign up with Google. Please try again.",
      );
    });
    expect(mocks.toastError).not.toHaveBeenCalledWith(
      expect.stringContaining("provider secret detail"),
    );
    expect(mocks.signUpEmail).not.toHaveBeenCalled();
  });

  it("shows a cancellation toast when Google signup is cancelled", () => {
    window.history.replaceState({}, "", "/register?error=access_denied");
    render(<RegisterForm />);

    expect(mocks.toastError).toHaveBeenCalledWith(
      "Google sign-up was cancelled. You can try again or use the email registration form.",
    );
    expect(mocks.signInSocial).not.toHaveBeenCalled();
  });

  it("shows a safe error when the OAuth callback reports a provider error", () => {
    window.history.replaceState({}, "", "/register?error=server_error");
    render(<RegisterForm />);

    expect(mocks.toastError).toHaveBeenCalledWith(
      "We couldn't sign up with Google. Please try again.",
    );
  });

  it("does not start Google OAuth while email registration is pending", async () => {
    const user = userEvent.setup();
    mocks.signUpEmail.mockImplementation(() => new Promise(() => {}));
    render(<RegisterForm />);

    await fillRegistrationForm(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      (
        screen.getByRole("button", {
          name: "Continue with Google",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    await user.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );
    expect(mocks.signInSocial).not.toHaveBeenCalled();
  });

  it("does not start email registration while Google OAuth is pending", async () => {
    const user = userEvent.setup();
    mocks.signInSocial.mockImplementation(() => new Promise(() => {}));
    render(<RegisterForm />);

    await user.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );
    const form = screen
      .getByRole("button", { name: "Create account" })
      .closest("form") as HTMLFormElement;
    fireEvent.submit(form);

    expect(mocks.signInSocial).toHaveBeenCalledTimes(1);
    expect(mocks.signUpEmail).not.toHaveBeenCalled();
  });

  it("keeps the volunteer selection local and does not create a Volunteer Application through Google signup", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    const donor = screen.getByRole("radio", { name: /^Donor/ });
    const volunteer = screen.getByRole("radio", { name: /^Volunteer/ });
    await user.click(volunteer);
    expect((volunteer as HTMLInputElement).checked).toBe(true);
    expect((donor as HTMLInputElement).checked).toBe(false);

    await user.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );

    await waitFor(() => {
      expect(mocks.signInSocial).toHaveBeenCalledTimes(1);
    });
    const payload = mocks.signInSocial.mock.calls[0]?.[0] as
      | Record<string, unknown>
      | undefined;
    expect(Object.hasOwn(payload ?? {}, "registrationRole")).toBe(false);
    expect(Object.hasOwn(payload ?? {}, "volunteerApplication")).toBe(false);
    expect(mocks.signUpEmail).not.toHaveBeenCalled();
  });
});
