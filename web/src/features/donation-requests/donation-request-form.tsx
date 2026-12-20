"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ApiClientError } from "@/lib/api-client";
import {
  getDivisionForDistrict,
  validateLocationSelection,
} from "@/features/location/location-data";
import LocationSelector from "@/features/location/location-selector";
import { BLOOD_GROUPS } from "@/features/users/user-profile-types";
import type {
  DonationRequestFieldErrors,
  DonationRequestFields,
  DonationRequestFormValues,
} from "./donation-request-types";
import {
  getBangladeshDateOnly,
  validateDonationRequest,
} from "./donation-request-validation";

const FIELD_CLASS =
  "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 shadow-sm outline-none transition focus-visible:border-[#E84D5B] focus-visible:ring-2 focus-visible:ring-[#E84D5B]/25 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

const LABEL_CLASS = "text-sm font-medium text-slate-800 dark:text-slate-200";

const EMPTY_VALUES: DonationRequestFormValues = {
  recipientName: "",
  recipientDistrict: "",
  recipientUpazila: "",
  hospitalName: "",
  fullAddress: "",
  bloodGroup: "",
  donationDate: "",
  donationTime: "",
  requestMessage: "",
};

const getErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to save the donation request. Please try again.";

export default function DonationRequestForm({
  initialValues = EMPTY_VALUES,
  onSave,
  onSuccess,
  requester,
  submitLabel,
  successMessage,
}: {
  initialValues?: DonationRequestFormValues;
  onSave: (values: DonationRequestFields) => Promise<string | void>;
  onSuccess?: (result: string | void) => void;
  requester?: { name: string; email: string };
  submitLabel: string;
  successMessage: string;
}) {
  const [values, setValues] = useState(initialValues);
  const [divisionCode, setDivisionCode] = useState(
    () => getDivisionForDistrict(initialValues.recipientDistrict)?.code ?? "",
  );
  const [fieldErrors, setFieldErrors] = useState<DonationRequestFieldErrors>(
    {},
  );
  const [isSaving, setIsSaving] = useState(false);

  const hasInitialLocation = Boolean(
    initialValues.recipientDistrict || initialValues.recipientUpazila,
  );
  const isLocationUnchanged =
    hasInitialLocation &&
    values.recipientDistrict === initialValues.recipientDistrict &&
    values.recipientUpazila === initialValues.recipientUpazila;
  const isLegacyLocation =
    hasInitialLocation &&
    !validateLocationSelection({
      divisionCode:
        getDivisionForDistrict(initialValues.recipientDistrict)?.code ?? "",
      district: initialValues.recipientDistrict,
      upazila: initialValues.recipientUpazila,
    }).success;

  const handleChange = (
    field: keyof DonationRequestFormValues,
    value: string,
  ) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const clearLocationErrors = () => {
    setFieldErrors((current) => {
      const next = { ...current };
      delete next.divisionCode;
      delete next.recipientDistrict;
      delete next.recipientUpazila;
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSaving) {
      return;
    }

    const validation = validateDonationRequest(values, {
      divisionCode,
      skipLocationValidation: isLocationUnchanged,
    });

    if (!validation.success) {
      setFieldErrors(validation.errors);
      toast.error("Please review the highlighted request fields.");
      return;
    }

    setFieldErrors({});
    setIsSaving(true);

    try {
      const savedId = await onSave(validation.data);
      toast.success(successMessage);
      onSuccess?.(savedId);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const field = (
    name: keyof DonationRequestFormValues,
    label: string,
    control: React.ReactNode,
  ) => (
    <div>
      {control}
      {fieldErrors[name] ? (
        <p
          className="mt-1.5 text-xs text-rose-700 dark:text-rose-300"
          id={`${name}-error`}
        >
          {label}: {fieldErrors[name]}
        </p>
      ) : null}
    </div>
  );

  return (
    <form
      className="space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8"
      noValidate
      onSubmit={handleSubmit}
    >
      <fieldset className="grid gap-5 rounded-lg border border-slate-200 p-4 dark:border-slate-700 sm:grid-cols-2">
        <legend className="px-2 text-sm font-semibold">Requester information</legend>
        <label className={LABEL_CLASS} htmlFor="requesterName">
          Requester name
          <input
            className={`${FIELD_CLASS} bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400`}
            id="requesterName"
            readOnly
            value={requester?.name ?? ""}
          />
        </label>
        <label className={LABEL_CLASS} htmlFor="requesterEmail">
          Requester email
          <input
            className={`${FIELD_CLASS} bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400`}
            id="requesterEmail"
            readOnly
            value={requester?.email ?? ""}
          />
        </label>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        {field(
          "recipientName",
          "Recipient name",
          <label className={LABEL_CLASS} htmlFor="recipientName">
            Recipient name
            <input
              aria-describedby={
                fieldErrors.recipientName ? "recipientName-error" : undefined
              }
              aria-invalid={Boolean(fieldErrors.recipientName)}
              className={FIELD_CLASS}
              id="recipientName"
              maxLength={100}
              minLength={2}
              onChange={(event) =>
                handleChange("recipientName", event.target.value)
              }
              required
              value={values.recipientName}
            />
          </label>,
        )}
        {field(
          "hospitalName",
          "Hospital name",
          <label className={LABEL_CLASS} htmlFor="hospitalName">
            Hospital name
            <input
              aria-describedby={
                fieldErrors.hospitalName ? "hospitalName-error" : undefined
              }
              aria-invalid={Boolean(fieldErrors.hospitalName)}
              className={FIELD_CLASS}
              id="hospitalName"
              maxLength={160}
              minLength={2}
              onChange={(event) =>
                handleChange("hospitalName", event.target.value)
              }
              required
              value={values.hospitalName}
            />
          </label>,
        )}
        <div className="sm:col-span-2">
          {isLegacyLocation && isLocationUnchanged ? (
            <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              Current saved location: {initialValues.recipientUpazila},{" "}
              {initialValues.recipientDistrict}. Leave the location unchanged to
              keep it, or select a division, district, and upazila to update it.
            </p>
          ) : null}
          <LocationSelector
            district={values.recipientDistrict}
            divisionCode={divisionCode}
            errorClassName="mt-1.5 text-xs text-rose-700 dark:text-rose-300"
            errors={{
              divisionCode: fieldErrors.divisionCode,
              district: fieldErrors.recipientDistrict,
              upazila: fieldErrors.recipientUpazila,
            }}
            idPrefix="donation-request"
            labelClassName={LABEL_CLASS}
            onDistrictChange={(value) => {
              setValues((current) => ({
                ...current,
                recipientDistrict: value,
                recipientUpazila: "",
              }));
              clearLocationErrors();
            }}
            onDivisionChange={(value) => {
              setDivisionCode(value);
              setValues((current) => ({
                ...current,
                recipientDistrict: "",
                recipientUpazila: "",
              }));
              clearLocationErrors();
            }}
            onUpazilaChange={(value) => {
              setValues((current) => ({
                ...current,
                recipientUpazila: value,
              }));
              clearLocationErrors();
            }}
            required={!isLocationUnchanged}
            selectClassName={FIELD_CLASS}
            upazila={values.recipientUpazila}
          />
        </div>
        {field(
          "fullAddress",
          "Full address",
          <label className={LABEL_CLASS} htmlFor="fullAddress">
            Full address
            <input
              aria-describedby={
                fieldErrors.fullAddress ? "fullAddress-error" : undefined
              }
              aria-invalid={Boolean(fieldErrors.fullAddress)}
              className={FIELD_CLASS}
              id="fullAddress"
              maxLength={300}
              minLength={5}
              onChange={(event) =>
                handleChange("fullAddress", event.target.value)
              }
              required
              value={values.fullAddress}
            />
          </label>,
        )}
        {field(
          "bloodGroup",
          "Blood group",
          <label className={LABEL_CLASS} htmlFor="bloodGroup">
            Blood group
            <select
              aria-describedby={
                fieldErrors.bloodGroup ? "bloodGroup-error" : undefined
              }
              aria-invalid={Boolean(fieldErrors.bloodGroup)}
              className={FIELD_CLASS}
              id="bloodGroup"
              onChange={(event) =>
                handleChange("bloodGroup", event.target.value)
              }
              required
              value={values.bloodGroup}
            >
              <option value="">Select a blood group</option>
              {BLOOD_GROUPS.map((bloodGroup) => (
                <option key={bloodGroup} value={bloodGroup}>
                  {bloodGroup}
                </option>
              ))}
            </select>
          </label>,
        )}
        {field(
          "donationDate",
          "Donation date",
          <label className={LABEL_CLASS} htmlFor="donationDate">
            Donation date
            <input
              aria-describedby={
                fieldErrors.donationDate ? "donationDate-error" : undefined
              }
              aria-invalid={Boolean(fieldErrors.donationDate)}
              className={FIELD_CLASS}
              id="donationDate"
              min={getBangladeshDateOnly()}
              onChange={(event) =>
                handleChange("donationDate", event.target.value)
              }
              required
              type="date"
              value={values.donationDate}
            />
          </label>,
        )}
        {field(
          "donationTime",
          "Donation time",
          <label className={LABEL_CLASS} htmlFor="donationTime">
            Donation time
            <input
              aria-describedby={
                fieldErrors.donationTime ? "donationTime-error" : undefined
              }
              aria-invalid={Boolean(fieldErrors.donationTime)}
              className={FIELD_CLASS}
              id="donationTime"
              onChange={(event) =>
                handleChange("donationTime", event.target.value)
              }
              required
              type="time"
              value={values.donationTime}
            />
          </label>,
        )}
      </div>

      {field(
        "requestMessage",
        "Request message",
        <label className={LABEL_CLASS} htmlFor="requestMessage">
          Request message
          <textarea
            aria-describedby={
              fieldErrors.requestMessage ? "requestMessage-error" : undefined
            }
            aria-invalid={Boolean(fieldErrors.requestMessage)}
            className={`${FIELD_CLASS} min-h-32 py-3`}
            id="requestMessage"
            maxLength={1000}
            minLength={10}
            onChange={(event) =>
              handleChange("requestMessage", event.target.value)
            }
            required
            value={values.requestMessage}
          />
        </label>,
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:justify-end">
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          href="/dashboard"
        >
          Cancel
        </Link>
        <button
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#142B4A] px-5 text-sm font-semibold text-white transition hover:bg-[#1d3d65] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-slate-900"
          disabled={isSaving}
          type="submit"
        >
          {isSaving ? "Saving request…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
