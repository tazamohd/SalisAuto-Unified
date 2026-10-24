# Per-Country Compliance Calendar: Tax Dates, Regulatory Filings

## Executive Summary

Operating across UAE, Lebanon, Kazakhstan/AIFC, Uzbekistan, and Pakistan creates a compliance surface that cannot be managed ad hoc. A central calendar tracks every recurring filing, payment, and disclosure deadline by country, by entity, by frequency, with a 30-day pre-deadline alert and named owner. Missed filings carry penalties ranging from $200 (minor late fees) to $50,000+ (VAT registration lapses), plus reputational and licensure risk. This document defines the compliance calendar architecture, country-by-country deadline registers, ownership and SLA model, escalation triggers, and the role of external advisors. The calendar is the operational backbone of SalisAuto/SLIS-GMS multi-country compliance.

## Table of Contents

1. Calendar Architecture and Tooling
2. UAE Compliance Calendar
3. Lebanon Compliance Calendar
4. Kazakhstan / AIFC Compliance Calendar
5. Pakistan Compliance Calendar
6. Cross-Country Disclosures (CbCR, BEPS Pillar 2)
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Calendar Architecture and Tooling

The compliance calendar lives in the GRC platform with three views:
- **Master calendar:** all deadlines across all countries.
- **Country view:** filtered by jurisdiction.
- **Owner view:** my deadlines, my alerts, my actions.

Each calendar entry records: country, entity, filing/payment name, frequency, statutory deadline, internal deadline (7-15 days before statutory), owner (named person, not team), approver, supporting evidence storage location, advisor on retainer, penalty for late filing.

```
+---------------------+-------+-------+----------+--------+
| Filing              | Stat. | Int.  | Owner    | Status |
+---------------------+-------+-------+----------+--------+
| UAE VAT Q1 return   | 4/28  | 4/15  | Tax Mgr  | Open   |
| UAE Corp tax annual | 9/30  | 9/10  | Tax Mgr  | Open   |
| Lebanon VAT monthly | 20th  | 14th  | Local    | Open   |
| AIFC annual return  | 6/30  | 6/15  | Co Sec   | Done   |
| Pakistan WHT annual | 7/31  | 7/15  | Tax Mgr  | Open   |
+---------------------+-------+-------+----------+--------+
```

Internal deadline buffer accounts for review cycles, executive signatures, payment processing time.

## 2. UAE Compliance Calendar

UAE entity (SalisAuto FZ-LLC):

| Filing | Frequency | Statutory Deadline | Owner |
|---|---|---|---|
| VAT return | Quarterly | 28th of month following quarter | Tax Manager |
| Corporate tax return | Annual | 9 months post fiscal year-end | Tax Manager |
| Economic substance regulation (ESR) report | Annual | 12 months post fiscal year-end | Compliance |
| Ultimate beneficial owner (UBO) update | On change + annual | Within 15 days of change | Company Sec |
| Free zone license renewal | Annual | License expiry date | Operations |
| Wages Protection System (WPS) salary file | Monthly | 15 days post pay period | Payroll |
| Pension contributions (Emiratis) | Monthly | End of month | Payroll |

UAE introduced 9% corporate tax effective 2023 fiscal years. ESR remains in force for relevant activities (distribution and service centre). DMCC/JAFZA license renewals require advance documentation.

## 3. Lebanon Compliance Calendar

Lebanese customers contracted via UAE entity require Lebanese-side documentation but minimal Lebanese filings. If SalisAuto eventually incorporates a Lebanese entity:

| Filing | Frequency | Statutory Deadline | Owner |
|---|---|---|---|
| VAT return | Monthly | 20th of following month | Local Accountant |
| WHT return | Monthly | 20th of following month | Local Accountant |
| Corporate income tax | Annual | March 31 (calendar year) | Local Accountant |
| Social security (NSSF) | Monthly | 15 days post month | Payroll |
| Annual financial statements | Annual | March 31 | Finance |
| Commercial register update | On change | Within 30 days | Company Sec |

Customer-side: WHT certificate must be obtained from customer for invoice reconciliation and DTA claim in UAE.

## 4. Kazakhstan / AIFC Compliance Calendar

AIFC entity (SalisAuto Central Asia LLC):

