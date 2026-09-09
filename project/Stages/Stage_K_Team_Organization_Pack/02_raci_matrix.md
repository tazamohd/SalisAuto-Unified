# RACI Matrix

| | |
|---|---|
| **Audience** | Founder, function leads, operations, anyone unsure who decides or who must be told |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_org_chart_and_the_24_roles.md`, `03_team_rituals_and_communication.md`, `../Stage_E_Templates/01_entity_setup_checklist.md`, `../../2/MASTER_RBAC_MATRIX.md`, `/c/docs/_WRITING/_PROJECT_PLANS/26_corporate_legal_governance_manual.md` |

## Summary
This RACI assigns Responsible, Accountable, Consulted, and Informed for the company's recurring decisions and processes, and records the in-product approval ceilings that do the same job inside a customer's garage. It combines the decision-rights matrix from the governance manual, the operating cadences from the operations plan, and the approval ceilings from the live RBAC matrix. One Accountable per row is the rule.

## How to read and maintain it
- R: does the work. A: owns the outcome and signs off; exactly one per row. C: consulted before the decision. I: told after.
- Roles are company roles for sections 1 to 4 and product roles for section 5.
- Review quarterly with the OKR retro; change a row only with the Accountable person's agreement.

Legend for company roles: F = Founder / CEO; TL = Tech Lead; PM = Product Manager; DES = Product Designer; OPS = Head of Operations; FIN = Finance generalist (in-house accountant from Y2); CS = Head of Customer Success; MKT = Marketing Lead; SALES = AE / SDR; HR = Head of People (from Y2; OPS in Y1); BOARD = Board (post-seed).

## 1. Strategy and governance
| Decision or process | F | TL | PM | OPS | FIN | CS | MKT | SALES | BOARD |
|---|---|---|---|---|---|---|---|---|---|
| Annual company objectives | A/R | C | C | C | C | C | C | C | I |
| Quarterly key results | A | R | R | R | R | R | R | R | I |
| Material change of strategy | R | C | C | C | C | I | I | I | A |
| Fundraise terms | R | I | I | C | C | I | I | I | A |
| M&A | R | C | C | C | C | I | I | I | A |
| Board pack | A | R | R | R (consolidates) | R | R | R | R | I |
| Monthly investor update | A/R | C | C | C | R | C | I | I | I |
| Risk register refresh (quarterly) | A | R | C | R | C | C | I | I | I |

## 2. Product and engineering
| Decision or process | F | TL | PM | DES | OPS | CS | SALES |
|---|---|---|---|---|---|---|---|
| Product roadmap (now / next / later) | C | C | A/R | C | I | C | C |
| PRD approval | I | C | A/R | C | I | C | I |
| Architecture decision record | I | A/R | C | I | I | I | I |
| Release go / no-go | I | A | R | C | I | C | I |
| Sev-1 incident command | I | A/R | I | I | C | R (customer comms) | I |
| ZATCA conformance sign-off per release | I | A/R | C | I | C | I | I |
| Localisation completeness gate | I | R | A | R | I | I | I |
| Security and access review (quarterly) | I | A/R | I | I | R | I | I |

## 3. Go-to-market and customer
| Decision or process | F | PM | OPS | FIN | CS | MKT | SALES |
|---|---|---|---|---|---|---|---|
| List pricing change | A/R | C | C | C | C | C | C |
| Pricing exception under 10% | I | I | I | I | I | I | A/R |
| Pricing exception 10% to 20% | A | I | I | C | I | I | R |
| Pricing exception over 20% | A | I | I | C | I | I | R (Board informed) |
| Onboarding path assignment at intake | I | I | I | I | A/R | I | C |
| Renewal play (T-90 to T-7) | I | I | C | I | A/R | I | C |
| Churn loss-code analysis (monthly) | I | C | R | I | A | I | C |
| Campaign brief and content calendar | I | C | I | I | C | A/R | C |
| Press inquiry response | A | I | I | I | I | R | I |
| Customer Advisory Board session | A | C | R | I | R | I | I |

## 4. Operations, finance, people
| Decision or process | F | TL | OPS | FIN | HR | CS |
|---|---|---|---|---|---|---|
| Monthly close and VAT return by the 25th | I | I | A | R (with external accountant) | I | I |
| Zakat annual filing | I | I | A | R | I | I |
| GOSI by the 10th; Qiwa and Mudad | I | I | A | R | R | I |
| Vendor over SAR 50K | A | C | R | C | I | I |
| Vendor over SAR 250K | A | C | R | C | I | I (Board informed) |
| Hiring a function lead | A/R | C | C | I | C | I |
| Hiring within a function | I | A (own function) | A (own function) | I | R | A (own function) |
| Standard equity grant | A | C | R | C | R | I |
| Nitaqat tier check (monthly) | I | I | A | I | R | I |
| Backup restore drill (quarterly) | I | A | R | I | I | I |
| Policy review pass (annual, May) | A | C | R | C | C | I |
| Cap-table reconciliation (annual, April) | A/R | I | C | R | I | I |

## 5. In-product approval ceilings (customer's garage)
The platform enforces its own accountability through approval ceilings on estimates, purchases, and payments. From the live RBAC matrix:

| Role | Scope | Ceiling (SAR) |
|---|---|---|
| Owner / CEO | all | unlimited |
| Super Admin | platform | unlimited |
| Branch Manager | branch | 50,000 |
| Accountant | all | 25,000 |
| Procurement Agent | all | 20,000 |
| HR Manager | all | 15,000 |
| Storekeeper (parts) | branch | 10,000 |
| Service Advisor | branch | 5,000 |
| Technician | own | 0 |
| QC Inspector | branch | 0 |
| Receptionist | branch | 0 |
| Call Center Agent | all | 0 |
| Supplier | external | none |

Approve rights in the matrix: owner, manager, advisor (estimates and job cards within ceiling), qc (job cards), parts (approvals module), accountant (accounting, invoices, payments), procurement (procurement and network), hr (approvals module). A garage's own RACI for estimates is therefore: Service Advisor R, Branch Manager A above SAR 5,000, Owner A above SAR 50,000, Customer C (approval in portal), Technician I.

## Common conflicts and how the matrix resolves them
| Conflict | Resolution |
|---|---|
| Sales wants a discount above 10% to close | AE prepares the case; Founder decides; Finance consulted; logged and audited |
| Product wants to ship without full Arabic strings | Localisation gate is Accountable to Product but Responsible to Design and Engineering; the release does not ship until the missing-key check passes |
| Customer Success promises a feature date | Roadmap is Accountable to Product; CS is Consulted, not Accountable; the promise is corrected with the customer |
| Two leads both think they own a vendor | Operations is Responsible for vendor management; the spending function is Consulted; Founder Accountable above SAR 50K |

## Open items
- Assign the HR column to the Head of Operations until the Head of People joins in Y2 `[to confirm]`.
- Confirm whether the Compliance Officer (Y2 hire) takes Accountable for the ZATCA conformance row from the Tech Lead.
