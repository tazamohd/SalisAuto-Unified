# SalisAuto - Master Design Brief for Claude Design

_A single drop-in brief covering everything Claude needs to design any SalisAuto surface: web admin (six portals), bilingual marketing site, and mobile apps. Last updated 2026-06-15._

---

## 0. How to use this document with Claude Design

This brief is structured so you can either paste it whole into a design conversation with Claude, or quote specific sections when designing a single screen. The fastest workflow:

1. **For any design task**, paste Sections 1-7 (Product overview through Design tokens) so Claude has the brand, voice, and constraints.
2. **For a specific surface**, also paste the relevant section: web admin (Section 8), mobile apps (Section 9), or marketing site (Section 10).
3. **For a specific screen**, use the ready-to-paste prompt templates in Section 14 - fill in the bracketed variables and send.
4. **For Saudi compliance UI** (ZATCA, Hijri, TRN, bilingual), always include Section 11 - the product is KSA-first and skipping this leads to designs that fail at submission.

Tell Claude up-front: "Generate the design as a high-fidelity Figma-ready spec OR as runnable React + Tailwind + shadcn/ui code. Match the stack and tokens in this brief exactly. Do not invent colors or fonts outside the listed tokens. RTL/Arabic mirroring is mandatory for any user-facing screen."

---

## 1. Product elevator pitch

**SalisAuto** is the Arabic-native, AI-native automotive ERP built for Saudi Arabia and the wider MENA region. It is the operating system for an auto workshop, dealership service centre, fleet operator, or franchise network - replacing 10-15 disconnected tools (scheduling app, work-order tool, parts catalogue, accounting package, HR system, customer comms, analytics) with one platform.

The product surface:

- **141+ modules** across 13 implementation phases (156+ in latest engineering audit).
- **320+ database tables**, multi-tenant with branch isolation.
- **24 professional roles** with 2,500+ permissions.
- **Six portals**: Admin Dashboard, Technician, Customer, Purchase Agent, Client (B2B), Parts Network.
- **Bilingual EN + AR with full RTL** on day one; roadmap adds Urdu, Hindi, Tagalog, Bengali, Indonesian for the South-Asian Gulf-garage workforce.
- **ZATCA-certified** for Phase 1 (QR-coded e-invoices) and Phase 2 (real-time cryptographic stamping).
- **15% Saudi VAT, 2.5% Zakat, 15-digit TRN** wired into the accounting and invoice modules.
- **Hijri + Gregorian dual-calendar** rendering on every customer-facing document.
- **AI features**: GPT-powered diagnostics, smart job assignment (94% accuracy), predictive maintenance (89% accuracy), AI parts recommender, intelligent price optimiser.

**Key positioning line:** _Built for Saudi Arabia. ZATCA-compliant. AI-native._

**Status:** Production Ready for KSA market.

---

## 2. Brand identity

### 2.1 Brand essence

SalisAuto is an enterprise-grade operating system, not a consumer app. The brand voice is calm, technical, confident, and Arabic-first. It treats workshop owners and technicians as professionals, not consumers to be entertained. The visual language is dark-first, monochrome with brand accents - because workshops operate long shifts and a dark UI is easier on the eyes across a 10-hour day at a bay terminal.

### 2.2 Voice and tone

- **Calm, factual, no hype.** Numbers over adjectives. "Reduces no-shows by 38%" beats "blazingly fast scheduling."
- **Bilingual by default.** Every screen exists in EN and AR; copy is written in both, not translated as an afterthought.
- **Honour the trade.** Use the workshop vocabulary (bay, work order, job card, technician, service advisor) - never the SaaS vocabulary ("user", "asset", "ticket") unless the screen is for the admin operator.
- **Saudi context aware.** Currency in SAR, dates dual Gregorian + Hijri, phone numbers `+966`, weekend Friday-Saturday, Ramadan working-hours considered.
- **Professional, not playful.** No emoji in product UI (emoji are permitted in marketing only). No exclamation marks in copy.

### 2.3 Product naming conventions

- Product name: **SalisAuto** (one word, capital S, capital A). Arabic: **صالس أوتو**.
- Module names: title case, no "Module" suffix (e.g. "Work Orders", not "Work Orders Module").
- Portal names: title case with portal suffix (e.g. "Technician Portal", "Parts Network Portal").

---

## 3. Visual language - the design system

SalisAuto ships **Design System v14.0.0**. The design system is dark-first, monochrome, with a strict logo-derived palette and one disciplined typographic scale.

### 3.1 Color discipline (logo-only palette)

Four brand colors. Use them with discipline - the rules below are enforced:

