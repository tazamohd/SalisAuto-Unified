# Lane 3 — Frontend / UI / design-system audit

**Tree audited:** A — `C:\Users\Salisco\SalisAuto-Fix-Integration`, branch `fix/local-integration`, HEAD `36ae25d80`, **merge of `1480111a8` (main) still uncommitted**, 1,373 entries in `git status --porcelain`. Nothing was changed: no code, no git state, no `.env`, no database.

**Method:** read-only inspection with `rg` / `git` / `Get-ChildItem`, plus seven **read-only** gate scripts re-run to quote their real output (`check-i18n`, `check-tokens`, `check-no-fake`, `check-a11y`, `check-ux-ratchet`, `check-logical-css`, `check-design-coverage --verbose`). **No build was run and no browser was opened.** Every claim below is either (a) a gate output I ran, (b) a `file:line` I read, or (c) explicitly marked *inference*. Where a gate is the only evidence, I say so and name the gate.

**Two things colour everything that follows:**

1. **The merge resolution took main's side for the files the port branch had just written.** `git diff HEAD` shows `app/src/components/ui/BiLabel.tsx` **deleted**, and `JobCards.tsx`, `WorkshopEstimate.tsx`, `WorkshopInspection.tsx` are **byte-identical to `1480111a8`** (`git diff --stat 1480111a8 -- <file>` → empty). Only `WorkshopCheckIn.tsx` differs from main (+27/−1: the fuel-level `Empty` and "Last reading" additions). So the four "most recently touched" workshop screens in this tree are main's `#247` implementation, not the port branch's — the dual-label primitive those commits introduced is gone. This is a merge-state fact, not a UI defect, but it changes what §6 is judging.
2. **The registry is not the inventory it claims to be.** 16 routed screens are missing from it, and that single gap propagates into the axe sweep, the route smoke test and the design-port ledger (§1.3).

---

## 1. Inventory

### 1.1 Headline numbers

| Measure | Value | Source |
|---|---:|---|
| Screen source files (`app/src/screens/**/*.tsx`, tests excluded) | **555** | `Get-ChildItem -Recurse` |
| Top-level screen domains (directories) | **35** | same |
| Registry entries (`master-registry.ts`) | **439** | node parse of the generated file |
| — PRODUCT / EXTERNAL_DEPENDENCY / REFERENCE_ONLY | 380 / 31 / 28 | same |
| Screens rendered by `SCREENS` (`data/generated/screens.ts`) | **234** | node parse |
| Spec screens rendered by `SPEC_SCREENS` without a design | **205** of 235 | node parse (`designScreen: null`) |
| Non-registry route elements (flow, print, ungated, redirects) | **33** | counted in `routes/index.tsx` |
| **Route elements at build time** | **≈472** (234 + 205 + 33) | derived |
| Route-level smoke assertions | **234** | `tests/route-smoke.test.tsx:190` |
| Registry entries in the nav (`inNav: true`) | **92** | node parse |
| Routes in `nav.ts` | **100** (7 of them unregistered) | node parse |
| `nav.ts` groups | 0 `"key"` matches — nav is a flat list | `rg` |

Two taxonomies are in play and they do not line up: **files** are the screen directory tree (555), **capabilities** are the registry (439). The gap is mostly panel/modal/parts files (`accounting/*FormModal.tsx`, `workshop/*-parts.tsx`) that live beside a page rather than being one.

### 1.2 By domain

Screen **files** per directory (recursive; this is where the code is):

| Domain | Files | Domain | Files | Domain | Files |
|---|---:|---|---:|---|---:|
| workshop | 68 | registry | 26 | network | 14 |
| public | 59 | crm | 22 | workshop-ops | 14 |
| portals | 57 | auth | 20 | customer-app | 11 |
| admin | 50 | hr | 18 | marketing | 11 |
| accounting | 42 | compliance | 16 | parts | 11 |
| feature | 9 | finance | 16 | dashboard / insurance | 9 |
| ai | 14 | bi / call-center | 8 | settings | 7 |
| reference / emerging | 6 | enterprise / fleet | 4 / 3 | integrations / inventory / native | 3 |

Largest by far: **workshop (68), public (59), portals (57), admin (50), accounting (42)** — together 276 of 555 files (50%).

Registry **capabilities** per domain (this is the count that gates and sweeps use): `featuremap 205`, `website 40`, `auth 30`, `ui 28` (the reference gallery), `admin 26`, `accounting 23`, `workshop 22`, `crm 17`, `portals 14`, `ai 11`, `customerapp 11`, `parts 10`, `hr`, `procurement` 1 each. Note `featuremap 205` has no directory of its own: those are spec screens rendered by `FeatureScreenRoute`.

### 1.3 The registry gap — the finding that multiplies

`master-registry.ts` opens with "The authoritative capability inventory. Routes and route tests are derived from this." Sixteen routed screens are not in it:

`Inbox`, `Quotes`, `Quote-New`, `Daily-Close`, `Report-Export`, `Notification-Settings`, `System-Status`, `Observability`, `Part-Detail`, `Parts-Quotes`, `Goods-Receipt`, `Blocked-Work`, `Reception-Queue`, `Floor-Board`, `GatePass`, `Claim-Settlement`.

