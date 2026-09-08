# Stage M Worksheet — Performance and Optimization

| | |
|---|---|
| **Audience** | Founder/CEO, Product Manager, Tech Lead, Head of Operations recording the measurement system |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_stage_checklist.md`, `../N Scaling and Growth/02_stage_worksheet.md`, `../../24_Analytics_Data_and_Reports` |

## Summary
Fill in the measurement principles, the data stack, the north star, the metric tree, the event convention, the experiment discipline, the rollout ladder, and the performance budget. SALIS AUTO examples come from the analytics plan, the experimentation framework, and the performance targets in the fact sheet.

## 1. Measurement principles

| Principle | Your wording | SALIS AUTO example |
|---|---|---|
| Metric before chart | | No dashboard is built until the decision it changes is named |
| Telemetry is a deliverable | | A feature ships with its events or it does not ship |
| Self-serve over heroics | | Anyone can answer their own question without asking the data owner |
| Privacy governs events | | Event payloads carry identifiers, never customer personal detail |
| Outcomes over vanity | | Activated tenants, not registered users |

## 2. Data stack

| Layer | Your choice | SALIS AUTO example |
|---|---|---|
| Sources | | Application PostgreSQL, product events, CRM, marketing, finance, support |
| Ingest | | Extract and load, scheduled |
| Store | | PostgreSQL until the volume justifies a warehouse |
| Transform | | Modelled marts for revenue, activation, and health |
| Present | | Lightweight business intelligence tool |
| Activate | | Reverse feed into operational tooling |

## 3. North star

| Element | Your entry | SALIS AUTO example |
|---|---|---|
| North star metric | | Weekly active garages issuing cleared invoices |
| Why this one | | It requires the workshop to have switched, not merely signed up |
| What it excludes | | Sign-ins, page views, registered users |

## 4. Metric tree

| Level | Your metrics | SALIS AUTO example |
|---|---|---|
| Strategic | | Paying tenants, recurring revenue, net and gross retention, acquisition cost and payback, activation rate, promoter score |
| Product | | Job cards and invoices per tenant per week, portal views per completed job, time to completion, share of tenants with more than one active user |
| Engineering | | Availability, median and 95th percentile latency, error rate, clearance success rate, deployment frequency and change failure rate |
| Commercial | | Revenue mix across subscription, transaction, advertising; expansion revenue share |

## 5. Activation definition

| Component | Your threshold | SALIS AUTO example |
|---|---|---|
| Signal 1 | | Job cards created on consecutive working days |
| Signal 2 | | Invoices issued and cleared |
| Signal 3 | | Technicians clocking against jobs |
| Signal 4 | | Customer notifications sending |
| Window | | Inside 30 days of go-live |

## 6. Event convention

| Rule | Your convention | SALIS AUTO example |
|---|---|---|
| Naming | | Past-tense verb on the object, for example job card created |
| Required properties | | Tenant, user role, surface, application version |
| Group properties | | Per tenant: tier, branch count, region |
| Prohibited | | Names, phone numbers, plate numbers, any customer personal data |

## 7. Experiment discipline

| Element | Your rule | SALIS AUTO example |
|---|---|---|
| Hypothesis form | | If we change X we expect Y by Z amount, because W |
| Unit of randomisation | | Tenant, because workshop behaviour is collective |
| Minimum duration | | 14 days unless the result is unambiguous |
| Stopping rule | | Fixed in advance; no stopping on a good first day |
| Decision | | Significant positive ships; negative stays off; inconclusive extends once then stops |
| Guardrails | | Clearance success, invoice accuracy, error rate, page load, ticket volume |

## 8. Rollout ladder

| Step | Your gate | SALIS AUTO example |
|---|---|---|
| Canary | | 10 percent for 24 hours |
| Expand | | 25 percent for 48 hours |
| Expand | | 50 percent for 48 hours |
| Full | | 100 percent with monitoring |
| Rollback trigger | | Any guardrail breach, immediately |

## 9. Performance budget

| Target | Your value | SALIS AUTO example |
|---|---|---|
| Initial load | | Under 3 seconds |
| API average | | Under 200 milliseconds |
| API 95th percentile | | Under 500 milliseconds |
| Database 99th percentile | | Under 2 seconds |
| Uptime | | 99.5 percent or better, up to 99.95 percent by tier |
| Resource headroom | | 30 percent on processor, memory, disk |

## 10. Review cadence

| Rhythm | Your owner | SALIS AUTO example |
|---|---|---|
| Weekly | | Funnel review, live experiments, anomalies |
| Monthly | | Adoption by feature, activation cohort, cost per tenant |
| Quarterly | | Retention cohorts, experiment retrospective, instrumentation debt |

## Open items
- Warehouse and business intelligence tool actually adopted `[to confirm]`.
- Confirm whether feature flagging supports tenant-level randomisation today `[to confirm]`.
