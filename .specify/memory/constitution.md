<!--
  Sync Impact Report
  Version change: 0.0.0 → 1.0.0
  Added sections:
    - Core Principles (5 principles)
    - Technology Standards
    - Development Workflow
    - Governance
  Templates requiring updates: none (templates are generic and work with any constitution)
  Follow-up TODOs: none
-->

# SalisAuto GMS Constitution

## Core Principles

### I. Type Safety (NON-NEGOTIABLE)

All code MUST use TypeScript strict mode. Database schemas MUST be defined with Drizzle ORM and validated with Zod at API boundaries. No `any` types permitted without explicit justification. Frontend components MUST use typed props and state. API request/response types MUST be shared between client and server via the `shared/` directory.

### II. API-First Design

Every feature MUST expose a typed REST endpoint before UI implementation. Endpoints MUST validate input with Zod schemas. All responses MUST follow the established JSON structure. WebSocket events MUST be typed and documented. The `shared/schema.ts` file is the source of truth for all data contracts.

### III. Saudi Arabia Compliance

All financial calculations MUST use the VAT utilities in `shared/vatUtils.ts`. E-invoices MUST comply with ZATCA Phase 2 requirements using `shared/zatcaUtils.ts`. Date displays MUST support Hijri calendar via `shared/hijriUtils.ts`. TRN validation MUST enforce 15-digit format. No financial feature ships without ZATCA QR code generation.

### IV. Security & Access Control

Authentication MUST use session-based auth with 2FA support. All API endpoints MUST enforce role-based access control (7 defined roles). Sensitive operations MUST be audit-logged. Passwords MUST be hashed with bcrypt. Session secrets MUST NOT be committed to source control. Environment variables MUST NOT be logged or exposed in client bundles.

### V. Performance & User Experience

Initial page load MUST be under 3 seconds. API responses MUST average under 200ms. Real-time updates MUST use WebSocket connections. UI MUST support both dark and light themes. Arabic RTL layout MUST be fully supported. All forms MUST provide immediate validation feedback. Loading states MUST be shown for any operation exceeding 200ms.

## Technology Standards

- **Frontend**: React 18, TypeScript 5.6, Vite, TanStack Query v5, shadcn/ui, Tailwind CSS
- **Backend**: Express.js, Node.js 18+, PostgreSQL (Neon), Drizzle ORM, Passport.js
- **Integrations**: Stripe (payments), Twilio (SMS), OpenAI (AI features), Google APIs
- **Validation**: Zod schemas on all API boundaries
- **Testing**: Vitest for unit/integration tests
- **Build**: Vite (frontend), esbuild (backend), npm scripts

## Development Workflow

- All changes MUST pass `npm run type-check` before commit
- Database schema changes MUST use `npm run db:push` with Drizzle Kit
- API changes MUST update the shared schema in `shared/schema.ts`
- New modules MUST follow the existing file structure: `client/src/pages/`, `server/routes.ts`, `shared/schema.ts`
- Feature branches MUST be named: `###-feature-name` format
- Commit messages MUST follow conventional commits: `feat:`, `fix:`, `docs:`, `refactor:`

## Governance

This constitution supersedes all other development practices for the SalisAuto GMS project. Amendments require: (1) documented rationale, (2) version bump following semantic versioning, (3) propagation check across all templates and dependent artifacts. All pull requests and code reviews MUST verify compliance with these principles. Complexity beyond the patterns established in this constitution MUST be justified in the PR description.

**Version**: 1.0.0 | **Ratified**: 2026-06-26 | **Last Amended**: 2026-06-26
