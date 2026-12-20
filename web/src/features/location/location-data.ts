import locations from "../../../../shared/data/bangladesh-locations.json";

export const BANGLADESH_DIVISIONS = locations.divisions;

export type LocationDivision = (typeof BANGLADESH_DIVISIONS)[number];
export type LocationDistrict = LocationDivision["districts"][number];
export type LocationUpazila = LocationDistrict["upazilas"][number];

const sameName = (left: string, right: string) =>
  left.localeCompare(right, "en", { sensitivity: "accent" }) === 0;

export const getDivisionByCode = (code: string) =>
  BANGLADESH_DIVISIONS.find((division) => division.code === code);

export const getDivisionForDistrict = (districtName: string) =>
  BANGLADESH_DIVISIONS.find((division) =>
    division.districts.some((district) => sameName(district.name, districtName)),
  );

export const getDistrictInDivision = (
  divisionCode: string,
  districtName: string,
) =>
  getDivisionByCode(divisionCode)?.districts.find((district) =>
    sameName(district.name, districtName),
  );

export const getUpazilaInDistrict = (
  divisionCode: string,
  districtName: string,
  upazilaName: string,
) =>
  getDistrictInDivision(divisionCode, districtName)?.upazilas.find((upazila) =>
    sameName(upazila.name, upazilaName),
  );

export const validateLocationSelection = ({
  divisionCode,
  district,
  upazila,
}: {
  divisionCode: string;
  district: string;
  upazila: string;
}) => {
  const errors: Partial<Record<"divisionCode" | "district" | "upazila", string>> =
    {};
  const division = getDivisionByCode(divisionCode);

  if (!division) {
    errors.divisionCode = "Choose a valid division.";
  }

  const selectedDistrict = division?.districts.find((candidate) =>
    sameName(candidate.name, district),
  );

  if (!selectedDistrict) {
    errors.district = "Choose a district in the selected division.";
  }

  const selectedUpazila = selectedDistrict?.upazilas.find((candidate) =>
    sameName(candidate.name, upazila),
  );

  if (!selectedUpazila) {
    errors.upazila = "Choose an upazila in the selected district.";
  }

  if (
    Object.keys(errors).length > 0 ||
    !division ||
    !selectedDistrict ||
    !selectedUpazila
  ) {
    return { success: false as const, errors };
  }

  return {
    success: true as const,
    data: {
      divisionCode: division.code,
      district: selectedDistrict.name,
      upazila: selectedUpazila.name,
    },
  };
};
