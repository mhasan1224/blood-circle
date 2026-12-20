import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClientError } from "@/lib/api-client";
import DonationRequestForm from "./donation-request-form";

const mocks = vi.hoisted(() => ({
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const selectLocation = async (
  user: ReturnType<typeof userEvent.setup>,
  {
    division = "BD30",
    district = "BD3026",
    upazila = "BD30260014",
  }: { division?: string; district?: string; upazila?: string } = {},
) => {
  await user.selectOptions(screen.getByLabelText("Division"), division);
  await user.selectOptions(screen.getByLabelText("District"), district);
  await user.selectOptions(screen.getByLabelText("Upazila"), upazila);
};

const fillForm = async (
  user: ReturnType<typeof userEvent.setup>,
  overrides: Partial<Record<string, string>> = {},
) => {
  await selectLocation(user);

  const values = {
    "Recipient name": "Recipient Name",
    "Hospital name": "City Hospital",
    "Full address": "12 Example Road, Dhaka",
    "Blood group": "O+",
    "Donation date": "2999-12-31",
    "Donation time": "10:30",
    "Request message": "A patient urgently needs a blood donation.",
    ...overrides,
  };

  for (const [label, value] of Object.entries(values)) {
    const control = screen.getByLabelText(label);
    fireEvent.change(control, { target: { value } });
  }
};

describe("donation request form", () => {
  beforeEach(() => {
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
  });

  it("submits only validated editable fields without divisionCode", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <DonationRequestForm
        onSave={onSave}
        submitLabel="Create request"
        successMessage="Created."
      />,
    );

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Create request" }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        recipientName: "Recipient Name",
        recipientDistrict: "Dhaka",
        recipientUpazila: "Dhamrai",
        hospitalName: "City Hospital",
        fullAddress: "12 Example Road, Dhaka",
        bloodGroup: "O+",
        donationDate: "2999-12-31",
        donationTime: "10:30",
        requestMessage: "A patient urgently needs a blood donation.",
      });
    });
    expect(
      Object.hasOwn(onSave.mock.calls[0]?.[0] as object, "divisionCode"),
    ).toBe(false);
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Created.");
  });

  it("clears district and upazila when division changes and clears upazila when district changes", async () => {
    const user = userEvent.setup();
    render(
      <DonationRequestForm
        onSave={vi.fn()}
        submitLabel="Create request"
        successMessage="Created."
      />,
    );

    await selectLocation(user);
    expect((screen.getByLabelText("District") as HTMLSelectElement).value).toBe(
      "BD3026",
    );
    expect((screen.getByLabelText("Upazila") as HTMLSelectElement).value).toBe(
      "BD30260014",
    );

    await user.selectOptions(screen.getByLabelText("District"), "BD3033");
    expect((screen.getByLabelText("Upazila") as HTMLSelectElement).value).toBe(
      "",
    );

    await user.selectOptions(
      screen.getByLabelText("Upazila"),
      "BD30330030",
    );
    await user.selectOptions(screen.getByLabelText("Division"), "BD20");
    expect((screen.getByLabelText("District") as HTMLSelectElement).value).toBe(
      "",
    );
    expect((screen.getByLabelText("Upazila") as HTMLSelectElement).value).toBe(
      "",
    );
  });

  it("rejects incomplete fields before calling the API", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(
      <DonationRequestForm
        onSave={onSave}
        submitLabel="Create request"
        successMessage="Created."
      />,
    );

    await user.click(screen.getByRole("button", { name: "Create request" }));

    expect(onSave).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Please review the highlighted request fields.",
    );
    expect(
      screen.getByLabelText("Recipient name").getAttribute("aria-invalid"),
    ).toBe("true");
  });

  it("shows a safe save error and keeps the entered values", async () => {
    const user = userEvent.setup();
    const onSave = vi
      .fn()
      .mockRejectedValue(
        new ApiClientError("The request could not be completed.", 409),
      );
    render(
      <DonationRequestForm
        onSave={onSave}
        submitLabel="Create request"
        successMessage="Created."
      />,
    );

    await fillForm(user, { "Recipient name": "Unsubmitted Recipient" });
    await user.click(screen.getByRole("button", { name: "Create request" }));

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "The request could not be completed.",
      );
    });
    expect(
      (screen.getByLabelText("Recipient name") as HTMLInputElement).value,
    ).toBe("Unsubmitted Recipient");
  });

  it("prevents repeated saves while a request is pending", async () => {
    const user = userEvent.setup();
    let finishSave: (() => void) | undefined;
    const onSave = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    render(
      <DonationRequestForm
        onSave={onSave}
        submitLabel="Create request"
        successMessage="Created."
      />,
    );

    await fillForm(user);
    const button = screen.getByRole("button", { name: "Create request" });
    await user.click(button);
    expect((button as HTMLButtonElement).disabled).toBe(true);
    await user.click(button);
    expect(onSave).toHaveBeenCalledTimes(1);

    finishSave?.();
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledTimes(1));
  });
});