| Token | Hex | HSL (CSS var) | Rule |
|---|---|---|---|
| Primary Blue Start | `#0A5ED7` | `hsl(217, 91%, 60%)` | Gradient start. Primary actions, CTAs, success states. |
| Primary Blue End | `#0BB3FF` | `hsl(199, 100%, 53%)` | Gradient end. Combine with Blue Start for `linear-gradient(135deg, #0A5ED7, #0BB3FF)`. |
| Deep Navy | `#0B1F3B` | `hsl(222, 84%, 5%)` | Page background, nav, page headers, dark surfaces. |
| Action Orange | `#F97316` | `hsl(25, 95%, 53%)` | Warnings, cautions, pending states ONLY. Never success, never primary. |

Supporting tokens (from `client/src/index.css`):

```css
:root {
  --background: hsl(222, 84%, 5%);   /* deep navy */
  --foreground: hsl(210, 40%, 98%);  /* near-white text */
  --card: hsl(222, 60%, 9%);         /* slightly lighter navy for cards */
  --primary: hsl(217, 91%, 60%);     /* blue start */
  --secondary: hsl(222, 47%, 15%);   /* mid-navy surface */
  --muted: hsl(222, 47%, 15%);
  --accent: hsl(217, 91%, 60%);
  --destructive: hsl(0, 62%, 54%);   /* red for delete/error */
  --border: hsl(222, 47%, 20%);
  --warning: hsl(25, 95%, 53%);      /* matches #F97316 */
}
```

**Hard rules - do not break:**

- The blue gradient carries every primary action and every success state.
- Deep navy carries navigation and page headers, full stop.
- Action orange is reserved for warning/caution/pending. Never tint a "save" button orange. Never tint a success toast orange.
- White-label tenants override these via `loadTenantTheme()` - the component code never changes; only CSS variables do.

### 3.2 Typography

