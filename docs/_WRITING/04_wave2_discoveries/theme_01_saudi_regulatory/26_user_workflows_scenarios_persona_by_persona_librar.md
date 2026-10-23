# User Workflows Scenarios Persona By Persona Librar

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona_library_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto's scenario catalogue is the operational vocabulary of the platform: it translates the 24-role matrix into reproducible, step-by-step end-to-end workflows used for acceptance testing, training, onboarding, and rollout planning. The catalogue is organised by persona with prefixed identifiers — Admin scenarios (SC-A01..A04+), Customer scenarios (CS-001..CS-008), Manager (M-), Service Advisor (SA-), Technician (T-), Accountant (AC-), Purchase Agent (PA-), HR Manager (HR-), Receptionist (R-), Call Center Agent (CC-), and Compliance Officer (CP-) — plus cross-role scenarios that exercise the full customer journey from estimate creation through approval, technician assignment, parts ordering, job execution, quality control, invoicing, payment, and loyalty point accrual. Each scenario follows a uniform structure: actors, preconditions, numbered step-by-step flow, postconditions, exceptions, and the screens touched. This document expands the brief into a full scenario library with con

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona_library_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

Customer Scenarios (CS-001..CS-008) 4. Service Advisor Scenarios (SA-) 5. Technician Scenarios (T-) 6. Manager Scenarios (M-) 7.

## Connection to the parent theme

Accountant Scenarios (AC-) 8. Purchase Agent Scenarios (PA-) 9. HR Manager Scenarios (HR-) 10. Receptionist & Call Center Scenarios (R-, CC-) 11.

## Differences from existing wave-1 expansions

Compliance Officer Scenarios (CP-) 12. Cross-Role End-to-End Customer Journey 13. First-Login Quick Start & Role-Personalised Dashboards 14. Sources & Audiences --- Every scenario in this catalogue follows the same structure so that QA teams, trainers, implementation consultants, and product managers can read them interchangeably.

## Open questions raised

- **Actors** — every role that touches the scenario. - **Preconditions** — system state and prior actions required before the scenario begins. - **Flow** — numbered steps describing user actions and the system's responses. - **Postconditions** — the state of the system after a successful flow.

## Recommended next steps

- **Exceptions** — alternative outcomes and how the system handles them. - **Screens touched** — primary pages used during execution (used for screen-reference cross-checking). Scenario IDs use a role-prefix convention so a scenario reference like "SC-A02" or "T-04" is self-locating. The Admin track is `SC-A0x` (`SC` = scenario, `A` = administrator); customer flows use the `CS-NNN` prefix; role-specific scenarios use a single-letter role prefix (M-, SA-, T-, AC-, PA-, HR-, R-, CC-, CP-).

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona_library_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
