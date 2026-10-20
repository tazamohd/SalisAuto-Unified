# Constraints

| | |
|---|---|
| **Project** | SALIS AUTO — Enterprise Garage Management System (GMS) |
| **Document ID** | `01_SCOPE/CONSTRAINTS.md` |
| **Owner** | [Assign Owner] |
| **Status** | Draft |
| **Version** | 0.1 |
| **Last Updated** | 2026-09-12 |

---

## Regulatory Constraints

- **PDPL** (Saudi Personal Data Protection Law) — governs all customer/tenant data handling.
- **SDAIA** guidance — data governance and AI-use expectations.
- **ZATCA** — e-invoicing format and submission compliance is mandatory, not optional.
- **GOSI / Nitaqat (Saudization)** — relevant to the HR & Payroll workstream and to SALIS AUTO's own hiring if it scales a local team.

## Technical Constraints

- Stack is fixed as: React 18/Vite/TypeScript/Tailwind + TanStack Query/Zustand (frontend);
  Node 20/Fastify 5 + Drizzle ORM (backend); PostgreSQL 16 with RLS (data).
- Money must be stored as integer halalas — no floating-point currency values anywhere in the codebase.
- Design system restricted to blue and orange; green and purple are forbidden brand colors.

## Resource Constraints

Single founder/developer at present — see `06_TEAM/CAPACITY_PLAN.md`.

