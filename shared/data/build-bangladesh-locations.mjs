import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DATA_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = resolve(DATA_DIRECTORY, "bangladesh-locations.json");
const EXPECTED_SOURCE_SHA256 =
  "E7C790071F0F8ADA7A8FA9D9773680C96111AF5C3E0B0F524BF26992DC703CEA";
const EXPECTED_SOURCE_ROW_COUNT = 5739;
const EXPECTED_DIVISIONS = [
  "Barishal",
  "Chattogram",
  "Dhaka",
  "Khulna",
  "Mymensingh",
  "Rajshahi",
  "Rangpur",
  "Sylhet",
];

const sourceFile = process.argv[2];

if (!sourceFile) {
  console.error(
    "Usage: node shared/data/build-bangladesh-locations.mjs <path-to-units.csv>",
  );
  process.exit(1);
}

const assert = (condition, message) => {
  if (!condition) {
    throw new Error(message);
  }
};

const parseCsv = (text) => {
  const records = [];
  let record = [];
  let field = "";
  let insideQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (insideQuotes) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        insideQuotes = false;
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"' && field.length === 0) {
      insideQuotes = true;
    } else if (character === ",") {
      record.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") {
        index += 1;
      }
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else {
      field += character;
    }
  }

  assert(!insideQuotes, "The source CSV contains an unterminated quoted field.");

  if (field.length > 0 || record.length > 0) {
    record.push(field);
    records.push(record);
  }

  return records;
};

const sourceBytes = readFileSync(sourceFile);
const sourceSha256 = createHash("sha256").update(sourceBytes).digest("hex").toUpperCase();

assert(
  sourceSha256 === EXPECTED_SOURCE_SHA256,
  `Unexpected source SHA-256: ${sourceSha256}. Review the source and update the pinned checksum before rebuilding.`,
);

const sourceText = sourceBytes.toString("utf8").replace(/^\uFEFF/, "");
const [headers, ...sourceRecords] = parseCsv(sourceText);

assert(headers?.length > 0, "The source CSV has no header row.");
assert(
  new Set(headers).size === headers.length,
  "The source CSV contains duplicate column names.",
);
assert(
  sourceRecords.length === EXPECTED_SOURCE_ROW_COUNT,
  `Expected ${EXPECTED_SOURCE_ROW_COUNT} source records; found ${sourceRecords.length}.`,
);

const requiredColumns = [
  "pcode",
  "level",
  "kind",
  "name_en",
  "name_bn",
  "parent_pcode",
  "ancestry",
  "source",
  "valid_on",
];

for (const column of requiredColumns) {
  assert(headers.includes(column), `The source CSV is missing ${column}.`);
}

const rows = sourceRecords.map((record, rowIndex) => {
  assert(
    record.length === headers.length,
    `Source row ${rowIndex + 2} has ${record.length} fields; expected ${headers.length}.`,
  );

  return Object.fromEntries(headers.map((header, index) => [header, record[index]]));
});

const allPcodes = rows.map((row) => row.pcode);
assert(
  allPcodes.every(Boolean) && new Set(allPcodes).size === allPcodes.length,
  "The source contains an empty or duplicate P-code.",
);

const sourceByPcode = new Map(rows.map((row) => [row.pcode, row]));
const divisions = rows.filter((row) => row.level === "1" && row.kind === "division");
const districts = rows.filter((row) => row.level === "2" && row.kind === "district");
const levelThree = rows.filter((row) => row.level === "3");
const upazilas = levelThree.filter((row) => row.kind === "upazila");
const cityCorporations = levelThree.filter(
  (row) => row.kind === "city_corporation",
);
const thanaRecords = rows.filter((row) =>
  row.kind.toLowerCase().includes("thana"),
);

assert(divisions.length === 8, `Expected 8 divisions; found ${divisions.length}.`);
assert(districts.length === 64, `Expected 64 districts; found ${districts.length}.`);
assert(upazilas.length === 495, `Expected 495 upazilas; found ${upazilas.length}.`);
assert(
  cityCorporations.length === 12,
  `Expected 12 separately classified city corporations; found ${cityCorporations.length}.`,
);
assert(
  thanaRecords.length === 0,
  `The source contains ${thanaRecords.length} Thana-classified records; review classification before building.`,
);
assert(
  JSON.stringify(
    divisions
      .map((division) => division.name_en)
      .sort((left, right) => left.localeCompare(right)),
  ) ===
    JSON.stringify([...EXPECTED_DIVISIONS].sort((left, right) => left.localeCompare(right))),
  "The source division names do not match the verified eight-division roster.",
);

