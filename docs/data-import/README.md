# Bulk data entry and migration into SALIS AUTO

**Last reviewed:** 2026-12-26

This is the single guide for putting data into SALIS **as a group instead of one record at a time**: what can be loaded in bulk, the template for each, the method, and how to move data out of another system (Excel, an older workshop system, Odoo, an accounting package) and into SALIS.

Every template here is **generated from the code** and **tested against the real importer**. See [How the templates are verified](#5-how-the-templates-are-verified).

---

## 1. The method: five steps, the same for every template

1. **Download the template.** Use the `.xlsx` in [`templates/`](templates/), or the **Download template** button on *Admin → Data Import / Export* (`/data-import-export`).
2. **Fill the `Data` sheet.** One row per record (for services, one row per labour fee or part). The `Columns` sheet explains each column in English and Arabic. The `Example` sheet shows filled rows. Every column in the `Data` sheet is already formatted as Text, so Excel keeps a phone's leading `+` and a code's leading zero.
3. **Save as CSV.** In Excel: *File → Save As → **CSV UTF-8 (Comma delimited) (\*.csv)***. Keep the header row exactly as it is. You can delete columns you don't use, but don't rename one.
4. **Check the file (dry run).** On *Data Import / Export*, pick the entity, choose the CSV, and press **Check file (dry run)**. Nothing is written. The screen lists every problem by line and column.
5. **Import.** Fix the file until the check is clean, then press **Import**. The import is **all-or-nothing**: if any row fails, nothing is written. Every imported record goes into the audit log as an import.

**Rules that apply to every file**

| Rule | Why |
|---|---|
| **Money is whole halalas.** SAR 18.40 is `1840`. No decimals, commas or currency signs. | `18.40` is refused with the reason, never guessed. |
| **Dates are `YYYY-MM-DD`**, for example `2026-01-31`. | Excel's local date formats are ambiguous. |
| **A decimal point is a dot**: `41.5`, not `41,5`. | A comma is a thousands separator in one locale and a decimal in another. |
| **At most 1,000 rows per file.** | Split larger lists into several files and import them one after another. |
| **Unknown columns are refused**, not ignored. | A misspelt `phnoe` column would otherwise import every customer without a phone. |
| **Duplicates are refused per row**, both within the file and against existing records: customer phone, vehicle plate and VIN, part SKU, supplier code, zone code, employee number, service name. | You see each one on the dry run, instead of a half-finished import. |

**Who may import.** Anyone holding the entity's *create* permission may run the **check**. Only a role that also holds **admin-create** (the owner) may run the real **import**, because writing up to a thousand records at once is an administrative act.

---

## 2. Templates ready to use (verified)

Import them **in this order**. Later templates refer to earlier ones.

| # | What | Template files | Required columns | Links to |
|---|---|---|---|---|
| 1 | Warehouse zones | [xlsx](templates/01-warehouseZones.xlsx) · [csv](templates/01-warehouseZones.csv) · [example](templates/01-warehouseZones.example.csv) | `name` | — |
| 2 | Parts and opening stock | [xlsx](templates/02-parts.xlsx) · [csv](templates/02-parts.csv) · [example](templates/02-parts.example.csv) | `name`, `sku`, `priceHalalas` | zone by `zoneCode` |
| 3 | Suppliers | [xlsx](templates/03-suppliers.xlsx) · [csv](templates/03-suppliers.csv) · [example](templates/03-suppliers.example.csv) | `name` | — |
| 4 | Customers | [xlsx](templates/04-customers.xlsx) · [csv](templates/04-customers.csv) · [example](templates/04-customers.example.csv) | `name`, `phone` | — |
| 5 | Vehicles | [xlsx](templates/05-vehicles.xlsx) · [csv](templates/05-vehicles.csv) · [example](templates/05-vehicles.example.csv) | `plate`, `makeModel` | owner by `customerPhone` |
| 6 | Fleet contracts | [xlsx](templates/06-fleets.xlsx) · [csv](templates/06-fleets.csv) · [example](templates/06-fleets.example.csv) | `name` | — |
| 7 | Departments | [xlsx](templates/07-departments.xlsx) · [csv](templates/07-departments.csv) · [example](templates/07-departments.example.csv) | `name` | — |
| 8 | Employees | [xlsx](templates/08-employees.xlsx) · [csv](templates/08-employees.csv) · [example](templates/08-employees.example.csv) | `name`, `salaryHalalas` | — |
| 9 | Sales leads | [xlsx](templates/09-leads.xlsx) · [csv](templates/09-leads.csv) · [example](templates/09-leads.example.csv) | `name` | — |
| 10 | Tow providers | [xlsx](templates/10-towProviders.xlsx) · [csv](templates/10-towProviders.csv) · [example](templates/10-towProviders.example.csv) | `name` | — |
| 11 | Services and labour fees | [xlsx](templates/11-canned-jobs.xlsx) · [csv](templates/11-canned-jobs.csv) · [example](templates/11-canned-jobs.example.csv) | `name`, `lineDescription`, `qty`, `unitPriceHalalas` | — |

All eleven go through one screen and one endpoint: *Data Import / Export*, `POST /api/v1/data-import/{entity}`. The screen also shows each column's meaning in the session's language under **What each column takes**.

Three columns exist for migrations:
- **`customerPhone`** on vehicles. Type the owner's phone, and SALIS links the vehicle to the customer you imported in step 4. A phone that no customer has is reported on that row. Don't fill `customerId` as well.
- **`zoneCode`** on parts puts the part in a zone from step 1. An unknown code is reported on the dry run.
- **`code` / `employeeNumber` / `sku`** carry your old system's codes, so the same item keeps the same code in SALIS. Left empty, SALIS numbers suppliers, zones and employees itself.

**Services and labour fees** work differently from the rest: one row is one labour fee or one part, and the rows with the same `name` form one service (a canned job).
- The price is never in the file. SALIS adds up the rows: `qty` × `unitPriceHalalas`. For a labour fee, `qty` is hours and `unitPriceHalalas` is the hourly rate.
- Fill `nameAr`, `category`, `description`, `service` and `standardMinutes` on the first row of a service. A later row may leave them empty or repeat them. A row that says something different is refused.
- Letter case doesn't matter in a name: "Oil change" and "oil change" are the same service. A service already in the catalogue is refused.
- Only one service can state the standard job time (`standardMinutes`) for each `service` value.

### Other bulk imports already in SALIS (each has its own screen)

| What | Where | Columns | Notes |
|---|---|---|---|
| Chart of accounts from **Odoo** | *Accounting → Configuration → Import from Odoo* (`/accounting/configuration/import-odoo`) | Odoo's own export headers: `Code`, `Account Name`, `Type`, `Allow Reconciliation`, `Account Currency`, `id` | Re-running updates instead of duplicating. The real run is switched off until `ODOO_IMPORT_ENABLED=true`. The dry run always works. |
| Customers/vendors (**partners**) from **Odoo** | same screen | Odoo's contact export (`Name`, `VAT`, `Company Registry`, `Street`, `City`, `Phone`, `Email`, payment terms, receivable/payable account, IBAN…) | Same switch as above. |
| **Bank statements** | *Bank Reconciliation* (`/bank-reconciliation`) → Import | `statementDate`, `description`, `reference`, `bankAccount`, `amountHalalas`, `direction` (`credit` = money in, `debit` = money out) | Download the template from that screen. |
| **Fuel logs** | *Fleet → Fuel Log* | `plate`, `filledAt`, `litres`, `priceHalalasPerLitre`, `odometerKm`, `driverName`, `station`, `notes` | The vehicle is found by plate. Needs `vehicles` create; the real run also needs admin-create. |

---

## 3. Moving data from another system to SALIS

**Step A: export from the old system.** Almost every workshop, accounting or ERP system can export a list to Excel or CSV. Export these reports, if your system has them:

| Export this from the old system | Into this SALIS template |
|---|---|
| Stock locations / bins | 1 Warehouse zones |
| Item list, or stock valuation report (code, name, sale price, cost, quantity on hand) | 2 Parts |
| Vendor list | 3 Suppliers |
| Customer / contact list | 4 Customers |
| Vehicle register (plate, make/model, VIN, km, owner's phone) | 5 Vehicles |
| Corporate / fleet accounts | 6 Fleet contracts |
| Org chart / department list | 7 Departments |
| Staff list (HR or payroll) | 8 Employees |
| CRM pipeline | 9 Sales leads |
| Towing partners | 10 Tow providers |
| Service menu, or labour price list | 11 Services and labour fees |
| Odoo chart of accounts and contacts | the Odoo import (section 2) |
| Bank statements | the bank statement import |

**Step B: map the columns.** Open the old export next to the SALIS `.xlsx`. Copy each old column into the SALIS column with the same meaning. The `Columns` sheet in each workbook says what each SALIS column expects. Typical conversions:

| In the old file | Put in SALIS as | How (Excel) |
|---|---|---|
| Price `18.40` (SAR) | `priceHalalas` = `1840` | `=ROUND(A2*100,0)`, then *Paste Special → Values* |
| No cost recorded for a part | `costHalalas` = what the part last cost you | A part with no cost is refused. Enter `0` only if it truly cost nothing. |
| Date `31/01/2026` | `2026-01-31` | `=TEXT(A2,"yyyy-mm-dd")`, then paste as values |
| Phone `0551234567` | `+966 55 123 4567` | `="+966 "&MID(A2,2,2)&" "&MID(A2,4,3)&" "&MID(A2,7,4)` (column formatted as Text) |
| Active `Y`/`N` | `active` / `inactive` (or `true`/`false` where the column says so) | Find & Replace |
| Make + model + year in three columns | `makeModel` = `Toyota Camry 2022`, and fill `vehicleBrand`, `vehicleModel`, `vehicleYear` too | `=A2&" "&B2&" "&C2` |
| Owner name only, no phone | `ownerName` (the vehicle is kept unlinked) | — |

**Step C: check, fix, import.** Run the dry run on every file before importing any. Then import in the order of section 2. If you find a mistake after importing, correct the record on its screen. Don't delete it to import it again: a deleted record keeps its code, phone or number, so the corrected row is refused as a duplicate. Don't re-import a file that was already imported: duplicates are refused.

**What not to migrate as records.** Past invoices, past job cards and payments already issued by the old system are **not re-created** in SALIS. A tax invoice that was already reported can't be issued a second time. Bring across **balances, not history**: customer and supplier opening balances, cash and bank balances, and stock on hand. Use the chart-of-accounts opening balance (section 4, item B1) and the parts template's `openingStock`. Keep the old system's history as an archive export.

---

## 4. Full scan: every data-entry area in SALIS

The scan covers every collection in the server registry (`server/src/registry*.ts`, about 140 collections) and every dedicated import route. Each is placed in one of four groups.

### A. Bulk import available now (verified)
Warehouse zones, parts (with opening stock), suppliers, customers, vehicles, fleet contracts, departments, employees, sales leads, tow providers, and services with their labour fees (section 2). Odoo chart of accounts and partners, bank statements and fuel logs each have their own importer (section 2).

### B. Worth bulk-loading, but needs a dedicated importer first (proposed next)
Each of these has a reason the generic importer can't take it safely as it stands:

| # | Area | Why it needs its own importer | Proposed template |
|---|---|---|---|
| B1 | **Opening balances** (trial balance on the go-live date) | The API exists (`POST /accounting/opening-balances`) but takes one balanced entry with all lines in JSON. A CSV front end has to check the total balances before posting. | `accountCode, debitHalalas, creditHalalas, partnerRef, memo` |
| B2 | **Chart of accounts and partners from systems other than Odoo** (QuickBooks, Zoho, Excel) | Only Odoo's headers are understood today. | Same targets as the Odoo import, with SALIS headers. |
| B3 | **Drivers** | Licence and iqama numbers are encrypted at rest, and the vehicle must be found by plate. | `name, licenceNumber, licenceExpiresOn, iqamaNumber, iqamaExpiresOn, plate, phone` |
| B4 | **Reorder rules** | The part and supplier must be found by SKU and code, and there is one rule per part. | `sku, supplierCode, minQty, reorderQty` |
| B5 | **Insurance providers** | `capabilities` is a list, not a single cell. | One row per provider, with capabilities separated by `;`. |
| B6 | **Workshop asset registers**: calibration equipment, workshop tools, loaner vehicles, service bays, storage slots | Flat records, but each has a lifecycle and per-entity rules to review before admitting it. | One template each, following the pattern in section 2. |
| B7 | **Future appointments** carried over from the old diary | They have a lifecycle, and the bay and time slot need conflict checks. | `date, startTime, plate, customerPhone, service, bay` |
| B8 | **Training courses, compliance obligations, contracts, document templates, knowledge-base procedures** | Reference data typed once. A dedicated importer is worth it only if a workshop brings a large list. | — |

### C. Typed once, by hand (too few rows to need a template)
Branches, payment terms, taxes and tax grids, account journals, payment method lines, performance criteria, checklist templates, RBAC matrix, integrations, dashboard widgets, saved reports, workflow definitions, AI agents.

### D. Not for bulk import: created by the workflow itself
These records carry VAT, totals, a lifecycle or a legal sequence. Loading them from a spreadsheet would bypass the rule that makes them trustworthy. Job cards, estimates, invoices and invoice lines, receipts and payments, credit and debit notes, journal entries, expenses, supplier bills, purchase orders and requisitions, payroll runs and lines, timesheets, time-clock entries, leave requests, gate passes and delivery sign-offs, inspections and diagnostics, repair cases, insurance claims and incidents, loans, tow requests, parts-network requests, quotations and orders, notifications, conversations and call logs, odometer, OBD and VIN-decode readings, audit log.

---

## 5. How the templates are verified

| Check | Where | What it proves |
|---|---|---|
| Template columns = importer columns, in order | `packages/contract/test/import-templates.test.ts` | The header can't drift from what the server accepts. |
| Every example row passes the server's own validator | same | The example is a file the importer accepts. |
| "Required" is marked on exactly the columns a row can't do without | same | A row of only the required columns passes, and dropping any of them fails. |
| Every listed allowed value is accepted, and an unlisted one is refused | same | The `Columns` sheet tells the truth. |
| Committed `.csv` and `.xlsx` files equal what the contract generates | `server/tests/import-templates.test.ts` | The files in `templates/` are current. |
| Every example file dry-runs clean **and really imports**, in order, on PostgreSQL | same | Includes the links: the part lands in its zone and the vehicle links to its customer by phone. |
| Bad phone link, unknown zone, duplicate code and permissions | same | Problems come back per row, and a role without admin-create can check but not import. |

The `.xlsx` workbooks were also opened with an independent reader (openpyxl). Their example rows were saved to CSV by a spreadsheet program (LibreOffice, *Save as CSV*), and the result passed the validator with no errors.

**Regenerating the templates** after changing `packages/contract/src/entities/import-templates.ts` or `IMPORT_SPECS`:

```bash
server/node_modules/.bin/tsx packages/contract/scripts/generate-import-templates.ts
```

---

## ملخص بالعربية

**طريقة الإدخال الجماعي (خمس خطوات):**
1. نزّل القالب (`.xlsx`) من مجلد `templates` أو من زر «تنزيل القالب» في شاشة استيراد/تصدير البيانات.
2. املأ ورقة **Data**. تشرح ورقة **Columns** كل عمود بالعربية والإنجليزية، وفي ورقة **Example** أمثلة جاهزة.
3. احفظ الملف بصيغة **CSV UTF-8**.
4. اضغط «فحص الملف»: لا يُكتب شيء، وتظهر الأخطاء بالسطر والعمود.
5. صحّح الأخطاء ثم اضغط «استيراد». الاستيراد كله أو لا شيء.

**قواعد مهمة:** المبالغ بالهللات (18.40 ريال = 1840)، والتاريخ بصيغة YYYY-MM-DD، والحد الأقصى 1000 صف في الملف الواحد، ويُرفض أي عمود غير معروف أو أي سجل مكرر.

**ترتيب الترحيل من نظام آخر:** مناطق المستودع ← قطع الغيار والمخزون الافتتاحي ← الموردون ← العملاء ← المركبات (تُربط بالعميل عبر رقم الجوال) ← عقود الأساطيل ← الأقسام ← الموظفون ← العملاء المحتملون ← مزودو السطحات ← الخدمات وأجور العمل (صف لكل أجر عمل أو قطعة، والصفوف التي تحمل الاسم نفسه خدمة واحدة). ولدليل الحسابات وجهات الاتصال من Odoo، ولكشوف البنك، ولسجلات الوقود شاشات استيراد خاصة بها.

**لا تُرحَّل الفواتير والمعاملات السابقة كسجلات جديدة.** انقل الأرصدة الافتتاحية والمخزون الحالي فقط، واحتفظ بسجل النظام القديم أرشيفًا.
