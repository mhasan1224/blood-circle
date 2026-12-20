import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import LocationSelector from "./location-selector";
import { BANGLADESH_DIVISIONS } from "./location-data";

function LocationHarness({
  errors,
}: {
  errors?: Partial<
    Record<"divisionCode" | "district" | "upazila", string>
  >;
}) {
  const [location, setLocation] = useState({
    divisionCode: "",
    district: "",
    upazila: "",
  });

  return (
    <LocationSelector
      district={location.district}
      divisionCode={location.divisionCode}
      errorClassName="field-error"
      errors={errors}
      idPrefix="test"
      labelClassName="field-label"
      onDistrictChange={(district) =>
        setLocation((current) => ({ ...current, district, upazila: "" }))
      }
      onDivisionChange={(divisionCode) =>
        setLocation({ divisionCode, district: "", upazila: "" })
      }
      onUpazilaChange={(upazila) =>
        setLocation((current) => ({ ...current, upazila }))
      }
      selectClassName="field-select"
      upazila={location.upazila}
    />
  );
}

const optionNames = (select: HTMLElement) =>
  within(select)
    .getAllByRole("option")
    .slice(1)
    .map((option) => option.textContent);

describe("location selector", () => {
  it("uses the canonical divisions and filters districts and upazilas by parent", () => {
    render(<LocationHarness />);

    const divisionSelect = screen.getByRole("combobox", { name: "Division" });
    const districtSelect = screen.getByRole("combobox", { name: "District" });
    const upazilaSelect = screen.getByRole("combobox", { name: "Upazila" });
    const dhaka = BANGLADESH_DIVISIONS.find(
      (division) => division.name === "Dhaka",
    );
    const dhakaDistrict = dhaka?.districts.find(
      (district) => district.name === "Dhaka",
    );

    expect(optionNames(divisionSelect)).toEqual(
      BANGLADESH_DIVISIONS.map((division) => division.name),
    );
    expect((districtSelect as HTMLSelectElement).disabled).toBe(true);
    expect((upazilaSelect as HTMLSelectElement).disabled).toBe(true);

    fireEvent.change(divisionSelect, { target: { value: dhaka?.code } });
    expect(optionNames(districtSelect)).toEqual(
      dhaka?.districts.map((district) => district.name),
    );
    expect((districtSelect as HTMLSelectElement).disabled).toBe(false);
    expect((upazilaSelect as HTMLSelectElement).disabled).toBe(true);

    fireEvent.change(districtSelect, {
      target: { value: dhakaDistrict?.code },
    });
    expect(optionNames(upazilaSelect)).toEqual(
      dhakaDistrict?.upazilas.map((upazila) => upazila.name),
    );
  });

  it("clears district and upazila when the division changes", () => {
    render(<LocationHarness />);

    const dhaka = BANGLADESH_DIVISIONS.find(
      (division) => division.name === "Dhaka",
    );
    const barishal = BANGLADESH_DIVISIONS.find(
      (division) => division.name === "Barishal",
    );
    const divisionSelect = screen.getByRole("combobox", { name: "Division" });
    const districtSelect = screen.getByRole("combobox", { name: "District" });
    const upazilaSelect = screen.getByRole("combobox", { name: "Upazila" });
    const dhakaDistrict = dhaka?.districts.find(
      (district) => district.name === "Dhaka",
    );
    const dhamrai = dhakaDistrict?.upazilas.find(
      (upazila) => upazila.name === "Dhamrai",
    );

    fireEvent.change(divisionSelect, { target: { value: dhaka?.code } });
    fireEvent.change(districtSelect, {
      target: { value: dhakaDistrict?.code },
    });
    fireEvent.change(upazilaSelect, { target: { value: dhamrai?.code } });
    fireEvent.change(divisionSelect, { target: { value: barishal?.code } });

    expect((districtSelect as HTMLSelectElement).value).toBe("");
    expect((upazilaSelect as HTMLSelectElement).value).toBe("");
    expect(optionNames(districtSelect)).toEqual(
      barishal?.districts.map((district) => district.name),
    );
    expect((upazilaSelect as HTMLSelectElement).disabled).toBe(true);
  });

  it("clears the upazila when the district changes", () => {
    render(<LocationHarness />);

    const dhaka = BANGLADESH_DIVISIONS.find(
      (division) => division.name === "Dhaka",
    );
    const dhakaDistrict = dhaka?.districts.find(
      (district) => district.name === "Dhaka",
    );
    const gazipur = dhaka?.districts.find(
      (district) => district.name === "Gazipur",
    );
    const districtSelect = screen.getByRole("combobox", { name: "District" });
    const upazilaSelect = screen.getByRole("combobox", { name: "Upazila" });

    fireEvent.change(screen.getByRole("combobox", { name: "Division" }), {
      target: { value: dhaka?.code },
    });
    fireEvent.change(districtSelect, {
      target: { value: dhakaDistrict?.code },
    });
    fireEvent.change(upazilaSelect, {
      target: { value: dhakaDistrict?.upazilas[0]?.code },
    });
    fireEvent.change(districtSelect, { target: { value: gazipur?.code } });

    expect((upazilaSelect as HTMLSelectElement).value).toBe("");
    expect(optionNames(upazilaSelect)).toEqual(
      gazipur?.upazilas.map((upazila) => upazila.name),
    );
  });

  it("associates location validation errors with accessible controls", () => {
    render(
      <LocationHarness
        errors={{
          divisionCode: "Choose a valid division.",
          district: "Choose a district in the selected division.",
          upazila: "Choose an upazila in the selected district.",
        }}
      />,
    );

    for (const [label, errorId] of [
      ["Division", "test-division-error"],
      ["District", "test-district-error"],
      ["Upazila", "test-upazila-error"],
    ]) {
      const field = screen.getByRole("combobox", { name: label });
      expect(field.getAttribute("aria-invalid")).toBe("true");
      expect(field.getAttribute("aria-describedby")).toBe(errorId);
      expect(screen.getByText((_, element) => element?.id === errorId)).toBeTruthy();
    }
  });
});
