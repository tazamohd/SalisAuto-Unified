# The SALIS AUTO plan catalogue — pricing and features

**Status:** proposed prices, derived here from a market study rather than stated by the
business. **Owner:** commercial. **Date:** 2026-11-03.

`drizzle/0088_saas_plans.sql` created the `saas_plans` catalogue and deliberately shipped it
empty, because "what a plan costs and how many seats it carries are product facts nobody in
this repository has stated, and a migration is the wrong place to make them up." The seed
inserted two code-only rows (`starter`, `enterprise`) with every price and limit column NULL,
and `routes/subscription.ts` served `organizations.plan` and nothing else.

This document is the missing product fact. It states four tiers, what each one costs, what each
one includes, and — this is the part that makes the numbers reviewable rather than invented —
the benchmark set and the pricing method each number comes from. `drizzle/0146_saas_plan_catalogue.sql`
loads exactly what is written here, and nothing that is not.

Three of the tiers are already published. `SALISCO_WEBSITE_CONTENT_EN.md` §11 ("Flexible Plans
for Every Stage of Growth") describes **Essential**, **Professional** and **Enterprise**, and
carries a publishing note: "Final prices should only be displayed after plan scope and commercial
terms have been approved." Two screens in the app already ship the same three names and their
feature lists — `app/src/screens/public/Pricing.tsx` and `ComparePlans.tsx` — and both
deliberately publish **no** numbers, for the reason `LEGAL_REVIEW_REQUIRED.md` records: an
unverified commercial figure on a live page. So the tier names, their order, the single-branch
Essential, the multi-branch Professional and Enterprise's "unlimited branches and users" are not
decided here; they are read off what is already published, and the catalogue is made to agree with
them. The fourth tier, **Custom**, is quote-only and carries no price at all. The two seeded codes
`starter`/`enterprise` are reconciled in §7.

**The prices below do not go on the public pages.** The catalogue carries them and the
authenticated tenant screen shows them; `Pricing.tsx` and `ComparePlans.tsx` keep routing to
sales, unchanged, until §8.1 is signed off.

---

## 1. The benchmark set

Every figure below is a third-party or vendor-published number gathered on 2026-11-03, converted
at the pegged rates SAR 3.75/USD and SAR 1.021/AED. Comparison sites in this category are often
run by competitors and several could not read a vendor's live pricing page, so each row is a
**reference point, not a verified quote**. Confirm before any of this is printed on a public
price list.

### 1a. Dedicated shop/garage management software (the direct comparison)

| Vendor | Market | Plan | Published | SAR/month | Metric |
|---|---|---|---|---|---|
| Tekmetric | US | Start | $179 annual / $199 monthly | 671 / 746 | per shop |
| Tekmetric | US | Scale | $409 annual / $439 monthly | 1,534 / 1,646 | per shop |
| AutoLeap | US | Essentials | $179 annual | 671 | per shop, flat |
| AutoLeap | US | Elite | $449 | 1,684 | per shop |
| Shopmonkey | US | Basic | $215 annual / $239 monthly | 806 / 896 | 3 users, +$20 (SAR 75)/user |
| GRX | UAE | standard | AED 600 + VAT | 613 | per garage |
| MySyara OS / EZ Garage | UAE | Professional | AED 749 | 765 | per garage |
| AutoSuite (SAFO) | UAE/ME | Essential → Advanced | AED 833 → 4,162 | 851 → 4,250 | per garage |
| Capterra listings | Gulf / UAE | — | $80 / $100 | 300 / 375 | per month |
| Autodots | KSA | starter | free tier, SAR pricing, ZATCA fields | — | — |
| SAQR Garage | UAE | perpetual | AED 5,000 one-time | — | one-time |

One guide puts the practical band for a fully-featured cloud system for an independent UAE garage
at **AED 400–1,500/month → SAR 408–1,532**. That band, and the AED 613–765 cluster inside it, is
the closest thing to a regional market price for this product.

### 1b. Saudi business software the same buyer already pays for (the price-expectation anchor)

| Vendor | Plan | SAR/month (monthly / annual) | Users | Note |
|---|---|---|---|---|
| Wafeq | Starter | 119 | — | no ZATCA Phase 2 |
| Wafeq | Plus | 149 / 119 | 5 | Phase 2 starts here |
| Wafeq | Premium | 249 / 199 | 20 | |
| Qoyod | Basic → Pro | 120 → 330 (one source: single plan at 199) | — | Phase 2 from Pro |
| Daftra | Basic → Comprehensive | 95/120 → 320 | 1 → | Basic capped at 100 invoices/month |
| Zoho One | all-employee | ~140 /employee | — | reseller-dependent |
| Odoo | Standard → Custom | ~63 → 96 /user | — | geo-priced; Community free |

These are **accounting** products, not workshop systems: they invoice and file, they do not run a
bay, a technician, a parts shelf or a customer portal. They matter because they set what a Saudi
SMB believes software costs — roughly **SAR 120–330/month** — which is the floor any SALIS tier
has to clear credibly, not the band it should sit in.

---

## 2. The method

Eight steps, applied in order. Each price below is traceable to them.

1. **Competitive reference pricing.** Position against §1a (the direct category: SAR 408–1,532
   regional, SAR 671–1,684 US), not §1b (accounting, SAR 120–330). SALIS is a workshop platform
   with 38 permission modules, multi-branch tenancy, ZATCA Phase 2 invoicing, four portals,
   inventory and HR — a strict superset of what the §1b products do.
2. **Economic value to the customer.** The next-best alternative for a Saudi workshop today is
   an accounting SaaS (SAR 120–330) **plus** a garage system (SAR 613–765) **plus** spreadsheets
   and WhatsApp for the rest. Reference value of the bundle SALIS replaces: **SAR 735–1,095/month**,
   before counting the integration cost of running two systems that do not share a customer record.
3. **Good-better-best, plus a quote tier.** Three published tiers is the standard ladder and is
   what the website already promises; a fourth quote-only tier absorbs the fleet, network and
   vertical deals that should never be self-served at a list price.
4. **Price metric: per organization, with included branch and user ceilings.** Per-seat is
   rejected deliberately — a Saudi workshop has many technicians who must clock in (`timeclock`)
   and use the technician portal, and per-seat pricing would charge the customer for exactly the
   adoption the product depends on; Shopmonkey's +SAR 75/user is the friction being avoided. Pure
   per-branch is rejected too, because the published pages already promise a single-branch
   Essential, a multi-branch Professional and an unlimited Enterprise, and a per-branch price list
   cannot say that. So the metric is one subscription per tenant with the ceilings the pages
   already state, which also gives the volume-discount shape this category expects: Tekmetric's
   own incremental shop is +$70 against a $439 first shop.
5. **Fence design.** 549 → 1,249 is 2.28×; 1,249 → 2,299 is 1.84×. Spacing of this order makes the
   middle tier read as the rational choice rather than a compromise, which is where a
   good-better-best ladder is meant to put the median buyer. A top step much below ~1.5× would
   break that: Enterprise adds unlimited branches and eleven modules, and if it cost only a third
   more than Professional then nobody who could afford Professional would stop there — the middle
   tier would become a formality on the way up rather than a tier that holds the median buyer.
   That was the decisive objection to a 1,746 Professional against a 2,299 Enterprise (1.32×),
   considered and rejected in §10.
6. **Price points in the local convention.** Saudi SaaS prices end in 9 (Wafeq 119/149/199/249,
   Qoyod 199, Daftra 95/155/225). Every figure here follows it.
7. **Annual prepay at roughly two months free.** 459 / 1,039 / 1,899 monthly-equivalent, which is
   16.4% / 16.8% / 17.4% off — the price points are held to the ending-9 convention rather than to
   an exact percentage. Milder than the ~20% the Wafeq and Qoyod ladders use: it buys the
   working-capital and churn benefit without training the market to wait for a discount.
8. **Unit-economics guardrails**, checked in §6: gross margin ≥ 75%, CAC payback < 12 months,
   and price as a share of the customer's own revenue inside the 1–3% software norm.

---

## 3. The four tiers

Prices are **SAR per organization per month, excluding 15% VAT**, with the branch and user
ceilings each tier includes. The catalogue stores minor units
(halalas), as all money in this schema does. "Annual" is the monthly-equivalent when 12 months
are prepaid; the stored `annual_price_halalas` is the full 12-month amount.

| | **Essential** | **Professional** | **Enterprise** | **Custom** |
|---|---|---|---|---|
| code | `essential` | `professional` | `enterprise` | `custom` |
| Arabic | الأساسية | الاحترافية | المؤسسات | المخصصة |
| Monthly | **SAR 549** | **SAR 1,249** | **SAR 2,299** | quote |
| Annual (per month) | SAR 459 | SAR 1,039 | SAR 1,899 | quote |
| Annual (billed) | SAR 5,508 | SAR 12,468 | SAR 22,788 | quote |
| Included branches | 1 | 3 | unlimited | negotiated |
| Included users | 5 | 20 | unlimited | negotiated |
| `limit_basis` | `included` | `included` | `unlimited` | `negotiated` |
| Modules | 11 | 23 | 34 | 36 |
| Buyer | a single-bay or small workshop going off paper | a growing workshop or small group, up to three branches | a network, fleet operator or multi-branch group | anything none of the above fits |

### Why each number

**Essential, SAR 549.** Above the §1b accounting band (SAR 120–330) and below the regional garage
band (SAR 408–1,532). It is not competing with Qoyod on price — it is close to the lowest price at
which a real workshop system can be sold without teaching the market that a workshop system is an
accounting product. The ceiling on this tier is set by what it actually contains: 11 of 36 modules.
Priced at the regional garage cluster (SAR 613–851) it would cost the same as a competitor's
*complete* product while carrying a third of ours, and a single-bay shop turning over SAR 25–40k a
month would be paying 2.1–3.4% of revenue for the cut-down tier — at or past the top of the 1–3%
norm. SAR 549 keeps that buyer reachable at 1.4% of SAR 40k revenue.

**Professional, SAR 1,249.** The target tier, priced above the regional cluster (GRX SAR 613,
MySyara/EZ Garage SAR 765, AutoSuite Essential SAR 851, Tekmetric Start SAR 671–746, AutoLeap
Essentials SAR 671) rather than inside it, because it carries more than any of them — inventory,
procurement, accounting, HR, time clock, CRM, kiosk and two portals — and because it includes
**three branches** where every one of those is priced per garage. That is the comparison the sales
call rests on: three branches at SAR 1,249 is SAR 416 per branch against a regional per-garage
price of SAR 613–765, so a two- or three-branch group pays less than it would for the same number
of competitor subscriptions and never has to call anyone to buy. Against the reference value from
§2 step 2 (SAR 735–1,095 for one accounting product plus one garage system plus spreadsheets), a
single-branch buyer pays a premium of roughly SAR 150–500 — justified by the modules that bundle
has no answer for at all, and the reason this tier is sold on scope rather than on price.

**Enterprise, SAR 2,299.** Against AutoLeap Elite SAR 1,684, Tekmetric Scale SAR 1,534–1,646,
a five-shop Tekmetric Scale (SAR 1,646 + 4 × SAR 263) ≈ SAR 2,696, and AutoSuite Advanced
SAR 4,250. It carries **no branch or user ceiling**, because that is what both public pages
already promise, so it is priced as a group subscription rather than a shop one: above every US
mid-market tier, below a five-shop competitor bundle, and well under the regional ceiling. The
risk this creates is real and is logged as §8.7.

**Custom, no price.** `monthly_price_halalas` stays NULL and `is_quote_only` is true. 0088 defined
NULL as *unknown*, so the flag is what distinguishes "we quote this" from "nobody has said yet" —
without it the Custom row would be indistinguishable from the empty catalogue this replaces.

---

## 4. Module entitlements

The tier feature split is stated against the real `moduleId` enum in
`packages/contract/src/rbac.ts` (38 modules), not against marketing prose. `superadmin` and
`impersonation` are platform-operator modules and belong to no tenant plan at any price, so the
maximum any tier can hold is 36.

| Module | Essential | Professional | Enterprise | Custom |
|---|---|---|---|---|
| `dashboard` | ● | ● | ● | ● |
| `customers` | ● | ● | ● | ● |
| `vehicles` | ● | ● | ● | ● |
| `appointments` | ● | ● | ● | ● |
| `jobcards` | ● | ● | ● | ● |
| `estimates` | ● | ● | ● | ● |
| `invoices` | ● | ● | ● | ● |
| `payments` | ● | ● | ● | ● |
| `technicians` | ● | ● | ● | ● |
| `settings` | ● | ● | ● | ● |
| `admin` | ● | ● | ● | ● |
| `inventory` | | ● | ● | ● |
| `procurement` | | ● | ● | ● |
| `accounting` | | ● | ● | ● |
| `reports` | | ● | ● | ● |
| `approvals` | | ● | ● | ● |
| `hr` | | ● | ● | ● |
| `departments` | | ● | ● | ● |
| `timeclock` | | ● | ● | ● |
| `crm` | | ● | ● | ● |
| `kiosk` | | ● | ● | ● |
| `portalcustomer` | | ● | ● | ● |
| `portaltech` | | ● | ● | ● |
| `execreports` | | | ● | ● |
| `network` | | | ● | ● |
| `callcenter` | | | ● | ● |
| `portalsupplier` | | | ● | ● |
| `portalprocure` | | | ● | ● |
| `compliance` | | | ● | ● |
| `quality` | | | ● | ● |
| `safety` | | | ● | ● |
| `performance` | | | ● | ● |
| `audit` | | | ● | ● |
| `ai` | | | ● | ● |
| `aiadmin` | | | | ● |
| `insurance` | | | | ● |
| `superadmin` | — | — | — | — |
| `impersonation` | — | — | — | — |
| **Total** | **11** | **23** | **34** | **36** |

The fences follow the website copy. Essential is "customer management, vehicles, bookings, work
orders, and basic invoices" — plus `technicians`, `settings` and `admin`, without which a tenant
cannot staff or configure itself at all. Professional is "Essential features plus inventory,
reports, permissions, and team management", read as the stock chain (`inventory`, `procurement`),
the money chain (`accounting`), reporting and approvals, the people chain (`hr`, `departments`,
`timeclock`, `performance`'s prerequisite roster), `crm`, and the two portals a single workshop
actually uses. Enterprise is "tailored configuration, integrations, advanced permissions" for
"networks, fleets, and multi-branch organizations": the cross-branch and governance modules
(`network`, `execreports`, `audit`, the three compliance registers, `callcenter`, the supplier and
procurement portals) and `ai` assistant use. `aiadmin` — which configures models, providers and
automation for the whole tenant — and `insurance`, a vertical with its own four collections and
claim lifecycle, are Custom-only: both are negotiated scope, not a tick on a price list.

**These entitlements are descriptive, not enforced.** Access today is decided solely by
`requirePermission(...)` against the RBAC matrix; nothing reads a plan before serving a route.
Making the catalogue load-bearing — refusing a module the tenant's plan does not carry — is a
real behavioural change that would lock existing tenants out of screens they use today, and it
is **out of scope here** and recorded as an open question in §8. What this catalogue does now is
describe the commercial offer: it drives the pricing screen and the plan-change request, and it
is the single place the three answers live.

---

## 5. What is not in the price

- **15% VAT** is added on top; every figure here is ex-VAT.
- **Extra branch** beyond the included count (Essential's second branch, Professional's fourth),
  **extra users** beyond the ceiling, data migration, on-site training and bespoke integration are
  all outside this catalogue. The schema has no overage or add-on column and this document does not
  invent one — see §8.3.
- The marketing page's own line still holds: "Additional modules, branches, and advanced services
  may be added based on the final agreement."

---

## 6. Unit-economics check

Rough, and stated as such — there is no cost model in this repository to check against.

- **Gross margin.** Per-branch infrastructure cost (shared Postgres, container, storage, backups,
  messaging) is on the order of SAR 40–90/month. At Essential's SAR 549 that is **84–93%**, at or
  above the 75–85% SaaS norm; it only improves up the ladder. Essential is still the margin floor
  of the catalogue, which is the right place to watch it.
- **CAC payback.** At an assumed SAR 2,500 blended CAC, Essential (≈ SAR 484 monthly gross profit)
  pays back in **about 5 months**; Professional in **about 2**. Both well inside the 12-month
  guardrail.
- **Share of customer revenue.** A small workshop turning over SAR 40,000/month pays **1.37%** on
  Essential; a 10-bay shop at SAR 150,000/month pays **0.83%** on Professional; a five-branch group
  at SAR 600,000/month pays **0.38%** on Enterprise. All inside the 1–3% a business expects to
  spend on its operating software, which is the headroom that makes a later price rise defensible.
  The thinnest case is the smallest: a shop at SAR 25,000/month pays 2.2% on Essential, still
  inside the band but with little room, which is the figure to watch if Essential ever rises.
- **Where Enterprise stops being profitable.** At SAR 40–90 of infrastructure per branch per month,
  a flat SAR 2,299 with no branch ceiling still holds a 75% gross margin at **roughly 6–14
  branches** and falls through it beyond that, before counting the support load a large network
  brings. Above that size the deal belongs in Custom. See §8.7.
- **Annual discount cost.** Roughly two months free is ~16–17% of annual contract value, bought
  against 12 months of prepaid cash and the churn a monthly plan carries.

---

## 7. Reconciling the two seeded codes

`scripts/seed.ts` inserts `starter` and `enterprise`, and the two seed organizations' `plan`
strings point at them. 0146 does **not** rename or delete `starter`: 0088 put a `RESTRICT`
foreign key on `organizations.saas_plan_id` precisely so a catalogue row cannot vanish from under
an organization, and renaming a code would break the `plan`-string join that 0088 built the
backfill on.

So: `essential`, `professional` and `custom` are inserted as new rows; `enterprise` is **updated
in place** with its name, limits, prices and modules, since the code already means the same tier;
and `starter` is kept, marked `is_active = false`, with `limit_basis` left at its `unstated`
default, and documented as the legacy code that `essential` replaces. An inactive plan keeps its
row and its organizations, and is simply not offered to anyone new — which is what `is_active` was
added for in 0088.

The seed stops inventing catalogue rows of its own. It used to insert `starter` and `enterprise`
with every price column NULL; it now reads the two ids it needs back by code, and the demo
neighbour organization moves from the legacy `starter` to `essential`. A seed that inserted its
own rows would either collide with the migration's codes or keep a different id for the same tier
depending on when the database was first seeded. `server/tests/subscription.test.ts` asserts that
neighbour's plan string and is updated with it.

---

## 8. Open questions — these need a commercial decision, not a code change

1. **Do these prices ship?** Everything here is derived from third-party benchmarks, not from a
   board decision, and the website's own publishing note says prices display only after scope and
   commercial terms are approved. The catalogue carries them; the public pricing page should not
   until someone signs off. **Who decides, and by when?**
2. **The benchmark figures are unverified.** Several comparison sites conflict with each other and
   some are published by competitors. Before launch, confirm each §1 row against the vendor's live
   pricing page — particularly Qoyod (sources disagree between a single SAR 199 plan and a
   120/180/330 ladder) and the UAE garage systems.
3. **Overage.** What does branch 2 cost on Professional, and user 21? The schema has no column for
   it and no tier states it. This is the most likely first gap a real sale will hit.
4. **Is the catalogue enforced?** §4 leaves entitlements descriptive. Enforcing them means a plan
   check in front of `requirePermission` plus a migration path for every tenant currently using a
   module its plan would not carry. Decide whether that is wanted at all before it is built.
5. **Trial and free tier.** Autodots offers a free starter plan in this market. This catalogue has
   no trial, no free tier and no trial-expiry state.
6. **A stale plan name is still in the translation catalogue.** `app/src/data/ar-overrides-2.ts`
   carries Arabic for strings naming a "Starter" plan and stating "Starter covers one branch,
   Professional three, Enterprise as many as you run" — copy from the 2030 design study whose
   English source no longer appears in any screen. Harmless today (an override with no source
   string is never rendered), but it should go when that catalogue is next pruned, so nobody
   reintroduces a fifth tier name from it.
7. **Enterprise has no branch ceiling, and that is a commercial risk.** §6 puts the margin
   crossover at roughly 6–14 branches. A thirty-branch network on Enterprise at SAR 2,299 is a
   loss-making account that never has to speak to sales. Three ways out — a branch band inside
   Enterprise, a per-branch overage above an included count, or a sales rule that routes groups
   above *n* branches to Custom — and this document does not pick one, because the published pages
   promise "unlimited" today and changing that is a marketing decision. **Pick one before
   Enterprise is sold to a large network.**
8. **Who approves a plan change?** `POST /subscription/requests` files a request and
   `POST /platform/subscription-requests/:id/review` decides it. Nothing in this catalogue makes
   that decision automatic, and no payment is taken anywhere — there is no billing rail here, only
   a price list.

---

## 9. Sources

Gathered 2026-11-03. Third-party unless marked otherwise; see §8.2.

- Auto repair shop software pricing comparisons (Tekmetric, AutoLeap, Shopmonkey):
  <https://nextcarhub.com/auto-repair-shop-software-pricing.html>,
  <https://autoshopcosts.fyi/>, <https://myautogms.com/blog/auto-repair-shop-software-cost-in-2026>
- Saudi accounting/e-invoicing software pricing (Wafeq, Qoyod, Daftra):
  <https://www.wafeq.com/en/business-hub/for-business/the-ultimate-guide-to-accounting-software-pricing-in-saudi-arabia>,
  <https://www.daftra.com/en/hub/best-accounting-software-saudi>,
  <https://www.snad.io/en/compare/qoyod-vs-wafeq>,
  <https://sif.xrero.com/en/guides/accounting-software-prices-saudi-arabia/>
- UAE/GCC garage management software pricing: <https://www.safo.ae/blog/best-garage-management-software-uae>,
  <https://grx.ae/>, <https://os.mysyara.com/blog/garage-management-software-uae>,
  <https://autodots.io/us/partners/garage-software-saudi-arabia>,
  <https://www.capterra.ae/software/180762/automate>
- Horizontal ERP/suite comparison (Odoo, Zoho One): <https://capterra.com/p/135618/Odoo/pricing/>,
  <https://codroiditlabs.com/zoho-one-pricing-guide-2026/>
- Internal: `SALISCO_WEBSITE_CONTENT_EN.md` §11, `server/drizzle/0088_saas_plans.sql`,
  `server/src/routes/subscription.ts`, `packages/contract/src/rbac.ts`

---

## 10. Ladders considered and not taken

Recorded because the reasoning matters more than the numbers: the next person to revisit the price
list should not have to rediscover why these were set aside.

### 849 / 1,746 / 2,299 — proposed, rejected on the top step

Two objections, in order of weight.

**The 1.32× step from Professional to Enterprise.** SAR 553 between a tier with 3 branches and 23
modules and a tier with unlimited branches and 34. At that spacing, nobody who can afford
Professional stops there — not because Enterprise is good value, but because the gap is too small
to be a decision. The middle tier stops holding the median buyer and becomes a formality on the
way up, and the fourth-branch upsell that should be a conversation becomes a rounding error. A
good-better-best ladder needs roughly 2–2.5× per step to make the middle tier the rational
default; 1.32× does not.

**Essential at SAR 849 prices 11 of 36 modules at a competitor's full-product price.** AutoSuite
Essential is SAR 851 and Tekmetric Start is SAR 671–746, both complete systems. A single-bay shop
turning over SAR 25–40k/month would pay 2.1–3.4% of revenue — at or past the top of the 1–3% norm
— for the cut-down tier, against an incumbent reference point of a SAR 120–330 accounting
subscription. That closes off the volume segment of this market. Abandoning the low end is a
legitimate strategy, but it should be chosen deliberately rather than arrived at by pricing.

The Enterprise figure from that proposal, **SAR 2,299**, was adopted: it still clears AutoLeap
Elite (SAR 1,684) and Tekmetric Scale (SAR 1,534–1,646) and sits under a five-shop competitor
bundle (≈ SAR 2,696). It pulls the unlimited-branch margin crossover in slightly, from roughly
7–15 branches to 6–14 (§6, §8.7).

### 349 / 849 / 2,499 — the first derivation

The original ladder from §2. Essential at SAR 349 and Professional at SAR 849 placed the middle
tier *inside* the regional per-garage cluster (SAR 613–851) rather than above it, which made the
"cheaper than the bundle it replaces" argument easy but left the scope premium uncollected: at SAR
849 a three-branch group paid SAR 283 per branch, roughly half a single competitor subscription.
The ladder in §3 keeps the per-branch argument (SAR 416 against SAR 613–765) while charging for
the modules none of those products has. Steps were 2.43× and 2.94×.

### 849 / 1,749 / 2,999 — not taken

Holds the proposed Professional and repairs the top step by raising Enterprise instead of lowering
Professional (1.71×, crossover out to roughly 9–18 branches). Sound on spacing, but it carries the
Essential objection above unchanged, and it prices Enterprise above a five-shop Tekmetric bundle,
which is the comparison a multi-branch prospect is most likely to run.
