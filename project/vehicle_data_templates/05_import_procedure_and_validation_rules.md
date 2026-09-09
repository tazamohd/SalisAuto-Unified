# Import Procedure and Validation Rules

| | |
|---|---|
| **Audience** | Garage admins, implementation partners, customer success, integration developers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_vehicle_master_template.md](01_vehicle_master_template.md) · [02_customer_and_ownership_template.md](02_customer_and_ownership_template.md) · [03_service_history_import_template.md](03_service_history_import_template.md) · [04_parts_and_pricing_import_template.md](04_parts_and_pricing_import_template.md) · `../g/3-User and Training Guides_/02_role_based_training_tracks.md` |

## Summary

This document is the end-to-end procedure for migrating a garage's data into SALIS AUTO using the four templates in this folder, plus the cross-template validation rules and the Saudi format conventions that apply to every file. It corresponds to the Data Backup, Export and Import module of the Admin training track and to the data-migration week of a standard four-to-six-week implementation. Run it in the sandbox garage first, then in production.

## Import order and dependencies

| Step | File | Depends on | Creates |
|---|---|---|---|
| 1 | Customer master | Nothing | Customers |
| 2 | Vehicle master | Customers | Vehicles, warranty records, fleet links |
| 3 | Ownership link | Customers, vehicles | Ownership history, primary contacts |
| 4 | Parts master, then supplier link | Branches exist | Parts, stock, suppliers, price lists |
| 5 | Service events, then service parts lines | Vehicles, optionally parts | Service history, maintenance schedules, reminders |

Never run a later step before its dependencies have imported cleanly.

## Procedure

1. **Prepare the tenant.** Confirm the garage, branches (`branch_code` values) and staff exist. Set the garage's default language, VAT number and TRN in Settings so imported records inherit them.
2. **Export from the legacy system** into one CSV per template. Keep the legacy IDs in the `external_ref` columns; they make re-runs safe and give an audit trail.
3. **Clean the files.** UTF-8 encoding (BOM accepted), comma separator, double quotes around fields containing commas or quotes, one header row using the exact column names, no blank lines, no formulas. Arabic text in the Arabic columns only.
4. **Dry run in the sandbox.** Open System → Data → Import, choose the template type, upload the file, and select Validate only. Read the validation report: every row is `OK`, `WARNING` or `REJECTED` with a reason code.
5. **Fix rejections at source.** Do not hand-edit the CSV for data problems; fix the legacy export or the mapping so the fix survives a re-run.
6. **Import in the sandbox.** Run with Import selected. Spot-check ten records per template against the legacy system: open the customer, the vehicle detail tabs, the service history, and a part's stock and price.
7. **Review warnings.** Warnings do not block import but must be triaged: mileage regressions, catalog mismatches, past expiry dates, negative margins.
8. **Sign off.** The garage owner or manager confirms the sandbox result in writing (or in the onboarding checklist).
9. **Import into production** in the same order, using the same files. Idempotency: rows whose `external_ref` already exists update the record instead of creating a duplicate.
10. **Post-import tasks.** Recalculate loyalty tiers if requested; enable reminder rules; optionally hash imported service history to the blockchain ledger; archive the import files and the validation reports in the tenant's document store; delete local copies containing personal data.

## Validation report

| Column | Meaning |
|---|---|
| `row` | Line number in the CSV (header is row 1) |
| `external_ref` | Key of the row |
| `status` | `OK`, `WARNING`, `REJECTED` |
| `code` | Reason code, for example `CUSTOMER_NOT_FOUND`, `VIN_INVALID`, `PLATE_DUPLICATE`, `MOBILE_INVALID`, `MOBILE_DUPLICATE`, `DATE_FORMAT`, `HIJRI_INVALID`, `ENUM_INVALID`, `VAT_RATE_INVALID`, `AMOUNT_MISMATCH`, `MILEAGE_REGRESSION`, `CATALOG_MISMATCH`, `NEGATIVE_MARGIN`, `DUPLICATE_PART_BRANCH`, `BRANCH_NOT_IN_GARAGE` |
| `field` | Column that triggered the code |
| `message` | Human-readable explanation in the user's language |

A file with any `REJECTED` row imports only the `OK` and `WARNING` rows unless "all or nothing" is selected; for production runs select all or nothing.

## Saudi format conventions (all templates)

| Item | Rule |
|---|---|
| Mobile numbers | E.164 `+9665XXXXXXXX`; the importer normalises `05XXXXXXXX` and `9665XXXXXXXX` and reports the change |
| Landlines | `+9661XXXXXXX` (Riyadh), `+9661 2` prefixes for Jeddah, and so on; stored E.164 |
| Licence plates | Latin form of three letters plus one to four digits is the key; Arabic form stored alongside; plates render left-to-right in RTL screens |
| VIN | Exactly 17 characters, uppercase, no I, O or Q; renders left-to-right in RTL |
| National ID / Iqama | 10 digits, starts with 1 (citizen) or 2 (resident); encrypted at rest, masked on screen |
| Commercial Registration | 10 digits (Wathq) |
| VAT number | 15 digits, starts and ends with 3 |
| Gregorian dates | ISO `YYYY-MM-DD` |
| Hijri dates | `YYYY-MM-DD` in the Umm al-Qura calendar, in the `_hijri` columns only; Gregorian takes precedence when both are given; the platform displays both where Hijri display is enabled |
| Currency | SAR only in Phase 1; two-decimal input, stored as integer halalas; VAT 15% |
| Text | UTF-8; Arabic in the `_ar` or Arabic-script columns; no line breaks inside fields |
| Booleans | `true` or `false`, lowercase |
| Enumerations | Lowercase snake_case values listed in each template |

## Cross-template rules

1. Every `customer_ref`, `vehicle_ref`, `service_ref`, `supplier_ref` and `part_number` reference must resolve within the run or in the existing tenant data.
2. `external_ref` values must be unique within their file; reuse across files is expected (a vehicle's ref appears in the ownership and service files).
3. Branch codes must belong to the importing garage; cross-garage imports are impossible by design because every row is written under the session's `garageId`.
4. Dates across templates must be consistent: a service event cannot predate the vehicle's ownership start for the referenced customer by more than one day (warning), and warranty end dates should not precede the vehicle year (warning).
5. Amounts in service history are historical and never reach the ledger or ZATCA; opening balances for accounts receivable are loaded through the accounting module, not these templates.

## Data protection

- Customer files contain personal data under PDPL. Transfer them only through the platform's import screen or an agreed encrypted channel; never by email or chat.
- Keep import files only as long as needed to complete and verify the import, then delete local copies; the platform keeps the archived originals in the tenant document store with access logged in the audit trail.
- Marketing consent cannot be created by import without evidence from the source system.
- National IDs and Iqama numbers are encrypted at rest and masked in the UI.

## Roles and permissions

| Action | Roles |
|---|---|
| Validate and import | ADMIN, PLATFORM_ADMIN; MANAGER for parts and service history if granted `[to confirm]` |
| View validation reports | ADMIN, MANAGER |
| Hash history to blockchain | ADMIN |
| Delete imported batch (rollback) | ADMIN, within the rollback window |

## Rollback

Each import run has a batch ID. Within the rollback window an admin can reverse the batch: records created by the batch are soft-deleted and records updated by the batch are restored from the pre-import snapshot. Rollback is not available once imported records have been used in new job cards or invoices; those must be corrected individually.

## Open items

- Confirm the rollback window length and whether rollback is available in the current release.
- Confirm the exact reason-code list emitted by the import module.
- Confirm whether MANAGER may import parts and service history without ADMIN.
