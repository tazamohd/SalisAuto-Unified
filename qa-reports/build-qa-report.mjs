import fs from 'node:fs'
import path from 'node:path'

const dir = path.resolve('qa-reports')
const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
const clean = (value = '') => String(value).replace(/\s+/g, ' ').trim()
const cell = (value = '') => clean(value).replaceAll('|', '\\|')

const routeMap = new Map()
const genericFiles = fs.readdirSync(dir).filter((f) => /^live-audit-(sidebar|extra)-\d+\.json$/.test(f)).sort()
for (const file of genericFiles) {
  for (const row of read(file).results || []) {
    const previous = routeMap.get(row.route)
    if (!previous || previous.status === 'failed' || row.status !== 'failed') routeMap.set(row.route, { ...row, evidence: file })
  }
}
const routes = [...routeMap.values()].sort((a, b) => a.route.localeCompare(b.route))

const targetedMap = new Map()
const targetedFiles = fs.readdirSync(dir).filter((f) => /^targeted-flow.*\.json$/.test(f) && !f.includes('partial') && f !== 'SALIS-AUTO-LIVE-QA-TARGETED-RESULTS.json').sort()
for (const file of targetedFiles) {
  for (const row of read(file).results || []) {
    const previous = targetedMap.get(row.name)
    if (!previous || String(row.finishedAt) > String(previous.finishedAt)) targetedMap.set(row.name, { ...row, evidence: file })
  }
}
const targeted = [...targetedMap.values()].sort((a, b) => a.name.localeCompare(b.name))
fs.writeFileSync(path.join(dir, 'SALIS-AUTO-LIVE-QA-ROUTE-RESULTS.json'), JSON.stringify({ generatedAt: new Date().toISOString(), routeCount: routes.length, results: routes }, null, 2))
fs.writeFileSync(path.join(dir, 'SALIS-AUTO-LIVE-QA-TARGETED-RESULTS.json'), JSON.stringify({ generatedAt: new Date().toISOString(), scenarioCount: targeted.length, results: targeted }, null, 2))

const buttonInteractions = routes.reduce((n, r) => n + (r.interactions || []).filter((x) => x.kind === 'button').length, 0)
const dialogs = routes.reduce((n, r) => n + (r.dialogs || []).length, 0)
const tabStates = routes.reduce((n, r) => n + (r.tabStates || []).length, 0)
const standaloneForms = routes.reduce((n, r) => n + (r.forms || []).length, 0)
const apiBlocked = routes.filter((r) => r.apiBlocked).length

const directPages = [
  { route: '/', title: 'Bare origin', result: 'Redirects to the /2030/ concept page.', evidence: 'targeted-flow-0.json' },
  { route: '/2030/', title: 'SALIS AUTO 2030', result: 'Rendered; illustrative figures are explicitly labelled as invented.', evidence: 'targeted-flow-0.json' },
  { route: '/workshop-signature', title: 'Customer Signature', result: 'Signature canvas accepted a drawing; Confirm Signature stayed disabled without the API.', evidence: 'targeted-flow-4.json' },
  { route: '/estimate-detail', title: 'Estimate Detail', result: 'Rendered EST-0231; Approve returned an explicit fixture-repository refusal.', evidence: 'targeted-flow-4.json' },
  { route: '/estimate-approval', title: 'Public Estimate Approval', result: 'Missing/invalid token boundary rendered; no external OTP request was made.', evidence: 'targeted-flow-4.json' },
  { route: '/invoice-preview', title: 'Invoice Preview', result: 'Rendered in the isolated workflow pass.', evidence: 'targeted-flow-14.json' },
  { route: '/invoice-print', title: 'Invoice Print', result: 'Rendered in the isolated print-page pass.', evidence: 'targeted-flow-14.json' },
  { route: '/estimate-print', title: 'Estimate Print', result: 'Rendered in the isolated print-page pass.', evidence: 'targeted-flow-14.json' },
  { route: '/job-card-print', title: 'Job Card Print', result: 'Rendered in the isolated print-page pass.', evidence: 'targeted-flow-14.json' },
  { route: '/parts-network/requests', title: 'My Parts Requests', result: 'Rendered in the targeted procurement pass.', evidence: 'targeted-flow-14.json' },
  { route: '/parts-network/quotations', title: 'Parts Quotations', result: 'Rendered; live quotation collection unavailable in the fixture build.', evidence: 'targeted-flow-14.json' },
  { route: '/parts-network/orders', title: 'Parts Orders', result: 'Rendered in the targeted procurement pass.', evidence: 'targeted-flow-14.json' },
  { route: '/parts-network/members', title: 'Parts Network Members', result: 'Rendered in the targeted procurement pass.', evidence: 'targeted-flow-14.json' },
  { route: '/waiting-room', title: 'Waiting Room Board', result: 'Token-dependent public boundary rendered.', evidence: 'targeted-flow-14.json' },
]

