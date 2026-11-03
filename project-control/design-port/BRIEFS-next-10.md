# Briefs — the ten tasks after `Estimate`

Ten standalone task prompts for the design port, in the order `PLAN.md` §4 puts them. Each one is
meant to be handed to a fresh session **together with §0**, which carries the context none of them
should have to rediscover.

Written 2026-11-03, with four screens ported (`JobCards`, `JobCardDetail`, `CheckIn`, `Inspection`)
and the ledger at 68.

---

## §0 — Common preamble (paste this with every brief)

> You are working in a git worktree of SalisAuto-Unified, on branch
> `claude/design-implementation-69zk0o` (PR #232). Read `AGENTS.md` first; it overrides anything
> here that disagrees with it. Then read `project-control/design-port/PLAN.md` — the live plan —
> and `WAVE-0.md`, the ledger. You should not need any conversation that produced them.
>
> **Claim your task before you start.** Two sessions independently ported `Inspection` on
> 2026-11-03 and one of them threw the work away. `PORTED.json` records only what is *finished*, so
> it cannot stop that. Before writing code: `git fetch origin claude/design-implementation-69zk0o`,
> check nothing in the log already does your task, and push a one-line claim commit touching
> `WAVE-0.md` (a line under *Next action* saying you have taken it) so the next session can see it.
>
> **Ratchets.** Never raise one. Do not edit `project-control/BASELINE.json` at all.
> `project-control/design-port/COVERAGE.json` moves only via
> `npm run check-design-coverage -- --update`. `check-ux-ratchet` holds `sourceFilesOver1000Loc`,
> `screensWithoutRbacModule`, `axeUnswept`, `tabletUnverified`, `arabicUnverifiedProduct` and the
> three `…StateMissingOnDataBacked` keys **all at zero** — so there is no "scaffold now, finish
> later" state this repo permits.
>
> **Verify before you finish.** From `app/`:
> `npm run gates && npm run typecheck && npm test`. From `server/` and `packages/contract/`:
> `npm run typecheck && npm test`. `npm install` is needed in **all three** packages — with
> `packages/contract/node_modules` missing, the server typecheck reports 756 phantom errors, 103 of
> them `TS2307: Cannot find module 'zod'`, and it looks exactly like a broken codebase.
>
> The server suite additionally needs PostgreSQL and **two roles**. There is no `server/.env` and
> AGENTS.md forbids creating one, so pass them as environment variables:
> ```
> cd server && \
>   DATABASE_URL=postgres://salis_app:salis_app@127.0.0.1:5432/salis_test \
>   DATABASE_ADMIN_URL=postgres://salis:salis@127.0.0.1:5432/salis_test \
>   JWT_SECRET=<any> npm test            # ~50 min, 294 files
> ```
> **`DATABASE_URL` must be the non-superuser role.** Point it at the superuser and RLS is bypassed
> entirely: ~41 cross-tenant isolation assertions get 200 where they expect 404, and it reads
> exactly like a regression from whatever you just changed. The harness also uses a fixed database
> name, so **two suite runs destroy each other** — never run a targeted file while a full run is in
> flight.
>
> **Playwright, in this container.** The preinstalled browsers are revision `1243`; the pinned
> `@playwright/test` 1.62.1 looks for `1234`. Do **not** run `npx playwright install` — bridge it:
> `ln -sfn chromium-1243 /opt/pw-browsers/chromium-1234 && ln -sfn chromium_headless_shell-1243 /opt/pw-browsers/chromium_headless_shell-1234`.
> The Playwright config builds `dist/` and starts its own preview on a fixed port and never reuses
> one, so two concurrent e2e runs also collide.
>
> **A utility that matches no config key compiles to nothing, silently.** This has bitten four
> times on this branch: `bg-salis-blue-bright` (nine sites, six of them focus rings),
> `Icon name="Ellipsis"`, P3's `tablet:` variant, and `ChevronUp` missing from the icon registry.
> So verify any unfamiliar class against the **built** CSS — `SALIS_BUILD_KIND=demo npm run build`,
> then grep `dist/assets/index-*.css` — and any icon name through
> `src/components/ui/icon-registry.test.ts`. A grep of `src/` only proves you typed it.
>
> **Finish by committing and pushing**, then verify the push with
> `git ls-remote origin claude/design-implementation-69zk0o` against `git rev-parse HEAD`; the clone
> is shallow and single-branch, so `git status` has no upstream and misreports. Report: outcome
> (done | blocked | needs_human), files changed, commands run with their real output, and anything
> you did not verify.

---

## T1 — Port `QualityCheck`

> Port the workshop-flow `QualityCheck` boards onto the existing screen, both compositions.
>
> Boards: `project/workshop-flow/QualityCheck{,.Dark,.Mobile,.Mobile.Dark}.dc.html`. **Not**
> `project/QualityCheck.dc.html` — that is the previous bundle under the same name, and building
> against it is the one mistake that looks like success.
>
> Screen: `app/src/screens/workshop/WorkshopQC.tsx`, route **`/workshop-qc`** (verified in
> `project-control/MASTER_REGISTRY.json`). The mapping
> `QualityCheck → WorkshopQC` is confirmed by route and component, so step 1 of the recipe is just
> adding the pair to **both** alias maps: `REGISTRY_ALIAS` in
> `app/scripts/check-design-coverage.mjs` (board → entry) and `CANVAS_NAME` in
> `app/scripts/build-registry.mjs` (entry → board). They point opposite ways because the two
> scripts ask opposite questions. Without both, the gate reports the screen as unported *after* you
> have ported it.
>
> Follow `PLAN.md` §5 — the ten-step recipe, performed four times now. The parts that have cost a
> round each: read the `renderVals` script at the bottom of each board, not just the markup (the
> fixtures carry evidence about semantics); inventory the data in the order contract entity →
> repository collection → `screens/workshop/api.ts` → sibling screen, because a field absent from
> `useCollection` is not a field absent from the app; and **put the gaps to the owner before
> coding** — every screen so far has had two to four controls the board draws that nothing can
> serve. Omit and record them; never stub, never invent.
>
> Mobile composition: add `/workshop-qc` to `OWNS_MOBILE_CHROME` in
> `app/src/components/shell/mobile-chrome.tsx` **in the same commit** that gives it its own
> `MobileSubHeader` + one scroller + `MobileActionBar`, never ahead of it — listed early, the screen
> renders with no header and no way to reach navigation, and fails the tablet gate, correctly. That
> gate wants a visible `button[aria-label]` matching `/^open menu$/i`; the stage boards draw no
> overflow control, so the nav opener in the sub-header is an addition the gate requires rather than
> a reskin of something drawn. Copy the shape from `WorkshopInspection.tsx`.
>
> Write `app/e2e/quadrants/QualityCheck.spec.ts` — named for the **canvas**, because that is the
> name the gate looks for. Copy the shape from `Inspection.spec.ts`. **Locate nothing by a label**:
> every string is translated, so a name matcher passes in `light-en` and matches nothing in either
> `-ar` quadrant. Run it in all four quadrant projects (`light-en`, `dark-en`, `light-ar`,
> `dark-ar`) and `e2e/tablet.spec.ts --grep "workshop-qc"` — the full tablet sweep is 7,090 tests
> and does not finish.
>
> If the screen crosses 1,000 lines, split it (`workshop-qc-parts.tsx`) rather than raising
> `sourceFilesOver1000Loc`. `JobCardDetail` and `Inspection` both did.
>
> **Done means**: both compositions reskinned; the alias pair in both maps; the spec green 4×;
> tablet gate green for the route; `QualityCheck` added to `PORTED.json` **last**; ledger lowered
> with `check-design-coverage -- --update`; `WAVE-0.md` updated with what the board draws that the
> data cannot hold; all gates and suites green; pushed.

---

## T2 — Port `Delivery`

> Same brief as T1, for `Delivery` → `WorkshopDelivery`, route **`/workshop-delivery`** (verified
> in `project-control/MASTER_REGISTRY.json`).
>
> Boards: `project/workshop-flow/Delivery{,.Dark,.Mobile,.Mobile.Dark}.dc.html`.
>
> Two things specific to this screen, both already recorded and neither to be rediscovered:
>
> - **It is the money screen of the loop.** `docs/gov-access/REGISTER.md` row **G-06** covers it:
>   the delivery desk raises the invoice from the approved estimate through the existing
>   `POST /estimates/:id/invoice` and `POST /invoices/:id/issue`, and **nothing in
>   `server/src/zatca/` may change** — not the XML, not the hash chain, not the QR, not the
>   submission mode. No new invoice field. If the board draws one, it is omitted and recorded.
> - **G-16** is the other row that touches it: online payment has a port
>   (`server/src/gov/ports/online-payment.ts`) and **no provider**, so `onlinePaymentProvider()`
>   raises `GovAccessNotConfigured` and the route answers 503 in both languages. The desk records
>   money already received through `POST /invoices/:id/payments`; a "Pay now" control the board
>   draws cannot be served and must not be rendered as though it could.
>
> When you finish, update the G-06 and G-16 rows in `docs/gov-access/REGISTER.md` with the exact
> source file where your code stops — AGENTS.md requires it, and requires a line even when the
> answer is "none found".

---

## T3 — Port `Main` / Dashboard, and close section 1

> Port the workshop-flow dashboard, both compositions. This is the eighth and last screen of canvas
> section 1, so finishing it closes the pilot.
>
> **The names disagree, and `PLAN.md` has the wrong one. This is settled — do not re-litigate it.**
> The canvas calls it `Main` (`Main{,.Dark}.dc.html`) with a phone board named
> `Dashboard.Mobile{,.Dark}.dc.html` — the only screen in the port whose two compositions carry
> different stems. Two registry entries look like candidates and only one works:
>
> | Entry | Route | designSource | Resolves the boards? |
> |---|---|---|---|
> | **`Dashboard`** | `/dashboard` | `project/Dashboard.dc.html` | **yes** — `flowBoard` tries the entry's own stem then `CANVAS_NAME`'s, so `''` → `Main.dc.html` ✓ and `.Mobile` → `Dashboard.Mobile.dc.html` ✓ |
> | `Dashboard-Main` | `/dashboard-main` | none | no — neither `Dashboard-Main.dc.html` nor any alias of it exists |
>
> So the target is **`Dashboard`**, and `PLAN.md` §2's class A row `Main → Dashboard-Main` is
> **wrong — correct it as part of this task.** `build-registry.mjs`'s `CANVAS_NAME` already holds
> `['Dashboard', 'Main']`; what is missing is the reverse, `['Main', 'Dashboard']`, in
> `check-design-coverage.mjs`'s `REGISTRY_ALIAS`. Add that one pair and the row resolves.
>
> While you are there: `Dashboard-Main` is a real registered route with no design behind it. Say in
> `WAVE-0.md` whether it is a duplicate that should go or a distinct screen — do not delete a route
> on your own judgement.
>
> Expect this screen to be the port's heaviest reader: a dashboard aggregates, so step 3 of the
> recipe (inventory what the data can fill) is most of the work and the gap list will be long. Put
> it to the owner in one pass before coding.
>
> Everything else as T1: both alias directions, `OWNS_MOBILE_CHROME` in the same commit as the
> mobile chrome, `app/e2e/quadrants/Main.spec.ts` named for the canvas, four quadrants, tablet gate
> for the route, `PORTED.json` last, ledger via `--update`, `WAVE-0.md`.
>
> **Done means** section 1 reads **8 of 8** in `check-design-coverage --verbose` and the ledger is
> 64 or lower.

---

## T4 — Attribute and recover the entry-bundle headroom

> The entry bundle is **294.6 kB of a 300 kB budget** (80.2 kB gzip, 186 lazy chunks all within
> budget), measured 2026-11-03 by `npm run check-bundle` in `app/`. **68 screens remain to port.**
> `PLAN.md` §4.2 puts this ahead of the fan-out deliberately: at ~5 kB of headroom, the budget will
> break during a wave and take a screen's commit down with it.
>
> Two jobs, in this order.
>
> **1. Attribute the drift.** `WAVE-0.md` last recorded 290.4 kB at commit `24db47c`; 4.2 kB has
> gone unattributed since. Build at `24db47c` and at the branch tip, diff the entry chunk's module
> list, and name what moved into it. A module that should be lazy and is not is the likely answer —
> look for a static import reaching a screen barrel. There is already one such warning in every
> build: `src/screens/PendingScreen.tsx` is dynamically imported by `routes/FeatureScreenRoute.tsx`
> **and** statically imported by `routes/index.tsx`, so the dynamic import cannot move it out of the
> entry. Confirm whether that is the 4.2 kB or only part of it.
>
> **2. Decide where the check belongs.** `check-bundle` is **not** one of the thirteen links in
> `npm run gates`, because it needs a build and the gates do not build. That is why the budget
> drifts silently between manual checks. Propose one of: a fourteenth gate link that builds (slower
> gates, honest), a pre-push hook, or a CI-only job — with the cost of each. This is a judgement
> call about the team's loop, so **put the three options to the owner rather than picking one**.
>
> Build with `SALIS_BUILD_KIND=demo npm run build`; a bare `npm run build` fails
> `check-api-config.mjs` by design, because a build must declare what it is before it can be
> delivered.
>
> **Done means**: the 4.2 kB attributed to named modules with the measurement that shows it;
> whatever is safely recoverable recovered, with the before/after figures; the gate question put to
> the owner with options costed; `WAVE-0.md` and `PLAN.md` §8's first row updated to the real
> numbers. Do not raise the budget.

---

## T5 — Settle class C's fifteen screen identities, in one pass

> Fifteen canvas boards have no confirmed app screen behind them, and `PLAN.md` §4.3 says settle
> them **as one decision set**: each is cheap when you have both boards and the candidate screen
> open, and expensive to get wrong one at a time.
>
> The fifteen: `Approvals`, `BookAppointment`, `ClaimDetail`, `ClaimSubmit`, `CustomerPay`,
> `FleetAccount`, `FleetPlan`, `InspectionTemplates`, `NewCustomer`, `NotificationSettings`,
> `RecordPayment`, `Receivables`, `ReportExport`, `SettingsRoles`, `TechBoard`.
>
> **There is at least one known collision.** `PLAN.md` maps `Inbox → ApprovalInbox` in class A, and
> `Approvals` also matches `ApprovalInbox` best. Two canvas boards cannot be one registry entry, so
> one of those mappings is wrong and no amount of string similarity will say which — only reading
> both boards against the screen will. Check the rest of class A for the same shape while you are
> in there; §2's class A table is explicitly "my judgement from name and route overlap", and four
> entries are flagged as shaky on purpose: `SettingsTemplates → Templates`,
> `VehicleProfile → VehicleDetail`, `CallScreen → CallCenter`,
> `PartsRequest → PartsNetwork.SendRequest`.
>
> For each of the fifteen, produce: the board's own evidence of what it is (title, breadcrumb,
> primary action, `renderVals` fixtures), the candidate registry entry and route if one exists, the
> verdict — **reskin an existing screen** / **net-new (move it to class D)** / **needs the owner** —
> and the reasoning in one or two sentences. Where the verdict is a reskin, write the alias pair
> ready for both maps.
>
> **Port nothing.** This task produces a decision table and the map entries, not screens.
>
> **Done means**: a new section in `PLAN.md` replacing §2's class C list with fifteen resolved rows;
> the class A/C/D counts re-reconciled to 72 with no screen in two classes and none unclassified
> (the current split is 34 A + 4 B + 15 C + 16 D + 3 done, and that arithmetic predates `Inspection`
> landing — fix it); the `Inbox`/`Approvals` collision resolved by reading, not by preference;
> `WAVE-0.md` updated. Any identity you genuinely cannot settle is reported as `needs_human` with
> the specific question, not guessed.

