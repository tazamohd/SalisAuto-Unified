# MiniMax prompts for the remaining 50 SALIS AUTO MVP screens

Use these in a MiniMax coding session opened in the SalisAuto-Unified checkout. Paste the group prompt to cover the entire group or the individual prompt for one screen. Each points to the same working rules in this file. Keep one active writer per worktree. For overlapping shared code such as parts-network requests, use the group prompt.

## Working rules

1. Record the current branch, commit and relevant working-tree changes. Read AGENTS.md, the matching screen ID in project-control/mvp/MVP_105_SCREEN_CHECKLIST_2026-11-17.md, and the November 24 evidence in project-control/mvp/MVP_105_RESCAN_2026-11-24.md. Resolve the current route, component and existing tests by stable screen ID. Verify the latest behavior before relying on a dated finding.
2. Use the normal user entry point. Trace relevant reads and writes from screen to shared contract, server and database, then reload or re-query to verify persistence. For a confirmed gap, make the smallest complete repair. Use the existing contract, requirePermission, withTenant and RLS patterns. Check scoped denials with controlled fixtures. Use integer halalas for money. A content-only screen can close on its actual content, navigation and accessibility behavior.
3. Start with the named or neighboring tests. For UI changes, check phone and desktop, English and Arabic/RTL, keyboard operation, and relevant loading, empty, success and failure states. Run backend integration tests against disposable PostgreSQL. Identify whether browser evidence came from fixtures, a local live API, or staging. If the checkout already satisfies the acceptance test, report the evidence and leave the implementation alone.
4. Follow the repository gates from the appropriate package directories. From app run npm run gates, npm run typecheck, and npm test. From server and packages/contract run npm run typecheck and npm test. For migrations follow the repository journal/snapshot/check process and coordinate migration numbering. Preserve unrelated edits. Leave changes unstaged and do not commit, push, add dependencies or edit secrets.
5. For government, regulated or payment integrations, read docs/gov-access/REGISTER.md before edits and follow the repository register instructions. Use documented ports and local test adapters. Real government and payment calls are outside this task. Cite official evidence before treating a provider as authorized in KSA. Record which owner decision or access is required when a boundary cannot be closed.
6. Deliver one row per assigned screen with its ID, required behavior, starting evidence, change or reason already complete, exact command and observed result, and any remaining action. Use PASS for demonstrated behavior, FAIL for a reproduced unresolved defect, BLOCKED for a named dependency, and NOT VERIFIED for an unrun check. State separately which package gates passed. Never close a screen solely because its route exists or a test file was found.

## Group index

| Group | Responsibility | Screens |
|---|---|---:|
| 01 | Identity — sign-in and entry | 7 |
| 02 | Identity — recovery, onboarding and access | 11 |
| 03 | Identity — PIN and social provider decisions | 2 |
| 04 | Platform — dashboards and notifications | 3 |
| 05 | Platform — parts network | 8 |
| 06 | Platform — system integrations | 1 |
| 07 | Workshop — booking through delivery | 8 |
| 08 | Accounting — summaries, expense actions and ERP | 3 |
| 09 | HR — knowledge, shifts and timesheets | 3 |
| 10 | Customer app — appointments and garage | 2 |
| 11 | Portals — technician and appointments | 2 |
| W | Website acceptance, additional to the 50 | 1 |

## Group 01 · Identity — sign-in and entry

**Group prompt**

```text
MiniMax, execute Group 01 in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md on the current SALIS AUTO checkout. Follow its Working rules and every individual screen instruction under Group 01. Own only these IDs: D-Welcome, D-LanguageSelection, D-RegionSelection, D-Login, D-AccountLocked, D-SessionExpired, D-Splash.
Walk Welcome → language → region → sign-in → protected page. Then exercise lockout, expiry and re-entry. The November 24 recheck found the login, phone-login and session suites green. Start with those as regression coverage. The separate two-factor repair has its own owner.
Review first, repair confirmed gaps, run the acceptance checks, and return one evidence row per screen. Continue independently on other assigned screens if an external dependency blocks one.
```

### D-Welcome · Welcome

