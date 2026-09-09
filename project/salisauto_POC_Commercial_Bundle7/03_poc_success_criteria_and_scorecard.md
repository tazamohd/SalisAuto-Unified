# POC Success Criteria and Scorecard

| | |
|---|---|
| **Audience** | Account executives, Customer Success managers, the prospect's pilot lead and executive sponsor |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_poc_proposal_template.md`, `02_pilot_agreement_outline.md`, `04_commercial_offer_and_pricing_sheet.md`, `../2/case-study-template.md` |

## Summary

A pilot without agreed criteria ends in opinions. This document explains how to choose five or six measurable criteria with the prospect before Day 0, how to capture baselines, how each criterion is measured inside SALIS AUTO, and how the Day-30 readout turns the scorecard into one of three decisions: renew, upgrade, or part ways. It also lists the activation signals that predict retention, so Customer Success can intervene during the pilot rather than after it.

## 1. Principles for choosing criteria

1. **Use the prospect's own numbers.** The enterprise playbook rule applies to every pilot: baselines come from discovery, not from our ROI model.
2. **Five or six criteria, no more.** Three outcome criteria (money, time, compliance), two adoption criteria (are people using it), one satisfaction criterion.
3. **Every criterion has a source inside the product.** If the platform cannot report it, it is not a pilot criterion.
4. **Targets are conservative.** Present conservative, base, and aggressive scenarios in the business case, but score the pilot against the conservative figure.
5. **Agree the sheet before Day 0.** The scorecard is Annex A of the pilot agreement and is signed by the pilot lead.

## 2. Criteria library

Pick from this library; adapt wording to the prospect. Baselines marked "discovery" are collected before Day 0.

### Outcome criteria

| Criterion | Baseline source | Typical target | Measured in SALIS AUTO |
|---|---|---|---|
| Invoices cleared with ZATCA on day of issue | Discovery (how invoices are issued today) | ≥ 95% of invoices | Saudi compliance dashboard; ZATCA validate → QR → submit status per invoice |
| Time from job completion to invoice issued | Discovery (sample of last 20 jobs) | Same day | Job-card completed timestamp vs invoice issued timestamp |
| Appointment no-show rate | Discovery (last 4 weeks of the diary) | 40 to 60% reduction | Appointments report; status history |
| Bay or technician utilisation | Discovery or first-week dashboard reading | +10 to +20% | Dashboard technician utilisation; BI technician-utilisation report |
| Parts upsell attach rate on job cards | Discovery estimate | +20% | Job-card parts lines vs jobs |
| Duplicate or emergency parts orders | Discovery count | Zero in weeks 3 and 4 | Purchase orders and low-stock alerts |
| Estimate to job-card conversion | Discovery (quotes given vs accepted) | Visible and trending up | Estimates funnel statistics |
| Outstanding receivables over 30 days | Accountant's ledger | Reduced by pilot end | Accounts receivable aging |

### Adoption criteria

| Criterion | Target | Measured in SALIS AUTO |
|---|---|---|
| Named pilot users logging in each week | 100% by week 2 | Admin user activity and audit trail |
| Jobs opened as job cards (not on paper) | ≥ 90% of jobs from week 2 | Job-card count vs the diary |
| Jobs with a customer tracking link generated | ≥ 80% | Job-card tracking events |
| Technicians clocking in on mobile | 100% of shifts from week 2 | Attendance records (GPS-verified clock-in) |
| Customer messages sent through WhatsApp or SMS templates | ≥ 1 per completed job | Messaging statistics |

### Satisfaction criteria

| Criterion | Target | Measured by |
|---|---|---|
| Pilot lead rating at readout | ≥ 4 of 5 | Readout survey (one question per role) |
| Would recommend to another garage owner | Yes | Readout question; feeds the reference programme |

## 3. Baseline capture checklist (before Day 0)

- [ ] Last 4 weeks of appointments: booked, attended, no-show.
- [ ] Last 20 completed jobs: completion date, invoice date, invoice cleared date.
- [ ] Count of parts orders and any duplicates or emergency purchases in the last month.
- [ ] Number of technicians, bays, and the owner's own estimate of utilisation.
- [ ] Current cost of tools being replaced (accounting software, booking app, messaging, spreadsheets) for the software-consolidation line of the ROI model.
- [ ] Who issues ZATCA invoices today and how many days late they typically are.

## 4. Scoring rules

Each criterion is scored at the Day-30 readout:

| Score | Meaning |
|---|---|
| Met | Target reached or exceeded, evidence exported from the product |
| Partly met | Clear improvement over baseline but target missed |
| Not met | No meaningful change, or the workflow was not adopted |

Decision guidance:

| Scorecard result | Recommended outcome |
|---|---|
| All outcome criteria Met or Partly met, adoption ≥ 80% | **Upgrade** to Standard or Premium on an annual term |
| Majority Met, adoption weak | **Renew** monthly for one more cycle with an adoption plan |
| Outcome criteria Not met because of adoption failure | **Renew** only if the sponsor commits named time; otherwise part ways |
| Outcome criteria Not met despite adoption | **Part ways**; log the loss review and roadmap gaps |

Sales KPIs this feeds: demo to pilot conversion target of at least 40%, pilot to paid conversion of at least 70%, and sales-cycle targets of under 14 days for the entry tier and under 30 days for the mid tier.

## 5. Scorecard template

```
PILOT SCORECARD — {{Prospect}} — Pilot period {{start}} to {{end}}
Pilot lead: {{name}}    CSM: {{name}}    AE: {{name}}

#  Criterion                              Baseline   Target   Wk1   Wk2   Wk3   Day30   Score
1  ZATCA same-day clearance               ...%       ≥95%     ..    ..    ..    ..      Met/Partly/Not
2  Job complete → invoice issued          ..h        same day
3  No-show rate                           ..%        −40%
4  Users active weekly                    0          100%
5  Tracking links sent per job            0%         ≥80%
6  Pilot lead rating                      n/a        ≥4/5

Evidence exports attached: [ ] compliance dashboard  [ ] appointments report
                           [ ] job-card report        [ ] user activity
Decision: [ ] Renew   [ ] Upgrade to ______   [ ] Part ways
Signed: {{sponsor}}   {{AE}}   Date: {{date}}
```

## 6. Weekly check-in agenda (Days 10, 17, 24)

1. Scorecard update (10 minutes): read the week's numbers straight from the product.
2. Blockers (10 minutes): data gaps, users not logging in, a workflow that does not match the shop.
3. Activation checklist (5 minutes): garage profile complete, VAT and TRN set, all users created with correct roles, first live invoice cleared, first WhatsApp template sent, first tracking link opened by a customer.
4. Next week's focus (5 minutes): one adoption push per role.

Early-warning signals that predict a failed pilot: no live invoice by Day 10, technicians still on paper by Day 14, sponsor absent from two check-ins.

## 7. Day-30 readout agenda (45 minutes)

| Minutes | Item |
|---|---|
| 0 to 5 | Recap of the pain points from discovery |
| 5 to 20 | Scorecard walk-through with product evidence on screen |
| 20 to 30 | ROI in the prospect's numbers (see `04_commercial_offer_and_pricing_sheet.md`); conservative scenario first |
| 30 to 40 | Offer: tier, term, price, implementation plan, Customer Success handoff within 7 days |
| 40 to 45 | Decision recorded; next steps and dates |

## Open items

- Whether the readout survey is run inside the product (CSAT survey module) or by form `[to confirm]`.
- Standard evidence export format for the scorecard (PDF from reports vs CSV) `[to confirm with Customer Success]`.