---

## T6 — Put the sixteen net-new screens to the owner as a scope question

> Sixteen canvas boards have **no app screen at all**: `Arrivals`, `ClaimSettlement`,
> `CustomerEstimate`, `CustomerJob`, `DailyClose`, `FleetInvoice`, `GoodsReceipt`, `PartDetail`,
> `PartsQuotes`, `QuoteNew`, `Quotes`, `RevenueReport`, `ShiftRoster`, `SupplierBills`,
> `VerifyCode`, `WorkshopSetup`.
>
> `PLAN.md` §4.4 says this is a **scope question to be answered before any of them is started**, and
> §2's class D entry explains why: there is no cheap version. A net-new product screen counts
> against `placeholderRoutes`, and the ux ratchet holds `screensWithoutRbacModule`, the three
> `…StateMissingOnDataBacked` keys, `successStateOwed`, `axeUnswept`, `tabletUnverified` and
> `arabicUnverifiedProduct` all at zero. So each one needs a component, a domain-barrel line, a line
> in `routes/index.tsx`, a route source, an RBAC module, all four states, and axe/tablet/Arabic
> sweeps — a fully built and swept screen. There is no "scaffold now, build later" state this repo
> permits, by design. **Sixteen built-from-nothing screens is a different project from fifty-three
> reskins.**
>
> Do not build any of them. Produce the decision pack:
>
> 1. For each of the sixteen: what the board is, which existing data could serve it (contract entity
>    / repository collection / nothing), and whether it is blocked on a dependency rather than on
>    effort. Several will be — check `docs/gov-access/REGISTER.md` first.
> 2. A cost estimate grounded in the measured figures, not invented: `PLAN.md` §5 records 700–1,100
>    lines for both compositions plus ~200 for the spec, and ~45 minutes of machine time per screen
>    across two or three verification passes.
> 3. Three options for the owner with consequences: **in scope for this port** (and what it does to
>    the timeline), **its own wave after the reskins**, or **out of scope** (and what the canvas
>    then over-promises).
>
> Note that P5 put this list at **six** and was wrong in both directions — `FleetPortal` exists, and
> ten more screens have no entry than it recorded. If your own count differs from sixteen, say so
> and show the arithmetic; this number has been wrong before.
>
> **Done means**: the pack written into `project-control/design-port/`, `PLAN.md` §4.4 pointing at
> it, and the question put to the owner. Outcome is `needs_human` by design — that is success here,
> not failure.