```text
MiniMax, own only D-Welcome (Welcome) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Follow both the new-user entry and returning-user sign-in links. Verify the destinations, back-button behavior and accessible names in English and Arabic.
Report the D-Welcome verdict, the files and checks that support it, and any work still owed.
```

### D-LanguageSelection · Language Selection

```text
MiniMax, own only D-LanguageSelection (Language Selection) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Select Arabic, advance, go back and reload. Prove the choice persists and changes both text and direction. Switch back to English and check that navigation still works.
Report the D-LanguageSelection verdict, the files and checks that support it, and any work still owed.
```

### D-RegionSelection · Region Selection

```text
MiniMax, own only D-RegionSelection (Region Selection) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Choose a supported region, continue and revisit the screen. Verify the stored selection is restored and the next step receives it, including after a language change.
Report the D-RegionSelection verdict, the files and checks that support it, and any work still owed.
```

### D-Login · Login

```text
MiniMax, own only D-Login (Login) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Rerun login-live and login-phone first. Trace password and phone sign-in through the actual session provider and protected route. Verify bad credentials and unavailable SMS show appropriate feedback. Keep the separate two-factor redemption repair outside this change.
Report the D-Login verdict, the files and checks that support it, and any work still owed.
```

### D-AccountLocked · Account Locked

```text
MiniMax, own only D-AccountLocked (Account Locked) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Trigger the locked state using the supported auth response or a controlled test. Verify the countdown reflects the server-provided lock window, updates accessibly and offers the correct next action when the window ends.
Report the D-AccountLocked verdict, the files and checks that support it, and any work still owed.
```

### D-SessionExpired · Session Expired

```text
MiniMax, own only D-SessionExpired (Session Expired) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Expire a test session while a protected page is open. Verify sensitive content clears, reauthentication works and any return destination is a permitted internal route.
Report the D-SessionExpired verdict, the files and checks that support it, and any work still owed.
```

### D-Splash · Splash

```text
MiniMax, own only D-Splash (Splash) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Exercise cold start with an existing session, an anonymous session and reduced motion. Verify each reaches the correct destination once without revealing protected content during loading.
Report the D-Splash verdict, the files and checks that support it, and any work still owed.
```

## Group 02 · Identity — recovery, onboarding and access

**Group prompt**

```text
MiniMax, execute Group 02 in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md on the current SALIS AUTO checkout. Follow its Working rules and every individual screen instruction under Group 02. Own only these IDs: D-Error404, D-ForgotPassword, D-InviteAcceptance, D-LogoutConfirmation, D-Maintenance, D-Onboarding, D-OrganizationSelection, D-Register, D-ResetPassword, D-RoleSelection, D-Unauthorized.
Walk an invite or registration through setup, organization and role selection. Run a separate password recovery and logout journey. Eleven entries were awaiting verification. Keep working flows intact and add a behavioral assertion where only route rendering was tested.
Review first, repair confirmed gaps, run the acceptance checks, and return one evidence row per screen. Continue independently on other assigned screens if an external dependency blocks one.
```

### D-Error404 · Error 404

```text
MiniMax, own only D-Error404 (Error 404) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Visit an unknown URL while signed in and while signed out. Check that the recovery link takes each user to an accessible destination and the page is understandable in both languages.
Report the D-Error404 verdict, the files and checks that support it, and any work still owed.
```

### D-ForgotPassword · Forgot Password

```text
MiniMax, own only D-ForgotPassword (Forgot Password) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Submit the recovery form for controlled test accounts using the local mail test boundary. Verify validation, neutral account-discovery messaging, the reset-link destination and delivery-unavailable handling.
Report the D-ForgotPassword verdict, the files and checks that support it, and any work still owed.
```

### D-InviteAcceptance · Invite Acceptance

```text
MiniMax, own only D-InviteAcceptance (Invite Acceptance) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Accept a locally issued invitation and confirm the expected organization membership and role. Cover an expired invitation and a repeated acceptance without duplicating membership.
Report the D-InviteAcceptance verdict, the files and checks that support it, and any work still owed.
```

### D-LogoutConfirmation · Logout Confirmation

```text
MiniMax, own only D-LogoutConfirmation (Logout Confirmation) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Exercise Cancel and Confirm. Cancel must retain the session. After Confirm, verify the supported revocation or sign-out behavior, clear user-specific cached data and revisit a protected route.
Report the D-LogoutConfirmation verdict, the files and checks that support it, and any work still owed.
```

