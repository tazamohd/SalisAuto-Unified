# Vehicle Master Import Template

| | |
|---|---|
| **Audience** | Garage admins migrating data, implementation partners, integration developers, customer success |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_customer_and_ownership_template.md](02_customer_and_ownership_template.md) · [03_service_history_import_template.md](03_service_history_import_template.md) · [05_import_procedure_and_validation_rules.md](05_import_procedure_and_validation_rules.md) · `../g/2-Technical Documentation_/02_database_and_api_reference_guide.md` |

## Summary

This template defines the CSV layout for loading vehicle master records into SALIS AUTO. It maps to the `vehicles` table and the fields exposed by the Add Vehicle dialog and the vehicles API (`POST /api/vehicles`). The vehicle must belong to a customer that already exists or is loaded in the same run from the customer template. VIN and plate are the natural keys; both are unique within a garage.

## Field table

| Field | Type | Required | Example | Notes |
|---|---|---|---|---|
| `external_ref` | text, max 64 | No | `VEH-000123` | Your legacy system's vehicle ID; kept for reconciliation and idempotent re-runs |
| `customer_ref` | text | Yes | `CUST-000045` | Must match `external_ref` in the customer template or an existing customer's ID |
| `branch_code` | text | No | `RUH-01` | Branch within the garage; defaults to the importing user's branch |
| `vin` | text, exactly 17 | Yes | `JTDBR32E720123456` | Uppercase A to Z and 0 to 9, never I, O or Q; unique per garage; the app's VIN decode fills make, model and year when the VIN is valid |
| `plate_latin` | text, max 10 | Yes (one of plate fields) | `ABC 1234` | Latin transliteration of the Saudi plate: three letters and one to four digits, space allowed; stored uppercase |
| `plate_arabic` | text, max 10 | No | `أ ب ج 1234` | Arabic script form of the same plate; the system keeps both and renders plates left-to-right even in RTL mode |
| `plate_type` | enum | No | `private` | `private`, `commercial`, `taxi`, `diplomatic`, `temporary`, `export`; defaults to `private` |
| `make` | text | Yes | `Toyota` | Should match the makes catalog (`GET /api/catalogs/vehicle-makes`); unmatched values are accepted and flagged |
| `model` | text | Yes | `Camry` | Should match the models catalog for the make |
| `year` | integer | Yes | `2019` | Gregorian model year, 1980 to current year plus 1 |
| `trim` | text | No | `GLE 2.5` | Free text |
| `color` | text | No | `White` | Should match the colors catalog |
| `engine_type` | text | No | `Petrol 2.5L` | Should match the engine-types catalog; `EV`, `Hybrid`, `Diesel` accepted |
| `transmission` | text | No | `Automatic` | Should match the transmission-types catalog |
| `mileage_km` | integer | Yes | `84500` | Current odometer in kilometres, 0 to 2,000,000 |
| `registration_expiry_greg` | date | No | `2027-03-15` | Gregorian ISO date `YYYY-MM-DD` of the Istimara (registration) expiry |
| `registration_expiry_hijri` | text | No | `1448-09-26` | Hijri date `YYYY-MM-DD` in the Umm al-Qura calendar; if both given, Gregorian wins and Hijri is recomputed |
| `insurance_provider` | text | No | `Tawuniya` | Free text or insurer code |
| `insurance_expiry_greg` | date | No | `2026-12-31` | Gregorian ISO date |
| `warranty_provider` | text | No | `Abdul Latif Jameel` | Warranty section of the vehicle detail |
| `warranty_type` | enum | No | `powertrain` | `powertrain`, `bumper_to_bumper`, `extended`, `none` |
| `warranty_end_date` | date | No | `2027-06-30` | Gregorian ISO date |
| `warranty_mileage_limit` | integer | No | `100000` | Kilometres |
| `fleet_account_ref` | text | No | `FLEET-0007` | Links the vehicle to a fleet account for corporate customers |
| `notes` | text, max 1000 | No | `Customer prefers WhatsApp updates` | Free text, no line breaks |
| `is_active` | boolean | No | `true` | `true` or `false`; defaults to `true` |

## CSV header and example rows

```csv
external_ref,customer_ref,branch_code,vin,plate_latin,plate_arabic,plate_type,make,model,year,trim,color,engine_type,transmission,mileage_km,registration_expiry_greg,registration_expiry_hijri,insurance_provider,insurance_expiry_greg,warranty_provider,warranty_type,warranty_end_date,warranty_mileage_limit,fleet_account_ref,notes,is_active
VEH-000123,CUST-000045,RUH-01,JTDBR32E720123456,ABC 1234,أ ب ج 1234,private,Toyota,Camry,2019,GLE 2.5,White,Petrol 2.5L,Automatic,84500,2027-03-15,1448-09-26,Tawuniya,2026-12-31,Abdul Latif Jameel,powertrain,2027-06-30,100000,,Customer prefers WhatsApp updates,true
VEH-000124,CUST-000046,RUH-01,KMHD84LF5JU456789,XYZ 987,س ص ع 987,private,Hyundai,Elantra,2018,,Silver,Petrol 2.0L,Automatic,121300,2026-11-02,1448-05-11,Walaa,2026-10-15,,none,,,,,true
VEH-000125,CUST-000090,JED-02,1FTFW1E58MFA12345,TRK 4521,ت ر ك 4521,commercial,Ford,F-150,2021,XLT,Blue,Petrol 3.5L,Automatic,45200,2027-01-20,1448-07-30,Tawuniya,2027-01-20,Ford Saudi,bumper_to_bumper,2026-08-31,60000,FLEET-0007,Fleet unit 12,true
```

## Validation rules

1. **VIN** must be exactly 17 characters, uppercase, with no I, O or Q; the check digit is not enforced on import but the VIN decode result is logged. Duplicate VINs within the garage are rejected unless `external_ref` matches an existing record, in which case the row updates it.
2. **Plate** requires at least `plate_latin`; the Latin form must match three letters plus one to four digits. If `plate_arabic` is supplied it must transliterate to the same Latin plate. Plates are unique per garage.
3. **Make, model, year** are required; catalog mismatches are accepted and listed in the import report for later cleanup.
4. **Year** must be between 1980 and the current year plus one.
5. **Mileage** must be a non-negative integer; a value lower than the vehicle's latest service-history mileage is flagged, not rejected.
6. **Dates**: Gregorian columns must be ISO `YYYY-MM-DD`; Hijri columns must be `YYYY-MM-DD` in Umm al-Qura and are converted on import. Expiry dates in the past are accepted and flagged.
7. **Customer link**: `customer_ref` must resolve; rows with an unknown customer are rejected with the reason `CUSTOMER_NOT_FOUND`.
8. **Enums**: `plate_type` and `warranty_type` must use the listed values, lowercase.
9. **Encoding**: UTF-8 with BOM accepted; Arabic text must be in the Arabic script column only.
10. **Tenancy**: every row is written under the importing user's `garageId`; a `branch_code` outside that garage is rejected.

## Open items

- Confirm whether the live schema stores the Arabic plate in a separate column or derives it (the brief records a unique index on `vehicles(registration_number)`).
- Confirm the exact catalog values for engine and transmission types on the release branch.
- Confirm whether Istimara expiry is a stored field or held only in documents today.