Verified: each name returns **MISSING** from `src/data/generated/master-registry.ts`; all sixteen are routed from `routes/index.tsx` (`FLOOR_ROUTES` 658-665, `FLEET_INSURANCE_ROUTES` 670, `FINANCE_ROUTES` 677-682, `SETTINGS_HR_ROUTES` 688-696, `PARTS_FLOW_ROUTES` 711-715, `INBOX_ROUTES` 703). Seven of them are in the sidebar (`nav.ts`: `/floor-board`, `/reception-queue`, `/blocked-work`, `/gate-pass`, `/daily-close`, `/quotes`, `/inbox`).

Three consequences, all verified:

1. **No axe sweep.** `e2e/a11y-inventory.spec.ts:44` iterates `REGISTRY` only. The Inbox, the Quotes list and the new Observability screen are outside the WCAG sweep that the registry totals advertise as "axeSwept 439".
2. **No route smoke.** `tests/route-smoke.test.tsx:190` asserts `total === SCREENS.length`, where `total` is summed from `SCREENS` — a tautology that cannot fail, and 234 routes of ~472.
3. **The design-port ledger can never reach zero for 37 of its 53 screens.** `check-design-coverage --verbose` prints "no registry entry" for 37 of the 53 incomplete screens (`Inbox`, `Quotes`, `QuoteNew`, `Customers`, `Invoices`, `Vehicles`, `PartDetail`, `SettingsRoles`, `SignIn`, `VerifyCode`, …). That is a registration problem, not a drawing problem: the pixels may be right and the ledger still says incomplete.

### 1.4 Status and mobile composition (registry)

| Status | n |
|---|---:|
| DATA_BACKED | 219 |
| IMPLEMENTED | 71 |
| TESTED | 64 |
| BLOCKED | 31 |
| REFERENCE_ONLY | 28 |
| PRODUCTION_READY | 26 |

| `mobileType` | n | | Flag | n |
|---|---:|---|---|---:|
| B-responsive | 323 | | CONTENT_ONLY | 71 |
| A-designed | 114 | | DESKTOP_ONLY | **1** (`D-Appointments`) |
| native-frame | 2 | | MOBILE_MISSING | 0 |

`BLOCKED` is 27 feature-map screens + 4 admin. `PRODUCTION_READY` is 15 workshop, 4 admin, 2 parts, 1 each customerapp/hr/procurement/accounting/crm.

---

## 2. Rule compliance

### 2.0 What the gates actually cover (re-run, quoted)

| Gate | Output | What it proves |
|---|---|---|
| `check-i18n` | 852 files, **7,036/7,036** literals covered, 1,359 text props / 0 problems, **1,887 dynamic `t()` sites skipped** | every *literal* `t('…')` and scanned text prop has Arabic |
| `check-tokens` | 0 forbidden, 0 drift, **3 inline token literals** | no `#hex` hued outside the palette |
| `check-no-fake` | 0 placeholder routes, 0 source markers | no TODO/coming-soon/console.log/empty handler |
| `check-a11y` (static) | 0 across 8 rules (img-alt, noninteractive-role, control-name, field-label, link-name, svg-hidden, button-type, motion-reduce) | JSX-level shape, not the a11y tree |
| `check-ux-ratchet` | all 10 counters 0 | states/RBAC/axe/tablet/arabic bookkeeping |
| `check-logical-css` | clean | no `ml-/mr-/pl-/pr-/text-left/left-N` utilities |
| `check-design-coverage` | 19 of 72 ported, 53 owed | the workshop-flow port |

Everything below is the part those seven cannot see.

### 2.1 Colour: the gate reads `#hex` and nothing else

**120 raw `rgb()/rgba()` literals** in `src/` hardcode brand channel values — `rgba(10,94,215,…)` is `#0A5ED7`, `rgba(11,31,59,…)` is `#0B1F3B`, `rgba(249,115,22,…)` is `#F97316`. `check-tokens.mjs` matches `#[0-9A-Fa-f]{3,8}` only, so these are invisible to it and to its "0 drift" result.

- `src/screens/auth/StatusScreens.tsx:124` — `<circle stroke="rgba(11,179,255,.15)">`
- `src/screens/auth/WorkspaceSelection.tsx:76` — `shadow-[0_4px_12px_rgba(10,94,215,.2)]`
- `src/screens/auth/SocialLogin.tsx:22-38` — colour table built from `rgba()` for the three SSO providers
- `src/components/shell/PushBridge.tsx:105` — `shadow-[…rgba(11,31,59,.18)]`

Consequence beyond the rule: those shadows and tints do not follow the theme, because the literal is fixed while every token around it flips in `.dark`.

The three "inline token literals" the gate reports are **fallbacks inside `var()`**, which the gate counts but does not fail: `src/components/shell/RouteLoader.tsx:49-59` writes `border: '3px solid var(--salis-blue, #0A5ED7)'`, duplicating token values in a second place that will drift the first time the palette changes.

### 2.2 Physical CSS: clean, with one documented exemption

`check-logical-css` is clean and my own grep for `margin-left|margin-right|padding-left|padding-right|border-left|border-right|text-align: left|right` across `src/` returns **0**, so the rule holds in class names. The single physical pattern is `left-1/2 … -translate-x-1/2` (e.g. `src/screens/auth/Error404.tsx:17`, `src/screens/auth/StatusScreens.tsx:46`), which the gate exempts by design (`scripts/check-logical-css.mjs:47-53`, symmetric under mirroring). Correct call.

