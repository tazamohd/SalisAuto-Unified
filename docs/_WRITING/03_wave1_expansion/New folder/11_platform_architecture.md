# Platform Architecture

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/platform_architecture_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

SalisAuto's production architecture is a **monolithic full-stack TypeScript application** — React 18 + Vite on the frontend, Express + Node 20 on the backend, PostgreSQL with Drizzle ORM as the data layer — served from a single port with end-to-end type safety enforced through shared Zod schemas. The runtime is multi-tenant by `garageId` at four layers (storage, API, session, database), with WebSocket real-time, six-plus differentiated portal layouts, and a 156+ module map. A hybrid router strategy loads modular `server/routes/*.ts` files first and falls back to the legacy `server/routes.ts` monolith (approximately 22,156 lines and 1,198 endpoints) while endpoints are progressively decomposed into 17+ domain route files. Performance targets are sub-3-second initial load (sub-2-second on 3G for the PWA), sub-200ms average API response, 244 KB gzipped frontend bundle, and 99.5% uptime SLA (rising to 99.95% on the Premium tier). The whitepaper-era architecture proposed a Node + MongoDB + AWS microservices estate with Lambda, ESB, GraphQL and Kafka; the production system has consolidated this into the monolithic TypeScript+PostgreSQL stack while preserving the integration roadmap. This

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

[Hybrid Router and Service Layer](#3-hybrid-router-and-service-layer) 4. [Multi-Tenant Isolation by garageId](#4-multi-tenant-isolation-by-garageid) 5. [Portal Architecture — Six-Plus Differentiated Layouts](#5-portal-architecture--six-plus-differentiated-layouts) 6. [The 156-Module Map](#6-the-156-module-map) 7.

## 2. Source-document key facts

[Real-Time Architecture — WebSocket Layer](#7-real-time-architecture--websocket-layer) 8. [Performance, SLA, and Operational Targets](#8-performance-sla-and-operational-targets) 9. [Database Multi-Tenant Strategy](#9-database-multi-tenant-strategy) 10. [AI Integration Layer](#10-ai-integration-layer) 11.

## 3. Technical surface area

[Security and RBAC Layer](#11-security-and-rbac-layer) 12. [Whitepaper-Era vs Production Architecture](#12-whitepaper-era-vs-production-architecture) 13. [Practical Use Cases — Architecture in Action](#13-practical-use-cases--architecture-in-action) 14. [Related Topics & Cross-References](#14-related-topics--cross-references) 15.

## 4. Operational workflows

[Sources & Further Reading](#15-sources--further-reading) The production stack is a deliberate set of decisions favouring **type safety end-to-end**, **a single-language codebase**, and **modern primitives that age slowly**. The frontend is React 18.3.1 with TypeScript 5.6.3 in strict mode, built by Vite 5.4.15 with hot-module replacement in development and an optimised production bundle. Routing is Wouter 3.3.5 — a deliberate choice of a 1.5 KB router over React Router, motivated by bundle weight and the fact that the app needs neither nested routes nor dynamic route loading at the router layer (lazy-loading happens via `React.lazy` at the page level). Server state lives in TanStack Query v5.60.5 — the canonical pattern is the queryKey beginning with the API path (`['/api/customers']`), with hierarchical keys for nested resources (`['/api/vehicles', vehicleId]`).

## 5. Compliance and audit posture

Mutations use the `useMutation` hook with `queryClient.invalidateQueries` on success and optimistic update patterns where the UX benefit justifies the extra code. The UI primitives are shadcn/ui (built on Radix UI) — Card, Dialog, Sheet, Tabs, Accordion, Collapsible, Form, Input, Select, Checkbox, RadioGroup, Switch, Slider, Calendar, DatePicker, Button, DropdownMenu, ContextMenu, Menubar, NavigationMenu, Command, Popover, Tooltip, HoverCard, Alert, AlertDialog, Toast, Progress, Skeleton, Badge, Avatar, Table, DataTable, Label — roughly 40 components, all accessible by default. Styling uses Tailwind CSS 3.4.17 with `class-variance-authority`, `clsx`, and `tailwind-merge` for variant composition. Forms use react-hook-form with Zod schemas via `@hookform/resolvers` — the same Zod schema validates both the form input and the backend request, with `drizzle-zod` auto-generating Zod schemas from Drizzle table definitions to keep frontend and backend in lockstep.

## 6. Risk and exposure analysis

Charts use Recharts 2.15.2. The workshop calendar uses react-big-calendar 1.19.4 with @dnd-kit 6.3.1 for drag-and-drop scheduling. Animation uses Framer Motion 11.13.1. Internationalization uses i18next 25.6.0 with react-i18next, with seven locale files (`en`, `ar`, `fr`, `es`, `de`, `zh`, `hi`) and the Arabic translation alone running 2,000+ keys.

## 7. Stakeholder map

Icons come from Lucide React (600+ icons). PDF export uses jsPDF and jspdf-autotable. Barcode and QR scanning uses @zxing/library. The backend is Node.js 20 with Express.js 4.21.2, written in TypeScript and executed in development via `tsx`.

## 8. Implementation checklist

Authentication uses Passport.js 0.7.0 with the LocalStrategy, password hashing in scrypt (16-byte salt, in current Replit builds) or bcrypt (10 rounds, in earlier builds) with both treating storage as `hash:salt`. Sessions persist in PostgreSQL via express-session 1.18.1 + connect-pg-simple 10.0.0, with httpOnly + sameSite=lax + secure=true cookies in production, a 7-day max age, and a SESSION_SECRET environment variable required at boot. Optional TOTP-based 2FA uses speakeasy with qrcode for QR-setup. Real-time uses the `ws` 8.18.0 WebSocket library exposed at `/ws/chat` and `/ws/notifications`.

## 9. KPIs and observability

Rate limiting uses express-rate-limit (in-memory by default, Redis-backed optional). Security headers come from Helmet. File uploads use Multer with a 10 MB cap and MIME-type whitelist (image/jpeg, image/png, video/mp4 et al). The AI layer uses the OpenAI SDK 6.3.0 against GPT-4o and GPT-5 endpoints.

## 10. Roadmap and open questions

Background jobs and the workflow engine use BullMQ over Redis (`server/queue/`). The database is PostgreSQL 14+ (Neon-serverless compatible) accessed through Drizzle ORM 0.39.1 — chosen for its type-safety, its parameterised-query enforcement (which eliminates SQL injection by construction), and its TypeScript-native schema definition. The schema lives in `shared/schema/` and was split from a 10,680-line monolithic file into per-domain files with barrel re-exports for backward compatibility. The current schema covers **320+ tables** (the engineering audit reports 394 in schema).

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the Platform Architecture surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Platform Architecture module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Platform Architecture architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `Platform Architecture` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/platform_architecture_v3.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
