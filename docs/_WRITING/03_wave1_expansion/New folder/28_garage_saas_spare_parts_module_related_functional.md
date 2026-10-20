# Garage Saas Spare Parts Module Related Functional

_Wave-2 discovery doc drafted on 2026-06-23 for theme `theme_05_customer_lifecycle`. Source: `_ORGANIZED/overview/garage_saas_spare_parts_module_related_functional_analysis.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

This document organizes, synthesizes, and reviews all attached files regarding the **Spare Parts Module** and related domains (tools, services, job cards, users, etc.), providing a clear picture of: - Module scope and relationships - Domain model evolution - Implementation plans and sprint breakdowns - Interactions with other modules - Completion status and backlog --- **Reference**: `docs/BusinessContext.md`, `README.md` - Garage SaaS is a multi-tenant system for Middle East garages. - Supports: Spare parts, services, appointments, staff, purchases, job tracking, with role-based access, branch separation, and local/global data. - Modules completed: Garage/branch, user/role, subscription, service template, spare parts (in progress). - Next modules: Tools, job cards, appointments, customer management, purchase orders, invoices, reports, mobile apps. --- **Reference**: `docs/Identify-functional-modules/ SparePartsModule.md` - **Purpose**: Manage spare parts inventory, pricing, compatibil

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/garage_saas_spare_parts_module_related_functional_analysis.md` as material that belongs in theme `theme_05_customer_lifecycle` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- `SparePartInventory`: Per-garage inventory, pricing, tax, thresholds, override options. - **Key Features**: - Rich metadata, garage inventory, vehicle/service/tool linking, shared/global/local parts, tax, tagging, attachments, audit, and permissions. - **Use Cases**: Global parts, garage imports, auto-linking to services, stock decrement, low stock alerts, local updates. **ERD**: Provided in DBML, covers main entities and relationships.

## Connection to the parent theme

--- **Reference**: `recaps/meeting_31_07_2025.md` - **Car model association**: Each part must link to car models (or be marked as generic). - **Naming**: Main name (required), plus at least 3 display/alias names. - **Tool/Equipment link**: Many-to-many between parts and tools. - **Add scenarios**: Manual, API integration (SKU/OEM), Excel import.

## Differences from existing wave-1 expansions

- **Pending**: TecDoc API response shape and integration toggle. **Current Data Model**: JSON shape for part creation, reflecting meeting agreements. --- **Reference**: `Tasks/SpareParts.md` - Ensure `Part` has: required name, display names, isGeneric, garageId, and mapping to car models/tools. - Add API flags: isImported, isApiFetched, isDeleted.

## Open questions raised

- Handlers for create/update/delete, including car model/tool assignment. - Endpoints: `/parts/{id}/tools`, `/parts/{id}/models`, `/parts/{id}` (details). - Extend filtering by category, type, generic, imported, garageId, isApiFetched, and sorting. - Bulk creation/editing of parts.

## Recommended next steps

- Excel columns: Name, OEM, SKU, category, type, prices, stock, isGeneric. - Simulated for now; real integration planned. - Flag in Garage: hasTecDocSubscription. - Endpoint: `/parts/fetch-from-api`.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_05_customer_lifecycle` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/garage_saas_spare_parts_module_related_functional_analysis.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_05_customer_lifecycle/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_05_customer_lifecycle/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
