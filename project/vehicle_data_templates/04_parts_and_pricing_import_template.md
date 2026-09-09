# Parts and Pricing Import Template

| | |
|---|---|
| **Audience** | Parts managers, garage admins migrating data, implementation partners, supplier integration developers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [03_service_history_import_template.md](03_service_history_import_template.md) · [05_import_procedure_and_validation_rules.md](05_import_procedure_and_validation_rules.md) · `/c/DOCWRITR/endpoints/04-inventory-purchasing.md` · `../g/5-Partnership and Business Development/03_oem_insurance_and_supplier_partnerships.md` |

## Summary

This template loads the parts catalog, opening stock and price list into SALIS AUTO inventory (the `spare_parts` table and related inventory and supplier records). It has two files: the parts master with pricing and stock per branch, and a supplier link that records which suppliers carry each part at what cost. Part number is the natural key and is unique per garage. Prices are entered in SAR excluding VAT; the platform applies 15% VAT at invoicing.

## Parts master: field table

| Field | Type | Required | Example | Notes |
|---|---|---|---|---|
| `part_number` | text, max 64 | Yes | `90915-YZZD4` | Your internal SKU or the OE number; unique per garage; uppercase, hyphens allowed |
| `oe_number` | text | No | `90915-YZZD4` | OEM part number when `part_number` is an internal SKU; enables OE-to-aftermarket cross-reference |
| `barcode` | text | No | `4901234567890` | EAN/UPC for the barcode scanner |
| `name` | text, max 200 | Yes | `Oil filter` | English name |
| `name_ar` | text, max 200 | No | `فلتر زيت` | Arabic name for bilingual invoices and the customer portal |
| `category` | text | Yes | `Filters` | Should match the parts category catalog; unmatched values create a pending category |
| `subcategory` | text | No | `Oil filters` | |
| `brand` | text | No | `Toyota Genuine` | Manufacturer or brand |
| `fits_make` | text | No | `Toyota` | Primary make fitment; semicolon-separated for several |
| `fits_models` | text | No | `Camry;Corolla;RAV4` | Semicolon-separated |
| `fits_years` | text | No | `2012-2024` | Range or semicolon list |
| `unit_of_measure` | enum | Yes | `each` | `each`, `litre`, `kg`, `metre`, `set`, `pair` |
| `cost_price_sar` | decimal(10,2) | Yes | `22.00` | Last purchase cost excluding VAT |
| `selling_price_sar` | decimal(10,2) | Yes | `35.00` | List price excluding VAT |
| `min_selling_price_sar` | decimal(10,2) | No | `28.00` | Floor for discounting; enforced by RBAC approval ceilings |
| `vat_rate` | decimal | No | `0.15` | Defaults to `0.15`; `0` only for exempt or zero-rated items |
| `is_taxable` | boolean | No | `true` | Defaults to `true` |
| `branch_code` | text | Yes | `RUH-01` | Stock location; one row per part per branch for stock columns |
| `quantity_on_hand` | decimal | Yes | `14` | Opening stock at import date |
| `reorder_point` | decimal | No | `5` | Triggers automated reorder when on-hand falls below |
| `reorder_quantity` | decimal | No | `20` | Default purchase quantity |
| `bin_location` | text | No | `A-03-2` | Shelf or bin |
| `preferred_supplier_ref` | text | No | `SUP-0012` | Matches the supplier link file |
| `lead_time_days` | integer | No | `3` | From the preferred supplier |
| `is_serialised` | boolean | No | `false` | Serial-tracked items (batteries, ECUs) |
| `warranty_months` | integer | No | `12` | Part warranty offered to the customer |
| `is_active` | boolean | No | `true` | |

## Parts master: CSV header and example rows

```csv
part_number,oe_number,barcode,name,name_ar,category,subcategory,brand,fits_make,fits_models,fits_years,unit_of_measure,cost_price_sar,selling_price_sar,min_selling_price_sar,vat_rate,is_taxable,branch_code,quantity_on_hand,reorder_point,reorder_quantity,bin_location,preferred_supplier_ref,lead_time_days,is_serialised,warranty_months,is_active
90915-YZZD4,90915-YZZD4,4901234567890,Oil filter,فلتر زيت,Filters,Oil filters,Toyota Genuine,Toyota,Camry;Corolla;RAV4,2012-2024,each,22.00,35.00,28.00,0.15,true,RUH-01,14,5,20,A-03-2,SUP-0012,3,false,6,true
0W20-5L,,6281234567001,Engine oil 0W-20 5L,زيت محرك 0W-20 5 لتر,Lubricants,Engine oil,Petromin,,,,each,120.00,185.00,150.00,0.15,true,RUH-01,36,10,24,B-01-1,SUP-0007,2,false,0,true
04465-33471,04465-33471,,Front brake pad set,طقم فحمات فرامل أمامية,Brakes,Pads,Toyota Genuine,Toyota,Camry,2018-2024,set,210.00,320.00,270.00,0.15,true,JED-02,6,2,8,C-02-4,SUP-0012,4,false,12,true
```

