# Pilot-workshop UAT pack

**حزمة اختبار القبول للورشة التجريبية**

**Status:** AUTHORED — ready to execute. **Execution and exit sign-off: [H] not done.** · Batch 12, pack RC2 (S14-T3)

This pack turns the 23 golden paths in [`project-control/GOLDEN_PATHS.json`](../../../project-control/GOLDEN_PATHS.json) into step-by-step human test cases, in English and Arabic, for a real workshop to run against a synthetic tenant before release.

The automated suite proves each golden path's screens render and refuse honestly. Most of those specs run against a build with no server behind it. This pack asks a different question: **can the people who will use SALIS AUTO every day do their work with it, in their language, on their devices?** Only the workshop can answer that.

> **[H] — human sign-off required.** Running UAT with a real pilot workshop and signing the [exit report](UAT_EXIT_REPORT_TEMPLATE.md) is the owner's and the pilot workshop's to do. Nothing in this repository records UAT as executed or passed until that signed report exists. An agent preparing this pack has not run it and does not claim it.
>
> **[H] — يتطلب توقيعًا بشريًا.** تنفيذ اختبار القبول مع ورشة تجريبية حقيقية وتوقيع [تقرير الخروج](UAT_EXIT_REPORT_TEMPLATE.md) من مسؤولية المالك والورشة التجريبية. ولا يُسجَّل اختبار القبول في هذا المستودع على أنه نُفّذ أو اجتيز حتى يوجد ذلك التقرير موقّعًا.

## Contents

| Document | What it is |
|---|---|
| [`scripts/`](scripts/) | The 23 UAT scripts, one per golden path (index below). |
| [`UAT_EXIT_REPORT_TEMPLATE.md`](UAT_EXIT_REPORT_TEMPLATE.md) | The bilingual exit report the owner and pilot workshop sign. |
| [`FEEDBACK_TRIAGE.md`](FEEDBACK_TRIAGE.md) | How a UAT finding becomes a `DEFECTS.json` entry. |
| [`.github/ISSUE_TEMPLATE/uat-feedback.yml`](../../../.github/ISSUE_TEMPLATE/uat-feedback.yml) | The GitHub issue form testers use to report a finding. |
| [`tools/uat/feedback-to-defects.mjs`](../../../tools/uat/feedback-to-defects.mjs) | The coordinator's importer from findings to the defect ledger. |
| [`server/scripts/uat-tenant.ts`](../../../server/scripts/uat-tenant.ts) | The generator for the synthetic UAT tenant. |

## Who does what

| Role | Who | Responsibility |
|---|---|---|
| UAT owner **[H]** | The repository owner | Approves the plan, accepts or rejects workarounds for P2 findings, signs the exit report. |
| UAT coordinator | Named by the owner (SALIS AUTO side) | Generates the tenant, hands out logins and the password, runs the platform-admin steps of UAT-15, triages findings, imports them into the ledger, compiles the exit report. |
| Pilot workshop testers **[H]** | Staff of the pilot workshop, one per role where possible | Execute the scripts on their own devices and record results. |
| Pilot workshop sign-off **[H]** | The workshop's owner or manager | Signs the exit report for the workshop. |

The scripts work best when each is run by the person who does that job: the service advisor runs the front-desk scripts, a technician runs UAT-04 and UAT-20, the accountant runs UAT-17.

## Setup — the UAT tenant

UAT runs on **one generated tenant with synthetic data only**, on a **staging** host the workshop can reach. Never run UAT on production data, and never type real customer details into the UAT tenant.

### 1. Generate the tenant (coordinator)

From `server/`, against the staging database:

```bash
export UAT_PASSWORD='…'      # one shared password, 12+ characters; never on the command line itself
npm run uat:tenant           # slug uat-pilot, seed 1
# or: npx tsx scripts/uat-tenant.ts --slug uat-pilot-2 --seed 7
```

What the generator does, and refuses to do:

- It creates **one new organization** (default slug `uat-pilot`), one branch, one login per role and the synthetic dataset below. Every row is written under the new organization's own tenant context, so row-level security itself refuses anything that would land in another organization. `server/tests/uat-tenant.test.ts` proves it.
- It **refuses** when `UAT_PASSWORD` is unset or fails the app's password policy. It never prints the password.
- It **refuses** when the slug, or any of its login addresses, already exists. It never deletes or replaces a tenant, because UAT evidence lives in it. Pick a new `--slug` instead.
- It **refuses** `NODE_ENV=production` unless both `--allow-production` and `UAT_ALLOW_PRODUCTION=yes` are given. It is intended for staging.
- The output is **deterministic**: the same `--seed` gives the same names, phones, plates and job-card codes. The CLI prints the job-card and document codes the scripts start from. With any seed other than 1, use those printed codes in place of the codes below.

