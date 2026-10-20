# Employee performance KPIs — open questions

Raised by **CC-02** (expected duration and technician KPIs, checklist W3), 2026-10-20.
Nothing here has been confirmed with an authority or with counsel.

## What CC-02 built

`GET /reports/technician-leaderboard` ranks named technicians of one workshop by
six figures computed from that workshop's own records:

| Figure | Divided from | Recorded in |
|---|---|---|
| Productivity | expected job minutes / clocked attendance minutes | `job_cards.expected_minutes`, `time_clock_entries.worked_minutes` |
| Efficiency | expected job minutes / net timer minutes | `job_cards.expected_minutes`, `job_time_entries.net_minutes` |
| Rework | comebacks / completed jobs | `job_cards.redoes_job_card_id` |
| Quality | completed jobs with no comeback / completed jobs | `job_cards.redoes_job_card_id` |
| Attendance | clocked attendance minutes / published rostered minutes | `time_clock_entries`, `staff_schedules` |
| Rating | customer rating sum / rated jobs | `customer_feedback.rating` |

The formulas live in `packages/contract/src/rules/technician-kpis.ts` and are
printed in the screen's own help text. The endpoint is gated on `hr:v`, which in
the static matrix (`packages/contract/src/rbac.ts`) is held by **owner, manager,
accountant and hr**, plus the all-access QA account `test` and — read-only, and
across tenants — the platform `superadmin`. That is narrower than the technician
roster's own `technicians:v` (which advisor, technician, qc and frontdesk also
hold), and the two platform-side holders are named here rather than glossed
because "who can see an employee's performance figures" is exactly the question
a PDPL notice has to answer. A tenant may narrow any of these cells further in
its own `rbac_matrix`.

## Open questions

1. **PDPL notice (G-07).** Does ranking named employees by productivity,
   efficiency and attendance require its own privacy notice to those employees,
   separate from the customer-facing privacy policy? Nothing in the product
   tells a technician that these six figures are computed about them. Counsel to
   confirm; no code change was made on an assumption either way.
2. **Attendance is not a compliance figure (G-04).** The attendance percentage
   divides clocked minutes by *published rostered* minutes. It is not a
   working-hours declaration, and it is not reconciled with anything a labour
   authority defines. Before any screen or export calls it compliance, the
   authority's own definition of working hours, overtime and rest has to be
   obtained — which is G-04 and `docs/gov-access/labour-systems.md`.
3. **Does an employee have a right to see, or contest, their own row?** The
   endpoint currently serves the whole board to the `hr:v` audience and no row to
   the technician it is about. Whether a technician may read their own figures,
   and what happens when they dispute the expected duration someone else set, is
   a product and a legal question, not a code question. `expected_set_by` on the
   job card exists so the question is answerable at all.
4. **Retention.** The figures are derived at read time and nothing is stored, so
   there is no KPI retention period to set — but the records behind them
   (`time_clock_entries`, `job_time_entries`, `job_cards`) have their own, and no
   task has set one. Related to OC-03's erasure plan.