function routeResult(r) {
  if (r.route === '/templates') return '**Fail:** valid template creation reaches “Cannot read properties of undefined (reading length)”.'
  if (r.h1 === 'Page Not Found') return '**Fail:** discovered internal link resolves to the 404 page.'
  if (r.route === '/find-a-garage') return 'Rendered in isolated retest; duplicate main landmarks/IDs; directory search blocked by missing API.'
  if (r.route === '/purchase-order') return 'Targeted line-item flow passed (SAR 100 + SAR 15 VAT = SAR 115); supplier/save/raise blocked.'
  if (['/register', '/staff-directory', '/technician-portal/job-detail?id=A3F8B2C1'].includes(r.route)) return 'Rendered successfully in isolated retest after earlier concurrent asset-load timeouts.'
  if (r.route === '/organizations' || r.route === '/super-admin') return 'Permission Denied verified for Owner; navigation exposure needs review.'
  if (r.route === '/customer-approval') return 'Rendered recommended work while also stating that no estimate is attached.'
  if (r.route === '/invoices') return 'Rendered; payment/cancel attempts refuse persistence. Paid rows still expose both actions.'
  if (r.apiBlocked) return 'Rendered; API-backed data or writes explicitly blocked.'
  return 'Rendered; visible main controls and available dialog/form states exercised.'
}