### 2. Hand out access (coordinator)

Give each tester the UAT address, their login and the shared password **out of band** (in person or by phone). Never put the password in an issue, a chat, a script or the exit report.

| Role | UAT login (slug `uat-pilot`) | Demo-database equivalent (`server/scripts/seed.ts` `DEMO_USERS`) |
|---|---|---|
| owner | `owner@uat.salisauto.test` | `owner@salisauto.sa` |
| manager | `manager@uat.salisauto.test` | `manager@salisauto.sa` |
| advisor | `advisor@uat.salisauto.test` | `advisor@salisauto.sa` |
| technician | `technician@uat.salisauto.test` | `tech@salisauto.sa` |
| qc | `qc@uat.salisauto.test` | `qc@salisauto.sa` |
| parts | `parts@uat.salisauto.test` | `parts@salisauto.sa` |
| accountant | `accountant@uat.salisauto.test` | `finance@salisauto.sa` |
| hr | `hr@uat.salisauto.test` | `hr@salisauto.sa` |
| frontdesk | `frontdesk@uat.salisauto.test` | `frontdesk@salisauto.sa` |
| callcenter | `callcenter@uat.salisauto.test` | `calls@salisauto.sa` |
| procurement | `procurement@uat.salisauto.test` | `procurement@salisauto.sa` |
| supplier | `supplier@uat.salisauto.test` | `supplier@aljazira.sa` |
| customer | `customer@uat.salisauto.test` | `ahmed@example.sa` |
| superadmin | Not generated. The staging host's platform account, held by the coordinator, for UAT-15 steps 1–2 only. | `admin@salisauto.com` |

With any other slug the addresses are `<role>@<slug>.uat.salisauto.test`. The demo-database column is for a rehearsal on a developer's seeded database. Those accounts use the shared demo password, which is set only by `scripts/set-demo-passwords.ts`.

### 3. The synthetic data (seed 1)

Every name is built from a fixed list of first names and fictitious family names that mean "test", "sample" or "fictitious" (Al-Tajribi التجريبي, Al-Ikhtibari الاختباري, Al-Namoothaji النموذجي, Al-Wahmi الوهمي). Phones are in the reserved synthetic range `+966 50 000 0xxx`, plates are `UAT nnnn`, and emails end in `example.test`.

| Record | Data | Used by |
|---|---|---|
| Turki Al-Wahmi, +966 50 000 0244, UAT 2388 Nissan Patrol 2016 | Portal customer. Job card **B7E2D834** at Repair (UAT Technician). Approved estimate **EST-0002** (SAR 586.50). Policy **UAT-POL-0001**. | UAT-02, 03, 04, 11, 19 |
| Saud Al-Namoothaji, +966 50 000 0245, UAT 2389 Ford Explorer 2018 | Job card **66FCFEAB** at Quality Check (UAT Technician) | UAT-08, 19 |
| Khalid Al-Tajribi, +966 50 000 0246, UAT 2390 Toyota Camry 2019 | Job card **4D684E98** at Estimate, draft **EST-0001** (SAR 655.50) | UAT-05, 20 |
| Bandar Al-Ikhtibari, +966 50 000 0247, UAT 2391 Ford Explorer 2018 | Job card **AD5DF566** at Check-In | UAT-22 |
| Abeer Al-Wahmi, +966 50 000 0248, UAT 2392 Kia Sportage 2020 | Job card **F3DFA76C** at Inspection | spare |
| Reem Al-Namoothaji / Noura Al-Tajribi | Appointments tomorrow 09:00 Bay 1 and 11:00 Bay 2 (UAT Technician Two) | UAT-20 |
| Dana Al-Ikhtibari, Majed Al-Wahmi, Hessa Al-Namoothaji | Leads: new SAR 45,000 / qualified SAR 90,000 / proposal SAR 3,500 | UAT-10 |
| Faisal Al-Tajribi, +966 50 000 0254, UAT 2398 Hyundai Elantra 2016 | Job card **EC5F6EA1** at Delivery (completed, QC passed) | UAT-02 |
| Lama Al-Ikhtibari, +966 50 000 0255, UAT 2399 Lexus ES 2018 | No job card (kiosk walk-in) | UAT-23 |
| Parts | Eight `UAT-` parts with stock. Brake Pads Front (UAT) is 6 on hand against a reorder level of 12. | UAT-06, 07, 08 |
| Procurement | Suppliers UAT Parts Trading (synthetic) (supplier login) and UAT Spares Co. (synthetic). **PO-0001** approved, nothing received (SAR 1,449.00). **REQ-0001** submitted (SAR 2,800.00). | UAT-06, 07, 09, 21 |
| Other | Fleet UAT Fleet Services (synthetic) (SAR 20,000 contract), departments, four staff records, three training courses, two canned jobs, the core chart of accounts at zero balances, and the eight default services. | UAT-12, 14, 17 |

