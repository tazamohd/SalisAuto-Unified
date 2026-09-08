# Service History Import Template

| | |
|---|---|
| **Audience** | Garage admins migrating data, implementation partners, integration developers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_vehicle_master_template.md](01_vehicle_master_template.md) · [04_parts_and_pricing_import_template.md](04_parts_and_pricing_import_template.md) · [05_import_procedure_and_validation_rules.md](05_import_procedure_and_validation_rules.md) |

## Summary

This template loads historical service events for vehicles that already exist in SALIS AUTO, so that the vehicle detail's Service History tab, maintenance schedules and reminders start with the customer's real record. Each row is one service event on one vehicle; parts used in the event go in a second, line-level file. Imported history is flagged `imported` and is not re-invoiced. Historical events are not ZATCA-cleared and do not create ledger entries; they exist for operational history only. Events can optionally be hashed into the blockchain service history after import.

## Service events: field table

| Field | Type | Required | Example | Notes |
|---|---|---|---|---|
| `external_ref` | text, max 64 | Yes | `SVC-2024-00311` | Legacy job or invoice number; unique per garage; used for idempotent re-runs |
| `vehicle_ref` | text | Yes | `VEH-000123` | `external_ref` from the vehicle template or an existing vehicle ID |
| `customer_ref` | text | No | `CUST-000045` | Defaults to the vehicle's current owner |
| `branch_code` | text | No | `RUH-01` | Where the work was done |
| `service_date_greg` | date | Yes | `2024-11-03` | ISO Gregorian |
| `service_date_hijri` | text | No | `1446-05-01` | Umm al-Qura; converted if Gregorian missing |
| `mileage_km` | integer | Yes | `78200` | Odometer at service time |
| `service_type` | enum | Yes | `periodic_maintenance` | `periodic_maintenance`, `oil_change`, `tire_service`, `brake_service`, `general_inspection`, `diagnostic`, `repair`, `body_paint`, `ac_service`, `battery`, `other` |
| `description` | text, max 500 | Yes | `40,000 km service: oil, filters, brake check` | Free text, no line breaks |
| `description_ar` | text, max 500 | No | `صيانة 40 ألف كم` | Arabic description for the customer portal |
| `technician_name` | text | No | `Khalid` | Free text; matched to staff by name if possible |
| `labour_hours` | decimal | No | `2.5` | Hours |
| `labour_amount_sar` | decimal(10,2) | No | `250.00` | Excluding VAT |
| `parts_amount_sar` | decimal(10,2) | No | `420.00` | Excluding VAT; should equal the sum of part lines if provided |
| `vat_amount_sar` | decimal(10,2) | No | `100.50` | 15% of taxable amount |
| `total_amount_sar` | decimal(10,2) | No | `770.50` | Including VAT |
| `payment_status` | enum | No | `paid` | `paid`, `unpaid`, `partial`, `warranty`, `insurance`; defaults to `paid` for history |
| `legacy_invoice_number` | text | No | `INV-24-0987` | For reconciliation only; not a ZATCA invoice |
| `insurance_claim_ref` | text | No | `CLM-556677` | If the event was an insurance repair |
| `warranty_claim` | boolean | No | `false` | |
| `next_service_due_km` | integer | No | `88200` | Creates a maintenance schedule entry |
| `next_service_due_date_greg` | date | No | `2025-05-03` | Creates a maintenance schedule entry |
| `notes` | text, max 1000 | No | `Customer declined wiper replacement` | |

## Service events: CSV header and example rows