const assertRequiredSourceFields = (row, label) => {
  for (const field of ["pcode", "name_en", "name_bn", "source", "valid_on"]) {
    assert(
      typeof row[field] === "string" && row[field].trim().length > 0,
      `${label} ${row.pcode || "(missing P-code)"} has an empty ${field}.`,
    );
  }

  assert(
    row.source === "cod-ab-v03" && row.valid_on === "2023-05-21",
    `${label} ${row.pcode} is not from the pinned COD-AB v03 source date.`,
  );
}

for (const division of divisions) {
  assertRequiredSourceFields(division, "Division");
  assert(
    !division.parent_pcode && !division.ancestry,
    `Division ${division.pcode} has an unexpected parent.`,
  );
}

for (const district of districts) {
  assertRequiredSourceFields(district, "District");
  const parent = sourceByPcode.get(district.parent_pcode);
  assert(
    parent?.level === "1" && parent.kind === "division",
    `District ${district.pcode} references an invalid Division.`,
  );
  assert(
    district.ancestry === parent.pcode,
    `District ${district.pcode} has an invalid ancestry value.`,
  );
}

for (const upazila of upazilas) {
  assertRequiredSourceFields(upazila, "Upazila");
  const parent = sourceByPcode.get(upazila.parent_pcode);
  const division = parent && sourceByPcode.get(parent.parent_pcode);

  assert(
    parent?.level === "2" && parent.kind === "district",
    `Upazila ${upazila.pcode} references an invalid District.`,
  );
  assert(
    division?.level === "1" && division.kind === "division",
    `Upazila ${upazila.pcode} has an invalid Division ancestor.`,
  );
  assert(
    upazila.ancestry === `${division.pcode}|${parent.pcode}`,
    `Upazila ${upazila.pcode} has an invalid ancestry value.`,
  );
  assert(
    !/\b(?:city corporation|thana)\b/i.test(upazila.name_en),
    `Upazila ${upazila.pcode} has a City Corporation or Thana name.`,
  );
}

const assertUniqueNamesWithinParent = (units, parentField, label) => {
  const seen = new Set();

  for (const unit of units) {
    const key = `${unit[parentField] ?? ""}\u0000${unit.name_en}`;
    assert(!seen.has(key), `${label} name ${unit.name_en} repeats under one parent.`);
    seen.add(key);
  }
};

assertUniqueNamesWithinParent(divisions, "", "Division");
assertUniqueNamesWithinParent(districts, "parent_pcode", "District");
assertUniqueNamesWithinParent(upazilas, "parent_pcode", "Upazila");

const buildUnit = (row) => ({
  id: row.pcode,
  code: row.pcode,
  name: row.name_en,
  nameBn: row.name_bn,
});