## Order of execution

The scripts share one tenant, so some read what others write. Run them in this order, or keep to the dependencies noted in each script's preconditions.

| Session | Scripts | Why this order |
|---|---|---|
| 1. Set-up | UAT-15, UAT-16 | The organization and users are confirmed before anyone relies on them. |
| 2. Front office | UAT-02, UAT-03, UAT-23, UAT-22, UAT-01 | UAT-02 reads B7E2D834 at Repair, before UAT-04 moves it. UAT-01 creates the invoice and payment that finance reads later. |
| 3. Workshop | UAT-05, UAT-04, UAT-20, UAT-08 | Estimate approval, the repair-to-QC hand-off, then the technician's own view. |
| 4. Parts | UAT-06, UAT-09, UAT-07, UAT-21 | Raise and approve, then receive against PO-0001. |
| 5. Office | UAT-10, UAT-11, UAT-12, UAT-13, UAT-14 | Independent of each other. |
| 6. Close | UAT-17, UAT-18, UAT-19 | Finance and reporting read everything the sessions above posted. |

## How to execute a script

1. Run each script **in Arabic first** (the product default), then repeat the steps the script marks for the other language. Each step gives the English label and the Arabic label as the screen shows it. Where the Arabic label could not be confirmed from the app's dictionary, the step says *(AR label: see screen)*: write down the label you actually see.
2. For every step, compare what happens with the **Expected result**. Write **Pass** only when it matches in every respect. Otherwise write **Fail** and put the difference in **Notes**. A step you could not reach is **Blocked**: say what stopped you.
3. Fill in the **Result** block at the end of the script: tester, date, build or commit (shown by the coordinator), environment URL, languages run, overall result and the issues you raised.
4. Screenshots help, but check them first: nothing but synthetic UAT data may be visible.

## How to report a finding

File each failed step as a GitHub issue with the **UAT feedback / ملاحظة اختبار القبول** form. Give the script ID, step number, expected and actual result, your severity guess, role, device and language. If the workshop cannot use GitHub, the coordinator collects the same columns in a spreadsheet. [FEEDBACK_TRIAGE.md](FEEDBACK_TRIAGE.md) describes how the coordinator triages findings and imports them into `project-control/DEFECTS.json`.

Severity follows the defect ledger's ratified scale (`DEFECTS.json` `policy.scale`):

| Grade | Meaning |
|---|---|
| P0 | Critical: personal-data exposure, cross-tenant access, authentication bypass, financial or inventory corruption, data loss, or production down. Stop-ship. |
| P1 | High: a core workflow broken with no workaround, an exploitable security weakness, or a wrong financial or tax figure. Blocks release. |
| P2 | Medium: degraded behaviour with a workaround, or a non-core feature broken. Scheduled. |
| P3 | Low: cosmetic, copy, translation or minor usability. Backlog. |

Any step that shows one customer, technician or supplier another party's data is P0, whatever else it shows.

## Script index