| Filing | Frequency | Statutory Deadline | Owner |
|---|---|---|---|
| AIFC annual financial statements | Annual | 6 months post fiscal year-end | Finance |
| AIFC participant return | Annual | June 30 | Company Sec |
| Local Kazakhstan tax return (if applicable) | Annual | March 31 | Tax Manager |
| Transfer pricing report | Annual | September 1 | Tax Manager |
| Beneficial ownership update | Annual + on change | Within 14 days of change | Company Sec |
| Sanctions screening attestation | Annual | December 31 | Compliance |

AIFC offers 0% corporate income tax (qualifying activities) for participants but requires substance and reporting. Non-AIFC Kazakhstan operations would also file under standard Kazakh tax code.

## 5. Pakistan Compliance Calendar

Without Pakistan entity (Phase 1-2):

| Filing/Action | Frequency | Statutory Deadline | Owner |
|---|---|---|---|
| WHT certificate collection from customer | Per invoice | 30 days post invoice | Country Manager |
| UAE-Pakistan DTA documentation refresh | Annual | January | Tax Manager |
| Customer KYC re-screen | Annual | Customer anniversary | Compliance |

With Pakistan entity (Phase 3):

| Filing | Frequency | Statutory Deadline | Owner |
|---|---|---|---|
| Sales tax return (federal + provincial) | Monthly | 15th of following month | Local Accountant |
| Income tax return | Annual | December 31 | Local Accountant |
| WHT statement | Quarterly | 20 days post quarter | Local Accountant |
| EOBI / SESSI returns | Monthly | 15th of following month | Payroll |
| SECP annual return | Annual | January 30 | Company Sec |
| FBR audit response | On notice | 14-30 days per notice | Tax Manager |

Pakistan's tax system is heavily WHT-driven; reconciliation between customer-deducted WHT and FBR records is critical to avoid double-counting.

## 6. Cross-Country Disclosures (CbCR, BEPS Pillar 2)

Once consolidated group revenue crosses thresholds, additional global disclosures activate:

- **Country-by-Country Reporting (CbCR):** Triggered at ~EUR 750M consolidated revenue. Below threshold currently but tracked.
- **BEPS Pillar 2 (Global Minimum Tax 15%):** Threshold EUR 750M. Tracked.
- **Master file / Local file (transfer pricing):** Threshold-dependent by country; AIFC and Kazakhstan trigger at lower thresholds.

The Master File is updated annually; Local Files are country-specific. Transfer pricing intercompany agreements (document 25) feed these filings.

```
ANNUAL FILING TIMELINE (group view)
Jan -- WHT recon, KYC refresh windows open
Mar -- Lebanon (CIT, FS), Pakistan FBR
Apr -- UAE VAT Q1
Jun -- AIFC participant return, FS due
Jul -- UAE VAT Q2, Pakistan WHT annual
Sep -- AIFC TP report, UAE CIT
Oct -- UAE VAT Q3
Dec -- AIFC sanctions attestation, Pakistan CIT
```

## Use Cases

**UC-1: Q1 UAE VAT filing.** Calendar fires 30-day alert April 1. Tax Manager pulls Q1 invoice register from ERP, validates, prepares return by April 15 (internal deadline), CFO signs April 22, filing submitted April 25 - 3 days before statutory deadline. Evidence stored in GRC platform.

**UC-2: AIFC annual participant return.** May 30 alert triggers Company Secretary to collect board-approved financials, file annual participant return by June 15 (internal). External counsel reviews; June 22 final filing. No fee assessed. Sanctions screening summary attached as supplementary.

**UC-3: Missed Pakistan WHT certificate.** Customer in Lahore submits WHT only after 60 days. Country Manager escalates per process, obtains certificate by day 75, reconciles in next UAE filing as DTA-credit claim. No penalty due to timely reconciliation; internal SLA breach logged for process improvement.

## Related Topics

- Document 21: Lebanon Market Entry
- Document 22: Kazakhstan + Central Asia Entry
- Document 23: Pakistan Market Entry
- Document 25: Intercompany Agreements

## Sources

- UAE Federal Tax Authority (FTA) regulations
- Lebanon Ministry of Finance circulars
- AIFC participant guidance documents
- Pakistan FBR notifications
- OECD BEPS Pillar 2 model rules
- Big-4 country tax guides 2025

## Audiences

CFO, Group Controller, Tax Manager, Country Accountants, Company Secretary, Compliance, External Tax Advisors, Internal Audit, Audit Committee.
