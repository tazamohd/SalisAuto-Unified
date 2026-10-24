# Nitaqat — Saudization Compliance: Full Treatment

**Regulatory authority:** Ministry of Human Resources and Social Development (MHRSD); MoL (Ministry of Labor) functions absorbed into MHRSD; Qiwa portal as digital channel; General Organization for Social Insurance (GOSI) for payroll-based headcount verification
**Primary instrument:** Nitaqat program established by Ministerial Resolution 4040 of 1442H (2021), as periodically updated; Saudi Labor Law Royal Decree M/51 dated 23/8/1426H, as amended
**Document audience:** HR module owners, payroll specialists, Nitaqat-band managers, compliance officers, sales engineers in HR-led conversations
**Related canonical topic:** `_TOPIC_FULL/17_hr_management.md`

---

## Executive Summary

Nitaqat is the Kingdom's primary mechanism for enforcing Saudization — the substitution of Saudi nationals into the private-sector labor force. It is a quota-and-banding scheme: every private-sector employer with five or more employees is rated by MHRSD into a colored band (Platinum, High Green, Medium Green, Low Green, Yellow, Red) based on the percentage of Saudi nationals on its payroll, weighted by sector and size band. The band determines what the employer can and cannot do — hiring foreign workers, renewing Iqamas (residency permits), transferring sponsorship, even bidding for government contracts are all gated by band. The 2021 redesign added economic-activity grouping (rather than a single national list), Nitaqat-mode dynamics (the "Sustainable Saudization" sub-program), and a far more granular calculation. The consequence for SalisAuto's HR module is significant: Saudization is not a "report-once" feature — it is a running calculation that affects daily HR decisions, escalates alerts as the band slips, and integrates with the Qiwa portal (for contracts and Iqama transfers), GOSI (for headcount verification), and the Absher platform (for individual employee actions). This document walks through the band mechanics, the auto-calculation that SalisAuto performs, the Iqama vs national-ID distinctions that matter for accurate headcount, GOSI integration mechanics, hiring-quota alerting, and MoL inspection readiness. It is the operational reference for any garage-customer conversation about HR fit.

---

## Table of Contents

1. Why Nitaqat Matters Commercially and Operationally
2. The Nitaqat Band Structure
3. Sector and Size-Band Classification
4. Headcount Mechanics: Who Counts, How, and When
5. Saudi National vs Iqama Holder vs GCC Citizen — the Identification Layer
6. GOSI Integration and the Verified-Headcount Source of Truth
7. Auto-Calculation of the Nitaqat Band Inside SalisAuto
8. Hiring-Quota Alerts and Iqama-Renewal Workflow Integration
9. Qiwa Portal Integration
10. MoL Inspection Readiness — Evidence and Audit Trail
11. Practical Use Cases
12. Related Topics & Cross-References
13. Sources & Further Reading
14. Audiences

---

## 1. Why Nitaqat Matters Commercially and Operationally

A garage in the Red band cannot renew Iqamas of its expatriate technicians; the Iqama renewals fail at the MHRSD portal. Within months, technicians become unable to work legally, must leave the country or transfer, and the garage's service capacity collapses. A Yellow-band garage can renew but not transfer; new hires are constrained. Green-band garages can do most things; Platinum-band garages enjoy expedited processing, priority in government contracts, and a positive signal in private-sector procurement.

For SalisAuto, this translates into a product requirement: the HR module must surface the **predicted next-month band** at all times so that the operator can take corrective action before the band slips. A garage owner who learns of a Yellow demotion via a failed Iqama renewal has already lost weeks; one who sees a downward trend in the dashboard and hires Saudis or restructures shifts has time.

Saudization is also strategic for SalisAuto's enterprise sales. Insurance networks, dealer groups, and fleet operators that contract with the government often require their service vendors to demonstrate a minimum Nitaqat band (typically Medium Green). The HR-module Nitaqat dashboard becomes a sales differentiator: "your suppliers' bands are visible and managed within the platform."

## 2. The Nitaqat Band Structure

Bands are ranked from best to worst:

| Band | Color | Status meaning | Privileges (summary) | Restrictions |
|------|-------|----------------|-----------------------|--------------|
| Platinum | Gold/Black | Top-tier Saudization | Priority Iqama processing, fast track sponsorship transfer, government-procurement preference, MHRSD priority service | Higher Saudization required |
| High Green | Green (high) | Above target | Normal privileges plus some expediting | — |
| Medium Green | Green | At target | Normal hiring and renewal | — |
| Low Green | Green (low) | Just at target | Normal privileges; close to slipping | — |
| Yellow | Yellow | Below target | Reduced Iqama renewal allowance; cannot transfer non-Saudi sponsorship in (cannot receive transfers); progressive restrictions | Hiring constraints |
| Red | Red | Significantly below target | No Iqama renewal; no new visa quota; no transfer-in; existing expatriate workforce attrition pressure | Severe operational impact |

The exact percentages required for each band depend on **(a)** the economic activity (each sector has its own table) and **(b)** the size band of the employer.

## 3. Sector and Size-Band Classification

The 2021 Nitaqat redesign abandoned the single national table in favor of activity-specific tables. The "Vehicle Maintenance and Repair" activity group (which captures most SalisAuto customers) has its own table. Size bands are commonly:

| Size band | Total employees |
|-----------|----------------|
| Very Small | 5–49 |
| Small | 50–249 |
| Medium | 250–499 |
| Large | 500–2,999 |
| Mega | 3,000+ |

The Saudization percentage required at each band-color combination is published by MHRSD and revised periodically. Indicative ranges for Vehicle Maintenance:

| Size band | Yellow→Low Green | Low→Medium | Medium→High | High→Platinum |
|-----------|-----------------|------------|-------------|---------------|
| Very Small | 5% | 10% | 15% | 20% |
| Small | 8% | 15% | 22% | 30% |
| Medium | 12% | 22% | 32% | 40% |
| Large | 18% | 30% | 42% | 50% |

(Exact thresholds are configurable in the system and updated when MHRSD revises the table.)

The SalisAuto Nitaqat module:

- Determines the **activity group** from the CR (Commercial Registration) primary activity code.
- Determines the **size band** from the verified headcount.
- Looks up the band thresholds from a configuration table updated by SalisAuto Operations whenever MHRSD revises them.
- Calculates the current Saudization percentage.
- Determines the current band and predicts the next-month band based on contract expiries, planned hires, and seasonal patterns.

A configuration table sits at `nitaqat_thresholds`:

```sql
CREATE TABLE nitaqat_thresholds (
  activity_group   VARCHAR(64) NOT NULL,    -- e.g. 'VEHICLE_MAINT'
  size_band        VARCHAR(16) NOT NULL,    -- 'VS','S','M','L','MEGA'
  band             VARCHAR(16) NOT NULL,    -- 'YELLOW','LOW_GREEN', ...
  min_pct          NUMERIC(5,2) NOT NULL,   -- inclusive lower bound
  max_pct          NUMERIC(5,2),            -- exclusive upper bound
  effective_from   DATE NOT NULL,
  effective_to     DATE,
  source_reference VARCHAR(128),            -- MHRSD circular ID
  PRIMARY KEY (activity_group, size_band, band, effective_from)
);
```

Effective-dating allows historical Nitaqat re-computation when MHRSD revises tables retroactively.

## 4. Headcount Mechanics: Who Counts, How, and When

The Nitaqat headcount is **not** "every person on the payroll." It is calibrated by formula:

**(a) Eligible employee** — an employee who is:
- 18 years or older,
- on an active employment contract (Qiwa-registered, post-Wage Protection System enrollment),
- contributing to GOSI for the period under measurement.

