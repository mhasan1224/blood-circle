"use client";

import {
  BANGLADESH_DIVISIONS,
  getDistrictInDivision,
  getDivisionByCode,
} from "./location-data";

type LocationErrors = Partial<
  Record<"divisionCode" | "district" | "upazila", string>
>;

type LocationSelectorProps = {
  divisionCode: string;
  district: string;
  upazila: string;
  idPrefix: string;
  errors?: LocationErrors;
  required?: boolean;
  labelClassName: string;
  selectClassName: string;
  errorClassName: string;
  compact?: boolean;
  onDivisionChange: (value: string) => void;
  onDistrictChange: (value: string) => void;
  onUpazilaChange: (value: string) => void;
};

const matchesName = (left: string, right: string) =>
  left.localeCompare(right, "en", { sensitivity: "accent" }) === 0;

export default function LocationSelector({
  divisionCode,
  district,
  upazila,
  idPrefix,
  errors = {},
  required = false,
  labelClassName,
  selectClassName,
  errorClassName,
  compact = false,
  onDivisionChange,
  onDistrictChange,
  onUpazilaChange,
}: LocationSelectorProps) {
  const division = getDivisionByCode(divisionCode);
  const selectedDistrict = division
    ? getDistrictInDivision(division.code, district)
    : undefined;
  const selectedUpazila = selectedDistrict?.upazilas.find((candidate) =>
    matchesName(candidate.name, upazila),
  );

  const renderError = (
    field: keyof LocationErrors,
    id: string,
  ) =>
    errors[field] ? (
      <p className={errorClassName} id={id}>
        {errors[field]}
      </p>
    ) : null;

  return (
    <div
      className={
        compact
          ? "grid gap-x-4 gap-y-2.5 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3"
          : "grid gap-5 sm:grid-cols-2"
      }
    >
      <div>
        <label className={labelClassName} htmlFor={`${idPrefix}-division`}>
          Division
        </label>
        <select
          aria-describedby={
            errors.divisionCode ? `${idPrefix}-division-error` : undefined
          }
          aria-invalid={Boolean(errors.divisionCode)}
          aria-required={required}
          className={selectClassName}
          id={`${idPrefix}-division`}
          onChange={(event) => onDivisionChange(event.target.value)}
          required={required}
          value={division?.code ?? ""}
        >
          <option value="">Select a division</option>
          {BANGLADESH_DIVISIONS.map((candidate) => (
            <option key={candidate.code} value={candidate.code}>
              {candidate.name}
            </option>
          ))}
        </select>
        {renderError("divisionCode", `${idPrefix}-division-error`)}
      </div>

      <div>
        <label className={labelClassName} htmlFor={`${idPrefix}-district`}>
          District
        </label>
        <select
          aria-describedby={
            errors.district ? `${idPrefix}-district-error` : undefined
          }
          aria-invalid={Boolean(errors.district)}
          aria-required={required}
          className={selectClassName}
          disabled={!division}
          id={`${idPrefix}-district`}
          onChange={(event) => {
            const nextDistrict = division?.districts.find(
              (candidate) => candidate.code === event.target.value,
            );
            onDistrictChange(nextDistrict?.name ?? "");
          }}
          required={required}
          value={selectedDistrict?.code ?? ""}
        >
          <option value="">Select a district</option>
          {division?.districts.map((candidate) => (
            <option key={candidate.code} value={candidate.code}>
              {candidate.name}
            </option>
          ))}
        </select>
        {renderError("district", `${idPrefix}-district-error`)}
      </div>

      <div
        className={
          compact ? "lg:col-span-2 xl:col-span-1" : "sm:col-span-2"
        }
      >
        <label className={labelClassName} htmlFor={`${idPrefix}-upazila`}>
          Upazila
        </label>
        <select
          aria-describedby={
            errors.upazila ? `${idPrefix}-upazila-error` : undefined
          }
          aria-invalid={Boolean(errors.upazila)}
          aria-required={required}
          className={selectClassName}
          disabled={!selectedDistrict}
          id={`${idPrefix}-upazila`}
          onChange={(event) => {
            const nextUpazila = selectedDistrict?.upazilas.find(
              (candidate) => candidate.code === event.target.value,
            );
            onUpazilaChange(nextUpazila?.name ?? "");
          }}
          required={required}
          value={selectedUpazila?.code ?? ""}
        >
          <option value="">Select an upazila</option>
          {selectedDistrict?.upazilas.map((candidate) => (
            <option key={candidate.code} value={candidate.code}>
              {candidate.name}
            </option>
          ))}
        </select>
        {renderError("upazila", `${idPrefix}-upazila-error`)}
      </div>
    </div>
  );
}
