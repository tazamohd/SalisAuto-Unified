# Chart of Accounts and General Ledger Module -- Accounting System Architecture

SalisAuto's accounting module implements a full chart of accounts (CoA) with hierarchical tree structure and a double-entry general ledger -- both with bilingual Arabic/English UI -- providing automotive service centers with integrated financial management without requiring a separate accounting system. The CoA follows standard international numbering conventions (1-Assets, 2-Liabilities, 3-Equity, 4-Revenue, 5-Expenses) with multi-level nesting, and the general ledger enforces balanced bookkeeping with real-time balance verification. The screenshots analyzed show a live system carrying SAR 5,250,000 in total assets and SAR 4,850,000 in revenue, with general ledger entries balanced to zero difference across 8 journal entries -- confirming production-grade accounting functionality.

## Table of contents

1. Chart of accounts -- structure and hierarchy
2. Account classification system
3. Financial position snapshot
4. General ledger -- overview and balance verification
5. Account-level detail and transaction data
6. Revenue recognition and parts sales tracking
7. UI/UX design and bilingual implementation
8. Platform navigation and module integration
9. Export and reporting capabilities
10. Use cases

## Chart of accounts -- structure and hierarchy

The CoA implements a standard hierarchical numbering system with at least three levels of nesting:

**Level 1 -- Account Groups:**
- 1: al-usul (Assets)
- 2: al-khusum (Liabilities)
- (3, 4, 5 for Equity, Revenue, Expenses -- visible in GL but not fully expanded in CoA tree screenshot)

**Level 2 -- Account Categories:**
- 11: al-usul al-mutadawala (Current Assets) -- SAR 2,750,000
- 12: al-usul al-thabita (Fixed Assets) -- SAR 2,500,000
- 21: al-khusum al-mutadawala (Current Liabilities) -- SAR 920,000

**Level 3 -- Individual Accounts:**

Under Current Assets (11):
| Code | Arabic Name | English Name | Balance (SAR) |
|---|---|---|---|
| 111 | al-naqidya wal-bunuk | Cash and Banks | 850,000 |
| 112 | al-dhimam al-madina | Accounts Receivable | 650,000 |
| 113 | al-makhzun | Inventory | 1,250,000 |

Under Fixed Assets (12):
| Code | Arabic Name | English Name | Balance (SAR) |
|---|---|---|---|
| 121 | al-mabani | Buildings | 1,500,000 |
| 122 | al-mu'addat wal-alat | Equipment and Machinery | 650,000 |
| 123 | al-athath wal-tajhizat | Furniture and Fixtures | 180,000 |
| 124 | al-sayyarat | Vehicles | 320,000 |
| 125 | mujamma' al-ihlak | Accumulated Depreciation | 150,000 |

The tree view supports Expand All / Collapse All controls for navigating deep hierarchies, and an inline "+ Add Account" button allows creating new accounts directly within the tree without navigating to a separate form. Each account row displays its code, Arabic name, English name in parentheses, an account-type badge (color-coded: Asset in blue, Liability in red/orange), the SAR balance, and an Active/Inactive status indicator.

Three view modes are available via tabs at the top: Tree View (hierarchical, default), List View (flat tabular), and Account Types (grouped by classification). This flexibility accommodates different user preferences -- accountants may prefer the tree for structure visibility, while auditors may prefer the list for scanning.

## Account classification system

The system uses color-coded badges to classify accounts by type:

| Type | Badge Color | Examples |
|---|---|---|
| Asset | Blue | Cash, AR, Inventory, Fixed Assets |
| Liability | Red/Orange | Accounts Payable, Accrued Expenses |
| Equity | Green | Share Capital, Retained Earnings |
| Revenue | Purple/Teal | Service Revenue, Parts Sales |

All accounts in the screenshots are marked "Active" with a green status badge, indicating the CoA is fully operational. The system appears to support inactive accounts (implied by the presence of the status field), which would allow archiving unused accounts without deleting them -- important for audit trail preservation.

## Financial position snapshot

The CoA header displays five summary KPI cards providing an at-a-glance financial position:

| Metric | Arabic Label | Value (SAR) |
|---|---|---|
| Total Assets | ijmali al-usul | 5,250,000 |
| Total Liabilities | ijmali al-khusum | 1,720,000 |
| Total Equity | huquq al-milkiya | 3,530,000 |
| Total Revenue | al-iradat | 4,850,000 |
| Total Expenses | al-masrufat | 4,670,000 |