---

## T7 — Fan out section 13, Mini ERP (3 screens)

> The first fan-out section: three screens, all class A, nothing entangled, no decisions pending —
> which is why `PLAN.md` §4.5 takes it first.
>
> | Board | Registry entry | Route | Has a design source today |
> |---|---|---|---|
> | `BankRecon` | `BankReconciliation` | `/bank-reconciliation` | `project/BankReconciliation.dc.html` (old flat bundle) |
> | `Expenses` | `Expenses` | `/expenses` | `project/Expenses.dc.html` (old flat bundle) |
> | `ProfitLoss` | `Profit-Analysis` | `/profit-analysis` | **none** |
>
> All three entries exist and render; the routes are verified in
> `project-control/MASTER_REGISTRY.json`. A `designSource` pointing at the **old flat `project/`
> bundle**, or at nothing, is the normal state of an unported screen — adding the canvas name to
> `PORTED.json` is what repoints it at `project/workshop-flow/`, through `isPorted()` and
> `flowBoard()` in `build-registry.mjs`. Do not hand-edit a `designSource`.
>
> Port all three by the T1 recipe, **one screen per commit**, each with its own quadrant spec, its
> own `PORTED.json` entry and its own ledger step. Do not batch them into one commit: the recipe's
> step 8 claims both compositions at once per screen, and a three-screen commit cannot be reverted
> per screen if one is wrong.
>
> The mappings above are `PLAN.md`'s judgement from name and route overlap, **not verified** — step
> 1 of the recipe confirms each at port time. If a mapping is wrong, say so and stop rather than
> reskinning the wrong screen; `BankReconciliation` and `Profit-Analysis` are the two most likely to
> surprise you.
>
> These are money screens, so two rules from AGENTS.md bite harder than usual: a column that holds
> money is read and rendered, never recomputed in the client to make a board's total match; and
> anything the board totals that the data cannot total is omitted and recorded, not approximated.
> Check `docs/gov-access/REGISTER.md` row **G-06** before rendering anything invoice-derived.
>
> **Done means**: three screens ported and swept, ledger down by three, `WAVE-0.md` carrying each
> one's gap list, and section 13 reading 3 of 3 in `check-design-coverage --verbose`.