const findings = [
  ['SAL-01', 'High', 'Template creation crashes the screen', 'On /templates, a completed New template form and Create template produce an error boundary: “Cannot read properties of undefined (reading length)”. This reproduced in two generic passes.', 'live-audit-sidebar-71.json'],
  ['SAL-02', 'High', 'Lead creation throws after a success toast', 'Adding a valid lead shows “Lead added” but the pipeline also raises “Cannot read properties of undefined (reading replace)” and displays the global error boundary. Success and runtime failure are shown together.', 'targeted-flow-8.json'],
  ['SAL-03', 'High', 'Convert to Opportunity is a silent no-op', 'On Tariq Al-Dosari’s lead, Convert to Opportunity leaves the stage, content and URL unchanged and produces no alert/status message. The user cannot tell whether anything happened.', 'targeted-flow-8.json'],
  ['SAL-04', 'High', 'Feedback claims it was recorded but resets after reload', 'The feedback page says saving needs the API, yet a five-star submission shows “Your rating has been recorded”. Reloading restores the empty form. This is a misleading success/data-loss state, not a persisted submission.', 'targeted-flow-11.json'],
  ['SAL-05', 'Medium', 'Seeded customer and vehicle edits fail with missing IDs', 'Saving unchanged seeded records produces “This record has no id, so it cannot be saved” for Ahmed Al-Rashid and vehicle RUH 4821. The error exposes an implementation problem instead of the expected demo/API boundary.', 'SALIS-AUTO-LIVE-QA-TARGETED-RESULTS.json'],
  ['SAL-06', 'Medium', 'Create success is temporary for customers and vehicles', 'Add Customer and Add Vehicle show success and insert rows, but both rows disappear after reload. The dialogs disclose demo mode, but the success wording still implies persistence.', 'SALIS-AUTO-LIVE-QA-TARGETED-RESULTS.json'],
  ['SAL-07', 'Medium', 'Paid invoices expose payment and cancellation actions', 'INV-2026-0140 and INV-2026-0138 are Paid but each still has Record payment and Cancel invoice. Server-side enforcement could not be tested; the UI action gating is incorrect or at least misleading.', 'targeted-flow-6.json'],
  ['SAL-08', 'Medium', 'Operational status data disagrees across pages', 'Dashboard active jobs were shown at Check-In while Job Cards showed In Progress, Pending, Completed and Delivered states. A single operational source of truth is needed.', 'SALIS-AUTO-LIVE-QA-ROUTE-RESULTS.json'],
  ['SAL-09', 'Medium', 'BI service values appear to use the wrong unit', 'Every Jobs by Service value on /bidashboard is SAR 1.00, which appears to be a count rendered as currency.', 'live-audit-sidebar-60.json'],
  ['SAL-10', 'Medium', 'Integration status is contradictory', 'OEM Integrations claims three connected manufacturers with active licences; Integrations reports zero connected; Integration Center says status cannot be established without the API.', 'SALIS-AUTO-LIVE-QA-ROUTE-RESULTS.json'],
  ['SAL-11', 'Medium', 'Draft estimates can expose an Approve action', 'Approval Inbox includes draft EST-0231 with Approve. Estimate Detail also exposes Approve/Decline for a Draft; the fixture refusal prevents a write, but workflow eligibility needs review.', 'targeted-flow-4.json'],
  ['SAL-12', 'Medium', 'Customer approval shows work without an estimate', '/customer-approval without an estimate ID presents detailed recommended work while correctly saying no estimate is attached. The page should use a clear missing-link state instead of unrelated fixture detail.', 'live-audit-sidebar-3.json'],
  ['SAL-13', 'Medium', 'Public capability claims exceed the deployed experience', 'Public Features promotes AI diagnostics, real-time dashboards and native iOS/Android apps while corresponding deployed surfaces are unavailable or API-blocked. These claims need qualification or feature gating.', 'live-audit-extra-35.json'],
  ['SAL-14', 'Medium', 'Audit-trail claims conflict', 'FAQ claims a comprehensive audit trail; Security describes audit coverage as still in testing; the app Audit Log requires the API. Public compliance wording should match actual coverage.', 'SALIS-AUTO-LIVE-QA-ROUTE-RESULTS.json'],
  ['SAL-15', 'Medium', 'Bare domain opens a future-concept page', 'The bare origin redirects to /2030/, a concept page with illustrative figures, rather than the normal product landing page. Confirm this is an intentional campaign and not a deployment routing error.', 'targeted-flow-0.json'],
  ['SAL-16', 'Medium', 'Find a Garage has duplicate main landmarks and IDs', 'The rendered page contains two <main> elements and two id="main-content" values. This is invalid landmark/ID structure and can confuse assistive technology and skip links.', 'targeted-flow-0.json'],
  ['SAL-17', 'Medium', 'Registration consent text does not expose legal links', 'The “Terms & Privacy Policy” checkbox label did not expose actual links to the legal documents, although those pages exist elsewhere.', 'targeted-flow-13.json'],
  ['SAL-18', 'Low', 'Owner navigation contains inaccessible admin destinations', 'Organizations and Super Admin appear in Owner navigation but both render Permission Denied. Hide unauthorised destinations or label the platform-operator boundary.', 'targeted-flow-16.json'],
  ['SAL-19', 'Low', 'Resource links do not lead to the named resources', 'Resources routes Documentation to FAQ, Webinars to Contact, Case Studies to About, and API Reference to Integrations rather than dedicated content.', 'live-audit-extra-40.json'],
  ['SAL-20', 'Low', 'Live Chat is only a Contact link', 'Support’s Live Chat link opens the ordinary Contact page, not a chat experience.', 'live-audit-extra-50.json'],
  ['SAL-21', 'Low', 'Plan comparison has no prices to compare', 'Compare Plans sends readers to Pricing for figures, while Pricing explicitly publishes no list prices.', 'live-audit-extra-30.json'],
  ['SAL-22', 'Low', 'Empty job-card sections use incorrect filter copy', 'Work items and Technician notes say “Nothing matches the current filters” even when no filter is active. Use a genuine empty-state message.', 'live-audit-extra-5.json'],
  ['SAL-23', 'Low', 'Arabic mobile search placeholder remains English', 'At 390 × 844 with Arabic/RTL active, Job Cards uses the placeholder “Card number, plate or customer”. Layout is otherwise RTL with no horizontal document overflow.', 'targeted-flow-14.json'],
  ['SAL-24', 'Low', 'Brand Identity link resolves to 404', 'The discovered /brand-identity destination renders “404 Page Not Found” rather than the brand-identity screen. Repair the route or remove the internal link.', 'live-audit-extra-0.json'],
]