The blind spot is outside `src/`: **`index.html:40-44`** contains a no-JS fallback with `text-align:center`, `margin-bottom`, and `color:#0B1F3B` — a hex literal no gate scans (both `check-tokens` and `check-logical-css` walk `src/` only).

### 2.3 Arabic: the 7,036 figure is true and narrower than it sounds

What is covered: 7,036 unique literals and 1,359 literal text props. What is not:

**(a) 1,887 dynamic `t()` sites** are skipped by construction (`check-i18n.mjs` header). They resolve at runtime to whatever the expression produces; `t()` falls back to the English source when the key is absent (`PreferencesProvider.tsx:183-196`), so a data-driven label is English in Arabic and nothing fails.

**(b) Server strings are English-only and the UI prints them verbatim.** `server/src/app.ts:1006` (`'The request could not be processed.'`), `:1019` (`'Something went wrong. Quote the request id when reporting this.'`), `:1028` (`'No such endpoint.'`). On the client, **347 `description={…message}` sites across 231 files** pass that text straight into `<ErrorState>` (e.g. `src/screens/accounting/Accounting.tsx:274`, `src/screens/customer-app/CustomerAppBooking.tsx:96`). An Arabic session therefore reads its errors in English — the single largest untranslated surface in the product, and no gate samples it.

**(c) The same error helper is copy-pasted four times, with English literals:**

| File | Lines |
|---|---|
| `src/screens/admin/api.ts` | 336-337 |
| `src/screens/crm/api.ts` | 180-181 |
| `src/screens/hr/api.ts` | 200-201 |
| `src/screens/accounting/payables-api.ts` | 57-58 |

Each returns `'Your session has ended. Sign in and try again.'` / `'The server could not be reached. Nothing was saved.'` — eight English strings duplicated across four modules, none of them in the dictionary.

**(d) Server-supplied English rendered raw in the newest screen.** `src/screens/admin/Observability.tsx:132` (`{probe.purpose}`), `:145` (`{posture.logs.destination}`), `:174` (`{alert.responderRole}`). The API type is `purpose: string` / `destination: string` / `responderRole: string` (`src/screens/admin/api.ts:307-323`) — plain strings, while the neighbouring `note`, `summary` and `redaction` are `{ en, ar }` and go through `say()`. The screen is honest about what it does not know; it is just monolingual in three places.

**(e) Literal `aria-label`s: none.** 0 matches for `aria-label="<ascii>"`; all 756 `aria-label` attributes are expressions, and the 77 template-literal labels all build from `t()` (e.g. `src/screens/accounting/AccountsPayable.tsx:187` `` aria-label={`${t('Post')} ${bill.code}`} ``). That is a genuinely good result — worth saying because the rule is usually broken here.

### 2.4 Fake data: one screen, and it is load-bearing

`check-no-fake` passes because its marker list is TODO/coming-soon/console.log/empty-handler — it does not look for invented records. One screen has them, and they are not decorative:

`src/screens/workshop/ControlTracker.tsx`

| Line | What |
|---|---|
| `:60-67` | `BAY_DATA` — six bays with invented plates (`RUH 4821`), names (`Saeed Al-Zahrani`) and elapsed times |
| `:69-72` | `APPROVAL_QUEUE` — two invented estimates (`EST-0230`, `Mohammed Hassan`, `3,600 SAR`) |
| `:85` | bay occupancy computed from `BAY_DATA` |
| `:89` | `value: activeJobs.length + 1` — a hardcoded "+1" added to a **live** count |
| `:91` | `` `${technicians.length}/${technicians.length + 1}` `` — a live numerator over an invented denominator |
| `:92` | `value: APPROVAL_QUEUE.length` — a KPI that is 2, always |

This is the Control Tracker — the screen a workshop manager opens to see the floor. It shows three real jobs as four, four technicians as "4/5", and two approvals that do not exist. Severity P1; see §7.

### 2.5 "Coming soon", TODO, lorem

None. `rg` for `coming soon|COMING_SOON|lorem ipsum|TODO|FIXME` across `src/` returns the three legitimate hits only (all inside user-facing copy or a component doc-comment), and `check-no-fake` reports 0. No `window.confirm/alert/prompt` anywhere (0), so destructive flows use the in-app `Modal`.

---

## 3. Design system

### 3.1 Token set: 148 defined, 67 referenced, 84 dead

Static scan of `src/**/*.css` definitions vs `var(--…)` uses in `src/**`:

- **148** custom properties defined, **67** referenced, **84 defined and never referenced** — including `--font-arabic`, `--destructive`, `--destructive-fg`, `--chart-1/2/4/5`, `--display-lg-*`, `--ease`, `--dur-fast`, `--dur-med`, `--glow-*`, `--h-btn*`, `--keyboard-height`, `--navy-dark`, `--neutral-300/400`, `--orange-light`.
- **3 used but defined nowhere**: `--bottom-bar-h` (`Toast.tsx`, written at runtime by `BottomActionBar.tsx:91`), `--rx`/`--ry` (`screens/public/landing/homepage.css:106`, with inline defaults). All three are legitimate — recorded so nobody "fixes" them.
- `--font-arabic` is defined (`typography.css:10`) and never used; Arabic reaches Noto Sans Arabic only as the second family in `--font-ui` / `--font-display`. Harmless today, but the token implies a knob that does nothing.

*A quarter-dead token layer is not a defect in itself; a token layer that screens bypass is. See 3.2 and 3.3.*

