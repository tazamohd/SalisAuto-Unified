# Frontend Architecture

| | |
|---|---|
| **Audience** | Frontend engineers, designers, QA |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_system_architecture_overview.md](01_system_architecture_overview.md) · `../05_UIUX/` · `/c/DOCWRITR/FRONTEND.md` |

## Summary

This document describes the structure of the SALIS AUTO client: the React 18 single-page application, its routing index, layout shells for each portal, authentication gating, server-state handling with TanStack Query, internationalisation for 7 languages with RTL, and the conventions every new screen should follow.

## Stack

| Concern | Library |
|---|---|
| Framework and build | React 18, Vite 5, TypeScript strict |
| Routing | wouter (`Switch`, `Route`, `Redirect`) |
| Server state | TanStack Query v5 through a shared `queryClient` |
| UI primitives | shadcn/ui on Radix UI |
| Styling | Tailwind CSS with `tailwindcss-animate` and `tailwind-merge`; Design System v14.0.0 tokens |
| Forms | react-hook-form with Zod resolvers from `shared/` |
| i18n | i18next, react-i18next, language detector |
| Charts | Recharts |
| Motion | Framer Motion |
| Utilities | date-fns, @dnd-kit, embla-carousel, cmdk, vaul, @zxing/library for barcode scanning, jsPDF |

## Source layout

```
client/src/
  App.tsx              central route table, ~1,850 lines, ~200 routes
  main.tsx             entry: providers, i18n, mounts App
  index.css            Tailwind layers and globals
  pages/               ~200 page components
    technician/        technician portal screens
    mobile/            mobile portal screens
    parts-network/     parts-network area
  components/
    ui/                shadcn/ui primitives
    layouts/           surface and page layouts
    customer/          customer-portal dialogs
    *.tsx              feature dialogs, tables, widgets
  config/navigation.ts role-aware sidebar configuration (18 groups)
  contexts/            React providers
  hooks/               useAuth and other hooks
  i18n/config.ts       i18next init and supported languages
  i18n/locales/        en, ar, fr, es, de, zh, hi JSON
  lib/                 queryClient, utilities
  assets/              brand assets including salis-auto-logo.png
```

Treat `App.tsx` as the routing index: every screen is imported there and mapped to a path, then rendered inside the layout shell for its area.

## Layout shells

**Surface layouts** wrap whole areas and provide chrome:

| Layout | Area |
|---|---|
| `Layout` | Main staff and admin application with the 18-group sidebar |
| `TechnicianLayout`, `TechnicianMobileLayout` | Technician portal, desktop and mobile |
| `CustomerPortalLayout`, `CustomerMobileLayout` | Customer portal and PWA |
| `ClientLayout` | VIP and corporate client portal |
| `PurchaseAgentLayout` | Purchase agent workspace |
| `PartsNetworkLayout` | B2B parts network |

**Page layouts** compose inside a surface and should be reused rather than hand-rolling page chrome: `StandardPageLayout`, `StandardTablePage`, `DashboardPage`, `AnalyticsPage`, `FormPage`, `TabsPageLayout`, `MobileCardPage`.

### Sidebar

The main sidebar reads `navigationConfig`, an array of groups with items (`title`, `href`, `icon`, optional `roles`). It renders 18 collapsible workflow groups in operational order, filtered per role through a role-to-groups map, resizable between 200 and 400 px (default 280 px) with the width persisted in `localStorage`. On mobile it becomes a slide-in overlay that closes on navigation. Groups default to expanded; headers are uppercase muted text, active items have a blue background.

## Authentication and gating

- `AuthProvider` and `useAuth` expose the current user and auth actions; the client calls `POST /api/login`, `POST /api/logout` and `GET /api/user`.
- `ProtectedRoute` requires authentication; `RoleGate` and `RoleBadge` scope UI by role; `PlanGate` scopes by subscription plan.
- Client gating controls display only. The API enforces authentication, roles and permissions independently; a hidden element is never a security boundary.

## Server state

1. Fetch and cache with TanStack Query through the shared `queryClient`; do not copy server data into component or global state.
2. Default stale time is 60 seconds with no refetch on window focus.
3. Invalidate queries on mutation success; a 409 conflict triggers automatic refetch and a user-visible message.
4. Real-time updates arrive over WebSockets and patch or invalidate the relevant query keys (bay occupancy, job status, notifications).
5. Lists are paginated; tables above 860 px render as `DataTable`, below as stacked `MobileCard` lists with no horizontal scroll.

## Internationalisation and RTL

| Item | Rule |
|---|---|
| Languages | English, Arabic (primary, RTL), French, Spanish, German, Chinese, Hindi |
| Keys | 2,000+ translation keys; every label goes through `t()`; no hard-coded strings |
| Fallback | Arabic overrides, then Arabic, then English key; a label never renders empty |
| Direction | `dir="rtl"` on the root for Arabic; CSS logical properties (`margin-inline-start`, `text-align: start`); explicit LTR islands for codes, VINs and phone numbers |
| Formatting | SAR with halala precision, Hijri and Gregorian dates, locale digits, +966 phones |
| Data | Bilingual `_ar` columns returned by the API are rendered according to the active language |

## Conventions for new screens

1. Register the route in `App.tsx` and the sidebar item in `config/navigation.ts` with the correct roles.
2. Use a page layout from `components/layouts/`; do not build custom headers or spacing.
3. Build forms with react-hook-form and the shared Zod schema; show validation messages in the active language.
4. Use `Money` and date helpers for every amount and date; never format manually.
5. Meet WCAG 2.1 AA: keyboard reachable, visible focus, 4.5:1 contrast, 44 px touch targets, status conveyed by icon plus text plus colour.
6. Keep bundle budgets: initial JS under 200 KB gzipped; lazy-load heavy modules (charts, calendar, scanner).
7. Run `npm run check` (type check) and the lint suite before opening a pull request.

## Performance posture

Frontend bundle about 244 KB gzipped, initial load under 3 s (PWA under 2 s on 3G), Lighthouse performance 80 or higher, LCP under 2 s target. Static assets are served with content-addressed filenames and one-year immutable caching; `index.html` is never cached.

## Open items

- The PMO design prototype uses React Router 6 and Zustand; the production client uses wouter and TanStack Query. Confirm whether any prototype components are being ported `[to confirm]`.
- Feature-flag mechanism per tenant is referenced in scenarios but not documented for the client `[to confirm]`.