### D-Maintenance · Maintenance

```text
MiniMax, own only D-Maintenance (Maintenance) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Reach the screen through the supported maintenance entry point. Verify the message, retry or recovery action offered by the product, keyboard access and both languages. If only a standalone content route exists, document that boundary.
Report the D-Maintenance verdict, the files and checks that support it, and any work still owed.
```

### D-Onboarding · Onboarding

```text
MiniMax, own only D-Onboarding (Onboarding) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Complete the required setup steps with a new test user. Verify validation, persistence of completed steps, and the first usable destination. Revisit onboarding to check that setup records are not duplicated.
Report the D-Onboarding verdict, the files and checks that support it, and any work still owed.
```

### D-OrganizationSelection · Organization Selection

```text
MiniMax, own only D-OrganizationSelection (Organization Selection) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Use a test user with two memberships and a user with one. Select an organization and verify the next scoped read uses it, old organization data clears and only authorized choices appear.
Report the D-OrganizationSelection verdict, the files and checks that support it, and any work still owed.
```

### D-Register · Register

```text
MiniMax, own only D-Register (Register) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Register through the normal form, complete verification using the local delivery boundary and verify when the account becomes usable. Cover duplicate submission, provider unavailability and Arabic validation text.
Report the D-Register verdict, the files and checks that support it, and any work still owed.
```

### D-ResetPassword · Reset Password

```text
MiniMax, own only D-ResetPassword (Reset Password) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Follow a locally issued reset link, set a new password and sign in. Verify expired and previously used tokens receive actionable feedback and the existing session policy is enforced.
Report the D-ResetPassword verdict, the files and checks that support it, and any work still owed.
```

### D-RoleSelection · Role Selection

```text
MiniMax, own only D-RoleSelection (Role Selection) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Select between roles assigned to a test user. Verify available choices come from the existing authorization model and subsequent navigation and permissions reflect the selection. Cover a single-role account.
Report the D-RoleSelection verdict, the files and checks that support it, and any work still owed.
```

### D-Unauthorized · Unauthorized

```text
MiniMax, own only D-Unauthorized (Unauthorized) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
As a restricted user, navigate to a protected screen. Verify the denial explains what happened, the fallback route is reachable and protected records never appear in the rendered page.
Report the D-Unauthorized verdict, the files and checks that support it, and any work still owed.
```

## Group 03 · Identity — PIN and social provider decisions

**Group prompt**

```text
MiniMax, execute Group 03 in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md on the current SALIS AUTO checkout. Follow its Working rules and every individual screen instruction under Group 03. Own only these IDs: D-CreatePIN, D-SocialLogin.
Find the latest owner decision for each feature before implementing it. A missing decision leaves that screen BLOCKED. Write down the exact choice, the current user experience and what evidence would close it. Keep approved local work moving on the other screen.
Review first, repair confirmed gaps, run the acceptance checks, and return one evidence row per screen. Continue independently on other assigned screens if an external dependency blocks one.
```

### D-CreatePIN · Create PIN

```text
MiniMax, own only D-CreatePIN (Create PIN) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Find an approved decision on whether PIN is an MVP credential. If approved, trace the intended device or server credential boundary and test enrollment, confirmation and subsequent use under that policy. If undecided, preserve the truthful unsaved state and report the decision. Change MVP scope only on an explicit owner decision.
Report the D-CreatePIN verdict, the files and checks that support it, and any work still owed.
```

### D-SocialLogin · Social Login

```text
MiniMax, own only D-SocialLogin (Social Login) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Identify the approved social provider, if any, and distinguish consumer social sign-in from enterprise SSO. Verify the local callback and session contract only against documented provider behavior. If provider choice or access is missing, verify the unavailable state and record the exact owner action.
Report the D-SocialLogin verdict, the files and checks that support it, and any work still owed.
```

## Group 04 · Platform — dashboards and notifications

**Group prompt**