const blockedRows = [
  ['Customer creation', 'Valid form submitted; temporary row and success toast', 'Row disappears after reload; no server persistence'],
  ['Vehicle creation', 'Valid form submitted; temporary row and success toast', 'Row disappears after reload; no server persistence'],
  ['New job card', 'Customer, vehicle, service, priority, odometer, issues and signature entered', 'New Job Card submit remains disabled without the API'],
  ['Check-in → Inspection → Estimate → QC → Signature → Delivery', 'All six stage screens reached; intake and signature input exercised', 'Complete Check-In, Build estimate, Approve Estimate, Approve QC, Confirm Signature and Complete Delivery are disabled'],
  ['Advisor estimate approval', 'EST-0231 opened; Approve clicked', 'Explicit fixture-repository refusal; OTP/customer authorisation not connected'],
  ['Invoice draft/send', 'Existing lines recalculated; valid customer and seven lines; Save Draft and Send Invoice attempted', 'Both explicitly refuse invoice creation without the API'],
  ['Payment / invoice cancellation', 'Valid payment dialog and cancellation confirmation attempted', 'Explicit fixture-repository refusals; no payment processor or government endpoint called'],
  ['Inventory receiving/consumption', 'Add Part submitted and all seven inventory tabs visited', 'Live receiving, consumption and persisted stock movements not available; part reload persistence not separately verified'],
  ['CRM lead creation/conversion', 'New Lead submitted; Convert to Opportunity clicked', 'Creation throws a runtime exception; conversion has no observable effect'],
  ['Procurement', 'Requisition boundary opened; PO line added and totals checked', 'Requisitions unavailable; supplier disabled; Save Draft and Raise Order disabled; approval/receiving unavailable'],
  ['Kiosk', 'Plate ABC 1234 entered', 'Find My Vehicle remains disabled without the API; Vehicle and Service steps unreachable'],
  ['Customer feedback', 'Five-star form submitted', 'Success shown but reload restores an empty form; no persistence'],
  ['Call-center logging', 'Direction and available fields entered', 'Log call remains disabled; live queue and telephony not integrated'],
  ['Find a Garage', 'Location input and city controls exercised', 'Directory search requires the API'],
  ['Registration / demo request', 'Empty validation and accessible error summaries exercised', 'Real account provisioning, email delivery and external CRM delivery not verified'],
]

const positives = [
  'Demo login works and protected routes redirect an anonymous session to /login.',
  'Technician QC approval is disabled and the segregation-of-duties explanation is visible.',
  'Job-card search filters correctly; global search returns customer, vehicle, job-card and invoice results.',
  'Invoice line removal recalculates totals. A valid invoice shows SAR 1,840.00 subtotal, SAR 276.00 VAT and SAR 2,116.00 total before the expected API refusal.',
  'Purchase-order line arithmetic is correct: SAR 100.00 subtotal, SAR 15.00 VAT and SAR 115.00 total.',
  'Payment, cancellation, estimate approval and invoice save/send return explicit no-API refusals rather than silent writes.',
  'ROI calculator recalculates correctly: 200 → 400 monthly job cards changes expected monthly impact from SAR 6,969 to SAR 12,369.',
  'Arabic mobile Job Cards uses dir=rtl and lang=ar, stays 390 px wide, and the mobile drawer opens. Dark mode was also verified.',
  'Registration and demo-request validation work; demo-request errors expose an accessible Arabic summary.',
  'The previously interrupted Register, Staff Directory and Technician Job Detail pages all rendered in isolated retests.',
]

const matrixRows = routes.map((r, i) => `| ${i + 1} | \`${cell(r.route)}\` | ${cell(r.h1 || r.label || (r.text || '').slice(0, 70))} | ${(r.controls || []).length} | ${(r.interactions || []).filter((x) => x.kind === 'button').length} | ${(r.dialogs || []).length} | ${(r.tabStates || []).length} | ${r.apiBlocked ? 'Yes' : 'No'} | ${cell(routeResult(r))} |`)
const directRows = directPages.map((r, i) => `| ${routes.length + i + 1} | \`${cell(r.route)}\` | ${cell(r.title)} | Targeted | — | — | — | Depends | ${cell(r.result)} |`)

