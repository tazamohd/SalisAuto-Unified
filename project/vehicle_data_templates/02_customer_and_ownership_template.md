# Customer and Ownership Import Template

| | |
|---|---|
| **Audience** | Garage admins migrating data, implementation partners, integration developers, customer success |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_vehicle_master_template.md](01_vehicle_master_template.md) · [05_import_procedure_and_validation_rules.md](05_import_procedure_and_validation_rules.md) · `/c/DOCWRITR/manual/02-customers-vehicles.md` |

## Summary

This template defines two CSV layouts: the customer master (individuals and companies, mapped to the `customers` table and `POST /api/customers`) and the ownership link that records which customer owns or has owned which vehicle, with start and end dates. Customers must be loaded before vehicles because every vehicle row references a customer. Personal data in these files is subject to PDPL; use the handling rules in the import procedure.

## Customer master: field table

| Field | Type | Required | Example | Notes |
|---|---|---|---|---|
| `external_ref` | text, max 64 | No | `CUST-000045` | Legacy customer ID; used by the vehicle and ownership templates and for idempotent re-runs |
| `customer_type` | enum | Yes | `individual` | `individual`, `company`, `fleet`, `government` |
| `full_name` | text, max 120 | Yes | `Mohammed Al-Otaibi` | Individual's name or company legal name, in the script the customer uses on documents |
| `full_name_ar` | text, max 120 | No | `محمد العتيبي` | Arabic name if `full_name` is Latin, or vice versa |
| `mobile` | text | Yes | `+966501234567` | E.164: `+966` followed by 9 digits starting with 5; used for OTP, WhatsApp and SMS; unique per garage |
| `mobile_secondary` | text | No | `+966559876543` | Same format |
| `email` | text | No | `m.otaibi@example.com` | Lowercased on import; unique per garage when present |
| `national_id` | text, 10 digits | No | `1012345678` | Saudi national ID (starts with 1) or Iqama (starts with 2); required for insurance-claim and gate-pass workflows `[to confirm]` |
| `nationality` | text | No | `Saudi` | Should match the nationalities catalog (`GET /api/catalogs/nationalities`) |
| `date_of_birth_greg` | date | No | `1988-04-12` | ISO Gregorian |
| `date_of_birth_hijri` | text | No | `1408-08-25` | Umm al-Qura; converted if Gregorian missing |
| `company_cr_number` | text, 10 digits | Company types | `1010123456` | Commercial Registration from MoCI / Wathq |
| `vat_number` | text, 15 digits | Company types with VAT | `310123456700003` | Required for B2B (standard) ZATCA tax invoices; starts and ends with 3 |
| `address_line` | text, max 200 | No | `King Fahd Rd, Al Olaya` | Saudi National Address short form accepted |
| `city` | text | No | `Riyadh` | |
| `district` | text | No | `Al Olaya` | |
| `postal_code` | text, 5 digits | No | `12211` | |
| `building_number` | text, 4 digits | No | `7391` | National Address building number |
| `additional_number` | text, 4 digits | No | `2456` | National Address additional number |
| `preferred_language` | enum | No | `ar` | `ar` or `en`; defaults to `ar` |
| `preferred_channel` | enum | No | `whatsapp` | `whatsapp`, `sms`, `email`, `portal`; defaults to `whatsapp` |
| `marketing_consent` | boolean | No | `true` | PDPL consent for marketing messages; defaults to `false` |
| `loyalty_tier` | enum | No | `silver` | `bronze`, `silver`, `gold`, `platinum`; defaults to `bronze` on first invoice |
| `loyalty_points` | integer | No | `1250` | Opening balance carried from the legacy system |
| `tags` | text | No | `vip;fleet` | Semicolon-separated |
| `notes` | text, max 1000 | No | `Prefers morning appointments` | No line breaks |
| `is_active` | boolean | No | `true` | Defaults to `true` |

## Customer master: CSV header and example rows