---

## T8 — Fan out section 14, People & HR (3 screens)

> Three screens, all class A: `LeaveRequests` → `Leave-Requests` (`/leave-requests`), `PayrollPrep`
> → `Payroll-Management` (`/payroll-management`), `Staff` → `Staff-Scheduling`
> (`/staff-scheduling`). All three entries exist and render, none has a design source yet; routes
> verified in `project-control/MASTER_REGISTRY.json`. T1 recipe, one screen per commit, mappings to
> be confirmed at port time.
>
> **Check `docs/gov-access/REGISTER.md` row G-04 before you start.** Labour systems (Qiwa, GOSI,
> Mudad, Muqeem-type) are **not started** and the port is `PLANNED` at
> `server/src/gov/ports/labour-systems.ts`, which does not exist yet. `PayrollPrep` is the screen
> most likely to draw something only a labour system can serve — a GOSI contribution, a wage
> protection file, an iqama status. None of that may be rendered, approximated or stubbed. An
> unconfigured integration returns an explicit `GovAccessNotConfigured` with a localized message;
> a screen with no adapter behind it omits the control and records it.
>
> If `PayrollPrep` turns out to need that port to be honest at all, **stop and report it** rather
> than shipping two of three — AGENTS.md: if something blocks you, say exactly what and why, and do
> not guess. Ship `LeaveRequests` and `Staff`, and put `PayrollPrep` to the owner with the specific
> dependency named.
>
> When you finish, update row **G-04** in `docs/gov-access/REGISTER.md` with the exact source file
> where your code stops and which screens would reuse it — including a line saying you checked, if
> the answer is that none of the three reaches an authority.
>
> **Done means**: two or three screens ported and swept (and if two, the third reported with its
> blocker); ledger lowered by the number actually shipped; G-04 updated either way.

