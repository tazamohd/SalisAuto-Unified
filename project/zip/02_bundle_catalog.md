# Bundle Catalog

| | |
|---|---|
| **Audience** | PMO, documentation owners, customer success, partner managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_packaging_procedure.md](01_packaging_procedure.md) · [README.md](README.md) · `../g/9-Documentation Index/01_master_documentation_index.md` |

## Summary

This catalog lists the documentation bundles SALIS AUTO ships or plans to ship, the PROJECT folders that feed each one, the intended recipient, and a build log. Bundle numbers follow the existing `salisauto_*_BundleNN` folders at the PROJECT root and the twenty-bundle master pack; numbers not present in PROJECT are marked `[to confirm]`.

## Bundles derived from the PROJECT root

| # | Bundle | Feeder folders | Recipient | Staging folder in PROJECT |
|---|---|---|---|---|
| 7 | POC Commercial | `g/1`, `g/4`, `g/7`, `2/product-overview.md`, `2/feature-highlights.md`, `2/case-study-template.md` | Prospects in proof-of-concept, investors | `salisauto_POC_Commercial_Bundle7/` |
| 15 | Help Center Tutorial | `g/3`, `/c/DOCWRITR/manual/`, `/c/DOCWRITR/knowledge-base/`, `screens/` (curated) | Customer help centre, support | `salisauto_Full_20_Bundles_MasterPack/salisauto_HelpCenter_Tutorial_Bundle15/` |
| 16 | Training Academy | `g/3`, `/c/DOCWRITR/training/` | Trainees, trainers, customer academy | `salisauto_Training_Academy_Bundle16/` |
| 17 | Legal Compliance | Compliance material from `d/09_Security_Compliance_and_Governance` once populated; ZATCA, PDPL, NCA-ECC references from `g/2` and `g/4` | Legal, auditors, enterprise procurement | `salisauto_Legal_Compliance_Bundle17/` |
| 18 | Integration Suite | `g/2/02_database_and_api_reference_guide.md`, `/c/DOCWRITR/endpoints/`, `vehicle_data_templates/` | Integration partners, technology partners | `salisauto_Full_20_Bundles_MasterPack/salisauto_Integration_Suite_Bundle18/` |
| 19 | Partner Enablement | `g/5`, `g/4/03_positioning_and_differentiation.md`, `g/6/01_marketing_plan_summary.md` | Resellers, implementation partners | `salisauto_Partner_Enablement_Bundle19/` |
| 1 to 20 | Full 20 Bundles Master Pack | All of the above plus the remaining numbered bundles `[to confirm list]` | Internal master copy, acquirers' data room | `salisauto_Full_20_Bundles_MasterPack/` |

## Bundles derived from the g library

These are lighter, section-level bundles that can be shipped without waiting for the numbered packs.

| Bundle name | Feeder | Recipient |
|---|---|---|
| `Core_Project_Documents` | `g/1` plus `2/prd.md`, `2/srs.md` | Steering committee, new leads |
| `Technical` | `g/2` plus `2/architecture.md`, `2/MASTER_RBAC_MATRIX.md` | Engineering hires, technical due diligence |
| `Market_and_Competition` | `g/4`, `2/market-analysis.md`, `2/competitive-analysis.md` | Sales, investors |
| `Financial` | `g/7`, `2/business-plan.md` | Board, investors (internal classification) |
| `Roadmap` | `g/8` | Customer advisory board, enterprise prospects (roadmap disclaimer required) |
| `Vehicle_Data_Templates` | `vehicle_data_templates/` | Customers migrating data, implementation partners |

## Stage packs

The `Stages/` folder holds stage-gated startup packs (A idea canvas through R localisation). A stage pack is bundled the same way with `<Bundle>` set to the stage name, for example `salisauto_Stage_P_Competitive_Moat_Pack_20260905.zip`. Stage A and B currently contain templates; the others are scaffolds `[to confirm contents]`.

## Classification and disclosure rules

| Bundle | Classification | Required notice in bundle README |
|---|---|---|
| Help Center, Training Academy, Vehicle Data Templates | Customer-facing | Support contact; Arabic availability statement |
| Partner Enablement, Integration Suite | Partner-facing under agreement | Confidentiality reference to the partner agreement |
| POC Commercial, Market and Competition, Roadmap | Prospect-facing | Roadmap and figures are planning assumptions, not commitments |
| Financial, Legal Compliance, Full Master Pack | Internal or under NDA | Internal - Confidential; no onward distribution |

Pricing figures appear only in bundles where the public price list has been confirmed (see `g/7/02_pricing_and_revenue_streams.md`).

## Build log

| Date | Bundle | Version | Builder | Recipient | Notes |
|---|---|---|---|---|---|
| | | | | | No bundles built yet from this procedure |

Add one row per build. Keep the log in this file; it is the only record of what left the building until the release record is established.

## Open items

- Confirm the full list of the twenty numbered bundles and their owners.
- Populate the empty bundle staging folders or point them at this catalog.
- Confirm whether customer-facing bundles ship as Markdown, PDF, or both.