### 3.2 131 class names that emit no CSS

`tailwind.config.js` has **no `fontSize` extension**, `index.css` has no `@theme` block and exactly one `@utility` (`outline-none`, line 86), and no `.text-*` classes are defined in `styles/`. Yet the screens use:

| Class | Uses | Intended (per the token file) | Actually renders |
|---|---:|---|---|
| `text-label` | **95** | `--text-label-size: 14px / 600` | nothing — inherits body 15px/400 |
| `text-copy` | **26** | body copy | nothing — inherits |
| `text-title-xl` | **10** | page title | nothing (h1 falls back to `base.css` 34px; on a `span`, nothing at all) |

Examples: `src/screens/workshop/WorkshopEstimate.tsx:487` (`<h1 className="… text-title-xl …">`), `src/screens/workshop/WorkshopInspection.tsx:375` (same), `WorkshopEstimate.tsx:320` (`text-label`), and 92 more.

**Status: inference, statically airtight but not confirmed against emitted CSS** — the proof would be a build plus `grep '\.text-label' dist/assets/*.css`. I did not build. What is verified: the class appears in markup 131 times and is defined in neither `tailwind.config.js`, `index.css`, nor any token file.

### 3.3 Where components bypass the tokens

- **120 `rgba()` literals** (§2.1) — the most systematic bypass; they bypass the theme as well as the gate.
- **53 inline `style={{ color|background|… }}`** in components. Most read a colour from a data table that itself uses `var(--tint-*)` (`src/data/network.ts:250-269`), which is fine; but the tables mix sources — `SocialLogin.tsx:22-38` is `rgba()`, while `ActivityFeed.tsx:43` uses `var(--salis-blue)` with a `${…}15` alpha suffix appended to a CSS variable, which is **invalid** when the variable holds `var(--blue-tint)` rather than a hex: the tint silently disappears. (`src/components/ui/ActivityFeed.tsx:43`, `src/components/ui/Attachments.tsx:75`.)
- **`RouteLoader.tsx:49-59`** duplicates three token values as `var()` fallbacks (§2.1).

### 3.4 Duplicated primitives

| Cluster | Members | Reality |
|---|---|---|
| Status pills | `Badge` (259 uses), `StatusChip` (156), `StatusBadge` (62), `Chip` (38) | four components, three of them rendering a coloured pill; `StatusChip`/`statusTone` is the newest (`StageFrame.tsx` uses it), `Badge` is what `Observability` uses |
| Overlays | `Modal` (17.3 KB, translates `title`, `aria-labelledby`, focus trap, portal) vs `Drawer` (4.1 KB, `aria-label={title}`, **no translation**, 1 use) | `Drawer` is effectively dead code with a different contract (`Drawer.tsx:101` vs `Modal.tsx:227`) |
| Page frames | `DetailPage` (29), `ListPage` (5), `PageHeader` (233), `MobilePageHeader` (139), hand-rolled `<h1>` (9 workshop screens) | five ways to start a page |
| Dual labels | `Bilingual` component (129), `PageHeader.titleEn` (75 sites), `tPair()` (3 consumers), **deleted** `BiLabel` | see 3.5 |

### 3.5 The dual-label system: three mechanisms, 32% heading coverage, one casualty of the merge

The rule (MASTER §3, quoted in `PageHeader.tsx:12-16`): every Arabic heading carries its English. Three implementations exist:

1. **`<Bilingual en ar>`** — 129 call sites; Arabic first, English muted beneath, order follows the reading language (`Bilingual.tsx:57-104`).
2. **`<PageHeader title titleEn>`** — `title` is the dictionary key, `titleEn` is the raw English line; shown only in an Arabic session (`PageHeader.tsx:51`). **75 of 231 call sites pass `titleEn` = 32%.**
3. **`tPair(source)`** — `PreferencesProvider.tsx:209-218`, used by `MobileShell.tsx:233`, `inspection-parts.tsx`, `estimate-parts.tsx`, fed by a hand-maintained `CHROME_PAIRS` map of **139** entries (`src/data/chrome-pairs.ts`). In an English session this is the *only* way a second line appears, because the Arabic dictionary is a lazy chunk English never loads.

And the casualty: **`BiLabel.tsx`** (132 lines, `label` + `useBiLabel` + `biLabelBoth`, sizes sm→xl), added by the port branch in `444b1df32`/`373b7cd0`, is **deleted in the working tree** (`git status` shows `D app/src/components/ui/BiLabel.tsx`; `git diff HEAD` shows −132 lines). It had a better i18n story than `Bilingual` — its doc says the label is a *prop* so `check-i18n` sees it as a dictionary key — and it is gone. Nothing references it, so the merge is internally consistent and typechecks; the dual-label work for the four ported screens is simply not in this tree.

**Headings that need the pair and do not get it** (spot-verified):

- `src/screens/workshop/WorkshopEstimate.tsx:487` — the stage-2 page title, `{t('Estimate')}`, no English line, and it uses the dead `text-title-xl`.
- `src/screens/workshop/WorkshopInspection.tsx:375-377` — same, `{t('Multi-point inspection')}`.
- `src/screens/accounting/AccountsPayable.tsx:244` — `<PageHeader title={t('Accounts Payable')} …/>`, no `titleEn`.
- `src/screens/accounting/AccountsReceivable.tsx:109` — `title="Accounts Receivable" titleEn="Accounts receivable"`: the pair exists but **both halves are English**, so an Arabic session reads an English h1 with an English sub-line while the dictionary has the translation. (The `title` prop is a key; `t()` would translate it. This one passes already-translated-looking text instead.)