**Latin stack:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`.

**Arabic stack** (when `lang=ar`): `'IBM Plex Arabic', 'Noto Sans Arabic', sans-serif` with `direction: rtl; text-align: right`.

**Seven-step type scale** - the only blessed sizes for general product UI:

| Token | Tailwind | Size / weight | Use |
|---|---|---|---|
| Page title | `text-3xl font-bold` | 30 px / 700 | One per page |
| Section header | `text-2xl font-bold` | 24 px / 700 | Major sections |
| Card title | `text-xl font-semibold` | 20 px / 600 | Card and panel headers |
| Sub-header | `text-lg font-medium` | 18 px / 500 | Tertiary sections |
| Body | `text-base` | 16 px / 400 | Default copy |
| Secondary | `text-sm` | 14 px / 400 | Helper text, table cell |
| Label | `text-xs` | 12 px / 400 | Form labels, captions |

### 3.3 Spacing

Tailwind 4 px base scale is the only spacing system. Blessed tokens:

- Padding: `p-1` (4 px), `p-2` (8 px), `p-4` (16 px standard card), `p-6` (24 px section), `p-8` (32 px large).
- Grid gap: `gap-4` (16 px), `gap-6` (24 px).
- Standard card padding is `p-4`. Standard section padding is `p-6`. Standard grid gap is `gap-4`; card grids `gap-6`.

### 3.4 Iconography

`lucide-react` is the icon library. No other icon set. Icon size defaults: `h-4 w-4` inline, `h-5 w-5` standard button, `h-6 w-6` page header, `h-8 w-8` empty-state hero.

When Arabic is active, directional icons (chevrons, arrows) must flip via Tailwind's `rtl:` variant (e.g. `<ChevronRight className="h-4 w-4 rtl:rotate-180" />`).

### 3.5 Radius and elevation

- Default radius: `rounded-md` (6 px). Cards use `rounded-lg` (8 px). Buttons use `rounded-md`. Pills/badges use `rounded-full`.
- Shadows are minimal in dark mode. Use `border` (not shadow) to separate surfaces. Hover lift only on interactive cards: `hover:border-primary/40 transition-colors`.

---

## 4. Component library

**shadcn/ui** on **Radix UI** primitives, fully typed in TypeScript. Use these 33 base components - do not invent custom equivalents:

`Button`, `Card`, `Dialog`, `Form`, `Input`, `Label`, `Select`, `Table`, `Badge`, `Tabs`, `Toast`/`Toaster`, `Tooltip`, `Progress`, `Slider`, `Switch`, `Checkbox`, `RadioGroup`, `Textarea`, `Separator`, `Avatar`, `Alert`, `AlertDialog`, `Sheet`, `Popover`, `DropdownMenu`, `Command`, `Calendar`, `ScrollArea`, `Skeleton`, `Collapsible`, `Accordion`.

**Domain components** built on top of those primitives:

`PageHeader`, `EmptyState`, `DataTable`, `FilterBar`, `DateRangePicker`, `BarcodeScanner`, `QRScanner`, `SignaturePad`, `MediaUpload`, `MediaGallery`, `LanguageSwitcher`, `ThemeToggle`, `NotificationBell`, `GlobalSearch`.

**Page archetype wrappers** in `client/src/components/layouts/` - every page must use one:

| Wrapper | Use |
|---|---|
| `StandardPageLayout` | Header + optional icon + description + right-aligned actions slot. Default page. |
| `StandardTablePage` | Data tables with CRUD, filters, pagination. |
| `DashboardPage` | KPI cards + Recharts visualisations. |
| `FormPage` | Form-centric pages (react-hook-form + Zod). |
| `AnalyticsPage` | Chart-heavy with date-range filters. |
| `MobileCardPage` | Touch-optimised card list for mobile portals. |
| `TabsPageLayout` | Multi-section entities (used by 10 core accounting modules). |

**Portal layouts** (wrap the seven archetypes for a specific audience): `Layout` (main sidebar), `TechnicianLayout`, `PurchaseAgentLayout`, `ClientLayout`, `CustomerPortalLayout`, `CustomerMobileLayout`, `TechnicianMobileLayout`, `PartsNetworkLayout`.

---

## 5. Recurring UI patterns

| Pattern | Where | Implementation |
|---|---|---|
| Quick Actions / Command Palette | Every portal, Ctrl+K | shadcn `Command`; 19 named actions across Core / Smart / Portal categories. |
| Status badges | Job-card lifecycle, invoices, payments | `Badge` variants. Lifecycle: Draft -> Pending -> In Progress -> QC -> Ready -> Completed. |
| Empty states | Any zero-data list | `Skeleton` while loading; on empty -> icon + 1-line helpful copy + primary CTA. |
| Confirmation flows | Destructive actions | `AlertDialog` - always two-step for delete, refund, cancel. |
| Side drawers | Create / edit forms not needing a full page | `Sheet` from right (mirrors to left in RTL). |
| Toast notifications | Success / error / info feedback | `Toaster` mounted in root layout. |
| Form validation | Every form | `Form` wrapper with Zod schemas; inline error states under each input. |
| Global search | Every portal, Ctrl+K or top bar | `Command` palette including saved searches. |
| Bilingual content | Every screen | Per-key catalogue under `client/src/locales/{en,ar}.json`; 2,000+ keys. |
| Dual-date | Invoices, appointments | `formatDualDate()` renders Gregorian + Hijri. |
| Currency | Money displays | `SAR 1,234.56` in EN; `١٬٢٣٤٫٥٢ ر.س` in AR (Arabic numerals). |
| Phone | Contact fields | E.164 `+966XXXXXXXXX` enforced; display formatted. |
| TRN | Tax IDs | 15-digit, displayed `310 122 393 500 003` (3-3-3-3-3 spacing). |

---

## 6. Bilingual and RTL design constraints (mandatory)

Saudi market is the first market, not the second. Every screen is designed bilingually from the start.

### 6.1 Layout mirroring

- When `lang=ar`, the document gets `dir="rtl"`, `text-align: right`, and the Arabic font stack.
- Sidebar moves to the right; main content reads right-to-left.
- All flex / grid layouts mirror via Tailwind's RTL plugin.
- Directional icons (chevrons, arrows, back/forward) flip via `rtl:rotate-180` or `rtl:-scale-x-100`.
- Charts and number-axis visualisations keep the same orientation (numbers are still LTR even in RTL pages); only chrome around the chart mirrors.
- Form labels are right-aligned in RTL; inputs themselves remain left-padded for numbers when needed.

### 6.2 Bidirectional content

- Inline English in Arabic copy (model names, license plates) stays LTR with `<span dir="ltr">` wrapping.
- Numbers in Arabic UI may render Western digits or Eastern Arabic digits (`٠١٢٣٤٥٦٧٨٩`) - the product uses Eastern Arabic in currency displays (`١٬٢٣٤٫٥٦ ر.س`) and Western digits in form inputs and tables to avoid ambiguity.

### 6.3 Bilingual labels

Every database label that is shown in the UI - chart of accounts, leave types, document types, status badges - ships with both `en` and `ar` strings. Examples from the accounting Chart of Accounts:

| Account | English | Arabic |
|---|---|---|
| 1000-series | Assets | الأصول |
| 2000-series | Liabilities | الخصوم |
| 3000-series | Equity | حقوق الملكية |
| 4000-series | Revenue | الإيرادات |
| 5000-series | Expenses | المصروفات |

---

## 7. The 24 roles (audiences your designs serve)

Permissions and screens are scoped by role. The 24 roles fall into six portal groups:

1. **Admin / Owner portal** - Owner, General Manager, Branch Manager, Finance Manager, Accountant. (Power user, dense data tables, configuration.)
2. **Operations portal** - Service Advisor, Workshop Manager, Quality Control Officer, Parts Manager. (Workflow-centric: appointments, work orders, parts.)
3. **Technician portal** - Lead Technician, Technician, Apprentice. (Tablet/mobile first; job-card focused; one-thumb operation in many flows.)
4. **Customer portal** - Customer, Fleet Manager (corporate). (Self-service; bilingual; mobile-heavy.)
5. **Purchase Agent portal** - Procurement, Purchase Agent. (Supplier-facing; price comparison, ordering, RFQs.)
6. **B2B Client portal** - Fleet Operator, Corporate Account, Insurance Partner. (Account-centric; SLAs; multi-vehicle.)

**Parts Network portal** (extra) - Parts Supplier, Marketplace Partner. (Catalogue management, order intake, fulfilment.)

When designing a screen, always state the primary role and the screen's role context (e.g. "Service Advisor creating a work order; Customer reads the resulting estimate on mobile").

---

## 8. Web admin app - design conventions

### 8.1 Shell

- Left sidebar (right sidebar in RTL) with sticky top product logo, primary nav grouped into 7 sections (Dashboard, Operations, Parts, Finance, People, Reports, Settings), a global search at top, NotificationBell, LanguageSwitcher, ThemeToggle, user avatar dropdown.
- Top bar: page title + breadcrumb + page-level actions (right-aligned).
- Main content area uses `StandardPageLayout` with `p-6` section padding.
- Footer: collapsed by default; expandable for tenant-license info.

### 8.2 Density

The admin app is **information-dense**. Workshop owners scan dashboards with 20+ KPIs at a glance. Tables show 20+ rows without pagination. Forms group related fields in cards with `p-4` padding and `gap-4` rows.

### 8.3 Key admin screens to design (priority order)

1. **Dashboard (Owner)** - 8-12 KPI cards on top (revenue, jobs in progress, completed today, AR overdue, parts low stock, customer satisfaction, technician utilisation, ZATCA submissions); two charts (revenue trend, jobs by status); recent activity feed; quick actions strip.
2. **Workshop calendar** - drag-and-drop appointment grid, technician rows, bay rows, hour columns. Status colours follow the lifecycle badges. Click slot -> open Sheet with appointment form.
3. **Work-order detail** - 4-tab `TabsPageLayout`: Overview, Tasks, Parts, Inspection. Header has VIN, vehicle, customer, status badge, primary action. Right column has timeline of status changes.
4. **Invoice editor** - line-item table with parts and labour; live VAT + total; ZATCA QR preview; dual-date (Gregorian + Hijri); buyer TRN field if B2B.
5. **Parts inventory** - DataTable with filter bar (category, supplier, stock status); inline edit on stock count; low-stock badge in orange.
6. **Accounts receivable** - aged-AR table (Current / 30 / 60 / 90+); per-customer detail drawer with payment history.
7. **HR employee profile** - tabs: Personal, Iqama, GOSI, Leave Balance, Performance. Iqama expiry banner if within 60 days.
8. **Settings / tax compliance** - VAT toggle, TRN field, ZATCA certification status, Zakat toggle, Arabic invoice toggle, Arabic company name field.

---

## 9. Mobile apps - design conventions

Three mobile apps share the design system but optimise for touch and on-the-floor use.

### 9.1 Technician app

- Single-screen-at-a-time navigation.
- Top: customer + vehicle card (always visible).
- Body: large status pills, big tap targets (min 48 x 48 px).
- Inputs minimised - prefer barcode/QR scan for parts, voice-to-text for notes, photo capture for inspections.
- Status changes are one-tap with visual confirmation.
- Designs default to **landscape tablet** (technicians work on iPads at the bay) with portrait phone as fallback.

### 9.2 Customer app

- Booking-first home screen: "Book a service" primary CTA in blue gradient.
- Live job status card if a job is in progress (animated progress bar, technician name + avatar, ETA).
- History list with re-book action.
- Pay invoice flow: one-tap, dual-currency aware, supports Mada and Apple Pay.

### 9.3 Manager app

- Dashboard parity with web admin but condensed to top 6 KPIs.
- Push notifications for AR overdue, low stock, quality control fails.
- Drill-down opens the equivalent web admin page in an in-app browser.

### 9.4 Mobile-specific patterns

- Bottom sheet for filters and forms (`MobileCardPage` archetype).
- Pull-to-refresh on all data lists.
- Skeleton states while loading - never spinners.
- Long-press on a job card opens the action menu.

---

## 10. Marketing / landing site - design conventions

The marketing site lives at `salisauto.com`. It is bilingual EN/AR and is the buyer's first impression.

### 10.1 Tone and structure

- Hero: tagline + Arabic equivalent + two CTAs ("Book a demo" primary, "Watch it in motion" secondary).
- Navigation: `Built for Saudi Arabia - ZATCA-compliant - AI-native` as the brand badge.
- Top-of-page bilingual switch (`العربية` / English).
- One-screen scroll-anchored sections: Features, Operations, Parts & Finance, Intelligence, Platform, Six Portals, Solutions, Developers, Pricing, Contact.

### 10.2 Sections to include

1. **Hero** - "The operating system for your workshop" with Arabic translation, two CTAs, ambient product mockup.
2. **Three-up feature strip** - Smart scheduling, Work orders, Parts & inventory, ZATCA e-invoicing, AI diagnostics, Real-time analytics (icon + 1-line each).
3. **Modules overview** - "141+ modules" with a categorised grid (Operations, Parts & finance, Intelligence).
4. **Platform** - "cloud-native, built to scale" - stack callouts (React 18.3, Node 4.21, PostgreSQL on Neon, 320+ tables).
5. **Six portals** - card-grid of the six portal roles with one-line descriptions.
6. **Solutions matrix** - Independent workshop, Multi-branch / franchise, Fleet operator, Dealership service, Parts supplier, Service marketplace.
7. **Developers** - API teaser with code snippet (`POST https://api.salisauto.com/v1/work-orders`), sandbox CTA.
8. **Pricing** - tiered (Starter, Growth, Enterprise) with KSA-region SAR pricing.
9. **Contact / Demo booking** - calendar embed or form.