**(b) Saudi national** — counts as 1.0 toward the Saudization numerator, with weighting bonuses for:
- Saudi women (historically counted as 2 toward the numerator during specific MHRSD campaigns; weighting evolves);
- Saudi persons with disabilities (counted as 4 in some configurations under the Ministry's incentive programs);
- Saudis from underrepresented regions or returnees from outside.

**(c) Non-Saudi employee** — counts as 1.0 toward the denominator (total headcount). Some sub-categories are excluded — for example, certain religious-affairs visa categories.

**(d) Weighted Saudization Percentage** = (Weighted Saudi headcount) / (Total headcount).

**(e) Measurement window.** MHRSD computes the average over the preceding 26 weeks (the "Sustainable Saudization" model), not a point-in-time snapshot. This favors steady employers and penalizes those who hire Saudis temporarily just for inspection windows.

The 26-week running window means SalisAuto's headcount tracking must be **continuous, daily, with start/end dates per employment relationship**. The schema fragment:

```sql
CREATE TABLE employment_periods (
  id              BIGSERIAL PRIMARY KEY,
  employee_id     BIGINT NOT NULL REFERENCES employees(id),
  garage_id       INTEGER NOT NULL REFERENCES garages(id),
  contract_type   VARCHAR(32) NOT NULL,   -- FULL_TIME, PART_TIME, TEMP, etc.
  start_date      DATE NOT NULL,
  end_date        DATE,                   -- NULL if active
  qiwa_contract_id VARCHAR(64),
  saudi_weight    NUMERIC(4,2) NOT NULL,  -- e.g. 1.00, 2.00, 4.00
  is_saudi        BOOLEAN NOT NULL,
  is_gosi_enrolled BOOLEAN NOT NULL,
  exclusion_reason VARCHAR(64),           -- e.g. 'UNDER_18', 'EXEMPT_VISA'
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX emp_period_active ON employment_periods (garage_id, start_date, end_date) WHERE end_date IS NULL;
```

A daily job computes the running Nitaqat metrics:

```sql
-- pseudo-query
SELECT
  garage_id,
  AVG(saudi_weight) FILTER (WHERE is_saudi)    AS weighted_saudi_avg,
  AVG(1.0) FILTER (WHERE NOT is_saudi)         AS non_saudi_avg,
  ...
FROM employment_periods
WHERE active during [d-182, d]
GROUP BY garage_id;
```

The actual MHRSD calculation has additional nuance (e.g., a one-employee garage cannot be Platinum; first-year garages are exempt), captured in business-rule code.

## 5. Saudi National vs Iqama Holder vs GCC Citizen — the Identification Layer

A Saudi national is identified by **National ID (Hawiya)** — a 10-digit number beginning with 1 or 2. The number alone is not sufficient validation: SalisAuto verifies the National ID against the Absher / NIC platform via the integration layer to confirm name match and active status.

An expatriate is identified by **Iqama** — a 10-digit residency permit number issued by MHRSD via Jawazat. The Iqama has:

- An expiry date (renewable, typically yearly or two-yearly).
- A profession code (the work category on which the permit was issued).
- A sponsor link (the employer responsible for the Iqama).
- A status (active, expired, transferred, departed).

Iqama validity gates work eligibility. An expired Iqama makes the employee ineligible to work and removes them from Nitaqat headcount automatically until renewal.

A **GCC citizen** (Bahrain, Kuwait, Oman, Qatar, UAE) is identified by GCC passport and is treated for many Saudi labor purposes similarly to a Saudi citizen (work without Iqama), but does **not** count toward Saudization. GCC employees occupy a hybrid category that the HR module must handle distinctly.

The `employees` schema therefore carries:

```sql
CREATE TABLE employees (
  id              BIGSERIAL PRIMARY KEY,
  garage_id       INTEGER NOT NULL,
  full_name_en    TEXT NOT NULL,
  full_name_ar    TEXT NOT NULL,
  nationality     CHAR(2) NOT NULL,         -- ISO 3166-1 alpha-2
  identification_type VARCHAR(16) NOT NULL, -- 'NATIONAL_ID', 'IQAMA', 'GCC_PASSPORT'
  national_id     VARCHAR(10),
  iqama_number    VARCHAR(10),
  iqama_expiry    DATE,
  iqama_profession_code VARCHAR(16),
  passport_number VARCHAR(20),
  passport_expiry DATE,
  is_saudi        BOOLEAN GENERATED ALWAYS AS (nationality = 'SA') STORED,
  gender          VARCHAR(8),
  date_of_birth   DATE,
  disability_status BOOLEAN DEFAULT FALSE,
  ...
);
```

A trigger validates that:

- `is_saudi = TRUE` → `national_id` is present and `iqama_number` is null.
- `is_saudi = FALSE AND nationality NOT IN GCC` → `iqama_number` is present.
- `is_saudi = FALSE AND nationality IN GCC` → `passport_number` is present, no Iqama required.

A nightly job flags Iqamas expiring within 60/30/14 days to the HR module dashboard.

## 6. GOSI Integration and the Verified-Headcount Source of Truth

GOSI is the General Organization for Social Insurance — the social-insurance regulator. Every employer contributes for every employee; contribution rates differ for Saudis (higher; covers pensions, occupational hazards, unemployment via SANED) and non-Saudis (lower; occupational hazards only).

Headline contribution rates (subject to revision):

| Category | Employer share | Employee share | Total |
|----------|---------------|-----------------|-------|
| Saudi (pensions + occupational + SANED) | 11.75% | 9.75% | 21.50% |
| Non-Saudi (occupational hazards only) | 2.0% | 0% | 2.0% |

GOSI is the **authoritative headcount source** that MHRSD uses to verify Nitaqat. An employee enrolled in GOSI for the measurement period is counted; an unregistered worker is not. The product implication is that GOSI enrollment status feeds directly into the Nitaqat calculation, and any divergence between SalisAuto's headcount and GOSI's is a compliance risk.

SalisAuto's GOSI integration:

- A weekly export of payroll data is staged for GOSI submission (the submission itself remains a manual upload to the GOSI portal under most subscriptions; an API integration is available on enterprise tiers via the Saudi GOSI Subscribers' Service API).
- The export reconciles employee headcount, salary, contribution amounts, joiners, leavers.
- A reconciliation report flags discrepancies between SalisAuto's `employees` table and the GOSI portal's roster — for example, an employee who left SalisAuto but remains on the GOSI roster, or vice versa.
- The Nitaqat band displayed is annotated "based on GOSI verification as of [date]" with the reconciliation status.

For SMB customers without an enterprise GOSI API tier, the reconciliation is performed against a CSV exported from the GOSI portal and uploaded weekly.

## 7. Auto-Calculation of the Nitaqat Band Inside SalisAuto

The Nitaqat module presents three numbers at all times:

1. **Current band** — derived from the running 26-week weighted Saudization average against the activity/size-band threshold table.
2. **Today's snapshot** — the point-in-time Saudization percentage, as a forward indicator.
3. **Predicted next-month band** — the projected band given known events (Iqama expiries, planned hires, planned departures, contract-renewal dates within 30 days).

The prediction logic walks a forward simulation:

```
For each day d in [today, today + 30 days]:
  Apply: any planned hire effective <= d
  Apply: any departure effective <= d
  Apply: any Iqama expiry not yet renewed (employee becomes ineligible)
  Compute running 26-week average ending at d
  Compute Saudization %
  Determine band

Predicted next-month band = band on day (today + 30)
```

The simulation surfaces a list of band-affecting events with their dates and Saudization deltas. The HR-module dashboard widget renders:

```
+-------------------------------------------+
| NITAQAT BAND                              |
|                                           |
|    CURRENT:  [ Medium Green ]             |
|    SNAPSHOT: 23.4%                        |
|    26-WK AVG: 22.7%                       |
|                                           |
|    NEXT MONTH: [ Low Green ] ⚠            |
|                                           |
|    Drivers:                               |
|    - Iqama expiry (3 employees, Mar 15)   |
|    - Planned departure (1, Mar 22)        |
|    - Planned Saudi hire (1, Mar 25)       |
|                                           |
|    Recommendation:                        |
|    Hire 2 Saudi technicians by Mar 20     |
|    to maintain Medium Green.              |
+-------------------------------------------+
```

The dashboard is bilingual; Arabic is the binding rendering for any printed reports.

A historical view shows the 13-week moving Saudization line plotted against band thresholds, with annotations for headcount events.

## 8. Hiring-Quota Alerts and Iqama-Renewal Workflow Integration

The HR module integrates Nitaqat status with three operational workflows:

**Workflow A — New Hire.** Before a non-Saudi candidate can be added, the module simulates the resulting Saudization percentage and band. If the hire would push the garage into Yellow or Red, a hard warning is presented; the HR manager must explicitly acknowledge and document the rationale. The acknowledgment is logged.

**Workflow B — Iqama Renewal.** Sixty days before an Iqama expiry, the renewal workflow opens automatically. It checks:

- Is the garage in a band that permits Iqama renewal? (Red disqualifies.)
- Is the employee's profession code still valid for renewal? (Some professions are restricted to Saudis under the "Saudization of Professions" sub-program.)
- Are all employer obligations current (WPS compliance, GOSI contributions paid, no pending labor-court rulings)?
- Is the employee's medical-insurance enrollment current? (Mandatory for Iqama renewal.)

If all gates pass, the renewal is queued for submission via Qiwa. If any gate fails, the HR manager receives a remediation checklist.

**Workflow C — Departure.** When an employee resigns or is terminated, the module simulates the post-departure Saudization. If the departure would push the garage out of an acceptable band, it suggests:

- Holding the seat open for a Saudi replacement (versus rotating an expatriate in).
- Adjusting other planned departures.
- Triggering a recruitment campaign with a targeted hiring date.

A "Nitaqat Health Score" metric (a single 0–100 score combining current band, trend, and risk events) is presented at the top of the HR-module dashboard.

## 9. Qiwa Portal Integration

Qiwa is MHRSD's digital workforce-management platform. It now hosts employment contracts (which must be Qiwa-registered to be enforceable), Iqama transfers, work-permit issuance, and Nitaqat reports. Direct API integration with Qiwa is available to enterprise SalisAuto tenants; SMB tenants typically use the export/upload flow.

The integration surface:

| Qiwa operation | SalisAuto flow |
|----------------|----------------|
| Register a new employment contract | New-hire wizard generates a Qiwa-formatted contract, submits, stores returned contract ID |
| Iqama transfer (sponsorship transfer-in) | Workflow B above; the request is submitted to Qiwa; status polled |
| Work-permit issuance | Tied to the visa-quota record from MHRSD; SalisAuto tracks quota usage |
| Nitaqat report retrieval | Monthly fetch of the official Nitaqat status for reconciliation |
| Wage Protection System (WPS) compliance reporting | Monthly WPS file submission; SalisAuto verifies that salary disbursements match the WPS file |

WPS deserves special mention. WPS, run by SAMA in cooperation with MHRSD, requires all employers to disburse salaries via the banking system in a verifiable form. Non-compliance attracts fines and Nitaqat-band penalties. SalisAuto's payroll module produces the WPS file (a structured banking file) and reconciles bank-confirmed disbursements against the file.

## 10. MoL Inspection Readiness — Evidence and Audit Trail

MHRSD conducts both scheduled and unannounced inspections of workplaces. The inspector typically asks for:

- A list of all employees with national-ID/Iqama numbers, contract types, salary, GOSI contribution.
- Iqama validity for every non-Saudi.
- Qiwa-registered contracts for every employment relationship.
- WPS compliance for the last 12 months.
- Saudization composition.
- Working-hour and overtime records.
- Health-insurance enrollment for each employee.

SalisAuto's "MoL Inspection Pack" is a one-click report that compiles each artefact in PDF form, signed by the HR manager (digital signature) and timestamped. The pack is generated in Arabic and is structured to match the MHRSD inspector checklist.

The audit trail surfaces:

- Every employment-record change (hire, modification, termination) with actor, timestamp, before/after values.
- Every contract version (Qiwa-registered IDs and dates).
- Every Iqama renewal attempt and outcome.
- Every WPS submission and bank-confirmation reconciliation.
- Every Nitaqat band transition and the events that drove it.

Retention is seven years for these records (consistent with ZATCA and PDPL for related personal-data classes).

## 11. Practical Use Cases

**Use Case 1 — A garage chain expanding from Small to Medium size band.**

The chain has three branches with 240 employees and is hiring aggressively. Crossing 250 employees moves them from the Small to the Medium size band, where the Saudization threshold for Medium Green jumps from 22% to 32% — a 10-point increase. The dashboard surfaces a "Size-Band Transition Risk" alert at 240 employees. The HR manager plans the next 30 hires as 20 Saudi and 10 expatriate to land on the right side of the threshold. The simulation confirms post-transition band as Medium Green; without the planning, the chain would have crossed into Yellow.

**Use Case 2 — A Yellow-band garage attempting to recover.**

A 40-employee garage is in Yellow because its Saudization fell to 4% (below the 5% threshold) after a single Saudi technician departed and was replaced by an expatriate. The Iqama-renewal cycle for three expatriates begins next month. Yellow band restricts renewals: the garage can renew only a quota. The dashboard shows: "Of 3 pending renewals, 1 will be approved; 2 will be denied unless the band recovers." The HR manager hires 2 Saudis on accelerated 4-week onboarding. The post-hire simulation moves the garage to Low Green by week 3, enabling all renewals.

**Use Case 3 — Misclassified activity group.**

A multi-service garage was registered with a generic "Other Service Activities" CR code, applying the wrong Nitaqat threshold table — strict thresholds intended for hospitality. The Nitaqat module flagged the CR primary activity code as inconsistent with the operational activity (vehicle maintenance), recommending a CR amendment. After amendment, the applicable threshold drops by 7 percentage points and the garage moves from Yellow to Medium Green without any headcount change.

**Use Case 4 — Pre-inspection drill.**

An insurance partner notifies the garage that a MoL audit is scheduled in 30 days as part of network onboarding. The HR manager runs the "MoL Inspection Pack" preview. The system reports: 3 employment contracts not yet Qiwa-registered; 1 Iqama expiring during the inspection week; 2 WPS-reconciliation gaps from 11 months ago. The remediation queue closes all items before the inspection.

**Use Case 5 — A government tender requiring Medium Green minimum.**

A government tender for fleet maintenance requires Medium Green or above. The garage is currently at Low Green with a downward trend. The bid window is 8 weeks. The Nitaqat simulator runs scenarios: (a) hiring 3 Saudis pulls the band to Medium Green within 4 weeks; (b) delaying 2 expatriate hires by 6 weeks achieves the same effect with lower payroll impact. The garage chooses (b), bids, and wins.

## 12. Related Topics & Cross-References

**Within this theme:**
- `00_theme_overview.md` — full regulator map.
- `01_pdpl_personal_data_protection.md` — employee personal data is sensitive under PDPL; consent and TOMs apply.
- `07_moci_consumer_protection.md` — CR registration mechanics (activity coding affects Nitaqat thresholds).
- `08_momrah_municipal_compliance.md` — workshop license linkage.

**Canonical topic files:**
- `_TOPIC_FULL/17_hr_management.md` — primary HR module reference.
- `_TOPIC_FULL/13_the_24_roles.md` — HR Manager role.
- `_TOPIC_FULL/10_integrations.md` — Qiwa, GOSI, Absher integrations.
- `_TOPIC_FULL/16_accounting_and_finance.md` — payroll accounting.

**Sources in `_ORGANIZED/`:**
- `security_compliance/compliance_flows_and_guide.md` (Saudi Labor Law section, GOSI section).
- `user_guides/staff_and_hr_guide.md`.
- `business/financials_and_gtm.md` (cost of GOSI in unit economics).

## 13. Sources & Further Reading

- **Saudi Labor Law** — Royal Decree M/51 of 23/8/1426H, as amended; primary statute for employment.
- **Nitaqat Ministerial Resolution 4040 of 1442H** — the 2021 redesign establishing the activity-grouped band structure.
- **MHRSD Implementing Decisions** — periodic circulars updating bands and threshold tables.
- **Saudization of Professions Resolutions** — sub-programs Saudizing specific professional roles.
- **Wage Protection System (WPS)** — joint MHRSD/SAMA program.
- **GOSI Social Insurance Law** — primary instrument.
- **Qiwa Platform documentation** — qiwa.sa.
- **Absher / NIC** identity-verification platform — for National ID validation.
- SalisAuto internal: `17_hr_management.md`, `10_integrations.md`.

## 14. Audiences

- **HR managers and HR module power users** at SalisAuto customers.
- **Compliance officers** preparing for MHRSD inspections.
- **Finance teams** managing payroll, GOSI, and WPS.
- **Sales engineers** answering Nitaqat capability questions in RFPs.
- **Account managers** at enterprise garage chains with vendor-mandated band minima.
- **CEO / GM** at single-branch garages wanting to understand band restrictions on their workforce strategy.
- **Recruiting partners and labor agencies** working with SalisAuto-using customers.