Counter-examples that are right: `CheckIn` (`StageHeader title="Vehicle Check-In" titleEn="Vehicle Check-In"`, `WorkshopCheckIn.tsx:185`), `JobCards` (`JobCards.tsx:328-329`).

---

## 4. Mobile

### 4.1 The shell split

There is one route table and **four chromes**, chosen by shell, not by screen:

| Shell | Entries | Phone behaviour | Skip link |
|---|---:|---|---|
| `AppShell` | 336 | `isMobile ?` drawer + `MobileHeader` + `BottomTabBar` : `Sidebar` + `Topbar` (`AppShell.tsx:137-207`) | yes, `:132` |
| `PublicShell` | 43 | marketing nav collapses (`PublicShell.tsx:61`) | yes, `:68` |
| `PortalShell` | 20 | portal nav (`PortalShell.tsx:536`) | yes, `:386` |
| `CustomerAppShell` | 11 | phone frame, always mobile (`CustomerAppShell.tsx:64`) | yes, `:33` |
| `none` | 28 | reference gallery | n/a |

The breakpoint is **one** decision, not Tailwind's: `MOBILE_QUERY = '(max-width: 860px)'` (`src/lib/useMediaQuery.ts:25`), mirrored in Tailwind as `desktop: '861px'` (`tailwind.config.js:20`) precisely so a `desktop:` utility and `useIsMobile()` can never disagree. That is the right engineering answer and it is documented at both ends.

`MobileShell.tsx` is not a shell — it is a library of phone components (`MobilePageHeader` 139 uses, `MobileCard*`, `MobileAppBar`), which is why 235 files import from it.

### 4.2 Responsive affordances: 417 of 555 files, 138 with none

Static measure — a file counts as responsive if it contains `useIsMobile|useMediaQuery|sm:|md:|lg:|xl:|desktop:|MobilePageHeader|MobileCard`:

| Domain | Files | Responsive | None |
|---|---:|---:|---:|
| workshop | 68 | 45 | 23 |
| public | 59 | 54 | 5 |
| portals | 57 | 46 | 11 |
| admin | 50 | 41 | 9 |
| accounting | 42 | 33 | 9 |
| registry | 26 | 9 | **17** |
| crm | 22 | 11 | **11** |
| hr | 18 | 14 | 4 |
| compliance / finance | 16 each | 10 each | 6 each |
| workshop-ops | 14 | 14 | 0 |
| customer-app | 11 | 2 | 9 |

Read with care: many of the 138 are modals and panels that live inside a responsive page (`accounting/AccountFormModal.tsx`, `admin/AddStaffModal.tsx`) and inherit the parent's layout; and `customer-app` is phone-only by definition, so its 9 "none" files are correctly fixed-width. The two domains that look genuinely weak are **registry (17/26)** and **crm (11/22)** — list-and-form screens with no phone branch.

Registry's own answer is `mobileType`: **323 B-responsive** (CSS-only, no phone artboard) vs **114 A-designed** (a phone board exists) vs 2 native frames. Only **one** registry entry carries `DESKTOP_ONLY` (`D-Appointments`), and none carries `MOBILE_MISSING` — so by the registry's own bookkeeping, nothing is desktop-only. The 53/72 ledger says otherwise about the workshop flow (§4.4).

### 4.3 Tables on a phone

`DataTable` degrades properly: rows become `MobileCard`/`MobileList` (`DataTable.tsx:15`), rows are keyboard-activatable with a guard so an inner button keeps its own Enter (`DataTable.tsx:321-334`), sortable headers carry `aria-sort` (`:275`), and `ScrollRegion` only takes a tab stop when the region actually overflows (`ScrollRegion.tsx:44-51`). 180 of the 184 files that render a table have a mobile branch; the four that do not are `ImpersonationPanel`, `DriverDetail`, `pricing-kit`, `FirstVisitConversion`.

### 4.4 The ledger: 19 of 72, and why 53 is not 53 drawings

`project-control/design-port/COVERAGE.json`: `screensTotal 72`, `screensIncomplete 53`, `updatedAt 2026-11-07`. `check-design-coverage --verbose` prints the 19 ✓ and 53 ·, with reasons:

- **37 screens: "no registry entry"** — `Inbox`, `Quotes`, `QuoteNew`, `Customers`, `Invoices`, `Vehicles`, `PartDetail`, `PartsRequest`, `RecordPayment`, `ReportsHome`, `SettingsRoles`, `SignIn`, `VerifyCode`, `WorkshopSetup`, `TechMyJobs`, `VehicleProfile`, `AppointmentsCalendar`, … These cannot pass until a registry entry (or an explicit alias in `REGISTRY_ALIAS`, `check-design-coverage.mjs:198-220`) exists.
- **16 screens: `designSource` still points at `project/`** rather than `project/workshop-flow/` — `Approvals`, `CustomerJob`, `Customers`, `FleetAccount`, `Inventory`, `InvoiceDetail`, `Invoices`, `PartsQuotes`, `PurchaseOrder`, `Receivables`, `RevenueReport`, `ShiftRoster`, `SupplierBills`, `Suppliers`, `TechBoard`, `Vehicles`.

