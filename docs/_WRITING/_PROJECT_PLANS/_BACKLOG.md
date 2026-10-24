# _BACKLOG — Remaining buildable items for the SalisAuto Project Plans suite

Inventory of everything still on the bench, organized by tier so you can greenlight a batch and we ship. Each item has a one-line value statement and a rough effort estimate (S/M/L = short / medium / long; one file each unless noted).

**Current state of the suite.** 82 reference plans (00–80 + competitor intel), 18 workflows, 7 top-level templates + 5 contracts + 3 demos + 5 emails, 7 top-level assets + 10 battlecards, 8 scripts. Packaged as `salisauto-project-plans.skill` (157 files).

---

## Tier 1 — More numbered plans (extends the canonical library)

| # | Plan | Why it earns its place | Effort |
|---|------|------------------------|--------|
| 81 | Customer Support Operations Deep Manual | Macros, KB tagging, queue rules, escalation paths beyond plan 14 | M |
| 82 | Cybersecurity Awareness Training Program | Annual curriculum + quarterly phishing-sim plan beyond plan 13 | S |
| 83 | Garage Marketing Toolkit (white-label assets) | Customer-side: posters, social templates, customer-facing brand kit our tenants brand & ship | M |
| 84 | Reseller Channel Enablement Manual | Onboarding kit, training, certification, MDF, kickbacks — operational depth beyond plan 17 | M |
| 85 | Pricing & Packaging Laboratory | Experiment design, willingness-to-pay methodology, A/B + geographic quasi-experiments | M |
| 86 | Board Observer & Advisor Management | Cadence, information rights, expectations, friction-management | S |
| 87 | PLG / Freemium Playbook | Free tier mechanics if/when we choose to enable | M |
| 88 | Strategic Acquisitions Target List (named candidates) | Specific, quarterly-refreshed bench of tuck-ins for Y3+ | M |
| 89 | Engineering Ladders Deep Specs (per-level rubric) | Beyond plan 44 — what E1/E2/.../E5 actually means in scope, impact, craft | L |
| 90 | Customer Onboarding Playbook by Persona | Per-role onboarding (owner-only / multi-bay / chain / fleet) | M |
| 91 | Annual Customer Satisfaction Survey Methodology | Instrument, sampling, analysis, action loop | S |
| 92 | Press Kit Master | Bio, headshots, fact sheet, milestones, embargoed-template, B-roll spec | S |
| 93 | Interview Question Library (per role family) | Eng, Product, Design, Sales, CS, Ops — proven questions per level | M |
| 94 | ZATCA Phase-3 Technical Reference | Spec-tracking, conformance suite design, migration plan | M |
| 95 | Saudi Compliance Calendar (annual) | Every regulator deadline (VAT, Zakat, ZATCA, PDPL, Saudization, audits) on one calendar | S |
| 96 | Customer Lifecycle Email Library (operational) | 30+ canonical emails beyond the 5 templates | L |
| 97 | Founder Succession & Estate Planning Doc | Personal continuity beyond plan 77 §16 | S |
| 98 | Brand Voice Deep Manual (Arabic register samples) | Side-by-side do/don't pairs across surfaces — beyond plan 21 §9 | M |
| 99 | OKR Question Bank | Sharp "objective" / "key result" examples per function — beyond plan 49 | S |
| 100 | The 100-Plan Milestone Retrospective | Institutional retrospective on what these 100 docs taught us; published with anniversary letter | S |

**Tier-1 total if all greenlit:** 20 plans, ~5,500 words each on average = ~110K words.

---

## Tier 2 — Templates (executable artifacts, high reuse)

### One-pagers (sales)
- `sales_one_pager_executive.md` — owner-facing 1-pager
- `sales_one_pager_accountant.md` — accountant-facing
- `sales_one_pager_chain.md` — chain-CFO-facing
- `sales_one_pager_enterprise.md` — fleet / corporate-facing
- `sales_one_pager_insurer.md` — insurance-adjuster-facing

### Competitor comparison sheets (public-friendly)
- `comparison_sheet_vs_garageplug.md`
- `comparison_sheet_vs_odoo.md`
- `comparison_sheet_vs_zoho.md`
- `comparison_sheet_vs_tekmetric.md`

