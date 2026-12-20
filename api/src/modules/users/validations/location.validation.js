import { readFileSync } from "node:fs";

const locations = JSON.parse(
  readFileSync(
    new URL("../../../../../shared/data/bangladesh-locations.json", import.meta.url),
    "utf8",
  ),
);

const sameValue = (left, right) =>
  left.localeCompare(right, "en", { sensitivity: "accent" }) === 0;

const findDivision = (value) =>
  locations.divisions.find(
    (division) =>
      sameValue(division.code, value) || sameValue(division.name, value),
  );

export const getDivisionCodeForDistrict = (districtName) => {
  const matches = locations.divisions.filter((division) =>
    division.districts.some((district) => sameValue(district.name, districtName)),
  );

  return matches.length === 1 ? matches[0].code : undefined;
};

export const validateLocationHierarchy = ({
  divisionCode,
  district,
  upazila,
}) => {
  const errors = {};
  const selectedDivision =
    typeof divisionCode === "string" && divisionCode.length > 0
      ? findDivision(divisionCode)
      : undefined;

  if (
    typeof divisionCode === "string" &&
    divisionCode.length > 0 &&
    !selectedDivision
  ) {
    errors.divisionCode = "Division is not in the approved location list.";
  }

  const divisionCandidates = selectedDivision
    ? [selectedDivision]
    : locations.divisions;
  let selectedDistrict;
  let districtDivision;

  if (typeof district === "string" && district.length > 0) {
    const matches = divisionCandidates.flatMap((division) =>
      division.districts
        .filter((candidate) => sameValue(candidate.name, district))
        .map((candidate) => ({ division, district: candidate })),
    );

    if (matches.length !== 1) {
      errors.district =
        "District is not in the selected division's location list.";
    } else {
      ({ division: districtDivision, district: selectedDistrict } = matches[0]);
    }
  }

  let selectedUpazila;
  if (typeof upazila === "string" && upazila.length > 0) {
    const districtCandidates = selectedDistrict
      ? [selectedDistrict]
      : divisionCandidates.flatMap((division) => division.districts);
    const matches = districtCandidates.flatMap((candidate) =>
      candidate.upazilas.filter((item) => sameValue(item.name, upazila)),
    );

    if (matches.length === 0) {
      errors.upazila = district
        ? "Upazila does not belong to the selected district."
        : "Upazila is not in the approved location list.";
    } else {
      selectedUpazila = matches[0];
    }
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    data: {
      divisionCode:
        selectedDivision?.code ?? districtDivision?.code ?? undefined,
      district: selectedDistrict?.name ?? district,
      upazila: selectedUpazila?.name ?? upazila,
    },
  };
};