---

## T9 — Fan out section 17, Reviews & campaigns (2 screens)

> Two screens, both class A: `Campaigns` → `Campaigns` (`/campaigns`, already pointed at the old
> flat `project/Campaigns.dc.html`), `Reviews` → `Customer-Reviews-Ratings`
> (`/customer-reviews-ratings`, no design source yet). Routes verified in
> `project-control/MASTER_REGISTRY.json`. T1 recipe, one screen per commit, mappings confirmed at
> port time.
>
> Two things to check before coding, both already recorded:
>
> - **Campaign dispatch is outbound-only and that is fine here.**
>   `server/src/integrations/messaging.ts` sends (Unifonic), and `routes/crm.ts` dispatches
>   campaigns. What does **not** exist is any inbound path — see row **G-18**. A campaign screen that
>   shows sends, schedules and results is servable; one that shows replies is not.
> - **Consent is not decoration.** Row **G-07** (PDPL) covers marketing consent: it is a
>   `DATA_CLASSES` entry and it is **exempt** from retention, because the consent record is the PDPL
>   evidence. `server/src/notify/customer-preferences.ts` already says which channel a customer
>   accepts. A campaign screen must read that, and must never present a send to a customer who has
>   not consented as though it were allowed. Do not write to the consent log from this screen —
>   manufacturing a withdrawal on a customer's behalf puts a decision they never made into an
>   append-only evidence log.
>
> `Reviews` is the lighter of the two; take it first to get the section's recipe settled.
>
> **Done means**: two screens ported and swept, ledger down by two, G-07 and G-18 rows updated with
> where this work stops, `WAVE-0.md` carrying both gap lists.