### 10.3 Marketing-specific tokens

- Emoji are permitted in marketing **only** (e.g. 🗓️ 🔧 📦 🧾 🤖 📊). Never in product UI.
- Hero gradient can use the brand blue gradient with a deep-navy overlay.
- Motion: subtle parallax on hero, fade-in on scroll, no auto-playing video with sound.

---

## 11. Saudi compliance UI patterns (mandatory for KSA screens)

If a screen touches money, invoices, taxes, payroll, or government documents, follow these patterns. Skipping them produces designs that fail at submission.

### 11.1 ZATCA invoice rendering

Every invoice surface displays:

- Seller name in **Arabic + English** (Arabic first).
- Seller 15-digit VAT registration number (TRN), displayed `310 122 393 500 003`.
- Invoice date in **dual calendar** (e.g. `2026-06-15 / ١٤٤٧/١٢/٢٩`).
- Sequential invoice number.
- Total in SAR (English `SAR 1,234.56` or Arabic `١٬٢٣٤٫٥٦ ر.س`).
- VAT amount in SAR.
- **ZATCA QR code** (Phase 1 minimum). Place top-right (top-left in RTL) at 96 x 96 px on PDF; 64 x 64 px on screen.
- Phase 2 cryptographic stamp UUID below the QR.
- Buyer TRN field if B2B.