const report = `# SALIS AUTO — Live Site QA Report

## Executive result

The deployed site is a **demo/fixture build, not a writable production environment**. The UI repeatedly states that \`VITE_API_URL\` is required. This audit attempts the visible flows but does not count a disabled or refused write as a pass.

The matrix contains **${routes.length + directPages.length} route/page entries**: ${routes.length} from the owner sidebar and discovered links, plus ${directPages.length} direct root, workflow, print and token-boundary pages. The generic pass recorded **${buttonInteractions} main-button interaction records**, **${dialogs} dialog passes**, **${standaloneForms} standalone form passes**, and **${tabStates} tab-state visits**. **${targeted.length} targeted workflow scenarios** were then run separately. **${apiBlocked}** discovered routes explicitly exposed an API/no-data-source notice.

The highest-priority product defects are the template-editor crash, lead-creation exception, silent lead conversion, and feedback success that does not survive reload. Core workshop, invoicing, payment, procurement, kiosk and call-center persistence remains blocked by the deployment rather than verified end to end.

## Scope and method

- Target: \`https://www.salisauto.app\`.
- Desktop Chromium at 1440 × 1000; mobile retest at 390 × 844.
- English and Arabic/RTL; light and dark themes.
- Roles exercised: Owner / CEO, Accountant, Receptionist (kiosk), Technician, and anonymous visitor.
- 97 owner-sidebar routes, 66 discovered detail/workflow/authentication/public routes, and ${directPages.length} additional direct/root/workflow entries.
- Visible main buttons, tabs, links, dialogs, fields, empty validation, demo input, signature canvases and reachable submissions were exercised by the generic scanner. Important workflows were then tested with purpose-built selectors.
- External non-GET requests were blocked. No real government, payment, SMS, WhatsApp, email or messaging submission was made.
- No application source code was changed. Only QA scripts and evidence under \`qa-reports/\` were created.

### Coverage caveat

“Rendered” is not a claim that a live backend workflow passed. The generic crawler is label-based and cannot prove every nested menu item or every possible role/permission combination. It does cover every discovered route and visible main control state recorded in the evidence; dynamic dialog-internal actions and the critical multi-step flows were supplemented by the targeted suite. Server authorization, real persistence, external delivery and native-device behavior remain unverified where explicitly listed below.

## Severity-ranked findings

| ID | Severity | Finding | Evidence and impact |
|---|---|---|---|
${findings.map(([id, severity, title, detail, evidence]) => `| ${id} | **${severity}** | ${cell(title)} | ${cell(detail)} [Evidence](${evidence}) |`).join('\n')}

## Verified positives

${positives.map((x) => `- ${x}`).join('\n')}

## Blocked, incomplete or unverified flow register

| Flow | Furthest verified point | Final state / limitation |
|---|---|---|
${blockedRows.map((row) => `| ${cell(row[0])} | ${cell(row[1])} | ${cell(row[2])} |`).join('\n')}

## Recommended fix order

1. **Stop runtime failures and false success first:** SAL-01 through SAL-04. Add regression coverage for valid template creation, lead creation/conversion, and feedback persistence/refusal.
2. **Unify fixture and workflow semantics:** SAL-05 through SAL-12. Success should mean persisted; empty/demo records should have stable IDs; actions should be eligible for the entity state; dashboards and integrations should use one source of truth.
3. **Align public claims and routing with the deployed product:** SAL-13 through SAL-17. Resolve the /2030/ root decision, landmark structure, legal links and audit/capability wording.
4. **Finish navigation, resource and localization polish:** SAL-18 through SAL-24.
5. **Only then enable a writable QA API and rerun the golden paths:** customer/vehicle → job card → six workshop stages → estimate approval → invoice → payment/gate pass, plus inventory, CRM, procurement, kiosk, feedback and call logging. Verify reload persistence and server-side authorization at every step.

## Page-by-page matrix

“Buttons” is the number of recorded generic button interactions, not the total number of buttons on the page. “Controls” is the initial captured control inventory. Targeted direct pages use the final column for their actual result.

| # | Route | Page / heading | Controls | Buttons | Dialogs | Tab states | API notice | Outcome |
|---:|---|---|---:|---:|---:|---:|---|---|
${[...matrixRows, ...directRows].join('\n')}

## Evidence files

- [Consolidated route results](SALIS-AUTO-LIVE-QA-ROUTE-RESULTS.json) — ${routes.length} discovered route records with controls, text, interactions, forms, tabs and errors.
- [Consolidated targeted results](SALIS-AUTO-LIVE-QA-TARGETED-RESULTS.json) — latest result for each of ${targeted.length} workflow scenarios.
- [Generic audit script](full-site-audit.mjs) and [targeted workflow script](targeted-flow-audit.mjs).
- Individual batch files named \`live-audit-sidebar-*.json\`, \`live-audit-extra-*.json\`, and \`targeted-flow-*.json\` remain in this directory. Some superseded batches preserve earlier transient network failures; the consolidated targeted file selects the latest run per scenario.
`

fs.writeFileSync(path.join(dir, 'SALIS-AUTO-LIVE-QA-REPORT.md'), report)
console.log(JSON.stringify({ routeRecords: routes.length, directPages: directPages.length, matrixEntries: routes.length + directPages.length, targetedScenarios: targeted.length, buttonInteractions, dialogs, standaloneForms, tabStates, apiBlocked, findings: findings.length, reportBytes: Buffer.byteLength(report) }, null, 2))
