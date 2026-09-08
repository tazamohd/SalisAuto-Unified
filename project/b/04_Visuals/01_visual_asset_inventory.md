# Visual Asset Inventory

| | |
|---|---|
| **Audience** | Designers, technical writers, marketing, sales engineers, anyone looking for an existing image of the product |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_diagram_and_screenshot_standards.md`, `03_brand_visual_identity.md`, `../05_Architecture & Design/02_design_system.md` |

## Summary

Two folders under `PROJECT/` hold the project's image assets: `visuals/`, a large export of 3,540 PNG files plus a `Videos/` sub-folder, and `screens/`, a curated set of 210 screenshots named after product modules. This inventory was produced by listing both folders on 2026-09-05. It describes the asset families by filename pattern and count so that a reader can decide where to look before opening thousands of files, and it records the screenshot sets described in the design-system briefs that live elsewhere.

## Folder `visuals/` (3,541 entries)

| Family | Pattern | Count | Notes |
|---|---|---|---|
| Exported PNG images | `PNG_<number>.png` | about 2,274 unique numbers | The number is an opaque export identifier, not a screen number; files are not self-describing and must be opened to identify |
| Duplicate variants | `PNG_<number>_1.png` | 1,265 | A second export of the same identifier; no `_2` or higher suffixes exist |
| Named diagram | `System_Architecture_Diagram.png` | 1 | The only descriptively named image in the folder |
| Video sub-folder | `Videos/` | 1 folder, 3 files | See below |

File sizes range from a few hundred bytes to about 525 KB with a median under 1 KB, which indicates that a large share of the export consists of small assets (icons, glyphs, fragments) rather than full screenshots. Anyone mining this folder for screenshots should sort by size and inspect the largest files first.

### `visuals/Videos/`

| File | Description |
|---|---|
| `Walkthrough_Videos.mp4` | Product walkthrough recording |
| `Videos-20250308-...-Walkthrough_Videos.mp4` | The same walkthrough carried inside a nested export path dated 8 March 2025 |
| `Videos-20250308-...-Walkthrough_Videos_1.mp4` | A second copy of the nested export |

Three additional video assets live in `PROJECT/2/`: a promotional cut, an owner tour, and a customer-journey planning spreadsheet that accompanies a video.

## Folder `screens/` (210 files)

Every file is a PNG named in snake_case after the product module or portal page it shows. This is the folder to use for documentation, training, and sales material because the names map directly to sidebar routes.

| Family | Prefix or pattern | Count | Examples |
|---|---|---|---|
| Technician portal and mobile app | `technician_*` | 17 | `technician_portal_my_jobs`, `technician_app_clock`, `technician_portal_time_clock`, `technician_leaderboards` |
| Purchase agent portal | `purchase_*` | 11 | `purchase_agent_dashboard`, `purchase_agent_quotations`, `purchase_orders` |
| Parts and parts network | `parts_*` | 11 | `parts_network_dashboard`, `parts_network_quotations`, `parts_marketplace`, `parts_auto_reorder` |
| Customer mobile app and CX | `customer_*` | 9 | `customer_app_booking`, `customer_app_payments`, `customer_loyalty`, `customer_ltv_analysis` |
| VIP client portal | `client_portal_*` | 9 | `client_portal_dashboard`, `client_portal_live_tracking`, `client_portal_review_chat` |
| Vehicle management | `vehicle_*` | 6 | `vehicle_inspections`, `vehicle_health_monitoring`, `vehicle_storage` |
| Smart and AI features | `smart_*`, `ai_*`, `predictive_*`, `voice_*` | 14 | `smart_damage_assessment`, `ai_service_advisor`, `predictive_maintenance`, `voice_command_interface` |
| Customer portal (web) | `portal_*` | 5 | `portal_dashboard`, `portal_invoices`, `portal_communications` |
| Accounting suite | financial statement names | 19 | `general_ledger`, `journal_entries`, `trial_balance`, `income_statement`, `balance_sheet`, `cash_flow_statement`, `accounts_receivable`, `accounts_payable`, `cost_centers`, `budget_management`, `assets_management`, `liabilities_management`, `equity_management`, `capital_management`, `partners_current_account`, `retained_earnings`, `expenses_management`, `sales_management`, `loss_account` |
| Dashboards and BI | `dashboard_*`, `business_*`, `kpi_dashboard`, `reports`, `custom_reports`, `profit_analysis` | 9 | `dashboard_main`, `business_intelligence_dashboard`, `business_heatmaps` |
| Emerging technology | named modules | 12 | `digital_twin_viewer`, `drone_inspection`, `edge_computing`, `iot_dashboard`, `wearable_integration`, `interactive_3d_parts`, `sustainable_energy_monitoring`, `nextgen_technologies` |
| Operations core | named modules | about 25 | `job_cards`, `appointments`, `calendar`, `estimates`, `video_estimates`, `service_bay_dashboard`, `workshop_calendar`, `service_templates`, `tasks`, `task_management`, `kiosk_check_in`, `digital_vehicle_walkaround` |
| HR and team | named modules | 7 | `hr_management`, `payroll_management`, `timeclock_payroll`, `timesheet_management`, `staff_performance_review`, `training_lms`, `technician_management` |
| Compliance and safety | named modules | 6 | `compliance_management`, `environmental_compliance`, `safety_incidents`, `insurance_claims`, `iso_quality_management`, `equipment_calibration` |
| Marketing and growth | named modules | 8 | `marketing_hub`, `email_marketing_campaigns`, `social_media_integration`, `social_media_monitoring`, `google_my_business`, `referral_program`, `loyalty_program`, `customer_reviews_ratings` |
| System and settings | named modules | 9 | `system_settings`, `security_settings`, `role_management`, `data_backup`, `data_import_export`, `integrations`, `notifications`, `dashboard_widgets`, `user_profile` |
| Entry points | | 2 | `welcome_page`, `dashboard_home` |

The 210 screenshots cover roughly 90% of the 235 documented UI pages. Pages without a screenshot in this folder can be found in the larger design archive described below.

## Screenshot sets described in the design archive

The design-system brief records a separate archive that is not inside `PROJECT/`:

| Set | Count | Description |
|---|---|---|
| Production GUI screenshots, light theme | 210 | Filenames match screen numbers, for example `001-Dashboard.png` |
| Dark-mode design screenshots | 205 | Same numbering |
| Legacy pre-redesign screenshots | 105 | Flat 28-item sidebar era |
| Screen documentation READMEs | 345 | Covering 235 distinct screen numbers, plus a flat screen index and 16 thematic section documents |

The 210 light-theme production screenshots correspond in count to the `screens/` folder and are most likely the same set renamed from numbered to descriptive filenames `[to confirm]`.

## How to find an image

1. **Need a picture of a specific module?** Open `screens/` and look for the module's snake_case name.
2. **Need the architecture diagram?** `visuals/System_Architecture_Diagram.png`; a Mermaid version is described in `../05_Architecture & Design/01_solution_architecture.md`.
3. **Need a product video?** `visuals/Videos/Walkthrough_Videos.mp4` or the promotional and owner-tour videos in `PROJECT/2/`.
4. **Need the logo?** `PROJECT/2/Logo.png`; in the codebase the asset lives under the client assets folder.
5. **Need a numbered screen from the design archive?** Use the flat screen index in the design archive; the number maps to both light and dark screenshots.
6. **Mining `visuals/`?** Sort by file size descending and ignore `_1` duplicates.

## Housekeeping recommendations

- Deduplicate the 1,265 `_1` copies in `visuals/` after confirming they are byte-identical (the April 2026 cleanup review found that supposed duplicates elsewhere were not).
- Rename or catalogue the largest `PNG_<number>` files with descriptive names so they can be reused.
- Keep `screens/` as the canonical screenshot set and refresh it whenever a module's UI changes, following `02_diagram_and_screenshot_standards.md`.
- Store the three walkthrough videos once, under a descriptive name, and archive the nested-path copies.

## Open items

- Whether `screens/` is the renamed light-theme production set from the design archive `[to confirm]`.
- Whether `PNG_<number>_1.png` files are byte-identical to their originals `[to confirm]`.
- Location of the dark-mode and legacy screenshot sets on disk `[to confirm]`.