```csv
external_ref,vehicle_ref,customer_ref,branch_code,service_date_greg,service_date_hijri,mileage_km,service_type,description,description_ar,technician_name,labour_hours,labour_amount_sar,parts_amount_sar,vat_amount_sar,total_amount_sar,payment_status,legacy_invoice_number,insurance_claim_ref,warranty_claim,next_service_due_km,next_service_due_date_greg,notes
SVC-2024-00311,VEH-000123,CUST-000045,RUH-01,2024-11-03,1446-05-01,78200,periodic_maintenance,"40,000 km service: oil, filters, brake check",صيانة 40 ألف كم,Khalid,2.5,250.00,420.00,100.50,770.50,paid,INV-24-0987,,false,88200,2025-05-03,Customer declined wiper replacement
SVC-2025-00042,VEH-000124,CUST-000046,RUH-01,2025-02-18,1446-08-19,115900,brake_service,Front brake pads and rotors replaced,تغيير فحمات وهوبات الفرامل الأمامية,Yousef,1.5,150.00,610.00,114.00,874.00,paid,INV-25-0042,,false,,,
SVC-2025-00150,VEH-000125,CUST-000090,JED-02,2025-06-09,1446-12-13,41000,repair,Rear bumper repair after minor collision,إصلاح الصدام الخلفي,Ahmed,6.0,600.00,1450.00,307.50,2357.50,insurance,INV-25-0150,CLM-556677,false,,,Insurer approved 2025-06-05
```

## Service parts lines: field table

| Field | Type | Required | Example | Notes |
|---|---|---|---|---|
| `service_ref` | text | Yes | `SVC-2024-00311` | Matches `external_ref` of the service event |
| `line_no` | integer | Yes | `1` | Unique within the service |
| `part_number` | text | No | `90915-YZZD4` | Matches `part_number` in the parts template when the part exists in inventory |
| `part_name` | text | Yes | `Oil filter` | Free text if the part is not in inventory |
| `quantity` | decimal | Yes | `1` | |
| `unit_price_sar` | decimal(10,2) | No | `35.00` | Excluding VAT |
| `line_total_sar` | decimal(10,2) | No | `35.00` | Excluding VAT |
| `is_warranty` | boolean | No | `false` | |

## Service parts lines: CSV header and example rows

```csv
service_ref,line_no,part_number,part_name,quantity,unit_price_sar,line_total_sar,is_warranty
SVC-2024-00311,1,90915-YZZD4,Oil filter,1,35.00,35.00,false
SVC-2024-00311,2,0W20-5L,Engine oil 0W-20 5L,1,185.00,185.00,false
SVC-2025-00042,1,04465-33471,Front brake pad set,1,320.00,320.00,false
```

## Validation rules

1. **Vehicle** must exist; rows with an unknown `vehicle_ref` are rejected with `VEHICLE_NOT_FOUND`.
2. **Service date** must not be in the future and must not be earlier than the vehicle's model year minus one.
3. **Mileage** must be a non-negative integer; a mileage lower than an earlier event's mileage is flagged `MILEAGE_REGRESSION`, not rejected, because odometer replacements happen.
4. **Amounts** are SAR with two decimals; the importer stores them as integer halalas. If `total_amount_sar` is supplied it must equal labour plus parts plus VAT within one halala; otherwise the row is flagged. VAT is checked at 15% of labour plus parts unless the event is marked `warranty` or `insurance`.
5. **Parts lines** must reference an existing service event in the same run or in the system; `line_total_sar` must equal quantity times unit price within one halala.
6. **Enums** use the listed lowercase values.
7. **Next-service fields** create a maintenance schedule and, if the garage's reminder rules are on, a service reminder; a due date in the past is accepted and immediately flagged as overdue.
8. **Imported events** are marked `source = imported` and are read-only in the UI except for notes; they never generate invoices, ZATCA submissions or journal entries.
9. **Blockchain**: after a successful import the garage may run "hash imported history" to write SHA-256 blocks for each event; this is optional and irreversible.
10. **Tenancy**: all rows land under the importing user's `garageId`.

## Open items

- Confirm the exact `service_type` enum on the release branch.
- Confirm whether imported history should be eligible for blockchain hashing by default.
- Confirm how technician names are matched to staff records (exact name vs staff code).
