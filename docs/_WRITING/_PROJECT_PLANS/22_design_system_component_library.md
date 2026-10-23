# 22 — Design System & Component Library

## 1. Purpose

A single source of truth for every UI primitive SLIS-GMS ships, in both Figma and code, RTL-native and accessibility-ready by default. The design system turns "ship features faster" into a side-effect of "ship correctly."

## 2. Architecture

```
Tokens (JSON)  -->  Figma library  -->  Code components (React + Tailwind)
       \                  |                      |
        \-->  Theme JSON  |                      |
                          v                      v
                     Storybook                Application
```

Tokens are the source. Figma renders them as visual styles. Code renders them as CSS variables and Tailwind utilities. Both are generated from the same JSON.

## 3. Tokens

### 3.1 Categories
- color (semantic + raw scale)
- typography (family, weight, size, line-height, letter-spacing)
- space (4 px base; 1 / 2 / 3 / 4 / 6 / 8 / 12 / 16 / 24 / 32 steps)
- radii (0 / 2 / 4 / 8 / 12 / 999)
- shadow (1 / 2 / 3 / overlay)
- motion (duration / easing)
- z-index (named tiers)

### 3.2 Token discipline
- Components reference semantic tokens (e.g. `surface/raised`, `text/primary`) — never raw hex.
- Theme switching is changing the token map, not the components.
- New tokens require review.

## 4. Component inventory (GA target)

**Foundations**: Box, Stack, Inline, Cluster, Grid
**Typography**: Heading, Text, Code, Number, Currency
**Inputs**: TextField, NumberField, DateField, TimeField, Select, Combobox, RadioGroup, CheckboxGroup, Switch, Slider, FileUpload, PhoneField (KSA mask), PlateField (Saudi plate mask)
**Buttons**: Button (primary/secondary/ghost/danger), IconButton, ButtonGroup, MenuButton
**Disclosure**: Accordion, Disclosure, Tooltip, Popover, Drawer, Dialog, Sheet
**Feedback**: Alert, Banner, Toast, Spinner, Skeleton, ProgressBar, EmptyState
**Navigation**: Sidebar, TopBar, Tabs, Breadcrumb, Pagination, Stepper
**Data display**: Table, DataGrid, List, Card, Avatar, Tag, Badge, StatusPill, KPIBlock
**Domain components**: JobCardSummary, VehicleCard, CustomerCard, InvoiceLineRow, BayTimeline, TechnicianAvailability, ZATCAQRBlock, PaymentMethodPicker, MultiBranchSwitcher
**Layout patterns**: AppShell, AuthShell, OnboardingShell, PrintTemplate
**Charts**: LineChart, BarChart, AreaChart, DonutChart, Sparkline

Total: ~80 components by GA.

## 5. RTL strategy

- Components are written logical-first (start / end, not left / right).
- Icons that carry direction (arrows, undo / redo) flip under RTL via CSS logical properties or a `dir`-aware wrapper.
- Tables: numeric columns keep digits LTR even in RTL contexts.
- Mixed-script content is verified for bidi correctness in tests.

## 6. Accessibility baseline

- WCAG 2.1 AA across every component.
- Keyboard reachable; visible focus rings; logical tab order.
- ARIA roles documented per component.
- Screen-reader testing on JAWS (Windows) + VoiceOver (iOS/macOS) + NVDA + TalkBack.
- 4.5:1 minimum contrast for body; 3:1 for large; 3:1 for non-text.
- Touch targets >= 44×44 px.
- Reduced motion respected on all animations.

## 7. Storybook

- Every component has a story per state.
- Stories include RTL and LTR variants.
- Visual-regression tests run against stories per PR.
- Storybook is the contract — if Storybook is green, the component can ship.

## 8. Figma library

- Component-naming convention: `Domain/Feature/Variant`.
- Variants modelled with Figma component properties.
- Auto-layout used everywhere.
- Tokens synced from the source JSON.
- Pages: Foundations, Components, Patterns, Templates.

## 9. Patterns and templates

Patterns are pre-composed flows:
- Onboarding wizard
- Job-card creation
- Quote review and approval
- ZATCA invoice issuance
- Multi-branch switcher
- Customer portal status page
- Search-and-filter table
- Bulk actions
- Empty state with primary CTA

Templates are screen-level, prefab compositions:
- Owner dashboard
- Service advisor inbox
- Technician mobile job view
- Accountant batch review
- Multi-branch consolidated dashboard

## 10. Documentation

Each component has:
- Anatomy
- Props
- States
- Do's and don'ts
- Accessibility notes
- RTL notes
- Sample code
- Sample Figma usage
- Migration notes when versioned

## 11. Theming

- Default theme: SalisAuto Light
- Dark theme (Y2)
- High-contrast theme (accessibility)
- Tenant branding tokens override a small allow-list (primary color, logo, header) — not the whole system

## 12. Governance

- Designers + 1 Engineer co-own
- Quarterly audit (deprecations, additions, consistency)
- Versioned releases; semver
- Change log
- Deprecation policy: announce, soft-deprecate, remove after 2 minor releases

## 13. Tooling

- Tokens: Style Dictionary
- Figma: official library, sync via Tokens Studio plugin
- Storybook
- Vite + React + TypeScript + Tailwind with RTL plugin
- Visual regression via Playwright or Chromatic-equivalent
- Accessibility via axe-core in CI

## 14. KPIs

| KPI | Target |
|---|---|
| Component coverage of UI | >= 90% by GA |
| Design-system contributions per release | >= 5 PRs |
| Accessibility violations introduced per release | 0 high, < 3 medium |
| Component reuse rate (vs custom) | >= 85% |
| Time to author new screen | < 1 day for routine screens |
| Bugs traced to design-system regressions | < 2 per quarter |
