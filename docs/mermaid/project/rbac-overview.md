# RBAC Overview

15 roles, 32 permission modules, 6 grant letters (`v`/`c`/`e`/`d`/`a`/`x` — `d` is delete, `x` is export), 8 data scopes, and role-based SAR approval ceilings enforced identically on the client (`can()`) and the server (`requirePermission()` + PostgreSQL RLS). Source: `docs/19_SECURITY/RBAC_MATRIX.md` (generated from `packages/contract/src/rbac.ts`), `docs/system/architecture/auth-architecture.md`.

```mermaid
flowchart TB
    subgraph SCOPES["Data scopes (broadest to narrowest)"]
        PLATFORM["platform\nOwner — all orgs, all branches"]
        ALL["all\nSuper Admin — all branches in org"]
        ORG["org\nAccountant, HR, Procurement — all branches"]
        BRANCH["branch\nManager, Advisor, QC, Storekeeper,\nFrontdesk, CallCenter — own branch"]
        ASSIGNED["assigned\nTechnician — own jobs only"]
        EXTERNAL["external / self\nSupplier / Customer — own records only"]
        PLATFORM --> ALL --> ORG --> BRANCH --> ASSIGNED --> EXTERNAL
    end

    subgraph CEILINGS["Approval ceiling ladder (SAR)"]
        C0["QC, Receptionist, Call Center,\nSupplier, Customer, Technician: SAR 0"]
        C5["Service Advisor: SAR 5,000"]
        C10["Storekeeper: SAR 10,000"]
        C15["HR Manager: SAR 15,000"]
        C20["Procurement Agent: SAR 20,000"]
        C25["Accountant: SAR 25,000"]
        C50["Branch Manager: SAR 50,000"]
        CU["Owner / Super Admin: Unlimited"]
        C0 --> C5 --> C10 --> C15 --> C20 --> C25 --> C50 --> CU
    end

    subgraph ENFORCEMENT["Three enforcement layers"]
        L1["Layer 1: Route handler\nrequirePermission(principal, module, action)"]
        L2["Layer 2: PostgreSQL RLS\nSET LOCAL app.org_id / branch_id / scope"]
        L3["Layer 3: Field redaction\nredact() nullifies salary, cost, P&L fields"]
        L1 --> L2 --> L3
    end

    SCOPES -.derives row visibility for.-> L2
    CEILINGS -.gates the a grant.-> L1
```

## Full permission matrix

The 32 × 15 grant table is generated from `packages/contract/src/rbac.ts` into [`docs/19_SECURITY/RBAC_MATRIX.md`](../../19_SECURITY/RBAC_MATRIX.md) and is not copied here; the copy this page used to carry listed five grant letters and read `x` as delete.

## Approval ceilings

| Role | Scope | Ceiling (SAR) |
|------|-------|---------------|
| Owner / CEO | all | Unlimited |
| Super Admin | platform | Unlimited |
| Branch Manager | branch | 50,000 |
| Accountant | all | 25,000 |
| Procurement Agent | all | 20,000 |
| HR Manager | all | 15,000 |
| Storekeeper | branch | 10,000 |
| Service Advisor | branch | 5,000 |
| Technician | own | 0 |
| QC Inspector | branch | 0 |
| Receptionist | branch | 0 |
| Call Center Agent | all | 0 |
| Supplier | external | 0 |
| Customer | self | 0 |

Above a role's ceiling, an approval attempt returns **422 `approval_required`** (escalate), never 403 (denied) — see `docs/system/architecture/auth-architecture.md` §7.

## Segregation of duties (6 pairs)

| Actor A | Actor B | Enforced via |
|---|---|---|
| Raise Purchase Order | Approve Purchase Order | `submitted_by` != `approved_by` on `purchase_orders` |
| Create Supplier | Approve Payment | Different users required |
| Post Journal Entry | Approve Journal Entry | `submitted_by` != `approved_by` on `journal_entries` |
| Perform Repair | Pass Quality Check | `assigned_tech_id` != `qc_passed_by` on `job_cards` |
| Issue Stock | Adjust Stock Count | Different users for issue vs. adjust movements |
| Create Employee | Approve Payroll | Different users for `employees` CRUD vs `payroll_runs` posting |
