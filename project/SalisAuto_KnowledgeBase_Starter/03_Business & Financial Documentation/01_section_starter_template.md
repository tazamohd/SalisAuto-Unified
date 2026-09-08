# Section Starter Template — Business & Financial Documentation

| | |
|---|---|
| **Audience** | Writers and section owners producing pricing, billing, and value articles |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_seed_article.md`, `../README.md`, `../../SalisAuto Knowledge Base/03_Business & Financial Documentation/01_pricing_plans_explained.md` |

## Summary

This template is the skeleton for articles about money: what SALIS AUTO costs, what it guarantees, how billing works in both directions, and what it returns. Readers act on these numbers, so the template forces every figure to carry a currency, a source, and a date, and it requires discrepancies between sources to be surfaced rather than smoothed over.

## Article skeleton (copy from here)

```markdown
# <Title: a question the reader has, for example "Pricing Plans Explained" or "Understanding Your Invoice">

| | |
|---|---|
| **Audience** | <owners, finance staff, accountants, sales, customer success> |
| **Status** | Draft v1.0 |
| **Last updated** | <YYYY-MM-DD> |
| **Related** | <the tier article, the billing article, and one outside this section> |

## Summary
<2 to 4 sentences. State the currency used and the VAT rate.>

## <At a glance>
<One table: tiers, or invoice lines, or cost and benefit totals.>

## <What each item means>
<Line-by-line explanation, in a table or short numbered list.>

## <How it is calculated>
<Formulas in words; worked example with SAR figures.>

## <What to do>
<A short procedure: choose a tier, reconcile an invoice, run the model.>

## <Edge cases and exceptions>
<Service credits, downgrades, refunds, stub results, multi-currency.>

## Open items
<Bullets, or "None".>
```

## Writing guidance

1. **Currency on every number.** SAR unless the source is in USD (the financial plan and closure report are). Never mix currencies in one table without a column stating which.
2. **VAT is 15%, always shown.** A SAR 300 net line carries SAR 45 VAT and totals SAR 345. Use this example whenever you need one.
3. **Use the current tier names**: Basic, Standard, Premium, and bespoke Enterprise. Where a source uses older names (Premium for the middle tier) or in-app codes (STARTER, PRO, ENTERPRISE), add a one-line note rather than silently translating.
4. **Do not publish list prices** unless the price card is attached as a source and dated. Say "held by sales" otherwise.
5. **Quote SLAs exactly**: 99.5% / 99.9% / 99.95% uptime; 5% / 10% / 15% service credits; the production response-time table. Where the sales template differs, say the signed contract governs.
6. **Show the formula in words** before the worked example: uptime equals total minutes minus downtime minutes, divided by total minutes.
7. **ROI articles must show assumptions**, a blank template, and a sensitivity table. A single headline percentage without those is marketing, not documentation.
8. **Distinguish the two billing layers**: how the garage pays SALIS AUTO, and how the garage bills its customers. Say which layer a section is about in its first sentence.
9. **Compliance terms in Arabic form**: ZATCA, Fatoorah, Zakat, GOSI, Mada, STC Pay. Explain the three ZATCA steps (validate, QR, submit) when e-invoicing is mentioned.
10. **Never reproduce credentials.** Refer to `ZATCA_CSID` and `ZATCA_API_URL` by name only; never show values, certificates, or gateway keys.

## Required metadata

| Field | Rule |
|---|---|
| Audience | Name the financial decision the reader is making |
| Status | `Draft v1.0` until finance has reviewed; then `Published` |
| Last updated | ISO date; must be refreshed on any price-card, SLA, or tax change |
| Related | The tier article and the billing article must link to each other |

## Pre-publish checklist

- [ ] Summary states currency and VAT rate
- [ ] Every number has a currency and traces to a named source
- [ ] Tier names are current; older names and in-app codes noted once
- [ ] SLA figures match the SLA schedule; contract-governs sentence present where sources differ
- [ ] Worked example uses SAR and shows VAT
- [ ] ROI content includes assumptions, blank template, sensitivity
- [ ] Billing layer stated in the first sentence of each billing section
- [ ] No list prices without a dated price-card source
- [ ] No credentials, certificate values, or gateway keys
- [ ] Under 250 lines
- [ ] Folder README updated

## Open items

- Confirm the section owner and the finance reviewer for this folder `[to confirm]`.