| ID | Golden path | Script | Main roles | Spec |
|---|---|---|---|---|
| UAT-01 | New customer to paid invoice | [UAT-01](scripts/UAT-01-new-customer-to-paid-invoice.md) | advisor, accountant | `app/e2e/new-customer-to-paid-invoice.spec.ts` |
| UAT-02 | Existing customer service | [UAT-02](scripts/UAT-02-existing-customer-service.md) | advisor | `app/e2e/existing-customer-service.spec.ts` |
| UAT-03 | Mobile customer booking | [UAT-03](scripts/UAT-03-mobile-customer-booking.md) | customer, frontdesk | `app/e2e/mobile-customer-booking.spec.ts` |
| UAT-04 | Technician job completion | [UAT-04](scripts/UAT-04-technician-job-completion.md) | technician, qc | `app/e2e/technician-job-completion.spec.ts` |
| UAT-05 | Customer estimate approval | [UAT-05](scripts/UAT-05-customer-estimate-approval.md) | advisor, manager | `app/e2e/customer-estimate-approval.spec.ts` |
| UAT-06 | Parts procurement | [UAT-06](scripts/UAT-06-parts-procurement.md) | owner, procurement, manager | `app/e2e/parts-procurement.spec.ts` |
| UAT-07 | Inventory receiving | [UAT-07](scripts/UAT-07-inventory-receiving.md) | procurement, parts | `app/e2e/inventory-receiving.spec.ts` |
| UAT-08 | Inventory consumption | [UAT-08](scripts/UAT-08-inventory-consumption.md) | parts, owner, technician | `app/e2e/inventory-consumption.spec.ts` |
| UAT-09 | Supplier order | [UAT-09](scripts/UAT-09-supplier-order.md) | supplier, procurement, manager, owner | `app/e2e/supplier-order.spec.ts` |
| UAT-10 | CRM lead conversion | [UAT-10](scripts/UAT-10-crm-lead-conversion.md) | owner | `app/e2e/crm-lead-conversion.spec.ts` |
| UAT-11 | Insurance claim | [UAT-11](scripts/UAT-11-insurance-claim.md) | accountant, owner, customer | `app/e2e/insurance-claim.spec.ts` |
| UAT-12 | Fleet contract | [UAT-12](scripts/UAT-12-fleet-contract.md) | owner | `app/e2e/fleet-contract.spec.ts` |
| UAT-13 | Loan workflow | [UAT-13](scripts/UAT-13-loan-workflow.md) | public, customer, owner | `app/e2e/loan-workflow.spec.ts` |
| UAT-14 | Employee onboarding | [UAT-14](scripts/UAT-14-employee-onboarding.md) | hr, advisor | `app/e2e/employee-onboarding.spec.ts` |
| UAT-15 | Organization / branch setup | [UAT-15](scripts/UAT-15-organization-branch-setup.md) | superadmin (coordinator), owner | `app/e2e/org-branch-setup.spec.ts` |
| UAT-16 | User invitation + RBAC | [UAT-16](scripts/UAT-16-user-invitation-rbac.md) | owner, new staff | `app/e2e/user-invitation-rbac.spec.ts` |
| UAT-17 | Accounting reconciliation | [UAT-17](scripts/UAT-17-accounting-reconciliation.md) | accountant | `app/e2e/accounting-reconciliation.spec.ts` |
| UAT-18 | Report generation | [UAT-18](scripts/UAT-18-report-generation.md) | owner, accountant | `app/e2e/report-generation.spec.ts` |
| UAT-19 | Customer portal | [UAT-19](scripts/UAT-19-customer-portal.md) | customer | `app/e2e/customer-portal.spec.ts` |
| UAT-20 | Technician portal | [UAT-20](scripts/UAT-20-technician-portal.md) | technician, owner | `app/e2e/technician-portal.spec.ts` |
| UAT-21 | Supplier portal | [UAT-21](scripts/UAT-21-supplier-portal.md) | supplier, procurement, owner | `app/e2e/supplier-portal.spec.ts` |
| UAT-22 | Call center | [UAT-22](scripts/UAT-22-call-center.md) | callcenter | `app/e2e/call-center.spec.ts` |
| UAT-23 | Kiosk | [UAT-23](scripts/UAT-23-kiosk.md) | frontdesk | `app/e2e/kiosk.spec.ts` |

## Entry criteria

UAT starts only when all of these hold:

- The release candidate build is deployed to the staging host, and its commit is recorded for the exit report.
- The automated golden-path suite is green for that commit (`project-control/GOLDEN_PATHS.json` shows every path PASSING for it).
- No P0 or P1 defect is open in `project-control/DEFECTS.json`.
- The UAT tenant has been generated on staging, and the coordinator has the generator's output (logins and record codes).
- Every tester has their login, the password (out of band), a device, and has read "How to execute a script" above.
- The messaging, email and payment providers on staging are confirmed as mock or unconfigured, so no message or charge can reach a real person.

## Exit criteria

UAT exits when all of these hold. The [exit report](UAT_EXIT_REPORT_TEMPLATE.md) records each of them.

- All 23 scripts have been executed, and each has a recorded overall result.
- No P0 or P1 finding is open.
- Every open P2 finding has a workaround the owner has accepted in writing, named in the exit report.
- P3 findings are recorded in the ledger and need not be fixed before exit.
- **[H]** The exit report is signed by the UAT owner and the pilot workshop.

## Authoring notes for the coordinator

While writing the scripts against the code, the author noticed the items below. They are **observations to confirm during UAT, not recorded defects**. The steps that cover them state the correct expected behaviour, so a tester who sees the problem fails the step and reports it in the usual way.

- Several Arabic dictionary entries look mistranslated for their context: "Decline" (UAT-05, UAT-16), "Welcome" on the technician and supplier portals (UAT-20, UAT-21), "What happened" on the insurance claim form (UAT-11), "Title" for a job title (UAT-14), and the "Auto Financing" heading (UAT-13).
- Some button labels reach the screen through a variable and have no Arabic entry, so they may show in English in the Arabic interface: Mark Repair Complete, Pass Quality Check, Send to Quality Check, Receive Stock, Consume and the movement dialog fields, and the two Add Staff sign-in options. The steps mark these *(AR label: see screen)*.
- The job card page has no link to the stage screens (check-in, inspection, quality check), so UAT-01 and UAT-04 type the address. Record whether the workshop finds that acceptable.
- A new job card has no screen for raising its estimate. UAT-01 step 8 records the honest empty state, and UAT-05 uses the seeded estimate. Record whether the workshop needs this.
