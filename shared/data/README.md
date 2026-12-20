# Bangladesh Administrative Locations

## Purpose and status

[bangladesh-locations.json](./bangladesh-locations.json) is the canonical shared lookup dataset for Bangladesh divisions, districts, and actual Upazilas. The Next.js web application and Express API consume this single file; neither application maintains a copy of the location lists. The web application imports it from the repository root, and the API reads it relative to its validation module.

The dataset was prepared on **2026-12-20**. Its verified hierarchy contains **8 divisions, 64 districts, and 495 Upazilas**. It excludes City Corporations, metropolitan Thanas, Paurashavas, unions, and wards from the Upazila collection.

## Sources and attribution

### Primary input

The local workspace did not contain the stated attachment or either optional reference file. The primary CSV was therefore retrieved from the supplied project URL at the immutable GitHub revision [`d9a888238540f62a0c179b844a309f8825fe18cb`](https://github.com/oritromax/bangladesh-map/commit/d9a888238540f62a0c179b844a309f8825fe18cb):

- [units.csv at the pinned revision](https://github.com/oritromax/bangladesh-map/blob/d9a888238540f62a0c179b844a309f8825fe18cb/data/gazetteer/units.csv)
- [Raw units.csv](https://raw.githubusercontent.com/oritromax/bangladesh-map/d9a888238540f62a0c179b844a309f8825fe18cb/data/gazetteer/units.csv)
- Repository README and attribution: [oritromax/bangladesh-map](https://github.com/oritromax/bangladesh-map)
- Revision commit date: **2026-11-25**. This is the repository commit date, not the publication or review date of the underlying administrative source.
- SHA-256: `E7C790071F0F8ADA7A8FA9D9773680C96111AF5C3E0B0F524BF26992DC703CEA`
- The selected level 1–3 records carry `source=cod-ab-v03` and `valid_on=2023-05-21`.

The upstream repository describes division, district, and Upazila boundaries as BBS data published by OCHA on HDX, COD-AB v03. It attributes the Bangla names to [nuhil/bangladesh-geocode](https://github.com/nuhil/bangladesh-geocode). The source repository identifies BBS/OCHA geographic data as **CC BY-IGO 3.0** and the Bangla-name source as **MIT**. Reusers must preserve both attributions and check the linked source terms for their intended use:

- [CC BY-IGO 3.0](https://creativecommons.org/licenses/by/3.0/igo/)
- [nuhil/bangladesh-geocode](https://github.com/nuhil/bangladesh-geocode)

Suggested attribution: **“Administrative codes and hierarchy: Bangladesh Bureau of Statistics, via UN OCHA/HDX COD-AB; Bangla names attributed to nuhil/bangladesh-geocode; compiled from oritromax/bangladesh-map.”**

### Independent verification references

1. [UN OCHA / HDX Bangladesh Subnational Administrative Boundaries](https://data.humdata.org/dataset/cod-ab-bgd), sourced to BBS and licensed CC BY-IGO 3.0. Its dataset metadata describes an effective period of **2023-05-21 to 2025-06-01**, a review/last-edit date of **2025-06-01**, and boundaries based on BBS updates through **March 2025**. Its current XLSX resource was modified **2026-12-18**; that resource modification date is not a claim that the source boundaries were published or reviewed in 2026. The current workbook was downloaded and compared on **2026-12-20**. Its 507 level-3 rows matched the CSV by BBS source P-code, English name, district P-code/name, and division P-code/name with no mismatches.
2. [BBS Geocode index](https://bbs.gov.bd/pages/static-pages/6922ded1933eb65569e1d95d), which lists the official district geocode references; the page states it was last updated **2019-02-12**.
3. [BBS Codes and Classifications](https://bbs.gov.bd/pages/static-pages/6922dce2933eb65569e128ee); the page states it was last updated **2016-08-30** and lists the division geocode prefixes.
4. [Bangladesh National Portal district list](https://bangladesh.gov.bd/views/district-list/District-List/), consulted on **2026-12-20** for the division/district roster. The page does not state a publication or review date.

The [NSDI administrative-boundary service](https://server.nsdi.gov.bd/iserver/services/data-BD_COMMUNICATION_BASEMAP/rest/data/datasources/Administrative_Boundary/datasets/BANGLADESH/fields.json) was also inspected. The exposed `BANGLADESH` dataset is a single country-level region and has no district/Upazila P-codes, so it was not used to verify this hierarchy.

## Administrative hierarchy and fields

The hierarchy is nested as **Division → District → Upazila**. Every District has one Division parent, and every Upazila has one District parent.

Each unit contains:

| Field | Meaning |
| --- | --- |
| `id` | The exact source P-code, used as the stable record identifier. |
| `code` | The exact source BBS/OCHA P-code. The source CSV has one P-code field, so `id` and `code` intentionally have the same value. |
| `name` | Exact English `name_en` string from the pinned CSV. |
| `nameBn` | Exact Bangla `name_bn` string from the pinned CSV. |
| `districts` | Division children; present only on divisions. |
| `upazilas` | District children; present only on districts. |

Names and codes are copied as supplied. No transliteration, trimming, translation, or other normalization is applied. There are no separate normalized display-name fields because no source-value normalization was needed.

## Classification and verification

The builder selects units by both `level` and `kind`:

- `level=1, kind=division`
- `level=2, kind=district`
- `level=3, kind=upazila`

It does **not** treat all level-3 records as Upazilas. The pinned source separately labels 12 level-3 records as `city_corporation`; those are excluded. The source contains no `thana` kind. OCHA metadata distinguishes the official count of 495 Upazilas from metropolitan Thanas in a broader administrative-level-3 context; those Thanas are not added to this COD hierarchy.

The verification checks include source SHA-256 and row count, exact source classification, required bilingual names and P-codes, unique codes, all parent/ancestry links, exact count and division roster, and explicit exclusion of City Corporation/Thana records. Separately, all 507 level-3 records were matched against the current OCHA XLSX export; the source code, English name, district code/name, and division code/name matched with zero differences. The XLSX `adm3_type` cells were blank, so the Upazila-versus-City-Corporation classification comes from the primary CSV `kind` field and the OCHA metadata’s separate 495/12 counts.

See [validation-report.md](./validation-report.md) for the full input profile, counts, duplicates, checks, and discrepancies.

## Known limitations and source discrepancies

- The OCHA dataset API's current package notes call the dataset “version 01,” while the pinned CSV's row-level `source` values and upstream README identify COD-AB **v03**. The source data date and all current OCHA record comparisons match, but the version-label inconsistency remains documented rather than silently reconciled.
- The OCHA metadata describes both the 507-feature COD export (495 Upazilas plus 12 City Corporations) and a broader 600-feature ADM3 context that includes metropolitan Thanas. These are different scopes; only the 507-feature COD set is used here, and `kind` controls which 495 entries become Upazilas.
- Older BBS material uses historical English spellings such as “Barisal,” whereas the pinned COD-AB source and current OCHA export use “Barishal.” This dataset preserves the pinned/current OCHA spelling without rewriting the older BBS page.
- `BBS_Geocode_list_upz.xlsx` and `bangladesh-locations-2026-reference-v1.1.json` were not available locally. The current OCHA XLSX export was used for the row-by-row independent comparison instead.
- Level 4 in `units.csv` comes from the 2015 COD-AB source and includes unions, Paurashavas, and wards. The source repository warns that some level-4 data may be stale or imperfectly aligned. None of those rows are included in this dataset.
- This is a names/codes/hierarchy dataset, not a boundary geometry, postal-code, or address dataset. It does not establish a resident's exact address or eligibility to donate.

## Build and update procedure

The canonical data file is generated by [build-bangladesh-locations.mjs](./build-bangladesh-locations.mjs), which has no third-party dependencies and validates before writing:

```powershell
node shared/data/build-bangladesh-locations.mjs C:\path\to\units.csv
```

The script pins the approved source revision by SHA-256 and will stop if the input differs. To update the dataset:

1. Retrieve a new official/source release and record its immutable URL, revision, checksum, source dates, and license.
2. Re-audit the CSV schema and `kind` classifications; do not infer Upazilas from `level` alone.
3. Compare codes, names, and parents with current BBS/OCHA references and resolve or document discrepancies.
4. After review, update the source checksum, provenance metadata, and preparation date in the builder.
5. Run the builder, review the JSON diff and validation report, and update this documentation. Do not update the application consumers as part of a data-only change.