## Supplier link: field table

| Field | Type | Required | Example | Notes |
|---|---|---|---|---|
| `supplier_ref` | text | Yes | `SUP-0012` | Legacy supplier ID; the supplier must exist or be created in the same run via the supplier columns below |
| `supplier_name` | text | Yes on first occurrence | `Al Jazirah Auto Parts` | |
| `supplier_vat_number` | text, 15 digits | No | `300123456700003` | For purchase invoices and ZATCA input VAT |
| `supplier_mobile` | text | No | `+966112223344` | E.164 |
| `part_number` | text | Yes | `90915-YZZD4` | Matches the parts master |
| `supplier_part_number` | text | No | `AJ-OF-1042` | Supplier's own code |
| `supplier_cost_sar` | decimal(10,2) | Yes | `21.50` | Excluding VAT |
| `currency` | text | No | `SAR` | Phase 1 supports SAR only |
| `min_order_quantity` | decimal | No | `10` | |
| `lead_time_days` | integer | No | `3` | |
| `is_preferred` | boolean | No | `true` | One preferred supplier per part |
| `valid_from_greg` | date | No | `2026-01-01` | Price validity |
| `valid_to_greg` | date | No | `2026-12-31` | |

## Supplier link: CSV header and example rows

```csv
supplier_ref,supplier_name,supplier_vat_number,supplier_mobile,part_number,supplier_part_number,supplier_cost_sar,currency,min_order_quantity,lead_time_days,is_preferred,valid_from_greg,valid_to_greg
SUP-0012,Al Jazirah Auto Parts,300123456700003,+966112223344,90915-YZZD4,AJ-OF-1042,21.50,SAR,10,3,true,2026-01-01,2026-12-31
SUP-0007,Petromin Distribution,300987654300003,+966126667788,0W20-5L,PM-0W20-5,118.00,SAR,6,2,true,2026-01-01,2026-12-31
SUP-0012,Al Jazirah Auto Parts,300123456700003,+966112223344,04465-33471,AJ-BP-3347,205.00,SAR,2,4,true,2026-01-01,2026-12-31
```

## Validation rules

1. **Part number** is required, uppercase, unique per garage; a repeated part number with a different `branch_code` is the same part with another stock location; a repeated part number with the same branch is rejected as `DUPLICATE_PART_BRANCH`.
2. **Prices** are SAR with two decimals excluding VAT, stored as integer halalas; `selling_price_sar` must be at least `min_selling_price_sar`, and both at least zero; `cost_price_sar` above `selling_price_sar` is flagged `NEGATIVE_MARGIN`, not rejected.
3. **VAT rate** must be `0.15` or `0`; any other value is rejected. Zero-rated rows require `is_taxable = false` `[confirm exempt categories]`.
4. **Quantities** are non-negative decimals; `reorder_point` must be below `reorder_quantity` plus on-hand to be meaningful, otherwise flagged.
5. **Currency** must be `SAR` in Phase 1; other values are rejected.
6. **Supplier VAT number** must be 15 digits starting and ending with 3 when present; supplier mobile must be E.164 `+966`.
7. **Preferred supplier**: at most one `is_preferred = true` per part; if several, the lowest `supplier_cost_sar` wins and the rest are flagged.
8. **Fitment** columns are free text but are matched to the makes and models catalogs for search; unmatched values are reported.
9. **Barcodes** must be 8, 12, 13 or 14 digits when present.
10. **Tenancy**: all rows are written under the importing user's `garageId`; branch codes must belong to that garage.

## Open items

- Confirm the parts category catalog values on the release branch.
- Confirm how serialised parts receive their serial numbers on import (separate file or post-import scan).
- Confirm whether supplier records can be created from this file or must pre-exist in the supplier portal.
