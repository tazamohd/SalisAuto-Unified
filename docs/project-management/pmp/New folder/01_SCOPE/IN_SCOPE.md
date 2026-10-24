# In Scope

| | |
|---|---|
| **Project** | SALIS AUTO — Enterprise Garage Management System (GMS) |
| **Document ID** | `01_SCOPE/IN_SCOPE.md` |
| **Owner** | [Assign Owner] |
| **Status** | Draft |
| **Version** | 0.1 |
| **Last Updated** | 2026-09-12 |

---

## Workstreams In Scope

| Workstream | Summary |
|---|---|
| Foundation | Core platform: React 18/Vite/TypeScript/Tailwind frontend, Node 20/Fastify 5 backend, Drizzle ORM, PostgreSQL 16 with row-level security, shared Zod contract package (schemas, RBAC, business rules), and the fixtures/HTTP repository seam (`Collection<T>`, switched via `VITE_API_BASE_URL`). |
| Workshop / Mini-ERP | Workshop floor operations: job cards, technician assignment, service bays, work orders — the operational core the rest of the shells hang off. |
| CRM & Customers | Customer records, vehicle history, communications (SMS/WhatsApp via Twilio), loyalty and retention. |
| Parts & Inventory | Parts catalog (TecDoc integration), stock levels, warehouse/branch inventory, VIN-based parts lookup (NHTSA VIN decoding). |
| Procurement | Supplier management, purchase orders, goods receipt, tied to Parts & Inventory. |
| Accounting & Finance | General ledger, ZATCA-compliant e-invoicing, Stripe/bank-import reconciliation, money handled as integer halalas. |
| HR & Payroll | Employee records, Saudization/Nitaqat tracking, GOSI-related data, payroll runs. |
| Fleet, Insurance & Loans | Fleet-customer management, insurance claims workflows, financing/loan tracking for vehicle owners. |
| AI & Automation (SAHEL) | SAHEL, the AI Chief of Staff: TypeScript agent infrastructure, OpenAI integration, the Ruflo-orchestrated multi-agent rebuild (24 agents / 6 waves), and the SAHEL Command Deck. |
| Portals | Tenant-facing and customer-facing self-service portals. |
| Website | Public marketing site and lead-gen surface for SALIS AUTO. |
| Mobile | Mobile experience for technicians and/or customers (scope TBD). |
| Arabic / RTL | Full bilingual Arabic/English support with true right-to-left layout across all 9 shells — not a translation layer, a first-class rendering mode. |
| Security | RBAC (14 roles × 28 modules), PostgreSQL row-level security, secret hygiene (GitHub PAT rotation), Content-Security-Policy enforcement, PDPL/SDAIA compliance posture. |
| Testing & QA | Test strategy and coverage across all shells, including the transition from fixture data to live API data. |
| Documentation | This project-management library plus product/technical documentation (SRS, architecture docs, API docs). |

## Platform Capabilities In Scope

- Multi-tenant architecture with row-level security
- 424 registered capabilities across 9 functional shells
- 14 roles × 28 RBAC modules
- ZATCA-compliant e-invoicing
- Bilingual Arabic/English, full RTL
- Integrations: OpenAI, NHTSA VIN decoding, TecDoc, Twilio, Stripe, ZATCA, SMS/WhatsApp, OBD, bank import, S3 storage