**For release this means:** the workshop flow — the product's spine, six stages plus job card — is **26% ported** (19/72), and two thirds of the remaining work is blocked on *bookkeeping* (naming/registration), not on pixels. A release that claims "workshop flow redesigned" would be claiming 19 screens out of 72, of which the four in §6 are main's versions.

### 4.5 What is actually swept on a phone

- `e2e/a11y-inventory.spec.ts:33-35` sweeps **every registered route at 1280×720 and 390×844** — good, and it is the only phone-width sweep in the suite. It excludes the 16 unregistered screens (§1.3).
- The design **quadrant** sweep (`light-en`, `dark-en`, `light-ar`, `dark-ar`) runs at **1280×720 only** (`playwright.config.ts:231`); there is a separate `mobile` project (`:217`, 390×844) but the quadrants do not use it. So "ported and swept" means *desktop* × 4 theme/language combinations; a screen can be ✓ in the ledger and never rendered at 390px in Arabic.

---

## 5. Accessibility spot-audit

Twelve screens, chosen to span the workshop flow, admin, accounting and the portals. The primitives are better than the average app of this size — `Modal` has a real trap, focus restore, `aria-modal`, `aria-labelledby`/`describedby` and an Escape/Escape-capture path (`Modal.tsx:166-221`); `Tabs` has a roving tab stop with arrows/Home/End (`Tabs.tsx:88-101,133`); `Toast` has polite + assertive live regions (`Toast.tsx:183-186`); `DataTable` rows are Enter/Space operable. The findings are at the edges, not the centre.

| # | Screen | Finding | Evidence |
|---|---|---|---|
| 1 | `workshop/WorkshopCheckIn` | Loading and error states return **before** `StageHeader`, so the page loses its `h1`, the six-stage rail and the job identity exactly when a tech is waiting | `WorkshopCheckIn.tsx:115-116` vs header at `:185` |
| 2 | `workshop/WorkshopCheckIn` | Error text is the raw server message (English) | `:116` `<ErrorState description={loadError.message}` |
| 3 | `workshop/WorkshopInspection` | Header is hand-rolled: `<h1>` + a second `<nav aria-label="Breadcrumb">`, no `StageHeader`, no `titleEn`, dead `text-title-xl` | `:330`, `:375-377` |
| 4 | `workshop/WorkshopEstimate` | Same hand-rolled header; save state is plain text with **no live region** | `:449`, `:487`, `:297` (`'Saving...'`) |
| 5 | `workshop/JobCards` | **Clean.** `aria-expanded` on the filter toggle, `sr-only` label on the icon-only create button, mobile card rows, keyboard-activatable table rows | `:305-306`, `:316-318`, `DataTable.tsx:321-334` |
| 6 | `workshop/InspectionEvidence` | Photo annotation is `role="button"` + `tabIndex={0}` + `onClick` with **no `onKeyDown`** — focusable, but Enter and Space do nothing (WCAG 2.1.1) | `:249-253` |
| 7 | `workshop/ControlTracker` | Two `role="button"` divs are correctly keyed (Enter/Space) — verified, *not* a finding — but the screen's data is fabricated (§2.4) | `:140-147`, `:196-203` |
| 8 | `admin/Observability` | `PageHeader` h1 + `h2` per card (correct hierarchy); three server strings untranslated; `severityTone` maps P0/P1 to orange, everything else to blue (palette-compliant) | `:132`, `:145`, `:174` |
| 9 | `admin/AccessPolicyPanel` | Permission letters are toggles with `aria-pressed` (correct); the access-model cards are `<button role="radio">` inside a `fieldset`/`legend` with **no `role="radiogroup"`** — grouping works for a reader, the radio keyboard pattern does not | `:429-444`, `:491-497`, `:292-313` |
| 10 | `portals/CustomerPortalBooking` | Four radio groups are correctly wrapped in `role="radiogroup"` with `aria-label`, but every option is a tab stop and arrows do nothing — no roving tabindex. The correct pattern exists one component away | `:233-245` vs `TriStateControl.tsx:116-119` |
| 11 | `accounting/AccountsPayable` | Destructive actions (post/pay/void) all go through `Modal` with a permission-aware disabled state and an explanatory `title`; errors still arrive in English | `:212-218`, `:354`, `:251` |
| 12 | `components/shell/AppShell` | Skip link present; drawer trap present. **But nothing moves focus or announces the page on navigation, and the scroll container is never reset** | `:47` (only closes drawer), `:185-188`, no `scrollTo` anywhere in `src` |

**Cross-cutting, verified:**

