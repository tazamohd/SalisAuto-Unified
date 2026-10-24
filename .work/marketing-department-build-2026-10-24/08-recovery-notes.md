# Task 08 recovery notes

**Recovery date:** 24 October 2026  
**Workstream:** 08 — Measurement definitions and reproducible pricing economics  
**Status:** Prepared artifact; activation needs human approval and real operational evidence.

## Scope completed

Created only the missing Task 08 measurement/economics artifacts in `outputs/marketing-department-build-2026-10-24`:

- `08-measurement-economics.md` — measurement dictionary, source-of-truth event/register contract, attribution rules, revenue/cohort/CAC definitions, reconciliation close checklist, and activation backlog.
- `08-economics-inputs.json` — explicit, null-safe machine-readable input template.
- `08-economics.py` — standard-library-only `Decimal` calculator with fail-closed metric states and embedded unit checks.

Preserved `08-funnel-register.csv` as a one-line header-only template. Its SHA-256 after verification is `D34B8B49DDE9FD29BDB6284329720A075AF966090FAC97A83C15913156C85EAE`.

## Basis and limits applied

- Read the repository instructions, workstream execution brief, owner launch decisions, verified-claims register, retained pricing evidence, original Task 08 prompt block, local data-analysis guidance, finance guidance, and its data-source policy.
- No external research, network access, CRM/accounting/payment access, data collection, outreach, spend, publication, or repository source/config change was performed.
- Actual acquisition costs, paid customers, contracts, payments, recognized revenue, direct cost-to-serve, active accounts, and churn remain `null` in the input template.
- The owner’s SAR 8,000–10,000 monthly range for proposed December 2026–March 2027 is preserved solely as planning metadata. It is explicitly excluded from CAC and all actual economics.
- Essentials SAR 499/month, Professional SAR 999/month, Network SAR 2,499/month (up to three branches), and a 10% annual discount are explicitly labelled unapproved hypotheses before applicable VAT. They are not actual revenue, customer pricing, or application-plan mappings.
- No LTV/churn estimate is generated. The unresolved “zz market” phrase is not attributed to any provider, marketplace, or channel.

## Local commands and results

1. `py -3 outputs\marketing-department-build-2026-10-24\08-economics.py --run-checks`
   - Passed 4 embedded non-operating unit tests. Full command output: `08-recovery-checks.log`.
   - Covered missing inputs, nonpositive contribution/no negative payback, zero acquired customers/no zero CAC, and proposed annual price arithmetic.
2. `py -3 outputs\marketing-department-build-2026-10-24\08-economics.py --input outputs\marketing-department-build-2026-10-24\08-economics-inputs.json`
   - Wrote the local test result to `08-recovery-template-output.json`.
   - Period CAC, cohort CAC, account economics, and payback each returned `unavailable_missing_inputs`, as required for the null template.
3. Structural verification passed:
   - All four expected Task 08 output artifacts exist and are non-empty.
   - The CSV is still header-only and byte/character-equivalent to its original header.
   - The template’s real economics inputs remain null.
   - Annual hypothesis invoice arithmetic equals SAR 5,389.20, SAR 10,789.20, and SAR 26,989.20 before applicable VAT for Essentials, Professional, and Network respectively.

## Activation blockers / next actions

Human approval or evidence is still required for source systems and access, privacy/consent controls, acquisition and attribution taxonomy, customer/status definitions, activation definition, finance revenue/cost/VAT/refund policy, accountable reconciliation owners, final commercial scope/rates, product/domain/intake readiness, clarification of “zz market,” and populated reconciled operating data.