### Engineering & product templates
- `runbook_skeleton.md` — on-call runbook starter
- `adr_skeleton.md` — Architecture Decision Record
- `spec_prd_skeleton.md` — feature spec / PRD
- `postmortem_skeleton.md` — Sev-1 / Sev-2 postmortem
- `changelog_skeleton.md` — release notes
- `engineering_design_doc_skeleton.md` — design doc

### People templates
- `30_60_90_plan_skeleton.md` — new-hire 30/60/90 plan
- `okr_skeleton.md` — quarterly OKR doc
- `career_ladder_promotion_case.md` — promotion-case template

### Communications templates
- `monthly_newsletter_template.md` — customer-facing
- `friday_brief_template.md` — internal end-of-week
- `sev1_incident_comms_template.md` — customer-facing during crisis
- `qbr_follow_up_template.md` — post-QBR summary
- `advocacy_invite_template.md` — invite customer into reference program
- `case_study_template.md` — case-study skeleton
- `linkedin_post_templates.md` — 5–10 canonical posts
- `whatsapp_message_templates.md` — broadcast & 1:1 standards
- `sms_template_library.md` — under-160-char Arabic SMS

### More contracts
- `reseller_agreement.md`
- `consulting_agreement.md`
- `advisor_agreement.md`
- `mou_partnership.md`

### Security / RFP
- `security_questionnaire_answers.md` — the canonical answer library

**Tier-2 total if all greenlit:** ~30 templates, ~200 lines each = ~6,000 lines.

---

## Tier 3 — More workflows (operational orchestration)

| File | Triggered by |
|------|--------------|
| `penetration_test_response.md` | "pen-test finding", "vulnerability disclosed" |
| `annual_audit.md` | "annual audit", "auditors coming in" |
| `iso_27001_cycle.md` | "ISO certification", "stage 1 audit", "stage 2 audit" |
| `trademark_filing.md` | "register trademark", "Madrid filing" |
| `investor_reference_call.md` | "investor wants to talk to a customer" |
| `new_customer_handoff.md` | "sales-closed handoff to CS" |
| `product_pricing_change.md` | "pricing change", "raise prices", "discount policy" |
| `competitor_move_response.md` | "GaragePlug just announced X", "Tekmetric MENA launch" |
| `key_executive_departure.md` | "VP X is leaving" |
| `design_partner_recruitment.md` | "find a design partner" |
| `patent_disclosure.md` | "potentially patentable invention" |
| `public_speaking_invitation.md` | "conference invitation", "podcast invitation" |
| `press_inquiry.md` | "journalist reached out" |
| `analyst_briefing.md` | "Gartner / IDC / local analyst wants to chat" |
| `customer_data_breach.md` | "customer's data may have leaked" |

**Tier-3 total if all greenlit:** ~15 workflows, ~140 lines each = ~2,100 lines.

---

## Tier 4 — Assets (cross-cutting reference)

| File | Purpose |
|------|---------|
| `payment_partners_reference.md` | Mada, Hyperpay, Moyasar, STC Pay specifics |
| `regulator_contacts_framework.md` | Skeletal — relationship tracker without real contacts |
| `conference_calendar.md` | Annual calendar of relevant events (KSA + GCC) |
| `press_outlet_list.md` | Argaam, Saudi Gazette, Asharq Business + Arabic trade press |
| `investor_universe.md` | Saudi VC + regional VC + strategic angles (anonymized where sensitive) |
| `compliance_quick_reference.md` | ZATCA + VAT + Zakat + PDPL + NCA at a glance |
| `saudi_tax_calendar.md` | Filing deadlines |
| `swot_grid_canonical.md` | One-page SWOT |
| `ten_year_capacity_table.md` | Headcount + cloud + support capacity by year |
| `decision_rights_one_pager.md` | RACI for top 30 decisions |
| `customer_lifecycle_diagram.md` | Visual of plan 78 arc |
| `moat_visual.md` | Visual of plan 70 composition |
| `product_screenshots_index.md` | Where canonical product screenshots live + version |
| `workshop_taxonomy_quick_card.md` | One-page service + parts taxonomy |
| `arabic_typography_samples.md` | Tajawal / IBM Plex sample blocks |
| `brand_assets_inventory.md` | Master asset list |
| `conference_speaking_topics.md` | Founder + leadership speaking-topic library |