- **No route-change focus or announcement.** The only `[pathname]` effects in the whole app are `AppShell.tsx:47` (close drawer), `PublicShell.tsx:63` (close menu) and `usePageMeta.ts:115` (public pages only). After clicking a nav item, focus stays on the sidebar link and the new `h1` is never announced.
- **No `document.title` outside the public site** (`src/screens/public/usePageMeta.ts:45` is the only writer). Every ERP screen is "SALIS AUTO" in the tab and in history.
- **No scroll reset on navigation** — `rg 'scrollTo\(|scrollTop =|window.scroll\(0'` over `src/` returns **0**. Because `AppShell` puts content in an `overflow-auto` `<main>` that survives route changes, a list scrolled to row 40 opens its detail screen scrolled to the same offset. *Inference from static evidence; not reproduced in a browser.*
- **Nested `main` avoided**: auth screens that render their own `<main id="main-content">` are not double-wrapped (`AuthLayout.tsx:26` is the shell's; the auth screens I checked that declare `<main>` are routed without it). No screen has two `<h1>` (scan of every file containing `<PageHeader` → 0 with `h1 ≥ 2`).

---

## 6. Screen verdicts — the four workshop screens + Observability

Read this with the preamble in mind: three of the four are **main's** versions, not the port branch's.

**`workshop/JobCards.tsx` (420 lines) — good.** The best of the six. `ListPage` header with `titleEn`, breadcrumb that collapses on mobile, filter toggle with `aria-expanded`, icon-only create with an `sr-only` name, `DataTable` desktop / `MobileCard` phone, `ErrorState` with retry, export disabled at zero rows. Its one weakness is shared with everything else: `subtitle = \`${openCount} ${t('open cards')}\`` (`:322`) is an English word-order template, and errors arrive in English.

**`workshop/WorkshopCheckIn.tsx` (377 lines) — good, with a visible seam.** It is the only one of the four that uses the shared `StageFrame`, so it gets the rail, the job identity strip and the bilingual title for free (`:185`). The check-in additions from the merge are thoughtful (an `Empty` fuel level because "a vehicle that arrived dry was logged as a quarter full"; a last-odometer hint that disappears rather than claiming zero). The seam: both early returns (`:115-116`) drop the entire frame, so the loading and failure states are a bare spinner / a bare error box on a page with no title.

**`workshop/WorkshopInspection.tsx` (516 lines) — competent, off-frame.** Result counts (OK / Monitor / Needs repair) with correct blue/orange tones, a legend, `EmptyState`/`Loading`/`ErrorState` for the findings query (`:248-260`), `aria-label` on every icon control. But it re-implements the page header by hand (`:330`, `:375`), so stage 3 does not look or behave like stage 1: no English sub-line, no shared back-link, dead `text-title-xl`.

**`workshop/WorkshopEstimate.tsx` (586 lines) — the most complete, the same off-frame header.** Subtotal/VAT/total in halalas, approval limits by role, canned-job picker with an `aria-label`, a line-item error turned into a *translated* sentence rather than a server string (`:182-184` — the pattern the rest of the app should copy). Same hand-rolled header (`:487`), and `'Saving...'` (`:297`) is announced to nobody.

**`admin/Observability.tsx` (10 KB) — the best screen I read in this tree.** It exists to stop a specific misreading (404 on `/metrics` read as "no metrics code"), so it never renders an "absent" verdict: code-present and enabled are two separate pills, paging shows the keys that would turn it on, the alert catalogue lists severity and responder *role*, and it says plainly that the dashboards, sink and roster are the operator's side. States are handled (`Loading`/`ErrorState`/retry). Two nits: three server strings are untranslated (§2.3d), and it is one of the 16 screens no automated sweep reaches (§1.3).

---

## 7. Top 10 UI defects

Severity: **P1** = wrong information or unreachable function for a real user; **P2** = a rule/quality failure with a visible consequence; **P3** = polish or latent risk.

| # | Sev | Defect | Where | Repro / consequence |
|---|---|---|---|---|
| 1 | **P1** | Control Tracker shows fabricated floor state and fudged KPIs | `workshop/ControlTracker.tsx:60-72`, `:85`, `:89-92` | Open Control Tracker: 3 live jobs read as 4; 4 techs read "4/5"; bays/approvals come from hardcoded arrays (`RUH 4821`, `EST-0230`). Violates the "no fake data" rule; `check-no-fake` cannot see it. |
| 2 | **P1** | 16 routed screens (including Inbox, Quotes, Observability) are absent from the registry, so they are outside the axe sweep and the route smoke | `routes/index.tsx:658-715`; `e2e/a11y-inventory.spec.ts:44`; `tests/route-smoke.test.tsx:190` | Any a11y regression on the Inbox or the new Observability screen ships green. Also blocks 37 of 53 design-port rows. |
| 3 | **P1** | Every server error is English and 347 sites print it verbatim into `<ErrorState>` | `server/src/app.ts:1006,1019,1028`; `screens/accounting/Accounting.tsx:274`; 231 files | Switch to Arabic, trigger any 4xx/5xx: the error panel is English. 4 duplicated `actionFailureMessage` helpers add 8 more English strings (`admin/api.ts:336`, `crm/api.ts:180`, `hr/api.ts:200`, `accounting/payables-api.ts:57`). |
| 4 | **P1** | The merge deleted `BiLabel` and reverted three of the four ported workshop screens to main's versions | `git diff HEAD -- app/src/components/ui/BiLabel.tsx` (−132); `git diff --stat 1480111a8 -- JobCards/WorkshopEstimate/WorkshopInspection` (empty) | The port commits `dcdcde8…6c12a06` are not in this tree. Gates stay green because both the primitive and its consumers vanished together — the failure is invisible to CI. |
| 5 | **P2** | 131 type classes that emit no CSS (`text-label` 95, `text-copy` 26, `text-title-xl` 10) | `workshop/WorkshopEstimate.tsx:487`, `:320`; `workshop/WorkshopInspection.tsx:375`; 128 more | Labels render at 15px/400 instead of 14px/600; the two hand-rolled stage titles rely on a class that does nothing. *Inference, not build-confirmed.* |
| 6 | **P2** | No scroll reset, focus move or title on navigation | `AppShell.tsx:47`, `:185-188`; only title writer `screens/public/usePageMeta.ts:45` | Scroll a job list to row 40, open a detail: you land mid-page. Keyboard/screen-reader users get no page-change signal; every tab reads "SALIS AUTO". |
| 7 | **P2** | Photo annotation is a keyboard dead end | `workshop/InspectionEvidence.tsx:249-253` | Tab to the photo, press Enter or Space: nothing. A technician without a mouse cannot place a mark. |
| 8 | **P2** | Loading/error states drop the page frame on the one screen that has one | `workshop/WorkshopCheckIn.tsx:115-116` vs `:185` | Throttle the network or break the API: no title, no rail, no job identity — just a spinner or an English error. |
| 9 | **P2** | Dual labels cover 32% of page headings; the two ported stage screens have none | `PageHeader.tsx:51`; `WorkshopEstimate.tsx:487`; `WorkshopInspection.tsx:375`; `AccountsPayable.tsx:244`; `AccountsReceivable.tsx:109` (both halves English) | Arabic session: page title in Arabic with no English line, contrary to MASTER §3 — while stage 1 has one. |
| 10 | **P3** | 120 `rgba()` brand literals bypass the token gate and the theme | `auth/StatusScreens.tsx:124`, `auth/WorkspaceSelection.tsx:76`, `auth/SocialLogin.tsx:22-38`, `shell/PushBridge.tsx:105` | `check-tokens` reports 0 drift; dark mode keeps light-mode shadows/tints. |

Runners-up (all in §2–§5): `RouteLoader.tsx:49-59` hex fallbacks; `index.html:42-44` hex + physical CSS outside `src/`; `Drawer.tsx:101` untranslated title (1 call site); `AccessPolicyPanel.tsx:491-497` `role="radio"` without `radiogroup`; `CustomerPortalBooking.tsx:237-245` non-roving radios; `route-smoke.test.tsx:189-191` tautological assertion; `chrome-pairs.ts` 139 entries for an English session's second line.

---

## 8. Recommendations

**Before release (P1, small diffs):**

1. Delete `BAY_DATA` and `APPROVAL_QUEUE`; bind the pipeline tabs to `useCollection('jobs'|'technicians'|'parts')` or render an honest empty state. Remove the `+ 1` fudges at `ControlTracker.tsx:89-92`. ~half a day.
2. Register the 16 code-only screens — either real registry entries (preferred: they enter the axe sweep and the route smoke) or, for the flow screens, explicit names in `design-port`’s alias map plus a registry row. This alone unblocks 37 of the 53 port rows.
3. Make server errors localisable: return a `code` plus an optional `en`/`ar` pair, and translate at the edge (`ErrorState`), so the 347 raw `.message` call sites stop leaking English. In the interim, fold the four `actionFailureMessage` copies into one module that returns keys, not sentences.
4. Decide the merge: either restore `BiLabel.tsx` and the three ported screens (`git checkout HEAD -- …`), or record in `DESIGN-PORT-PLAN.md` that main's #247 supersedes them. Right now the tree contains neither the port nor a statement that it was dropped.

**Next iteration (P2):**

5. Add the missing type scale to `tailwind.config.js` `fontSize` (`label`, `copy`, `title-xl`, matching `tokens/typography.css`) or rename the 131 call sites. Add a `check-tokens`-style guard for utility classes that emit nothing.
6. One navigation effect in `AppShell`/`MobileShell`: on `pathname` change, `main.scrollTop = 0`, `document.title = t(title)`, and `h1.focus()` (or a polite live region announcing the page). Fixes defects 6 and half of the screen-reader experience in one file.
7. Give `InspectionEvidence.tsx` an `onKeyDown` with a keyboard-placed mark (or make it `role="img"` and move annotation behind a button). Give the hand-rolled radio groups `tabIndex={index === selected ? 0 : -1}` + arrows, as `TriStateControl` already does.
8. Migrate `text-*`/`rgba()` colours to tokens, starting with the four auth screens (they are the first thing a new user sees, and the only ones with hardcoded shadows).

**Structural (P3, schedule):**

9. Collapse the pill primitives (`Badge`/`StatusChip`/`StatusBadge`/`Chip`) to one with variants, and either delete `Drawer` or give it `Modal`'s translation + `aria-labelledby` contract.
10. Raise `CHROME_PAIRS` coverage or accept the rule as "Arabic session only" in writing — 139 entries against 7,036 keys is the real state of the English-session dual label.
11. Make `check-design-coverage` count what it can verify and stop counting registration gaps as port debt, so the ledger's 53 means "53 drawings owed" rather than "53 rows missing".

---

## Appendix — what I did not verify

- **No build**, so the dead-type-class finding (#5) is static inference, not observed CSS output.
- **No browser**, so the scroll-reset and focus-on-navigation findings rest on absence of code (`rg` = 0 hits), not on a reproduced session.
- **No axe run**; the sweep results quoted are the specs' own claims (`a11y-inventory.spec.ts` header, registry totals `axeSwept 439`), not something I re-executed.
- **App test suite not re-run** by me; the shared context records 6,224/6,225 with `tests/technician-jobs-redirect.test.tsx` red (also red on main). I did not confirm that number.
- The gate outputs in §2.0 **are** mine, from 2026-11-10 in tree A, read-only.
