# SALIS AUTO — Verified Claims Register

**Status:** internal. Not published. Never rendered on a public route, never linked from the site.
**Purpose:** one source of truth for what the public website is allowed to say.
**Rule:** if a claim is not in the *Approved* table below, or traceable to a document named in its Evidence column, it does not go on the public site.
**Companion:** `LEGAL_REVIEW_REQUIRED.md` (owner/counsel checklist). This file governs *marketing truth*; that file governs *legal finality*.

> Correction history: on 2026-10-04 the site still published "28 permission modules" in three places (`About.tsx`, `PlatformArchitecture.tsx`, `ProofBand.tsx`) while `project-control/PERMISSION_REGISTRY.json` listed 34. The figure drifted as modules were added and no register existed to catch it. This file exists so the next drift is caught by a check, not by a reader.

A second drift was found on 2026-10-23, in the opposite direction: **this register's own §2 row was the stale one.** It still said 34 while `project-control/PERMISSION_REGISTRY.json` said 37, and the site had followed the register faithfully — so the site was right and the register was wrong, which no review of the site alone could reveal. A register that only states what is true does not catch a register that has itself gone stale, so the published figure is now **derived from the registry at build time** and checked by `app/scripts/check-verified-claims.mjs`, which fails on any drift instead of recording it.

---

## 1. Claims to remove immediately

Each of these is a scale, leadership, performance or certification claim with no evidence available in any project source. None may be replaced with a different invented figure. Verified absent from all public routes on 2026-10-04, with the two exceptions fixed alongside this register (Careers benefit copy).

| # | Claim as published | Class | Verdict | Why |
|---|---|---|---|---|
| C-01 | "Saudi Arabia's leading platform" | Market leadership | **Remove** | Unfalsifiable superlative; no market-share study exists. Invites a competitor complaint and a regulator's question. |
| C-02 | Customer counts ("500+ workshops", "thousands of workshops") | Customer count | **Remove** | No customer register available. Product is pre-1.0; a count this size would contradict the roadmap. |
| C-03 | Volume figures ("50K+ vehicles serviced") | Volume | **Remove** | No production tenancy data available to support it. |
| C-04 | Geographic reach ("13 cities") | Geographic reach | **Remove** | Branch map on the site is sample data, not a deployment map. |
| C-05 | Any customer total, logo wall or named reference | Social proof | **Remove until signed** | A reference needs written customer permission on file. |
| C-06 | Revenue-improvement percentages | Outcome | **Remove** | No measured cohort. See §3 for the compliant way to express value. |
| C-07 | Savings percentages | Outcome | **Remove** | Same. Modelled estimates belong only in the ROI calculator, labelled as estimates. |
| C-08 | Performance percentages (e.g. "40% faster") | Outcome | **Remove** | No benchmark methodology published. |
| C-09 | Availability / uptime history on the public site | Service level | **Qualify** | May state the *target* per plan ("uptime target 99.9%"), never a measured historical figure, until a status page with real history exists. |
| C-10 | ISO 27001, SOC 2, PCI DSS, any certification badge; "ZATCA certified / approved" | Certification | **Remove** | No certificate on file. Publishing one is a misrepresentation, not marketing. See §5 for the only allowed ZATCA phrasing. |
| C-11 | "Trusted by…", partner logos implying customership | Social proof | **Remove or reclassify** | Name the truthful relationship type (running connection vs commercial relationship). |

**Substitution rule:** a removed metric is replaced by an *architecture* or *capability* fact from §2 — never by a smaller invented number, never by a vague intensifier ("many", "hundreds of", "leading").

---

## 2. Approved facts — publishable as-is

These describe what the software *is*, not what a market thinks of it. They are verifiable by demonstration, which is the standard the site should hold itself to. Figures verified against the registries on 2026-12-04.