---

## T10 — Fan out section 9, Settings & admin (3 of 4 screens)

> `SettingsHome` → `Settings` (`/settings`), `SettingsTemplates` → `Templates` (`/templates`),
> `SettingsZatca` → `ZATCA-Settings` (`/zatca-settings`, the only one of the three with no design
> source yet). Routes verified in `project-control/MASTER_REGISTRY.json`. The section's fourth
> screen, `SettingsRoles`, is class C — leave it until T5 has
> settled its identity. T1 recipe, one screen per commit.
>
> **This task is a substitution, and you should know why.** `PLAN.md` §4.5 names **section 18,
> Inbox & call centre** as one of four sections that are "entirely class A, nothing entangled, no
> decisions pending", and that is wrong: both of its screens are blocked at the data, and
> `docs/gov-access/REGISTER.md` says so outright. Row **G-17**, `CallScreen`: *"Not started; the
> screen cannot be honestly built beyond the hand-entered case"* — there is no dialer, no inbound
> routing, no call state anywhere in `server/src`, and `call_logs` is a record a staff member types
> in after the fact. Row **G-18**, `Inbox`: *"Not started; outbound exists, inbound does not."* So
> section 18 is 2×A by reskin class and 2×blocked by data. **Fix §4.5 as part of this task** so the
> next session does not pick it up as a freebie, and leave both screens for the owner's answer on
> the telephony and inbound-messaging ports.
>
> Two cautions specific to what you are porting instead:
>
> - **`SettingsTemplates → Templates` is one of the four mappings `PLAN.md` flags as shaky on
>   purpose.** Confirm it by reading the board against the screen before reskinning anything.
> - **`SettingsZatca` touches row G-06.** A settings screen may present the ZATCA mode and the
>   organization's registration details; it must not change the XML, the hash chain, the QR or the
>   submission behaviour, and it must not claim a certification or compliance status. The public
>   wording rules are enforced by `app/scripts/check-verified-claims.mjs` and governed by
>   `VERIFIED_CLAIMS.md` §5 — read both before writing a single label.
>
> **Done means**: three screens ported and swept; ledger down by three; `PLAN.md` §4.5 corrected
> with section 18's real state and a replacement section named; G-06 updated; `WAVE-0.md` carrying
> the gap lists.