```text
MiniMax, execute Group 04 in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md on the current SALIS AUTO checkout. Follow its Working rules and every individual screen instruction under Group 04. Own only these IDs: D-Dashboard, D-NotificationCenter, F-181.
Use at least 30 scoped records, two users in one organization and a second organization in disposable PostgreSQL. Establish the product decision for read ownership before changing the schema. Share one count/read-state implementation across both notification views.
Review first, repair confirmed gaps, run the acceptance checks, and return one evidence row per screen. Continue independently on other assigned screens if an external dependency blocks one.
```

### D-Dashboard · Dashboard

```text
MiniMax, own only D-Dashboard (Dashboard) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Compare each supported role’s dashboard counts with authoritative server queries using more than 25 records. Correct page-local totals and verify that role or tenant switches refresh the figures.
Report the D-Dashboard verdict, the files and checks that support it, and any work still owed.
```

### D-NotificationCenter · Notification Center

```text
MiniMax, own only D-NotificationCenter (Notification Center) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Read the existing notification read-state decision pack and find the approved rule. Verify unread counts and mark-read behavior across two users. If a decision exists, implement the required scoped storage and migration with regression tests. Otherwise report the decision while fixing independently verifiable count errors.
Report the D-NotificationCenter verdict, the files and checks that support it, and any work still owed.
```

### F-181 · Notifications

```text
MiniMax, own only F-181 (Notifications) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Trace notifications to the same source as Notification Center. Verify paging, read/unread state and empty/error feedback. After a supported read action in either view, reopen the other and confirm consistent counts under the approved ownership rule.
Report the F-181 verdict, the files and checks that support it, and any work still owed.
```

## Group 05 · Platform — parts network

**Group prompt**

```text
MiniMax, execute Group 05 in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md on the current SALIS AUTO checkout. Follow its Working rules and every individual screen instruction under Group 05. Own only these IDs: D-PartsNetwork, D-PartsNetwork.Incoming, D-PartsNetwork.Orders, D-PartsNetwork.Requests, D-PartsSupplyNetwork, F-071, F-073, F-074.
Trace outgoing request → incoming list → quote → order → shipment and receipt. Several routes share requests.tsx. Fix shared logic once, then verify every route and alias. Seed more than one page of mixed directions and statuses, with the decisive matching record past page one.
Review first, repair confirmed gaps, run the acceptance checks, and return one evidence row per screen. Continue independently on other assigned screens if an external dependency blocks one.
```

### D-PartsNetwork · Parts Network

```text
MiniMax, own only D-PartsNetwork (Parts Network) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Compare each dashboard KPI to a scoped server count across all pages. Opening its corresponding list should explain the displayed number using the same filters.
Report the D-PartsNetwork verdict, the files and checks that support it, and any work still owed.
```

### D-PartsNetwork.Incoming · Parts Network Incoming

```text
MiniMax, own only D-PartsNetwork.Incoming (Parts Network Incoming) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Place an incoming request after 25 outgoing requests in the source order. Verify the incoming list can find it and a permitted quote stays attached to the right request.
Report the D-PartsNetwork.Incoming verdict, the files and checks that support it, and any work still owed.
```

### D-PartsNetwork.Orders · Orders

```text
MiniMax, own only D-PartsNetwork.Orders (Orders) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Verify status totals across several pages. Follow one permitted order through ship and receive, refresh the list, and confirm a repeated action cannot apply the transition twice.
Report the D-PartsNetwork.Orders verdict, the files and checks that support it, and any work still owed.
```

### D-PartsNetwork.Requests · Requests

```text
MiniMax, own only D-PartsNetwork.Requests (Requests) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Filter outgoing requests before pagination, using the supported server contract. Verify total, page navigation and status filters against a dataset containing both incoming and outgoing rows.
Report the D-PartsNetwork.Requests verdict, the files and checks that support it, and any work still owed.
```

### D-PartsSupplyNetwork · Parts Supply Network

```text
MiniMax, own only D-PartsSupplyNetwork (Parts Supply Network) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Search for an eligible partner beyond page one and exercise the supported partner filters. Confirm the UI returns the correct partner and respects the current organization’s visibility.
Report the D-PartsSupplyNetwork verdict, the files and checks that support it, and any work still owed.
```

### F-071 · Parts Network Dashboard

```text
MiniMax, own only F-071 (Parts Network Dashboard) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Open this registry route directly. Verify it uses the same authoritative counts as D-PartsNetwork and that its drill-down links preserve the intended filters.
Report the F-071 verdict, the files and checks that support it, and any work still owed.
```

