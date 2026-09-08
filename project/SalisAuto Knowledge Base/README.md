# SalisAuto Knowledge Base — Home

Welcome to the published knowledge base for **SALIS AUTO**, the "World-Class Garage Management System": a cloud-native, multi-tenant automotive ERP built for Saudi Arabia and the wider MENA region. This is the reader-facing library. Every article here is finished, reviewed, and written for a specific audience (new users, garage owners, administrators, finance staff, project sponsors, or investors). If you want to build your own copy of this knowledge base for your team, use the sibling folder `../SalisAuto_KnowledgeBase_Starter/`, which holds templates and seed content rather than finished articles.

## What SALIS AUTO is, in one paragraph

SALIS AUTO unifies job cards, vehicles, parts and inventory, finance and accounting, HR, customer experience, and Saudi compliance in one platform. It is live in production in Saudi Arabia, ZATCA Phase 2 (Fatoorah) e-invoicing compliant, Arabic-first with full right-to-left support, and served through several portals (main dashboard, customer portal, technician desktop and mobile, vendor portal, kiosk check-in). Support is reachable at support@salisauto.app and https://salisauto.app.

## The six sections

| Section | Folder | Read this when you want to... |
|---|---|---|
| 1. Introduction & Overview | `01_Introduction & Overview/` | Understand what the product is, tour the interface, and learn the vocabulary (tenant, garage, job card, ZATCA, RBAC). |
| 2. Project Management & Strategy | `02_Project Management & Strategy/` | See how the product is planned, built, and released: sprints, definition of done, roadmap, release cadence. |
| 3. Business & Financial Documentation | `03_Business & Financial Documentation/` | Understand pricing tiers and SLAs, how tenants are billed, and how to calculate the return on investment for a garage. |
| 4. Investor & Shareholder Documentation | `04_Investor & Shareholder Documentation/` | Read the company overview and the definitions behind every KPI in the investor pack. |
| 5. Help Center & Support | `Help Center & Support/` | Get help, follow the top how-to articles, and fix common issues yourself before opening a ticket. |
| 6. Learning & Certification | `Learning & Certification/` | Pick a role-based learning path and understand how certification works. |

Each folder has its own `README.md` index listing every article with a one-line description.

## How to search this knowledge base

1. **Start from the folder index.** Open the `README.md` in the section closest to your question. Each index lists the articles and what they cover.
2. **Search by keyword across all files.** On a workstation, run a plain-text search on this folder. From Git Bash:

   ```bash
   grep -ril "gate pass" "SalisAuto Knowledge Base"
   ```

   Replace `gate pass` with any term (ZATCA, invoice, technician, SLA, KPI).
3. **Use the glossary first for unfamiliar terms.** `01_Introduction & Overview/03_key_concepts_and_glossary.md` defines the words the other articles assume you know.
4. **Follow the "Related" row.** Every article opens with a metadata table whose "Related" row links to sibling articles and to deeper material in the wider `PROJECT` folder.
5. **In the product itself**, the in-app Knowledge Base page (`/knowledge-base`) is seeded from the Help Center articles in section 5. Global search in the top bar finds customers, vehicles, and parts; it does not search this documentation.

## Reading conventions

- Every article carries an **Audience**, **Status**, **Last updated**, and **Related** row at the top. Status `Draft v1.0` means the content is complete but not yet through a second editorial pass.
- Amounts are in **Saudi Riyal (SAR)** unless stated otherwise. VAT is 15%.
- Menu paths are written as `Sidebar group → Item`, for example **Finance → Invoices**.
- Environment variables are referenced by name only (for example `ZATCA_CSID`). No credentials appear anywhere in this knowledge base.
- Facts that could not be confirmed against a source are marked `[to confirm]`.

## Who maintains this

The knowledge base follows the knowledge-management SOP in the wider project plans. Section owners review their folder on each product release; the home page is reviewed quarterly. Suggested edits go to the documentation owner through the support address above or the internal documentation channel `[to confirm]`.

See also: `../SalisAuto_KnowledgeBase_Starter/README.md` (how to build your own KB), `../2/product-overview.md`, `../2/prd.md`.