```csv
external_ref,customer_type,full_name,full_name_ar,mobile,mobile_secondary,email,national_id,nationality,date_of_birth_greg,date_of_birth_hijri,company_cr_number,vat_number,address_line,city,district,postal_code,building_number,additional_number,preferred_language,preferred_channel,marketing_consent,loyalty_tier,loyalty_points,tags,notes,is_active
CUST-000045,individual,Mohammed Al-Otaibi,محمد العتيبي,+966501234567,,m.otaibi@example.com,1012345678,Saudi,1988-04-12,1408-08-25,,,King Fahd Rd,Riyadh,Al Olaya,12211,7391,2456,ar,whatsapp,true,silver,1250,vip,Prefers morning appointments,true
CUST-000046,individual,Sara Al-Harbi,سارة الحربي,+966559876543,,,1098765432,Saudi,,1412-01-03,,,Prince Sultan Rd,Jeddah,Al Rawdah,23432,4410,7788,ar,sms,false,bronze,0,,,true
CUST-000090,company,Al Riyadh Logistics Co,شركة الرياض للخدمات اللوجستية,+966112345678,+966505556677,fleet@alriyadhlogistics.example,,Saudi,,,1010123456,310123456700003,Exit 18 Industrial Area,Riyadh,Al Sulay,14273,3120,6655,en,email,true,gold,8200,fleet;b2b,Consolidated monthly billing,true
```

## Ownership link: field table

| Field | Type | Required | Example | Notes |
|---|---|---|---|---|
| `vehicle_ref` | text | Yes | `VEH-000123` | `external_ref` from the vehicle template or an existing vehicle ID |
| `customer_ref` | text | Yes | `CUST-000045` | Owner |
| `relationship` | enum | Yes | `owner` | `owner`, `driver`, `fleet_manager`, `previous_owner` |
| `start_date_greg` | date | Yes | `2019-06-01` | When the relationship began |
| `end_date_greg` | date | No | | Empty for the current owner; set for `previous_owner` |
| `is_primary_contact` | boolean | No | `true` | Who receives status updates for this vehicle |
| `transfer_reference` | text | No | `ABSHER-TR-778812` | Ownership-transfer reference from Absher or the dealer, if available |

## Ownership link: CSV header and example rows

```csv
vehicle_ref,customer_ref,relationship,start_date_greg,end_date_greg,is_primary_contact,transfer_reference
VEH-000123,CUST-000045,owner,2019-06-01,,true,
VEH-000124,CUST-000046,owner,2021-02-14,,true,ABSHER-TR-778812
VEH-000125,CUST-000090,owner,2021-09-01,,false,
```

## Validation rules

1. **Mobile** must match `^\+9665[0-9]{8}$`; local formats (`05xxxxxxxx`, `9665xxxxxxxx`) are normalised on import and reported. Duplicates within the garage update the existing customer when `external_ref` matches, otherwise the row is rejected with `MOBILE_DUPLICATE`.
2. **National ID / Iqama** must be 10 digits starting with 1 or 2; it is stored encrypted and masked in the UI.
3. **Company rows** require `company_cr_number`; `vat_number` is required if the customer will receive standard (B2B) tax invoices, and must be 15 digits starting and ending with 3.
4. **Email**, when present, must be a valid address and is lowercased.
5. **Dates** follow the same Gregorian and Hijri rules as the vehicle template.
6. **Consent**: `marketing_consent` defaults to `false`; import cannot set it to `true` without a consent date recorded in the source system `[confirm consent evidence field]`.
7. **Ownership**: exactly one `owner` with an empty `end_date_greg` per vehicle; overlapping owner periods are rejected; `previous_owner` rows must have an end date.
8. **Loyalty**: points must be a non-negative integer; the tier is recalculated by the loyalty engine after import unless the garage chooses to keep the imported tier.
9. **Encoding**: UTF-8; Arabic names go in `full_name_ar` when `full_name` is Latin.
10. **Tenancy**: all rows are written under the importing user's `garageId`.

## Open items

- Confirm whether national ID is a stored column on `customers` or captured only in the insurance and gate-pass flows.
- Confirm the National Address field set on the release branch.
- Confirm the consent-evidence field name for PDPL records.