### F-073 · Parts Network My Requests

```text
MiniMax, own only F-073 (Parts Network My Requests) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Trace what “My” means in the approved contract, whether individual or organization. Verify that scope plus outgoing direction on page two, after refresh and when opening a request.
Report the F-073 verdict, the files and checks that support it, and any work still owed.
```

### F-074 · Parts Network Incoming Requests

```text
MiniMax, own only F-074 (Parts Network Incoming Requests) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Open this route independently, page through received requests and inspect one. Verify the incoming count and selected request agree with D-PartsNetwork.Incoming.
Report the F-074 verdict, the files and checks that support it, and any work still owed.
```

## Group 06 · Platform — system integrations

**Group prompt**

```text
MiniMax, execute Group 06 in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md on the current SALIS AUTO checkout. Follow its Working rules and every individual screen instruction under Group 06. Own only these IDs: D-SystemIntegrations.
Use docs/gov-access/REGISTER.md and docs/17_API_INTEGRATION/PROVIDERS.md. Identify the exact tested boundary, approved provider, access evidence and outstanding owner action for every connector relevant to this screen.
Review first, repair confirmed gaps, run the acceptance checks, and return one evidence row per screen. Continue independently on other assigned screens if an external dependency blocks one.
```

### D-SystemIntegrations · System Integrations

```text
MiniMax, own only D-SystemIntegrations (System Integrations) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Compare statuses on the screen to the server integration center. Test unconfigured, configured with unknown health, and observed health where supported. A stale success event must not make an absent adapter appear usable. Reuse existing ports, verify explicit localized refusals locally and record missing provider access.
Report the D-SystemIntegrations verdict, the files and checks that support it, and any work still owed.
```

## Group 07 · Workshop — booking through delivery

**Group prompt**

```text
MiniMax, execute Group 07 in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md on the current SALIS AUTO checkout. Follow its Working rules and every individual screen instruction under Group 07. Own only these IDs: D-BookAppointment, D-JobCards, D-JobDetail, D-WorkshopCheckIn, D-DiagnosticReport, D-WorkshopEstimate, D-WorkshopDelivery, D-OBDDiagnostics.
Walk one vehicle from booking to job card, intake, diagnostic report, workshop estimate and delivery. Include a second job and a second tenant so wrong-record lookups are detectable. Start from the existing workshop-vehicle-journey, technician-scope and job-lease tests. The mobile customer approval page is covered by its separate repair prompt.
Review first, repair confirmed gaps, run the acceptance checks, and return one evidence row per screen. Continue independently on other assigned screens if an external dependency blocks one.
```

### D-BookAppointment · Book Appointment

```text
MiniMax, own only D-BookAppointment (Book Appointment) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Create from the real booking form and reopen the saved appointment. Verify customer/vehicle IDs, time and service. Reuse the existing slot-conflict policy and verify double submission creates only one booking.
Report the D-BookAppointment verdict, the files and checks that support it, and any work still owed.
```

### D-JobCards · Job Cards

```text
MiniMax, own only D-JobCards (Job Cards) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Convert the test booking through the normal UI and refresh the board. Verify it shows one card for the right customer and vehicle. Check the existing duplicate-conversion refusal and role permissions.
Report the D-JobCards verdict, the files and checks that support it, and any work still owed.
```

### D-JobDetail · Job Detail

```text
MiniMax, own only D-JobDetail (Job Detail) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Open a specific job by ID, verify its customer, vehicle, history and server-calculated costs after reload. Cover a missing job and two records with similar labels so the screen cannot rely on names.
Report the D-JobDetail verdict, the files and checks that support it, and any work still owed.
```

### D-WorkshopCheckIn · Workshop Check-In

```text
MiniMax, own only D-WorkshopCheckIn (Workshop Check-In) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Trace odometer, fuel, belongings and vehicle selection from form to persistence. Save and reopen the intake. Correct dropped fields or name-based matching, and verify any mileage update follows the existing vehicle rule.
Report the D-WorkshopCheckIn verdict, the files and checks that support it, and any work still owed.
```

### D-DiagnosticReport · Diagnostic Report

