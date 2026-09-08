# Component Patterns and States

| | |
|---|---|
| **Audience** | Frontend engineers, designers, QA automation engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_design_system_and_tokens.md](01_design_system_and_tokens.md) · [04_accessibility_rtl_and_localization.md](04_accessibility_rtl_and_localization.md) · `../03_Architecture/03_frontend_architecture.md` |

## Summary

This document catalogues the component library of SALIS AUTO (shadcn/ui on Radix plus domain components), the seven page archetypes every screen is built from, the recurring interaction patterns (status badges, empty states, drawers, confirmations, toasts, forms), and the state rules each component must satisfy. It is the checklist reviewers use before a screen is accepted.

## Component library

### Base components (shadcn/ui on Radix, 33 catalogued)

Button, Card, Dialog, Form, Input, Label, Select, Table, Badge, Tabs, Toast and Toaster, Tooltip, Progress, Slider, Switch, Checkbox, RadioGroup, Textarea, Separator, Avatar, Alert, AlertDialog, Sheet, Popover, DropdownMenu, Command, Calendar, ScrollArea, Skeleton, Collapsible, Accordion.

### Domain components

| Component | Purpose |
|---|---|
| PageHeader, EmptyState, FilterBar, DateRangePicker | Page chrome and list controls |
| DataTable and MobileCard | Same data as a table above 860 px and stacked cards below |
| KpiCard, KPIBlock, StatusPill | Dashboard metrics and lifecycle status |
| WorkflowStepper, Timeline, KanbanView, CalendarView | Job lifecycle and scheduling views |
| BarcodeScanner, QRScanner, SignaturePad, MediaUpload, MediaGallery | Shop-floor capture |
| PhoneField (+966 mask), PlateField (Saudi plate mask), Money, Currency, Number | Saudi-specific inputs and displays |
| ZATCAQRBlock, InvoiceLineRow, PaymentMethodPicker | Invoice and payment surfaces |
| JobCardSummary, VehicleCard, CustomerCard, BayTimeline, TechnicianAvailability, MultiBranchSwitcher | Workshop domain widgets |
| LanguageSwitcher, ThemeToggle, NotificationBell, GlobalSearch | Global chrome |
| LineChart, BarChart, AreaChart, DonutChart, Sparkline | Charts on Recharts using semantic colours |

The GA design-system target is about 80 components across foundations, typography, inputs, buttons, disclosure, feedback, navigation, data display, domain, layout and charts.

## Page archetypes

Every one of the 150+ main-app pages uses one of seven wrappers from the layouts folder rather than custom chrome.

| Archetype | Use |
|---|---|
| `StandardPageLayout` | Header with optional icon, description and right-aligned actions slot |
| `StandardTablePage` | CRUD lists with filters and pagination |
| `DashboardPage` | KPI cards plus charts |
| `FormPage` | Form-centric screens with react-hook-form and Zod |
| `AnalyticsPage` | Chart-heavy screens with date-range filters |
| `MobileCardPage` | Touch-optimised card lists |
| `TabsPageLayout` | Multi-section entities; used by the 10 core accounting modules |

Density: admin surfaces are dense (compact rows, inline actions); customer and technician surfaces are spacious with one-thumb reach on mobile.

## Recurring patterns

| Pattern | Rule |
|---|---|
| Status badges | Badge variants for the job card lifecycle (Draft, Pending, In Progress, QC, Ready, Completed), invoices and payments; status is always icon plus text plus colour |
| Empty states | Skeleton while loading; on zero data show icon, one line of helpful copy and a primary call to action |
| Confirmation | AlertDialog, always two-step, for delete, refund, cancel and void |
| Side drawers | Sheet from the end edge (right in LTR, left in RTL) for create and edit forms that do not need a page |
| Toasts | Success, error and info via a Toaster mounted in the root layout; errors name the field or record |
| Forms | Form wrapper with the shared Zod schema; inline error under each input; submit disabled while pending |
| Command palette | Ctrl+K, 19 named actions, page jump, saved searches |
| Dual date | `formatDualDate()` renders Gregorian plus Hijri on invoices and appointments |
| Currency | `SAR 1,234.56` in English; Eastern Arabic digits with the riyal symbol in Arabic customer surfaces |
| Phone and TRN | E.164 `+966` enforced; TRN displayed in 3-3-3-3-3 spacing |
| Progressive disclosure | List to detail; popover and tooltip for context; tabs inside detail views |

## State rules

Every interactive component must define and be tested in these states:

| State | Requirement |
|---|---|
| Default | Uses semantic tokens only |
| Hover | Visible change on pointer devices; interactive cards lift via border colour, not shadow |
| Focus | Visible focus ring meeting 3:1 contrast; never removed |
| Active and selected | Blue background for active navigation; selected rows highlighted with a border and check |
| Disabled | Reduced opacity, `aria-disabled`, tooltip explaining why when the reason is permission or plan |
| Loading | Skeleton for content, spinner inside buttons, table rows preserved to avoid layout shift |
| Empty | EmptyState pattern above |
| Error | Inline message under the field; page-level Alert for server errors with request id |
| Pending approval | Orange badge; approve and reject actions visible only to roles with the approve permission |
| Read-only and redacted | Fields hidden by redaction rules render as a lock indicator, not an empty value |

## Buttons

Four variants: primary (blue gradient), secondary, ghost, danger. One primary per view. Icon-only buttons carry an `aria-label`. Destructive buttons never sit adjacent to the primary action without spacing.

## Test hooks

`data-testid` values are mandatory so QA automation and visual regression stay stable:

| Element type | Pattern | Example |
|---|---|---|
| Interactive | `{action}-{target}` | `button-submit`, `input-email` |
| Display | `{type}-{content}` | `text-total`, `badge-status` |
| Dynamic | `{type}-{description}-{id}` | `row-jobcard-1234` |

Visual regression covers 320, 768, 1024 and 1440 px in both themes and both directions; the UI coverage checklist tracks per-route verification.

## Open items

- Confirm the Storybook catalogue includes every domain component listed above with RTL and dark variants `[to confirm]`.
- Decide whether the design-system component names (StatusPill, KPIBlock) or the current code names (Badge, KpiCard) are canonical going forward.