const compareByCode = (left, right) => left.pcode.localeCompare(right.pcode);
const locations = {
  metadata: {
    datasetName: "Bangladesh Administrative Locations",
    version: "1.0.0",
    preparedAt: "2026-12-20",
    country: "Bangladesh",
    counts: {
      divisions: divisions.length,
      districts: districts.length,
      upazilas: upazilas.length,
    },
    sources: [
      {
        name: "Bangladesh Map gazetteer units.csv",
        url: "https://github.com/oritromax/bangladesh-map/blob/d9a888238540f62a0c179b844a309f8825fe18cb/data/gazetteer/units.csv",
        rawUrl:
          "https://raw.githubusercontent.com/oritromax/bangladesh-map/d9a888238540f62a0c179b844a309f8825fe18cb/data/gazetteer/units.csv",
        repositoryRevision: "d9a888238540f62a0c179b844a309f8825fe18cb",
        repositoryCommitDate: "2026-11-25T11:03:01Z",
        rowSource: "cod-ab-v03",
        validOn: "2023-05-21",
        accessedAt: "2026-12-20",
        sha256: EXPECTED_SOURCE_SHA256,
        license:
          "BBS/OCHA-derived geographic data: CC BY-IGO 3.0. The source repository attributes Bangla names to nuhil/bangladesh-geocode (MIT).",
      },
      {
        name: "UN OCHA / HDX Bangladesh COD-AB current XLSX export",
        url: "https://data.humdata.org/dataset/cod-ab-bgd",
        resourceUrl:
          "https://data.humdata.org/dataset/401d3fae-4262-48c9-891f-461fd776d49b/resource/a71eb301-7447-41d0-8f08-202d83e6432e/download/bgd_admin_boundaries.xlsx",
        datasetSource: "Bangladesh Bureau of Statistics (BBS)",
        datasetDateRange: "2023-05-21/2025-06-01",
        reviewedAt: "2025-06-01",
        resourceModifiedAt: "2026-12-18",
        accessedAt: "2026-12-20",
        sha256:
          "413AAF4D513F88E52C6F4CC377CA8F467318E84065CFC32435A05A731082EC2E",
        license: "CC BY-IGO 3.0",
        verification:
          "All 507 level-3 source P-codes, English names, district codes, district names, division codes, and division names matched. The OCHA metadata separately identifies 495 actual Upazilas and 12 City Corporations.",
      },
      {
        name: "Bangladesh Bureau of Statistics Geocode page",
        url: "https://bbs.gov.bd/pages/static-pages/6922ded1933eb65569e1d95d",
        pageLastUpdated: "2019-02-12",
        accessedAt: "2026-12-20",
        role: "Official geocode index and district-level reference; not the source of normalized names.",
      },
      {
        name: "Bangladesh Bureau of Statistics Codes and Classifications",
        url: "https://bbs.gov.bd/pages/static-pages/6922dce2933eb65569e128ee",
        pageLastUpdated: "2016-08-30",
        accessedAt: "2026-12-20",
        role: "Reference for official division geocode prefixes.",
      },
      {
        name: "Bangladesh National Portal district list",
        url: "https://bangladesh.gov.bd/views/district-list/District-List/",
        publicationOrReviewDate: "Not stated on the page",
        accessedAt: "2026-12-20",
        role: "Cross-check for the current division and district roster.",
      },
      {
        name: "nuhil/bangladesh-geocode",
        url: "https://github.com/nuhil/bangladesh-geocode",
        accessedAt: "2026-12-20",
        license: "MIT",
        role: "Bangla-name provenance identified by the primary source repository.",
      },
    ],
    verificationStatus: "verified",
  },
  divisions: divisions.sort(compareByCode).map((division) => ({
    ...buildUnit(division),
    districts: districts
      .filter((district) => district.parent_pcode === division.pcode)
      .sort(compareByCode)
      .map((district) => ({
        ...buildUnit(district),
        upazilas: upazilas
          .filter((upazila) => upazila.parent_pcode === district.pcode)
          .sort(compareByCode)
          .map(buildUnit),
      })),
  })),
};

const generatedUnits = [];

for (const division of locations.divisions) {
  generatedUnits.push(division);

  for (const district of division.districts) {
    generatedUnits.push(district);
    generatedUnits.push(...district.upazilas);
  }
}

const generatedCounts = {
  divisions: locations.divisions.length,
  districts: locations.divisions.reduce(
    (count, division) => count + division.districts.length,
    0,
  ),
  upazilas: locations.divisions.reduce(
    (count, division) =>
      count +
      division.districts.reduce(
        (districtCount, district) =>
          districtCount + district.upazilas.length,
        0,
      ),
    0,
  ),
};

assert(
  JSON.stringify(generatedCounts) ===
    JSON.stringify(locations.metadata.counts),
  "Generated metadata counts do not match the nested JSON records.",
);

for (const field of ["id", "code"]) {
  const values = generatedUnits.map((unit) => unit[field]);
  assert(
    values.every(Boolean) && new Set(values).size === values.length,
    `Generated JSON contains an empty or duplicate ${field}.`,
  );
}

for (const unit of generatedUnits) {
  assert(
    unit.name.trim().length > 0 && unit.nameBn.trim().length > 0,
    `Generated unit ${unit.code} has an empty name.`,
  );
}

for (const division of locations.divisions) {
  for (const district of division.districts) {
    for (const upazila of district.upazilas) {
      assert(
        sourceByPcode.get(upazila.code)?.kind === "upazila",
        `Generated Upazila ${upazila.code} is not classified as an Upazila by the source.`,
      );
    }
  }
}

const output = `${JSON.stringify(locations, null, 2)}\n`;
writeFileSync(OUTPUT_PATH, output, "utf8");

console.log(
  `Validated ${rows.length} source rows and wrote ${divisions.length} divisions, ${districts.length} districts, and ${upazilas.length} upazilas to ${OUTPUT_PATH}.`,
);
