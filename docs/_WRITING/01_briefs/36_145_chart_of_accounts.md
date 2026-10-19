# Chart of Accounts and General Ledger Module

SalisAuto's accounting module implements a full chart of accounts (CoA) with hierarchical tree structure and a general ledger providing complete double-entry bookkeeping -- both with bilingual Arabic/English UI. The CoA screenshot shows a live system carrying SAR 5,250,000 in total assets, SAR 1,720,000 in liabilities, SAR 3,530,000 in equity, SAR 4,850,000 in revenue, and SAR 4,670,000 in expenses. The general ledger confirms balanced books (SAR 40,500 debits = SAR 40,500 credits, difference SAR 0) across 8 journal entries, with an export function and four navigation tabs (Overview, Transactions, Accounts, Reports).

## Key facts

- **Chart of Accounts structure:** Hierarchical tree with numbered account codes -- Assets (1), Liabilities (2), with sub-levels (e.g., 11 Current Assets, 12 Fixed Assets, 111 Cash and Banks, 112 Accounts Receivable, 113 Inventory).
- **CoA views:** Tree View, List View, and Account Types -- three navigation modes for the same data.
- **Bilingual labels:** Every account shows both Arabic and English names (e.g., "al-naqidya wal-bunuk (Cash and Banks)").
- **Account statuses:** All accounts shown as "Active" with color-coded type badges (Asset in blue, Liability in red).
- **Add Account action:** Inline account creation directly from the tree view.
- **Summary KPI cards (CoA):** Total Assets SAR 5,250,000, Total Liabilities SAR 1,720,000, Total Equity SAR 3,530,000, Total Revenue SAR 4,850,000, Total Expenses SAR 4,670,000.
- **Fixed asset sub-accounts:** Buildings SAR 1,500,000, Equipment and Machinery SAR 650,000, Furniture and Fixtures SAR 180,000, Vehicles SAR 320,000, Accumulated Depreciation SAR 150,000.
- **General Ledger summary cards:** Total Debits SAR 40,500, Total Credits SAR 40,500, Balance Check "Balanced" (Difference SAR 0), Total Entries 8.
- **GL navigation tabs:** Overview, Transactions, Accounts, Reports.
- **GL account summaries:** Cash (1100) balance 155,500, Accounts Receivable (1200) balance 77,500, Inventory (1300) balance 44,000, Fixed Assets (1500) balance 450,000, Accounts Payable (2100) balance 43,500, Accrued Expenses (2200) balance 13,000, Share Capital (3100) balance 500,000, Retained Earnings (3200) balance 125,000, Service Revenue (4100) balance 356,000, Parts Sales (4200) balance 89,000.
- **Export capability:** General Ledger includes an Export button for data extraction.

## Chart of accounts -- hierarchical structure

The CoA follows a standard numbering convention. Level-1 groups: 1 Assets (al-usul), 2 Liabilities (al-khusum). Under Assets: 11 Current Assets (al-usul al-mutadawala) at SAR 2,750,000 comprising 111 Cash and Banks SAR 850,000, 112 Accounts Receivable SAR 650,000, 113 Inventory SAR 1,250,000; 12 Fixed Assets (al-usul al-thabita) at SAR 2,500,000 comprising 121 Buildings SAR 1,500,000, 122 Equipment and Machinery SAR 650,000, 123 Furniture and Fixtures SAR 180,000, 124 Vehicles SAR 320,000, 125 Accumulated Depreciation SAR 150,000. Under Liabilities: 21 Current Liabilities (al-khusum al-mutadawala) at SAR 920,000.

The interface supports Expand All / Collapse All controls for navigating deep hierarchies and an inline "+ Add Account" button for creating new accounts without leaving the tree view. Each account row displays its code, Arabic name, English name in parentheses, account type badge, SAR balance, and active/inactive status.

## General ledger -- double-entry bookkeeping

The GL overview provides four summary cards at the top: Total Debits (SAR 40,500), Total Credits (SAR 40,500), Balance Check (Balanced, Difference SAR 0), and Total Entries (8 journal entries posted). Below the summary, Account Summaries lists all accounts with balances in a tabular format showing Account Code, Account Name, Type (color-coded Asset/Liability/Equity/Revenue badges), Total Debits, Total Credits, and Balance.

The account-level data reveals the garage's financial position: Cash (1100) shows SAR 245,000 debits against SAR 89,500 credits for a balance of SAR 155,500; Accounts Receivable (1200) shows SAR 156,000 debits against SAR 78,500 credits for SAR 77,500; Inventory (1300) SAR 89,000 debits against SAR 45,000 credits for SAR 44,000; Fixed Assets (1500) SAR 450,000 debits with no credits. On the liability side: Accounts Payable (2100) SAR 35,000 debits against SAR 78,500 credits for SAR 43,500; Accrued Expenses (2200) SAR 12,000 debits against SAR 25,000 credits for SAR 13,000. Equity accounts: Share Capital (3100) SAR 500,000 credit balance; Retained Earnings (3200) SAR 125,000 credit balance. Revenue accounts: Service Revenue (4100) SAR 356,000; Parts Sales (4200) SAR 89,000.

## Platform navigation context

Both screenshots reveal the full SalisAuto left-sidebar navigation, confirming the breadth of the platform's module catalogue: Dashboard and Overview (Dashboard, KPI Dashboard, Service Bay Monitor, Auto Reordering, Loyalty Program), Customer Intake and Appointments (Customers, Appointments, Calendar and Scheduling, Appointment Reminders, Kiosk Check-In), Vehicle Management (Vehicles, Vehicle History, VIN Decoder, Fleet Management, Fleet Tracking, Vehicle Tracking, Loaner Vehicles), Inspection and Check-In (Vehicle Inspections, Vehicle Checklist, Vehicle Walkaround, Security Cameras, Plate Recognition), Diagnostics and Assessment (Diagnostics and OBD, Smart Damage Assessment, Vehicle Health Monitoring, Predictive Maintenance, Predictive Diagnostics, Document OCR), and Service Planning and Scheduling (Job Cards). The top bar includes Quick Actions (Ctrl+K), Arabic/English language toggle, and global search.

## Sources

- `_ORGANIZED/accounting/145_chart_of_accounts.png`
- `_ORGANIZED/accounting/146_general_ledger.png`

## Audiences

- Product and engineering team (accounting module specification)
- Finance and operations stakeholders (system capability validation)
- Implementation team (module configuration reference)