**Tier-4 total if all greenlit:** ~17 assets, ~150 lines each = ~2,500 lines.

---

## Tier 5 — Scripts (helpers)

| Script | Purpose |
|--------|---------|
| `generate_investor_update.py` | Populate the monthly investor update template |
| `generate_press_release.py` | Populate the press-release template (bilingual) |
| `generate_annual_letter.py` | Populate the Founder annual letter template |
| `generate_rfp_response.py` | Populate the RFP response skeleton |
| `generate_okr_doc.py` | Populate the OKR doc from prompts |
| `compare_plans.py` | Diff two plan versions (line-level) |
| `validate_plans.py` | Check for broken cross-references, missing owners, missing KPIs |
| `chart_kpis.py` | Matplotlib chart from `kpi_extract.py` CSV |
| `export_to_pdf.py` | pandoc-backed Markdown → PDF |
| `export_to_docx.py` | pandoc-backed Markdown → DOCX |
| `glossary_check.py` | Find terms in plans that aren't in glossary |
| `plan_word_count.py` | Per-plan word + line counts (refresh-tracking signal) |
| `generate_battlecard.py` | Scaffold new battlecard for an emerging competitor |
| `generate_competitor_brief.py` | Quick external-facing competitor brief |
| `arabic_qa.py` | RTL + bidi spot-check for templates |

**Tier-5 total if all greenlit:** ~15 scripts, stdlib-only where possible; pandoc-based ones documented as optional.

---

## Tier 6 — Structural / packaging changes

- `plugin.json` — turn the bundle into a proper Cowork plugin with multiple skills inside
- Decompose into multiple skills:
  - `salisauto-strategy` (plans 01, 18, 19, 68, 70, 71, 72, 73, 76, 80)
  - `salisauto-product` (plans 02, 03, 04, 12, 22, 38, 39, 66)
  - `salisauto-gtm` (plans 05, 06, 07, 53, 54, 63, 64, 61, 62)
  - `salisauto-cs` (plans 14, 34, 35, 55, 78)
  - `salisauto-people` (plans 10, 44, 45, 46, 47)
  - `salisauto-compliance` (plans 13, 27, 28, 29, 30, 31, 67)
  - `salisauto-financial` (plans 09, 18, 32, 33, 50, 75)
  - `salisauto-international` (plans 41, 42, 43)
  - `salisauto-operations` (plans 08, 25, 48, 49)
- `changelog.md` — track skill versions
- `LICENSE.md` — formalize proprietary terms
- `CONTRIBUTING.md` — for internal contributors editing the source folder
- A `mcp.json` if/when we connect to an Airtable / Notion record-of-truth
- An auto-rebuild script that re-zips `C:\docs\_WRITING\_PROJECT_PLANS\` whenever it changes (could integrate with the existing watcher in `C:\docs\_TOOLS\watcher\`)

---

## Suggested next-batch picks

If I had to pick the 8 highest-leverage items from the bench:

1. **Plan 88** — Strategic Acquisitions Target List (the most fundraise-useful missing piece)
2. **Plan 93** — Interview Question Library (hiring pace blocker)
3. **Plan 95** — Saudi Compliance Calendar (operational + investor-confidence)
4. **Plan 94** — ZATCA Phase-3 Technical Reference (moat-deepening)
5. **`security_questionnaire_answers.md`** template (cuts RFP cycle in half)
6. **5 sales one-pagers** (Tier-2; reuse compounds with every meeting)
7. **`competitor_move_response.md`** workflow (reactive readiness)
8. **`validate_plans.py`** + **`compare_plans.py`** scripts (keep the canonical tree clean)

If you want a wider sweep, the next batch could be 15–20 items spanning Tiers 1–5.

---

## Decision menu — pick by reply

- **A.** "Do all of Tier 1" — 20 more plans
- **B.** "Do all of Tier 2" — ~30 templates
- **C.** "Do all of Tier 3" — 15 workflows
- **D.** "Do my 8 picks" — listed above
- **E.** "Do everything" — Tiers 1–5 (~95 more files)
- **F.** Custom — name specific items

The skill bundle re-zips automatically once the new files land in the source folder.
