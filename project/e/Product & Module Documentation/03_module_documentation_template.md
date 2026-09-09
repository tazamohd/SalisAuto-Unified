# Module Documentation Template

| | |
|---|---|
| **Audience** | Technical writers, product managers, engineers documenting a module |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_module_reference_summary.md](01_module_reference_summary.md) · [02_navigation_groups.md](02_navigation_groups.md) · [../Best Practices/01_documentation_best_practices.md](../Best%20Practices/01_documentation_best_practices.md) |

## Summary

With 156+ modules, every module page must look the same so a reader can find the route, the roles, the plan gate, the data it touches, and the endpoints it calls in the same place every time. This template defines the required sections, the rules for each, and a filled example. Copy the skeleton in section 2, complete every heading, and mark anything unknown `[to confirm]` rather than leaving it out.

## 1. Rules

1. One module per page; sub-features get H3 headings, not separate pages, unless they have their own route.
2. Exact UI labels in bold; routes in code style; endpoints in code style with method.
3. State the navigation group and position from the 18-group map.
4. State plan gating and role visibility explicitly, including "none".
5. State whether any screen shows sample data in the current build.
6. Refer to environment variables by name only; never include values.
7. Every page ends with Open items, even if the list reads "None".

## 2. Skeleton

```markdown
# <Module name>

| | |
|---|---|
| **Navigation group** | <#. Group name> |
| **Route(s)** | `/route` |
| **Roles** | <who sees it> |
| **Plan gate** | <tier or none> |
| **Phase** | <implementation phase> |
| **Status** | Live | Sample data | Roadmap |
| **Owner** | <product owner role> |
| **Last updated** | YYYY-MM-DD |

## Purpose
One paragraph: the job this module does and where it sits in the
Appointment → Estimate → Job Card → Invoice → Payment chain.

## Who uses it and when
Table: persona | trigger | outcome.

## Screen tour
Ordered list of the regions on the screen with exact labels.
`[Screenshot: ...]` placeholders where a capture will go.

## Key tasks
### Task 1 — <verb phrase>
Numbered steps. One action per step. Real labels.
### Task 2 — ...

## Statuses and rules
Table of statuses and allowed transitions, validation rules, limits.

## Data
Tables written to or read; key fields; tenancy note (scoped by garageId).

## API
Table: method | path | guard | purpose.

## Integrations and configuration
Which integrations the module depends on; env vars by name; what happens
when they are not configured.

## Saudi compliance notes
VAT, ZATCA, Hijri, Arabic, PDPL, labour law where relevant.

## Known limitations and sample data
Anything shown as preview data; features described as coming soon.

## Related
Links to manual chapter, help articles, training lesson, adjacent modules.

## Open items
```

## 3. Section guidance

| Section | Must include | Common mistakes |
|---|---|---|
| Purpose | The business job, not the technology | Listing features instead of purpose |
| Who uses it | At least two personas with triggers | Writing "all users" |
| Screen tour | Regions in reading order (top cards, toolbar, table, dialogs) | Describing a screen that has since changed |
| Key tasks | Three to eight tasks, each verifiable on the current build | Steps for buttons that do not exist |
| Statuses and rules | The transition table where one exists | Omitting terminal statuses |
| Data | Core tables and the tenancy key | Copying the whole schema |
| API | Only endpoints the screen calls, with guards | Pasting unauthenticated endpoints without a warning |
| Integrations | Named env vars, "not configured" behaviour | Values, keys, or URLs with secrets |
| Saudi compliance | The specific rule applied (15% VAT, 15-digit TRN, Hijri dual date) | Vague "compliant" claims |

## 4. Filled example (abridged): Gate Pass

| | |
|---|---|
| **Navigation group** | 10. Billing & Payments (issued from Invoices); verified at the exit |
| **Route(s)** | Invoice actions; verification screen |
| **Roles** | Issue: finance roles; Verify: ADMIN, MANAGER, ADVISOR |
| **Plan gate** | None |
| **Phase** | 3 Financial Management |
| **Status** | Live |

**Purpose.** A gate pass lets a customer collect a vehicle only after the invoice is paid. It closes the Invoice → Payment step with a physical control at the exit.

**Key tasks.**
1. Issue: confirm the invoice is **Paid**; choose **Issue gate pass**. Issuing is idempotent; an existing active pass is returned.
2. Retrieve: the active pass and QR can be fetched for the invoice to show or print.
3. Verify: staff scan or enter the pass code and choose **Verify**. A valid unused pass is marked used; expired or used codes are rejected.

**API.**

| Method | Path | Guard | Purpose |
|---|---|---|---|
| POST | `/api/gate-pass/issue` | authenticated | Issue for a paid invoice |
| GET | `/api/gate-pass/:invoiceId` | authenticated | Active pass for an invoice |
| POST | `/api/gate-pass/verify` | authenticated, role-restricted | Mark a pass used |

**Saudi compliance notes.** Invoice must be a ZATCA-validated tax invoice before payment is expected; pass QR is separate from the ZATCA QR.

**Open items.** Pass expiry duration `[to confirm]`.

## 5. Review checklist before publishing a module page

- [ ] Every heading from the skeleton present
- [ ] Route, group, roles, plan gate, phase filled
- [ ] Steps verified on the current build
- [ ] Endpoint guards stated; unauthenticated endpoints flagged
- [ ] No secrets or values; env vars by name
- [ ] Sample-data screens declared
- [ ] Arabic counterpart planned under the same page ID
- [ ] Links to manual, help article, and training lesson resolve

## Open items

- Confirm the canonical owner field values (product owner roles) for module pages.
- Decide whether module pages live in the docs repository or the knowledge-base platform.
