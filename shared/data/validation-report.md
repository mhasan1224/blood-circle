# Bangladesh Administrative Locations — Validation Report

**Prepared:** 2026-12-20
**Dataset:** [bangladesh-locations.json](./bangladesh-locations.json)
**Verification status:** `verified`

## Input and parsing

The workspace and session attachment folder did not contain `units.csv`, the previous reference JSON, or `BBS_Geocode_list_upz.xlsx`. The primary input was fetched from the supplied repository URL at immutable revision [`d9a888238540f62a0c179b844a309f8825fe18cb`](https://github.com/oritromax/bangladesh-map/commit/d9a888238540f62a0c179b844a309f8825fe18cb).

| Check | Result |
| --- | --- |
| File | `data/gazetteer/units.csv` |
| Revision commit date | 2026-11-25T11:03:01Z (repository commit date, not official source publication date) |
| SHA-256 | `E7C790071F0F8ADA7A8FA9D9773680C96111AF5C3E0B0F524BF26992DC703CEA` |
| Encoding | UTF-8, no BOM |
| Delimiter | Comma |
| Header fields | 14 |
| Data rows (excluding header) | 5,739 |
| CSV runtime values | Strings; `level`, `area_sqkm`, `lon`, and `lat` parse as numeric values |

Headers, in source order: `pcode`, `level`, `kind`, `name_en`, `name_bn`, `parent_pcode`, `ancestry`, `area_sqkm`, `lon`, `lat`, `boundary`, `source`, `valid_on`, `parent_pcode_2015`.

## Source administrative-unit counts

| Source level | `kind` | Actual records |
| --- | --- | ---: |
| 1 | division | 8 |
| 2 | district | 64 |
| 3 | upazila | 495 |
| 3 | city_corporation | 12 |
| 4 | paurashava | 309 |
| 4 | union | 4,566 |
| 4 | ward | 285 |
| | **Total source records** | **5,739** |

The output includes only levels 1–3 with the exact kinds `division`, `district`, and `upazila`. City Corporations are not Upazilas. No Thana-kind rows exist in this CSV, and no Upazila-classified English name contains “Thana” or “City Corporation.”

## Expected versus actual hierarchy

| Administrative unit | Expected | Actual | Result |
| --- | ---: | ---: | --- |
| Divisions | 8 | 8 | Match |
| Districts | 64 | 64 | Match |
| Actual Upazilas | 495 | 495 | Match |

Division distribution:

| Division | Districts | Upazilas |
| --- | ---: | ---: |
| Barishal | 6 | 42 |
| Chattogram | 11 | 104 |
| Dhaka | 13 | 89 |
| Khulna | 10 | 59 |
| Mymensingh | 4 | 35 |
| Rajshahi | 8 | 67 |
| Rangpur | 8 | 58 |
| Sylhet | 4 | 41 |
| **Total** | **64** | **495** |

The division names match the requested eight-name roster exactly.

## Field completeness and identifiers

- The selected 567 hierarchy rows have non-empty source English names, Bangla names, P-codes, source labels, and valid dates.
- The only empty `parent_pcode` and `ancestry` values among levels 1–3 are the 8 root divisions, where no parent is expected.
- `parent_pcode_2015` is empty for all 579 COD-AB v03 rows; it is not required for this hierarchy.
- In the complete CSV, `name_bn` is empty on 768 level-4 rows. Those rows are not included. No other CSV field has empty values, except the expected root-parent fields and `parent_pcode_2015` values above.
- All 5,739 source P-codes are unique. There are no duplicate geocodes/IDs.
- Source P-code lengths for the selected hierarchy are 4 characters at division level, 6 at district level, and 10 at Upazila level. Values are preserved verbatim.

## Duplicate-name review

- No duplicate English name occurs under the same parent in the selected hierarchy.
- Ten English Upazila names repeat across different districts, representing 12 extra rows: **Companiganj, Daulatpur, Durgapur, Kachua, Kaliganj, Kawkhali, Lohagara, Pirganj, Shibganj, and Sreepur**. Their P-codes and district parents are distinct; these are not duplicate records.
- Eleven Bangla Upazila names also repeat across different parents (12 extra rows); no same-parent duplicate was found.
- The full level-4 source has 37 repeated same-parent English-name keys across different P-codes, including split ward/union labels. Level 4 is not included in this dataset.

## Parent and ancestry checks

- Missing or invalid direct parent references across the source: **0**.
- Division → District → Upazila source ancestry mismatches: **0**.
- Every selected District references a source Division; every selected Upazila references a source District and Division.
- No record was moved, renamed, or assigned to a parent by inference.

## Independent source verification

### Current OCHA/HDX export

The [OCHA/HDX COD-AB dataset](https://data.humdata.org/dataset/cod-ab-bgd) identifies BBS as the data source. Its current `bgd_admin_boundaries.xlsx` resource is [`a71eb301-7447-41d0-8f08-202d83e6432e`](https://data.humdata.org/dataset/401d3fae-4262-48c9-891f-461fd776d49b/resource/a71eb301-7447-41d0-8f08-202d83e6432e/download/bgd_admin_boundaries.xlsx), modified **2026-12-18** and downloaded on **2026-12-20**. Its SHA-256 is `413AAF4D513F88E52C6F4CC377CA8F467318E84065CFC32435A05A731082EC2E`.

The current workbook contains 8 admin-1, 64 admin-2, and 507 admin-3 records. All **507** source level-3 records (495 source-classified Upazilas and 12 source-classified City Corporations) matched the current workbook by BBS source P-code, English name, parent district P-code/name, and division P-code/name: **0 code-set, name, or parent mismatches**. The workbook's `adm3_type` values are blank; therefore the source CSV's explicit `kind` values and OCHA metadata were used to distinguish Upazilas from City Corporations.

OCHA metadata describes the official count as 495 Upazilas and 12 City Corporations. It separately warns that a broader ADM3 scope includes metropolitan Thanas. The 507-record COD export and the broader 600-feature caveat are different scopes; this dataset uses the former and never treats all level-3 records as Upazilas.

### BBS, National Portal, and NSDI

- The BBS [Geocode page](https://bbs.gov.bd/pages/static-pages/6922ded1933eb65569e1d95d) identifies district geocode references and states a page update date of **2019-02-12**. The BBS [Codes and Classifications page](https://bbs.gov.bd/pages/static-pages/6922dce2933eb65569e128ee) states **2016-08-30** as its update date and lists division code prefixes.
- The [Bangladesh National Portal district list](https://bangladesh.gov.bd/views/district-list/District-List/) was consulted for the division/district roster; it does not state a publication or review date.
- The inspected [NSDI administrative-boundary service](https://server.nsdi.gov.bd/iserver/services/data-BD_COMMUNICATION_BASEMAP/rest/data/datasources/Administrative_Boundary/datasets/BANGLADESH/fields.json) exposes a single country-level region with no district/Upazila P-codes. It cannot provide an independent record-level check for this dataset.

## Discrepancies and disposition

1. **COD-AB version label:** The pinned CSV's row-level source and its repository README identify **COD-AB v03**. The current HDX package notes call the dataset “version 01,” although its date range and current XLSX records align with the data used here. This metadata-version inconsistency remains unresolved and is preserved in the README; it did not produce any record-level code, name, or parent mismatch.
2. **Different admin-3 scopes:** OCHA describes a broader 600-feature admin-3 context including metropolitan Thanas, and separately identifies the COD set as 495 Upazilas plus 12 City Corporations. The source CSV and current COD XLSX contain those 507 COD records. The dataset includes only the 495 rows whose primary-source `kind` is `upazila`.
3. **Historical English spelling:** The older BBS Geocode index uses “Barisal” in a division heading, while the pinned source and current OCHA export use “Barishal.” The dataset retains “Barishal”; this is an explicit version/spelling difference, not a parent/code ambiguity.
4. **Unavailable optional files:** The prior reference JSON and original `BBS_Geocode_list_upz.xlsx` were not present in the workspace or session files. The latest OCHA XLSX export was used for record-level comparison instead.

## Final decision

All **495 actual Upazila records** are present, explicitly classified as `upazila`, have non-empty bilingual names and source P-codes, have valid district/division parents, and match the current OCHA record export. The 12 City Corporations are separate and excluded. The dataset is therefore marked **`verified`** for the division/district/Upazila names, codes, and hierarchy. The version-label and historical spelling notes above remain documented.

The dataset is suitable as a shared reference for those three administrative levels. It does not validate level-4 boundaries, postcodes, user-entered addresses, or any location-dependent business rule.