### 11.2 VAT line

Always display "VAT (15%)" - never a generic "Tax" line.

### 11.3 Hijri calendar in pickers

`shared/hijriUtils.ts` exposes `gregorianToHijri()` and `formatDualDate()`. Calendar pickers show both: Gregorian as primary, Hijri as caption. Ramadan and Hajj months get a subtle highlight.

### 11.4 Phone fields

Always render `+966` as a prefix block in front of the input (or end, in RTL). `validatePhone` enforces E.164.

### 11.5 Working-hours and leave UI

HR forms reflect Saudi labour law: 48-hour standard week, 36-hour Ramadan week, Friday rest, seven leave types (annual, sick, Hajj, maternity, paternity, bereavement, marriage). Iqama-expiry banner shows red if within 60 days, orange if within 90 days.

### 11.6 Currency-only-Arabic mode

When the customer-facing surface is Arabic, currency uses Eastern Arabic digits (`١٬٢٣٤٫٥٦ ر.س`). Internal admin tables can stay Western digits to avoid ambiguity in audits.

### 11.7 Bilingual accounting labels

The 10 core accounting modules ship with both labels. Always display:

| English | Arabic |
|---|---|
| General Ledger | دفتر الأستاذ |
| Journal Entries | القيود اليومية |
| Trial Balance | ميزان المراجعة |
| Income Statement | قائمة الدخل |
| Balance Sheet | الميزانية |
| Cash Flow | التدفقات النقدية |
| Accounts Receivable | المدينين |
| Accounts Payable | الدائنين |
| Cost Centers | مراكز التكلفة |
| Budget Management | الميزانية التقديرية |

