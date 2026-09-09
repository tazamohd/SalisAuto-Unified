# Case Study: Corporate Fleet Workshop, Eastern Province (Illustrative Composite)

| | |
|---|---|
| **Audience** | Enterprise sales, solution engineers, customer success; fleet and corporate prospects |
| **Status** | Draft v1.0 — ILLUSTRATIVE COMPOSITE, not a real customer |
| **Last updated** | 2026-09-05 |
| **Related** | `01_case_study_template.md`, `02_case_study_mid_size_garage_riyadh.md`, `/c/docs/_WRITING/03_wave1_expansion/theme_02_vertical_plays/00_theme_overview.md`, `/c/docs/_WRITING/_PROJECT_PLANS/58_vehicle_telematics_integration_strategy.md`, `/c/docs/_WRITING/_PROJECT_PLANS/90_customer_onboarding_by_persona.md` |

## Summary
This is an illustrative composite of a corporate fleet workshop adopting the SALIS AUTO fleet vertical configuration. It is built from the vertical plays theme (fleet buyer persona, module set, integrations, KPIs, pricing band) and the fleet onboarding path. No real company, fleet, or person is named; results are stated as the targets a fleet manager asks for in the source material, not as measured outcomes. Use it to show enterprise prospects how a fleet deployment is structured until a real fleet reference exists.

**Illustrative composite: yes. Do not present as a customer reference.**

## Headline
A corporate fleet workshop in the Eastern Province consolidates three in-house workshops onto one ZATCA-ready platform with telematics-driven maintenance and SLA reporting.

## Company profile
| Field | Value |
|---|---|
| Company name | Composite ("the operator") |
| Location | Eastern Province (Dammam and Khobar area) |
| Industry segment | Corporate fleet operator with in-house workshops |
| Fleet size | About 800 light and medium vehicles (composite) |
| Workshops | 3 |
| Employees in maintenance | About 60 (fleet manager, workshop supervisors, technicians, parts staff, planners) |
| Monthly job volume | Several hundred preventive and corrective jobs (composite) |
| SALIS AUTO since | Illustrative |
| Tier | Enterprise (fleet vertical pricing band in the source: SAR 60K to 180K a year plus telematics integration add-on) |
| Modules deployed | Fleet vertical configuration, about 65 to 75 active modules: customer and vehicle registry, job cards and scheduling, inventory and B2B Parts Network, ZATCA, VAT, Zakat, fleet management, fleet tracking and telematics, predictive maintenance AI, multi-location, custom dashboards |

## Challenge
The operator ran three workshops with three different spreadsheets and a telematics platform that nobody in the workshop could see. The fleet manager's questions to any vendor were the ones the source material records for this persona: will this raise fleet uptime, will it shorten mean time to repair, and will it produce SLA reports the CFO will accept.

Specific pains:
- Preventive maintenance was scheduled by calendar, not by mileage or engine hours, so vehicles arrived too early or too late.
- Parts for three workshops were bought separately with no shared stock view.
- Each workshop invoiced internal cost centres differently; ZATCA-compliant invoicing for outsourced work was manual.
- SLA compliance for contracted vehicles was reconstructed monthly from emails.

The buying committee was the typical fleet committee: procurement officer, fleet manager, IT lead, and finance lead, each evaluating a different part of the platform over a 4 to 6 month cycle.

## Solution
The operator followed the fleet and corporate onboarding path (Path D, 60 days, solution-engineer supported):
1. Discovery and configuration: fleet vertical profile enabled; custom fields added per vehicle (`fleet_id`, `cost_centre`, `driver_id`, `SLA_tier`, `mileage_at_service`).
2. Integration: telematics connector (the fleet profile activates Geotab, Wialon, or Samsara connectors) feeding mileage and fault codes into predictive maintenance; fuel-card data mapped to cost centres.
3. Workshop rollout: one workshop first, then the other two; technician PWA for job updates and photos; shared parts inventory with the B2B Parts Network for supplier quotes.
4. Finance: ZATCA Phase 2 invoicing for third-party work; internal cost-centre allocation; Zakat and VAT handled centrally.
5. Reporting: fleet KPI dashboards configured for uptime, mean time between failures, SLA adherence, and cost per vehicle per month; monthly SLA pack exported for the CFO.

Governance followed the enterprise pattern: steering committee, executive sponsor, project owner, workshop supervisors, head-office finance, and IT.

## Results (illustrative targets, not measurements)
| Outcome | Basis |
|---|---|
| Fleet uptime target raised from the low 90s toward 95% | The fleet manager's stated goal in the vertical playbook ("from 91% to 95%") |
| Shorter mean time to repair through pre-ordered parts and telematics-triggered bookings | Fleet vertical configuration intent |
| SLA reports produced from the system monthly instead of reconstructed from email | Custom dashboards and SLA tier field |
| One parts inventory across three workshops with supplier quoting through the network | Inventory and B2B Parts Network modules |
| ZATCA-compliant invoices for all third-party work from go-live | ZATCA module, mandatory in every vertical configuration |

Any real deployment must replace this table with measured before and after values collected per the template's metrics guide (uptime, MTBF, SLA adherence, cost per vehicle per month).

## Testimonial
Illustrative composites do not carry a quote. Insert a real, released quote from a fleet manager or finance lead when a signed customer replaces this composite: `[quote, name, role, release on file]`.

## Key metrics (illustrative)
| Metric | Before (typical) | Target after |
|---|---|---|
| Fleet uptime | about 91% | 95% |
| Preventive maintenance trigger | Calendar | Mileage and engine hours from telematics |
| Parts stock visibility | Per workshop | Consolidated across three workshops |
| SLA reporting effort | Monthly manual reconstruction | System-generated pack |
| ZATCA compliance for third-party invoices | Manual | Cleared with QR from go-live |

## Why the vertical pitch matters here
The vertical plays theme records that fleet, dealer, and body shop accounts are about 32% of operators but about 55% of realistic serviceable market because per-account ARR is far higher than independents. Fleet workshops number about 4,500 in the Kingdom in the theme's sizing. A 22-page fleet-specific proposal with named KPI dashboards beats a 60-page horizontal feature list, which is the pattern in the theme's Aramco-subsidiary tender use case.

## How to use this composite
- Present alongside the fleet vertical proposal structure and the telematics integration strategy.
- State on every slide that figures are targets from the playbook, not customer results.
- Replace with a real fleet reference once approved.

## Open items
- Replace with a signed, real fleet case study `[to confirm customer]`.
- Confirm which telematics connectors are live versus planned `[to confirm]`.