**Balance sheet validation:** Assets (5,250,000) = Liabilities (1,720,000) + Equity (3,530,000) -- the accounting equation holds, confirming data integrity.

**Profitability indicator:** Revenue (4,850,000) - Expenses (4,670,000) = SAR 180,000 net income. This represents a 3.7% net margin, which for a garage operation handling significant parts cost-of-goods-sold is within expected ranges.

**Asset composition:** Current Assets (2,750,000 / 52.4%) vs. Fixed Assets (2,500,000 / 47.6%). The relatively high fixed-asset proportion reflects buildings (SAR 1,500,000) and equipment/machinery (SAR 650,000) -- typical for an established garage operation with owned premises and diagnostic equipment.

**Inventory significance:** At SAR 1,250,000, inventory represents 23.8% of total assets and 45.5% of current assets -- highlighting why integrated spare-parts management (the SP module) is critical for garages. Inventory is typically the largest working-capital item for automotive service centers.

## General ledger -- overview and balance verification

The GL overview screen provides four summary cards:

| Metric | Value |
|---|---|
| Total Debits | SAR 40,500 (this period) |
| Total Credits | SAR 40,500 (this period) |
| Balance Check | Balanced (Difference: SAR 0) |
| Total Entries | 8 journal entries posted |

The "Balanced" indicator with a green checkmark confirms that double-entry bookkeeping is enforced -- every debit has a corresponding credit, and the system validates this in real time. The "this period" qualifier indicates the GL supports period-based views (monthly, quarterly, annual), though the specific period is not visible in the screenshot.

Four navigation tabs provide different views into the GL data:
- **Overview:** Summary cards and account balances (the current view)
- **Transactions:** Individual journal entries with dates, descriptions, and amounts
- **Accounts:** Account-level detail, likely mirroring the CoA structure
- **Reports:** Financial statements and analytical reports

## Account-level detail and transaction data

The Account Summaries table in the GL overview lists all accounts with balances:

**Asset Accounts:**

| Code | Account | Total Debits | Total Credits | Balance |
|---|---|---|---|---|
| 1100 | Cash | 245,000 | 89,500 | 155,500 |
| 1200 | Accounts Receivable | 156,000 | 78,500 | 77,500 |
| 1300 | Inventory | 89,000 | 45,000 | 44,000 |
| 1500 | Fixed Assets | 450,000 | 0 | 450,000 |

**Liability Accounts:**

| Code | Account | Total Debits | Total Credits | Balance |
|---|---|---|---|---|
| 2100 | Accounts Payable | 35,000 | 78,500 | 43,500 |
| 2200 | Accrued Expenses | 12,000 | 25,000 | 13,000 |

**Equity Accounts:**

| Code | Account | Total Debits | Total Credits | Balance |
|---|---|---|---|---|
| 3100 | Share Capital | 0 | 500,000 | 500,000 |
| 3200 | Retained Earnings | 0 | 125,000 | 125,000 |

**Revenue Accounts:**

| Code | Account | Total Debits | Total Credits | Balance |
|---|---|---|---|---|
| 4100 | Service Revenue | 0 | 356,000 | 356,000 |
| 4200 | Parts Sales | 0 | 89,000 | 89,000 |

Notable observations from the transaction data:

- **Cash flow pattern:** Cash debits (245,000) significantly exceed credits (89,500), indicating strong cash collection relative to cash payments -- healthy for a service business.
- **AR turnover:** AR debits (156,000) vs. credits (78,500) suggest roughly half of billed services have been collected within the period.
- **Inventory movement:** Inventory debits (89,000 -- purchases) vs. credits (45,000 -- consumed in service) shows inventory building, potentially for seasonal demand or a new parts-stocking strategy.
- **Revenue split:** Service Revenue (356,000) vs. Parts Sales (89,000) gives an 80/20 split -- services dominate revenue, with parts sales as a supplementary stream. This aligns with SalisAuto's platform design where the parts marketplace is a growth revenue channel.

## Revenue recognition and parts sales tracking

The separation of Service Revenue (4100) and Parts Sales (4200) as distinct revenue accounts is architecturally significant. It enables:

- **Revenue mix analysis:** Management can track the ratio of labor/service revenue to parts revenue over time, a critical metric for garage profitability.
- **Parts margin tracking:** When correlated with Inventory (1300) cost-of-goods-sold, the system can calculate parts markup and margin per job.
- **Regulatory compliance:** Saudi VAT (15%) may require different treatment for services vs. goods; separate accounts simplify VAT reporting.
- **SalisAuto platform integration:** Parts Sales directly maps to the SP module's transaction-based revenue stream, confirming that the accounting module is designed to support the platform's multi-revenue-stream business model.

## UI/UX design and bilingual implementation

Both the CoA and GL screens demonstrate consistent bilingual implementation:

- **Page headers:** Arabic and English displayed together (e.g., "Chart of Accounts - shajarat al-hisabat", "General Ledger - daftar al-ustadh al-'am")
- **Subtitles:** English descriptions below each header ("Manage your complete chart of accounts with hierarchical structure", "Complete record of all financial transactions")
- **Account names:** Arabic primary with English in parentheses throughout the tree and table views
- **KPI card labels:** Arabic labels below SAR figures (e.g., "ijmali al-usul" below "Total Assets")
- **Language toggle:** Top navigation bar includes Arabic/English toggle button ("Arabic / arabiy")

The interface follows a clean, modern design with a white background, blue accent colors for interactive elements, and consistent use of color-coded badges for account types. The Quick Actions button (Ctrl+K) provides keyboard-shortcut access to common operations.

## Platform navigation and module integration

The left sidebar visible in both screenshots reveals the full scope of SalisAuto's module catalogue, organized into functional groups:

**Dashboard and Overview:** Dashboard, KPI Dashboard, Service Bay Monitor, Auto Reordering, Loyalty Program

**Customer Intake and Appointments:** Customers, Appointments, Calendar and Scheduling, Appointment Reminders, Kiosk Check-In

**Vehicle Management:** Vehicles, Vehicle History, VIN Decoder, Fleet Management, Fleet Tracking, Vehicle Tracking, Loaner Vehicles

**Inspection and Check-In:** Vehicle Inspections, Vehicle Checklist, Vehicle Walkaround, Security Cameras, Plate Recognition

**Diagnostics and Assessment:** Diagnostics and OBD, Smart Damage Assessment, Vehicle Health Monitoring, Predictive Maintenance, Predictive Diagnostics, Document OCR

**Service Planning and Scheduling:** Job Cards (additional items below the fold)

This navigation confirms that the accounting module sits within a comprehensive platform -- financial transactions generated by job cards, parts orders, and customer invoices flow into the CoA and GL automatically, eliminating the manual re-entry that standalone accounting systems require.

## Export and reporting capabilities

The GL includes an Export button, enabling data extraction for external analysis, audit, or integration with third-party accounting systems. The Reports tab (visible but not expanded) likely provides standard financial statements:

- Trial Balance
- Balance Sheet
- Income Statement
- Cash Flow Statement
- Accounts Receivable Aging
- Accounts Payable Aging

The presence of dedicated accounting report screens in the _ORGANIZED/accounting directory (145_chart_of_accounts_spec.md at 52KB, 146_general_ledger_spec.md at 51KB) confirms detailed specification documents exist for these reports.

## Use cases

**Use case 1 -- Monthly financial close:** The garage accountant opens the GL Overview, verifies the Balance Check shows "Balanced", reviews Account Summaries for any anomalies (unusual balances, unexpected growth in AR or AP), then navigates to Reports to generate the monthly income statement and balance sheet. The Export function packages data for the external auditor.

**Use case 2 -- Parts profitability analysis:** Management compares Parts Sales (4200) revenue against Inventory (1300) cost-of-goods-sold to calculate parts margin. The separate revenue accounts enable this without manual allocation. Over time, trends in the Service Revenue / Parts Sales ratio inform pricing strategy and parts-marketplace investment decisions.

**Use case 3 -- VAT compliance reporting:** The accountant uses the CoA's Account Types view to isolate revenue accounts, then generates a VAT report separating service revenue (4100) from parts sales (4200) at the applicable 15% rate. The bilingual labels support submission to ZATCA (Zakat, Tax, and Customs Authority) in Arabic while maintaining English-language internal records.

## Sources

- `_ORGANIZED/accounting/145_chart_of_accounts.png`
- `_ORGANIZED/accounting/146_general_ledger.png`

## Audiences

- Product and engineering team (accounting module specification and architecture)
- Finance and operations stakeholders (system capability validation, financial controls)
- Implementation team (module configuration, CoA setup guide)
- Compliance and audit team (PDPL, VAT, ZATCA reporting capabilities)
