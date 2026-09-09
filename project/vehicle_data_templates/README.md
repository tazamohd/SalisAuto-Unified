# vehicle_data_templates — Index

This folder holds the CSV import templates and the migration procedure for loading a garage's existing data into SALIS AUTO: vehicles, customers and ownership, service history, and parts with pricing. Each template document gives a field table (name, type, required, example, notes with the Saudi conventions for plates, VIN, Hijri and Gregorian dates and +966 numbers), the CSV header with three synthetic example rows, and the validation rules the importer applies. Garage admins, implementation partners, customer success and integration developers use it during the data-migration week of an implementation. All example data is synthetic.

| File | What it covers |
|---|---|
| `01_vehicle_master_template.md` | Vehicle records: VIN, Latin and Arabic plate, make, model, year, mileage, registration and insurance expiry, warranty, fleet link |
| `02_customer_and_ownership_template.md` | Customer master (individuals, companies, fleets) with contact, ID, CR and VAT numbers, National Address, consent and loyalty; ownership link with relationship and dates |
| `03_service_history_import_template.md` | Historical service events with dates, mileage, amounts and payment status, plus parts lines per event; maintenance schedule and reminder creation |
| `04_parts_and_pricing_import_template.md` | Parts master with fitment, cost and selling prices, VAT, stock per branch and reorder settings; supplier link with supplier cost and validity |
| `05_import_procedure_and_validation_rules.md` | Import order, ten-step procedure, validation report format and reason codes, Saudi format conventions, cross-template rules, data protection, roles, rollback |

Import order: customers → vehicles → ownership → parts and suppliers → service history.

See also:

- `../g/2-Technical Documentation_/02_database_and_api_reference_guide.md` — tables and endpoints behind the templates
- `/c/DOCWRITR/manual/02-customers-vehicles.md` — the screens where imported records appear
- `/c/DOCWRITR/endpoints/02-customers-vehicles.md` and `04-inventory-purchasing.md` — API catalog
- `../g/3-User and Training Guides_/02_role_based_training_tracks.md` — Admin track module on backup, export and import
- `../zip/02_bundle_catalog.md` — the templates ship in the Integration Suite and customer migration bundles