---

## 12. Accessibility requirements

WCAG 2.1 AA is the platform-wide target.

- Color contrast verified against the dark navy background. Body text is `hsl(210, 40%, 98%)` on `hsl(222, 84%, 5%)` - 16:1 ratio.
- All interactive elements receive a visible keyboard focus ring (Tailwind `focus-visible:ring-2 focus-visible:ring-primary`).
- Icon-only buttons have `aria-label` matching the action name.
- Skip links from the top of every page to main content.
- `data-testid` on every interactive element: `{action}-{target}` for buttons (e.g. `button-submit`), `{type}-{content}` for displays, `{type}-{description}-{id}` for dynamic content.
- Form errors are announced via `role="alert"`.
- Color is never the only signal - status badges always include a status icon or label, never colour alone.

---

## 13. Tech stack constraints (what the design must be implementable in)

| Layer | Stack |
|---|---|
| Front end | React 18.3, TypeScript 5.6, Vite, Tailwind, react-i18next, Lucide icons, shadcn/ui + Radix UI |
| Charts | Recharts |
| Forms | react-hook-form + Zod |
| Back end | Node + Express 4.21, Drizzle ORM 0.39, PostgreSQL on Neon, WebSocket, Redis |
| Multi-tenant | 320+ tables, branch isolation, role router across six portals |
| Mobile | React Native with shared design tokens |
| Marketing | Static HTML + Tailwind (same tokens) |
| API | REST + WebSocket, 250+ endpoints, webhooks, public sandbox at `api.salisauto.com/v1/` |

Do not propose libraries outside this stack. Do not propose icon sets outside Lucide. Do not propose a color or font outside the tokens in Sections 3.1 / 3.2.

---

## 14. Ready-to-paste Claude design prompts

Use these as starting points. Replace bracketed variables. Each prompt assumes you also pasted Sections 1-7 above into the same conversation.

### 14.1 Generic screen prompt

```
Design the [SCREEN NAME] screen for SalisAuto. Context:
- Portal: [Admin | Technician | Customer | Purchase Agent | Client B2B | Parts Network]
- Primary role: [e.g. Service Advisor]
- Page archetype: [StandardPageLayout | StandardTablePage | DashboardPage | FormPage | AnalyticsPage | MobileCardPage | TabsPageLayout]
- Surface: [Web | Tablet | Mobile]
- Language: provide BOTH English and Arabic. Mirror layout for RTL.

Constraints:
- Use ONLY the brand colors and tokens from the SalisAuto design brief above.
- Use shadcn/ui + Radix components. No custom equivalents.
- Use Lucide icons.
- Match the seven-step type scale and 4 px spacing scale.
- Saudi compliance: [list any: ZATCA invoice, Hijri picker, TRN field, +966 phone, bilingual labels].

Deliverables:
1. High-fidelity wireframe (Figma-ready spec) for the EN version.
2. The same screen mirrored for AR (RTL).
3. Runnable React + Tailwind code using StandardPageLayout (or the chosen archetype).
4. Sample of the en.json and ar.json keys this screen will need.
```

### 14.2 Workshop calendar (Operations portal)

```
Design the Workshop Calendar screen for the Operations portal.
- Drag-and-drop appointment grid.
- Rows: technicians (top section) and bays (bottom section).
- Columns: hour blocks across a day, with a date picker to switch days and a week-toggle.
- Each appointment is a card with: customer first name, vehicle (year + model), service type, status badge.
- Click an empty slot opens a Sheet drawer with appointment form (customer search, vehicle picker, service template, technician, bay, start time).
- Long appointments span multiple hour blocks vertically.
- Today's "now" line is a horizontal blue gradient bar.
- Friday is the rest day; mark Friday column with a subtle pattern overlay.
- Include the EN and AR (RTL) versions.
```

### 14.3 Invoice editor with ZATCA

