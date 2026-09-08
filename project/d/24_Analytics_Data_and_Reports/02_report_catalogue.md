# Report Catalogue

| | |
|---|---|
| **Audience** | Managers, owners, accountants, analysts, customer success |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_data_analytics_strategy.md`, `03_product_analytics_and_experimentation.md`, `../15_Command_Center_and_Dashboards/` |

## Summary

Every report the platform produces, what question it answers, who reads it, and how often. The catalogue exists so that a manager asking a question can find the report that already answers it rather than commissioning a new one.

## How to read the catalogue

A report earns its place by changing a decision. Reports that are produced and never acted on are removed rather than tolerated, because a dashboard full of unread charts trains people to ignore all of them.

| Column | Meaning |
|---|---|
| Question | The plain-language question the report answers |
| Reader | Who acts on it |
| Cadence | How often it should be looked at |

## Operations reports

| Report | Question | Reader | Cadence |
|---|---|---|---|
| Bay utilisation | Are the bays full, and when are they not? | Supervisor, owner | Daily and weekly |
| Job ageing | Which jobs have been open longer than they should be? | Supervisor | Daily |
| Technician utilisation | Who is productive, and who is waiting? | Supervisor, manager | Weekly |
| Jobs over estimate | Which jobs are running past the time we quoted? | Supervisor | Daily |
| Appointment adherence and no-shows | Are customers turning up? | Advisor, manager | Weekly |
| Quality control failures | What is being sent back, and why? | Supervisor | Weekly |
| Service mix | What work are we actually doing? | Owner | Monthly |

## Financial reports

| Report | Question | Reader | Cadence |
|---|---|---|---|
| Revenue by service type | Where does the money come from? | Owner, manager | Weekly and monthly |
| Gross margin by job | Which work is worth doing? | Owner | Monthly |
| Aged receivables | Who owes us, and for how long? | Accountant, owner | Weekly |
| Invoice clearance status | Has everything cleared with the tax authority? | Accountant | Daily |
| VAT summary | What is the tax position for the period? | Accountant | Monthly |
| Expenses by category | Where is the money going? | Owner, accountant | Monthly |
| Trial balance and statements | Do the books balance, and what do they say? | Accountant | Monthly |
| Payment method mix | How are customers paying? | Owner | Monthly |

## Inventory reports

| Report | Question | Reader | Cadence |
|---|---|---|---|
| Below reorder point | What is about to run out? | Parts staff | Daily |
| Stock valuation | How much capital is on the shelf? | Owner | Monthly |
| Slow-moving stock | What is not selling? | Owner, parts | Quarterly |
| Stock variance | Where did the count disagree, and why? | Parts, owner | After each count |
| Purchase order status | What is ordered and where is it? | Purchase agent | Daily |
| Supplier price comparison | Are we buying well? | Purchase agent, owner | Monthly |

## Customer reports

| Report | Question | Reader | Cadence |
|---|---|---|---|
| Customer lifetime value | Which customers matter most? | Owner, marketing | Quarterly |
| Retention and reactivation | Who has stopped coming back? | Marketing, advisor | Monthly |
| Satisfaction and promoter score | Are customers happy, and trending which way? | Owner, manager | Monthly |
| Estimate approval rate | How much quoted work converts? | Advisor, manager | Weekly |
| Loyalty programme performance | Is the programme changing behaviour? | Marketing | Quarterly |
| Referral performance | Where do new customers come from? | Marketing | Monthly |

## People reports

| Report | Question | Reader | Cadence |
|---|---|---|---|
| Attendance and timesheets | Who worked, when? | Manager, HR | Weekly |
| Payroll summary | What is the wage cost? | HR, owner | Monthly |
| Leave balances | Who is off, and when? | Manager | Monthly |
| Performance summary | How is each technician doing against their own trend? | Manager | Quarterly |
| Saudization ratio | Are we within our Nitaqat band? | HR, owner | Monthly |

## Executive reports

| Report | Question | Reader | Cadence |
|---|---|---|---|
| Executive summary dashboard | How is the business doing this week? | Owner | Weekly |
| Profit analysis | Where is profit made and lost? | Owner | Monthly |
| Business heatmaps | Where and when is demand concentrated? | Owner | Monthly |
| Multi-branch comparison | Which sites are performing, and which are not? | Multi-branch owner | Monthly |
| Key performance indicator dashboard | Are we hitting our targets? | Owner, manager | Weekly |

## Custom reports

The custom report builder covers questions the catalogue does not. The discipline that keeps it useful: name the decision the report will change before building it, bound it with a date range, and schedule it if it will be read more than twice. An ad hoc report run weekly is a scheduled report that nobody has saved yet.

## Common pitfalls

- **Two dashboards disagreeing.** Almost always a different date range or branch filter, not a defect. Check those first.
- **An unbounded query on a mature tenant.** The most common cause of a slow report.
- **Reports built for reassurance rather than decision.** They accumulate and drown the ones that matter.

## Open items

- Confirm which reports are available by subscription tier. `[to confirm]`
- Confirm export formats supported for the external accountant. `[to confirm]`