| Fact | Public phrasing | Evidence |
|---|---|---|
| 13 functional domains | "Thirteen functional domains on one tenancy" | `project-control/MASTER_REGISTRY.json` domain list minus the `featuremap` roadmap bucket (14 listed − 1 roadmap = 13) |
| 14 operational roles | "Fourteen roles, each with an approval ceiling in riyals" | `project-control/PERMISSION_REGISTRY.json` `roles` (15 listed; `test` is the all-access demo account, not an operational role) + `roleMeta` ceilings |
| 41 permission modules | "Forty-one permission modules, six actions each" | `project-control/PERMISSION_REGISTRY.json` `modules` (41, and `totals.modules`) × `actions` (v/c/e/d/a/x) |
| Six-stage lifecycle | "Check-in → inspection → estimate → repair → quality check → delivery" | Workshop domain implementation + state machine |
| Two enforced gates | "The customer signs the estimate before work starts; the technician who did the repair cannot pass its quality check" | `BUSINESS_RULES.json` `BR-APPROVALS-checkSelfApproval`, `BR-APPROVALS-checkQcIndependence` |
| Six separated duty pairs | "Six pairs of duties that one person may never hold at both ends" | `BUSINESS_RULES.json` `BR-APPROVALS-SOD_PAIRS` + `PERMISSION_REGISTRY.json` `segregationOfDuties` (6) |
| Bilingual | "Arabic and English, right to left included" | i18n message catalogue (`app/src/data/ar-overrides.ts`, token checks green) |
| Multi-branch | "Multi-branch on one tenancy, with stock transfer between branches" | Tenancy model + branch scoping |
| Tenant isolation | "Every row carries its organisation and its branch; the database decides who may read it" | PostgreSQL row-level security + `docs/30_RELEASE_CERTIFICATION/RBAC_ACTIVATION_EVIDENCE.md` |
| ZATCA Phase 2 | "UBL 2.1 → TLV QR → SHA-256 hash chain → X.509 signature → Fatoora clearance" | E-invoicing implementation; see §5 for wording limits |
| VAT handling | "VAT computed on the server at the ZATCA rate, never accepted from the browser" | `packages/contract/src/rules/money.ts` |
| Money precision | "Amounts stored as integer halalas and rounded once, at the total" | Money rules module |
| Audit trail | "Who changed what, when, from what, to what — and every refusal, too" | Audit implementation |

**Two facts still need owner confirmation before they may be published** (flagged, not used, until confirmed):
- Hosting location / data residency — publish only if the region is contractually fixed.
- Encryption at rest — publish only if verified at the storage layer, not assumed from the provider.

---

## 3. Expressing value without inventing outcomes

Forbidden: "reduces costs by 30%".
Compliant: name the mechanism and let the buyer draw the conclusion.

| Instead of | Publish |
|---|---|
| "Cut admin time 40%" | "The invoice posts its own journal entry, so the figure is entered once rather than re-keyed into a second system." |
| "Increase approval rates" | "The estimate goes to the customer's phone and comes back signed with a one-time code — no paper, no callback queue." |
| "Never lose a part again" | "On-hand stock is the sum of its movements, so a discrepancy is a missing movement rather than an argument." |
| "Guaranteed ZATCA compliance" | "Every invoice is generated as UBL 2.1, hashed, signed and cleared through Fatoora — compliance is a property of the document, not a quarterly project." |
| "Enterprise-grade security" | "Row-level security in PostgreSQL, fourteen roles, six separated duty pairs, an audit row on every write." |

---

## 4. Language ban list

Remove on sight from public copy — each is either unverifiable, exhausted, or both:

`leading` · `world-class` · `revolutionary` · `seamless` · `cutting-edge` · `best-in-class` ·
`state-of-the-art` · `next-generation` · `transform your business` · `game-changing` ·
`trusted by hundreds` · `enterprise-grade` (as a bare adjective — name the control instead) ·
`AI-powered` (as a headline — name what the model does) · `all-in-one` / `one platform` (cap at one use per page)

Permitted with care: "integrated" (when describing domains that genuinely share one record), "Saudi Standard" (positioning line, not a certification claim).

---

## 5. ZATCA phrasing rules

ZATCA is the single highest-risk claim area on the site, because a Saudi compliance reviewer will read it literally.