```
Design the Invoice editor for the Admin portal.
- Header: invoice number, dual-date (Gregorian + Hijri), buyer (customer + TRN if B2B), seller TRN.
- Line-item table: description (EN+AR), qty, unit price, VAT 15%, line total. Add/remove rows.
- Below table: subtotal, VAT (15%), total in SAR (both Western and Eastern Arabic digits).
- Right side panel: ZATCA QR code preview (96x96 px on PDF, 64x64 on screen), Phase 2 cryptographic stamp UUID below.
- Primary action: "Submit to ZATCA" (blue gradient button). Secondary: "Save draft".
- Saudi-compliance must-haves: VAT line labelled "VAT (15%)", buyer TRN field with 15-digit validation, dual-calendar date.
- Provide EN and AR versions; AR shows currency in Eastern Arabic digits.
```

### 14.4 Technician tablet job card

```
Design the Job Card detail screen for the Technician portal on a 10-inch tablet (landscape).
- Top: vehicle card (year, make, model, plate, VIN, customer, mileage) - always visible.
- Body: 4 large status pills (Pending, In Progress, QC, Ready). Tap a pill to advance status.
- Below: tasks list with checkbox + photo button + notes field per task. Voice-to-text for notes.
- Right column: parts requested list with QR scan button to confirm pick.
- Tap targets minimum 48x48 px. One-thumb operation friendly.
- Bottom bar: timer (clock in / out), pause, complete.
- EN and AR versions. AR mirrors the layout.
```

### 14.5 Customer mobile booking flow

```
Design the "Book a service" flow for the Customer mobile app (portrait phone).
- Step 1: pick vehicle (avatar of car, plate, kilometres).
- Step 2: pick service (service template grid: oil change, brake check, AC service, general inspection, custom request).
- Step 3: pick branch and date/time (dual-calendar picker; Hijri caption under each date).
- Step 4: confirm + book (recap card, primary blue-gradient CTA "Confirm booking", secondary "Edit").
- Each step is a screen with a progress dots indicator at top.
- Pull-to-refresh on the time-slot list.
- Skeleton state for the time-slot grid while loading.
- EN and AR. AR uses Eastern Arabic digits for prices and times.
```

### 14.6 Owner dashboard (admin web)

```
Design the Owner Dashboard for the Admin portal (1440 px desktop, scales to 1024 px).
- 12 KPI cards on top row (3 rows x 4 cols): Revenue today, Revenue MTD, Jobs in progress, Jobs completed today, AR overdue, Parts low stock, Average customer satisfaction, Technician utilisation %, ZATCA submissions today, VAT collected MTD, Active customers, Conversion rate.
- Middle row: two charts side by side - "Revenue last 30 days" (line chart) and "Jobs by status today" (donut chart). Recharts.
- Bottom row: Recent activity feed (last 20 events: bookings, completions, payments) + Quick actions strip (New work order, New invoice, New customer, Open calendar).
- Use DashboardPage archetype.
- EN and AR.
```

### 14.7 Marketing landing page hero

```
Design the hero section of the SalisAuto marketing landing page.
- Bilingual: English primary, Arabic side-by-side or toggleable.
- Tagline: "The operating system for your workshop" (EN), "نظام التشغيل لـ ورشتك" (AR).
- Sub-headline: "The Arabic-native automotive ERP that unifies scheduling, repairs, parts, invoicing, customers and AI analytics - replacing 10-15 disconnected tools with one platform."
- Navigation badge above tagline: "Built for Saudi Arabia - ZATCA-compliant - AI-native".
- Two CTAs: "Book a demo" (blue gradient, primary), "Watch it in motion" (outlined, secondary).
- Background: deep navy with subtle blue gradient overlay; ambient product mockup floats to the right (LTR) or left (RTL).
- Top bar: SalisAuto logo + nav links + `العربية` switcher + dark mode toggle + "Book a demo" pill button.
- Make it work at 1920, 1440, 1024, and 768 px.
```

### 14.8 Parts inventory table (admin web)

```
Design the Parts Inventory screen for the Admin portal.
- StandardTablePage archetype.
- FilterBar at top: category (multi-select), supplier (multi-select), stock status (In stock / Low / Out), search input.
- DataTable columns: image, part number, name (EN+AR), category, on-hand qty, reorder level, unit cost (SAR), supplier, last received date, actions.
- Low-stock rows: subtle orange left-border (not full row fill) + orange "Low" badge.
- Out-of-stock rows: subtle red left-border + red "Out" badge.
- Bulk-select with bulk action menu (transfer, adjust, mark for reorder).
- Right-side Sheet drawer for create/edit part.
- Pagination at bottom with "Showing X-Y of Z" copy in EN/AR.
- EN and AR.
```

### 14.9 Saudi tax compliance settings