```text
MiniMax, own only D-DiagnosticReport (Diagnostic Report) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Create separate findings for two jobs and load each report. Only the selected job/vehicle’s findings, labor and parts should appear. If schema changes are needed, use scoped keys and a safe treatment for older unlinked rows.
Report the D-DiagnosticReport verdict, the files and checks that support it, and any work still owed.
```

### D-WorkshopEstimate · Workshop Estimate

```text
MiniMax, own only D-WorkshopEstimate (Workshop Estimate) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Verify line items and authoritative totals, the approval action and the signature gate. Exercise unknown totals, a refused approval and a successful approved transition. Preserve the existing passing approval suite.
Report the D-WorkshopEstimate verdict, the files and checks that support it, and any work still owed.
```

### D-WorkshopDelivery · Workshop Delivery

```text
MiniMax, own only D-WorkshopDelivery (Workshop Delivery) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Perform handover on an eligible job, check the configured QC/signature prerequisites and reload the completed record. Verify an incomplete handover or repeated click cannot falsely mark the job delivered.
Report the D-WorkshopDelivery verdict, the files and checks that support it, and any work still owed.
```

### D-OBDDiagnostics · OBD Diagnostics

```text
MiniMax, own only D-OBDDiagnostics (OBD Diagnostics) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Locate the configured bridge interface and the job/vehicle binding. Exercise known readings only through a documented local test adapter and verify the explicit no-bridge state. Record the authorized hardware/provider and real-device evidence still needed.
Report the D-OBDDiagnostics verdict, the files and checks that support it, and any work still owed.
```

## Group 08 · Accounting — summaries, expense actions and ERP

**Group prompt**

```text
MiniMax, execute Group 08 in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md on the current SALIS AUTO checkout. Follow its Working rules and every individual screen instruction under Group 08. Own only these IDs: F-154, F-165, F-167.
Bank summaries and expense approve/pay cases already passed focused checks. Verify their meaning and permissions on this checkout before changing code. Warranty has a separate prompt.
Review first, repair confirmed gaps, run the acceptance checks, and return one evidence row per screen. Continue independently on other assigned screens if an external dependency blocks one.
```

### F-154 · Bank Account Management

```text
MiniMax, own only F-154 (Bank Account Management) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Compare each account’s displayed totals with a SQL aggregate over more than one page of visible imported statements. Preserve integer halalas and correct labels for net imported movement versus an available bank balance. Close the old page-one finding if evidence holds.
Report the F-154 verdict, the files and checks that support it, and any work still owed.
```

### F-165 · Expenses Management

```text
MiniMax, own only F-165 (Expenses Management) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Submit, approve and record payment using the supported roles. Verify summaries across pages, persistence after refresh, refusal of invalid transitions and protection against duplicate payment. Reuse finance-aggregates and expenses-summary tests.
Report the F-165 verdict, the files and checks that support it, and any work still owed.
```

### F-167 · Accounting Integration

```text
MiniMax, own only F-167 (Accounting Integration) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Verify the ERP entries and statuses against the integration center, including the no-adapter case. If the approved accounting provider or access is missing, preserve localized unavailability and report the specific selection/access requirement.
Report the F-167 verdict, the files and checks that support it, and any work still owed.
```

## Group 09 · HR — knowledge, shifts and timesheets

**Group prompt**

```text
MiniMax, execute Group 09 in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md on the current SALIS AUTO checkout. Follow its Working rules and every individual screen instruction under Group 09. Own only these IDs: D-TechnicianKB, F-137, F-139.
Use the technician view for search and time entry, and the authorized manager view for shift publication and review. Include a record that falls outside the first page and a technician who cannot approve changes.
Review first, repair confirmed gaps, run the acceptance checks, and return one evidence row per screen. Continue independently on other assigned screens if an external dependency blocks one.
```

### D-TechnicianKB · Technician Knowledge Base

```text
MiniMax, own only D-TechnicianKB (Technician Knowledge Base) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Seed more than 25 procedures and search for a unique title past page one. Make supported searches run across the visible dataset and verify clearing the query and the no-results state in both languages.
Report the D-TechnicianKB verdict, the files and checks that support it, and any work still owed.
```

### F-137 · Staff Scheduling

