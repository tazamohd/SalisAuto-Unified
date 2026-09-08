# SOP Template

| | |
|---|---|
| **Audience** | Operations, finance, customer success, HR, sales; anyone who owns a repeatable task |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_runbook_template.md`, `03_vendor_register_template.md`, `../Stage_E_Templates/02_compliance_register_template.md`, `/c/docs/_WRITING/_PROJECT_PLANS/25_knowledge_management_sop_library.md`, `/c/docs/_WRITING/_PROJECT_PLANS/08_operations_plan.md` |

## Summary
A standard operating procedure records how a repeatable task is done so that anyone with the right access can do it the same way. This template follows the SOP structure in the knowledge management plan (purpose, trigger, owner, inputs, steps, outputs, references, review, change log). The worked example is the monthly finance close covering ZATCA reconciliation and the VAT return.

## Purpose and when to use
Write an SOP when a task recurs, has more than three steps, or would be done differently by two people. The knowledge management plan targets 50 or more SOPs at launch across sales, customer success, operations, finance, people, and engineering. Store SOPs in the `07_Operations` or function area of the workspace, name an owner, and delete orphaned documents.

## Fill-in structure

| Field | Entry |
|---|---|
| SOP ID and title | |
| Purpose | One sentence on why the task exists |
| Trigger | Calendar date, event, or request that starts it |
| Owner | Named role |
| Inputs | Data, documents, access needed |
| Steps | Numbered, one action per step, with the check that proves it is done |
| Outputs | What exists at the end |
| Linked references | Plans, runbooks, policies, register rows |
| Last reviewed / next review | Dates |
| Change log | Date, change, author |

Rules: steps use verbs; every step that touches money, customer data, or compliance names a second person for review; no step embeds a credential.

## SALIS AUTO worked example: SOP-FIN-003 monthly close with ZATCA reconciliation and VAT return

| Field | Entry |
|---|---|
| Purpose | Close the month's books, reconcile e-invoicing with ZATCA, and prepare the VAT return so filing happens by the 25th |
| Trigger | First business day of each month |
| Owner | Finance generalist; reviewed by Head of Operations; external accountant prepares and submits the VAT return |
| Inputs | Billing system invoice run (1st), payment records, bank statements, ZATCA daily reconciliation reports, expense system approvals, AR aging |
| Outputs | Closed ledger within 10 business days of month end; VAT return prepared by the 25th; cash report to Founder; investor update figures |

### Steps
| # | Step | Check |
|---|---|---|
| 1 | Run the subscription invoice run on the 1st; confirm every active tenant has an invoice | Count of invoices equals count of active tenants |
| 2 | Run dunning on the 5th for failed payments (three-step sequence) | Dunning log shows each failed payment at step 1 |
| 3 | Review AR aging on the 7th; flag accounts over 30 days to Customer Success | AR aging report saved; flags logged |
| 4 | Reconcile ZATCA: compare every issued invoice against clearance (B2B, real time) and reporting (B2C, within 24 hours) status using the daily reconciliation reports | Clearance success at or above 99.5%; every exception has a ticket |
| 5 | Re-submit or correct any rejected invoices; issue credit notes where required | Exception list is empty or carried with owner and date |
| 6 | Weekly bank reconciliation completed for all weeks in the month | Unreconciled items under an agreed threshold `[to confirm]` |
| 7 | Approve the AP queue in the expense system; record vendor invoices | Weekly approval queue empty |
| 8 | Post payroll relay entries including GOSI (Saudi 9.75% employee plus 12.5% employer; non-Saudi 2% employer) paid by the 10th | GOSI receipt on file |
| 9 | Prepare the VAT working (15% output tax on invoices, input tax on eligible expenses) and send to the external accountant by the 20th | Accountant acknowledgement |
| 10 | External accountant prepares and submits the return by the 25th | Filed return saved to the compliance evidence folder; compliance register row C-002 updated |
| 11 | Produce the cash report for the Founder and the KPI figures for the investor update | Report sent; figures match the model |
| 12 | Archive the month's invoices to the 10-year financial record store | Archive job log confirms count |

### Linked references
Operations plan §5 (finance operations); financial plan §10 (tax); compliance calendar (monthly recurring); compliance register rows C-001 to C-004; runbook for the ZATCA queue backlog.

### Review
Last reviewed 2026-09-05; next review at the quarterly compliance refresh. Change log: 2026-09-05 created from plans 08, 25, and 95.

## SOP set to write next (from the knowledge management plan)
| Area | SOPs |
|---|---|
| Sales and marketing | Inbound lead handling; outbound sequence; demo prep; pricing exception approval; contract send; welcome email and WhatsApp; press inquiry |
| Customer success | Onboarding day 0 / day 1 / week 1 / day 30; health score recalibration; renewal play T-90 to T-7; expansion play; cancellation play |
| Operations and finance | Monthly close (this SOP); vendor onboarding; access review; incident post-mortem |
| People | Hiring loop; offer and Qiwa contract; onboarding day 0; offboarding and access removal |

## Open items
- Confirm the unreconciled-items threshold for step 6 `[to confirm]`.
- Confirm whether the external accountant or Finance holds the ZATCA portal access for re-submissions.