```
Design the Tax Compliance Settings page in the Admin portal.
- TabsPageLayout with tabs: VAT, Zakat, ZATCA, Bilingual Invoice.
- VAT tab: VAT enabled toggle, VAT rate (default 15%, read-only with note "Saudi default"), TRN field (15-digit, formatted display).
- Zakat tab: Zakat enabled toggle, Zakat rate (default 2.5%, read-only), Hijri-year start picker.
- ZATCA tab: certification status badge (Certified / Pending / Not certified), Phase 2 endpoint URL, sandbox toggle, last submission timestamp, test connection button.
- Bilingual Invoice tab: Arabic invoice enabled toggle, Arabic company name (Arabic input), Arabic address (Arabic textarea).
- Save bar at bottom with primary CTA (blue gradient) and discard secondary.
- EN and AR.
```

### 14.10 Empty state pattern

```
Design the empty state pattern that I will reuse across SalisAuto.
- Centred icon (Lucide, h-12 w-12 in muted color).
- Headline 1 line (text-xl font-semibold).
- Sub-text 1-2 lines (text-sm muted-foreground).
- Primary CTA (blue gradient button) below.
- Optional secondary link below the CTA.
- Must work for: empty customer list, empty work-order list, empty invoice list, empty inventory, empty notifications, empty search results.
- Provide the React component code using shadcn/ui + Lucide + Tailwind tokens from this brief.
- EN and AR copy variants.
```

---

## 15. Don't-do list

- Do not use any color outside Section 3.1.
- Do not use any icon set other than Lucide.
- Do not use a font outside Inter (Latin) / IBM Plex Arabic (AR).
- Do not propose a new component when a shadcn/ui equivalent exists.
- Do not put emoji in the product UI (marketing site is the only exception).
- Do not invent layouts - use one of the seven page archetypes.
- Do not use "Tax" as a label for VAT; always "VAT (15%)".
- Do not skip the Arabic version of any user-facing screen.
- Do not display dates in Gregorian only on customer-facing surfaces - always include Hijri.
- Do not use a phone field without enforcing E.164 `+966`.
- Do not use action orange for success states.
- Do not propose React state management beyond what shadcn/ui implies (no Redux, no MobX).

---

## 16. Quick reference cheat sheet

Paste this single block when you want a compact reminder without the whole brief:

```
SalisAuto design tokens — quick reference
- Colors: Primary gradient #0A5ED7 -> #0BB3FF | Deep navy #0B1F3B (bg + nav) | Action orange #F97316 (warnings ONLY)
- Fonts: Inter (Latin), IBM Plex Arabic (AR), with full RTL when lang=ar
- Type scale: 30/24/20/18/16/14/12 (text-3xl..text-xs)
- Spacing: Tailwind 4 px scale; cards p-4, sections p-6, gap-4/gap-6
- Components: shadcn/ui + Radix only; Lucide icons only
- Archetypes: StandardPageLayout | StandardTablePage | DashboardPage | FormPage | AnalyticsPage | MobileCardPage | TabsPageLayout
- KSA: ZATCA QR on every invoice, dual Gregorian+Hijri dates, +966 phone, 15-digit TRN, VAT 15%, Zakat 2.5%, bilingual EN+AR with RTL
- Roles: 24 across six portals (Admin, Technician, Customer, Purchase Agent, Client B2B, Parts Network)
- Stack: React 18.3 + TS + Vite + Tailwind + react-i18next + Lucide + shadcn/ui + Recharts + react-hook-form + Zod
- Voice: calm, factual, Arabic-first, workshop vocabulary (bay, work order, job card, technician)
- Accessibility: WCAG 2.1 AA; visible focus rings; data-testid on every interactive element
```

---

## Sources

- `_WRITING/01_briefs/08_ui_ux_design_system.md`
- `_WRITING/01_briefs/04_platform_architecture.md`
- `_WRITING/01_briefs/06_modules_catalogue.md`
- `_WRITING/01_briefs/09_saudi_localization_and_compliance.md`
- `_WRITING/01_briefs/11_mobile_apps.md`
- `_WRITING/01_briefs/13_the_24_roles.md`
- `_WRITING/02_full_topics/08_ui_ux_design_system.md`
- `_WRITING/02_full_topics/09_saudi_localization_and_compliance.md`
- `_ORGANIZED/html_reports/salisauto_automotive_erp_for_saudi_arabia_amp_mena.html`

## Audiences

- Designers using Claude (or any AI design tool) to generate Figma-ready specs or React + Tailwind code for SalisAuto.
- Front-end engineers translating designs into production code with confidence the tokens and patterns are correct.
- Product managers writing screen-level briefs to hand off to designers or AI tools.
- KSA implementation partners onboarding a new screen and needing the design constraints in one place.