```text
MiniMax, own only F-137 (Staff Scheduling) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Create, edit and publish a shift, reload, and verify the technician sees the published time in the correct timezone. Check a refused write from a role without scheduling permission. Close the screen if the existing flow passes.
Report the F-137 verdict, the files and checks that support it, and any work still owed.
```

### F-139 · Timesheet Management

```text
MiniMax, own only F-139 (Timesheet Management) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Trace submitted time through manager approval or rejection. Wire missing permitted actions, verify full-period totals beyond page one, translate the caption and check stale or duplicate decisions leave a consistent persisted status.
Report the F-139 verdict, the files and checks that support it, and any work still owed.
```

## Group 10 · Customer app — appointments and garage

**Group prompt**

```text
MiniMax, execute Group 10 in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md on the current SALIS AUTO checkout. Follow its Working rules and every individual screen instruction under Group 10. Own only these IDs: D-CustomerApp.Appointments, D-CustomerApp.Garage.
Use two customer accounts and vehicles with similar display names. Exercise the small-screen paths, refresh after navigation, and verify every list and detail is restricted to the signed-in customer.
Review first, repair confirmed gaps, run the acceptance checks, and return one evidence row per screen. Continue independently on other assigned screens if an external dependency blocks one.
```

### D-CustomerApp.Appointments · Customer Appointments

```text
MiniMax, own only D-CustomerApp.Appointments (Customer Appointments) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Create more than four past and upcoming bookings across different dates. Verify the customer can reach the complete agreed history and identify upcoming visits. Cover the empty state and appointment detail navigation.
Report the D-CustomerApp.Appointments verdict, the files and checks that support it, and any work still owed.
```

### D-CustomerApp.Garage · Customer Garage

```text
MiniMax, own only D-CustomerApp.Garage (Customer Garage) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Open an owned vehicle and verify ownership after account switching. Inspect the workshop-only copy against actual permissions, and ensure customer-entered names and plates render as data in both languages.
Report the D-CustomerApp.Garage verdict, the files and checks that support it, and any work still owed.
```

## Group 11 · Portals — technician and appointments

**Group prompt**

```text
MiniMax, execute Group 11 in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md on the current SALIS AUTO checkout. Follow its Working rules and every individual screen instruction under Group 11. Own only these IDs: D-TechnicianPortal, F-123.
Recheck the technician’s daily work view and the portal’s appointment entry path independently. Preserve the existing role boundaries. Customer App Payments and mobile kiosk have separate repair prompts.
Review first, repair confirmed gaps, run the acceptance checks, and return one evidence row per screen. Continue independently on other assigned screens if an external dependency blocks one.
```

### D-TechnicianPortal · Technician Portal

```text
MiniMax, own only D-TechnicianPortal (Technician Portal) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Compare job counts with the technician’s complete assigned dataset beyond page one. Open the current job, parts and photo actions through the portal; confirm each targets that job. Verify no work from another technician leaks into counts or navigation.
Report the D-TechnicianPortal verdict, the files and checks that support it, and any work still owed.
```

### F-123 · Portal Appointments

```text
MiniMax, own only F-123 (Portal Appointments) in SALIS AUTO. Apply the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Use a portal account with zero appointments. Follow every action offered in the empty state. Connect each promised action to an existing permitted destination or correct the wording. Then verify a populated, paginated list and its details.
Report the F-123 verdict, the files and checks that support it, and any work still owed.
```

## Website · Book Demo submission

```text
MiniMax, own only D-PublicPortal.BookDemo. Follow the Working rules in project-control/mvp/MINIMAX_REMAINING_50_PROMPTS.md.
Start with app/tests/component/public/PublicBookDemo.test.tsx. The bilingual render test checks the form and button. Prove submission through the existing page and local API using a disposable test database. Submit valid form data with a unique test marker, verify the page reports success only after POST /public/leads succeeds, and confirm the persisted lead contains the submitted details. Verify validation prevents an invalid write, a failed request preserves recoverable input, and repeated clicks while saving do not create duplicate rows. Use the existing lead route and consent rules. Run the existing Contact and Request Demo tests to check for shared-form regressions. Report browser and database evidence and leave the result separate from the 50-screen tally.
```

