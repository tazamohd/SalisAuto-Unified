# Workshop Knowledge Capture

| | |
|---|---|
| **Audience** | Product managers, Customer Success, implementation consultants, design-partner garage owners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_documentation_best_practices.md](01_documentation_best_practices.md) · [../Product & Module Documentation/README.md](../Product%20%26%20Module%20Documentation/README.md) · [../Learning Center/README.md](../Learning%20Center/README.md) |

## Summary

SALIS AUTO should behave like software written by garage people, not by software people who once visited a garage. That requires a living Workshop Domain Library: vehicle reference data, a service taxonomy, parts and labour codes, workflow references, Saudi context notes, and customer-message scripts in Arabic. This document describes what to capture, how to structure it, and who contributes, so the knowledge feeds product defaults, training, and help content.

## 1. What the library contains

| Section | Content | Feeds |
|---|---|---|
| Vehicle reference data | Saudi-registered makes, models, variants; VIN structure and decode tables; plate formats (private, commercial, government, taxi, diplomatic); OEM service intervals; heat-related failure modes | VIN Decoder, Vehicle Management, Service Reminders |
| Service taxonomy | Four-level tree: category → group → item → sub-item/labour code | Service Templates, Estimates, Job Cards |
| Parts taxonomy | Groups and sub-groups, OE and aftermarket cross-references, fitment, common-stock list (top 500 SKUs per garage size), reorder patterns | Spare Parts, Auto-Reorder, Parts Marketplace |
| Standard labour codes | About 500 codes with Arabic and English names, estimated minutes, skill tier, common upsells | Estimates, Smart Assignment, Technician Performance |
| Workflow references | Step-by-step from drop-off to follow-up, Arabic and English | Manual, training, in-product help |
| Pricing references | Labour-rate ranges by garage tier, parts-margin norms, warranty conventions (parts 3 to 12 months), discount conventions | Pricing defaults, ROI calculator |
| Common scenarios | Insurance claim, fleet contract billing, warranty repair, comeback, customer-supplied parts, deferred payment, supplier disputes | Training capstones, support macros |
| Saudi context notes | Heat, dust, highway wear, Ramadan hours, Hajj and Umrah seasonality, Eid surges | Scheduling defaults, marketing calendar |
| Customer scripts (Arabic) | "Is my car ready?", "Why more than the quote?", "Can I pay later?" and similar, each with warm, neutral, and firm variants | WhatsApp templates, advisor training |
| Hardware, insurance, fleet, ZATCA references | Mada POS models, scanners, printers; insurer panel norms and claim checklists; fleet contract structures; ZATCA phase distinctions and rejection remedies | Integrations, compliance docs |

## 2. The service taxonomy in practice

```
Service category
  -> Service group
    -> Service item
      -> Service sub-item / labour code
```

Examples that should exist as service templates:

- Maintenance → Engine → Oil & Filter → Synthetic 5W-30 change
- Brake → Front → Pad replacement → OE pads + sensor reset
- Electrical → Charging → Alternator → Replace + belt
- AC → Refrigerant → Recharge → R134a recharge + leak test

Each leaf records standard labour time in minutes, recommended part references, difficulty (1 to 5), risk flags (battery disconnect, fuel work, refrigerant handling), and a Saudi-context note such as "check intake for dust ingress".

## 3. The thirteen reference workflows

Each workflow is written once, in both languages, with screenshots from a demo garage, and then reused by the manual, the training tracks, and the help articles.

1. Customer drop-off
2. Vehicle check-in (mileage, condition, fuel, photos)
3. Diagnostic intake
4. Quote creation
5. Customer approval
6. Parts ordering
7. Job assignment to technician
8. In-bay work
9. Quality control
10. Wash and valet
11. Customer pickup (gate pass on a paid invoice)
12. Invoice and payment
13. Post-service follow-up

The product chain that ties them together is **Appointment → Estimate → Job Card → Invoice → Payment**.

## 4. How to capture knowledge from a garage

Use this procedure at every design-partner site visit and during implementation.

1. **Shadow one full day** at the counter and one on the floor. Record the sequence of screens, paper, and phone calls actually used.
2. **Collect artefacts**: a blank job card, a printed invoice, the parts shelf labels, the whiteboard schedule. Photograph with permission; remove customer names.
3. **Ask the five questions** for each task: What starts it? Who does it? What do you need first? What do you hand over? What goes wrong?
4. **Record vocabulary** exactly as spoken, in Arabic, with the English product term beside it. Disagreements between garages go into the glossary as accepted synonyms.
5. **Write a scenario** for each recurring exception (comeback, supplier dispute, customer-supplied parts) using the SOP shape: trigger, owner, inputs, steps, outputs.
6. **Validate** by reading the draft back to the person who does the job. Fix anything they correct before the visit ends.
7. **File** into the library section, tag with garage size and city, and set a review date.

## 5. Contribution and ownership

| Role | Contribution |
|---|---|
| Product (owner) | Maintains structure, approves taxonomy changes, sets review dates |
| Customer Success | Adds scenarios and scripts from real tickets and onboarding |
| Design-partner owners | Review workflows and pricing norms for realism |
| Implementation consultants | Submit site-visit findings within one week of each visit |
| Localization | Keeps Arabic and English entries aligned under one ID |

Rules: every entry has a source (visit, ticket, regulator document) and a date; numbers without a source are marked `[to confirm]`; nothing customer-identifying is stored.

## 6. Public-facing slices

Selected slices are published for marketing and SEO: bilingual glossary, seasonal maintenance guides (summer heat, Ramadan hours), ZATCA and VAT explainers for garages, and the industry events calendar (Saudi Auto-Aftermarket Show, Automechanika Riyadh and Jeddah, Automechanika Dubai, LEAP, Monsha'at SME Week).

## 7. KPIs for the library

| KPI | Purpose |
|---|---|
| Service templates seeded from the taxonomy per new tenant | Faster go-live |
| Labour codes with Arabic names | Localisation completeness |
| Scenarios with a training capstone | Training coverage |
| Entries past review date | Freshness |
| Support tickets answered by a library scenario | Value |

## Open items

- Confirm the current count of seeded service templates and labour codes in the product.
- Confirm the top-500 SKU list source (supplier data or tenant history).
- Confirm whether workflow screenshots are stored in the docs repository or a media library.