| Allowed | Not allowed |
|---|---|
| "Built for ZATCA Phase 2 e-invoicing" | "ZATCA certified" / "ZATCA approved" |
| "Generates UBL 2.1 invoices with TLV QR, hash chain and X.509 signature" | "Officially recognised by ZATCA" |
| "Clears standard invoices and reports simplified invoices through Fatoora" | "Guarantees compliance" |
| "VAT computed server-side at the ZATCA rate" | "Handles all tax obligations for you" |
| Onboarding/compliance status stated per environment (sandbox vs production) | Implying production certification before it exists |

If production Fatoora certification is not yet complete, the site must say **"ZATCA Phase 2 pipeline implemented; production onboarding in progress"** rather than implying it is finished.

---

## 6. Sample data labelling

Any screen, chart, map, invoice or counter on the public site that shows figures must carry a visible, translated label: **"Sample data"** / **"بيانات توضيحية"**. It must not be styled to look like a live tenant dashboard without that label. Decorative scenes that show no figures do not need it. (Already implemented: `SupplyChain.tsx`, `ProductMockups.tsx`, landing tour panels.)

---

## 7. Sign-off

| Item | Owner | Status |
|---|---|---|
| Removal of C-01 … C-11 from all public routes | Engineering | Done 2026-10-04 (last two: Careers "cutting-edge" + "thousands of workshops") |
| 28 → 34 permission-module correction (About, PlatformArchitecture, ProofBand, SupplyChain, ar key, test) | Engineering | Done 2026-10-04, registry-checked |
| Confirmation of hosting region | Owner | Open |
| Confirmation of encryption at rest | Owner / Engineering | Open |
| Customer reference permissions | Owner | Open — no named references until signed |
| ZATCA production onboarding status | Owner | Open — determines §5 wording |
| MVP-18 public-claims sweep (FAQ, ZATCA wording, Privacy/Security internal-filename references, Arabic overrides, 28 → 34 drift in `ComparePlans`, `ReleaseTimeline`, `PlatformArchitecture`, `Security`, `/2030` landing, `site/`) | Engineering | Done 2026-10-19 |
| 34 → 37 permission-module correction — this register's §2 row was itself stale, so the published site was faithful and the register was wrong | Engineering | Done 2026-10-23 — §2 corrected to 37; the published count is now derived from `project-control/PERMISSION_REGISTRY.json` and gated by `app/scripts/check-verified-claims.mjs` (zero-gate, wired into `npm run certify` and the CI `build` job) |
| The **static** marketing site (`sites/salisauto/`, deployed to Vercel and Netlify) and the training courses it publishes — the site carried 34 and the courses 32 | Engineering | Done 2026-10-23 — the site now publishes 37 and has its own gate in `sites/salisauto/check.mjs`, which reads the same registry and fails on a stale count in either language; the three courses and the assessment bank now carry registry-derived counts (owner 37 of 37, superadmin 36 of 37 — `performance` is the one it cannot reach, manager 35 of 37) |
| 37 → 38 permission-module correction — the 38th module is `impersonation` (OC-07 support impersonation), so the owner holds 37 of 38, the super admin 37 of 38 (`performance` is the one it cannot reach) and the manager 35 of 38 (`aiadmin`, `superadmin` and `impersonation` are the three) | Engineering | Done 2026-10-27 (MVP-04) — the static site templates (`sites/salisauto/{config,blocks,mocks,page-info,page-more,page-product}.mjs`), the training courses and the assessment bank (`docs/training/{admin-course,manager-course,owner-ceo-course,assessment-bank}.md`) now publish 38 in English and Arabic, the registry count is unchanged at `project-control/PERMISSION_REGISTRY.json` `totals.modules` = 38, and `sites/salisauto/check.mjs` reports zero findings across 108 pages. The role count is unchanged at fourteen: the registry lists 15 roles, of which `test` is the all-access demo account, not an operational role (see §2) |
| 39 → 41 permission-module correction on the static `/2030` site, which the claims gate did not read because its pages sit outside `app/src` | Engineering | Done 2026-12-30 — the site publishes 41 in both languages, and `app/scripts/check-verified-claims.mjs` now compares every module count on `app/public/2030` with the registry |
