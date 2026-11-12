# Assignment matrix — 241 tasks

Generated from `TASK-SECTION-MAP.csv` (source SHA-256 `0127904f…de441b`). Read [AGENT-GUIDE.md](AGENT-GUIDE.md) before starting any row, and [README.md](README.md) for how waves and lanes work.

- **Wave** = longest dependency path to this task. Everything in one wave can run at the same time, provided the lanes differ.
- **Lane** = the file territory one agent owns at a time. Two agents never hold the same lane.
- **Gate** = ✋ means a human decision or external system is required; an agent may prepare evidence but may not close it.

## Lane territories

| Lane | Territory | Files it owns |
|---|---|---|
| L0 | Baseline & recovery | `git metadata, worktrees, preservation records (no product source)` |
| L1 | Tooling & CI | `.github/, tools/ci/, tools/docs/, package scripts` |
| L2 | Server compile & suite | `server/src/**, server/tests/**` |
| L3 | DB, migrations & contract | `server/drizzle/**, server/src/db/schema.ts, packages/contract/**` |
| L4 | Security & isolation | `server/src/security/**, server/src/auth/**, RLS policies` |
| L5 | Design system & localization | `app/src/components/**, app/src/styles/**, app/src/data/ar-*` |
| L6 | Data provenance & write policy | `app/src/data/http/**, app/src/data/repository/**` |
| L7 | Workshop, jobs & approvals | `app/src/screens/workshop/**` |
| L8 | Customers, vehicles & CRM | `app/src/screens/crm/**, app/src/screens/registry/**, app/src/screens/auth/**` |
| L9 | Inventory & procurement | `app/src/screens/inventory/**, app/src/screens/parts/**` |
| L10 | Finance & reporting | `app/src/screens/finance/**, app/src/screens/accounting/**, app/src/screens/dashboard/**` |
| L11 | Administration, HR & templates | `app/src/screens/admin/**` |
| L12 | AI, automation & integrations | `app/src/screens/admin/*Integrations*, app/src/screens/ai/**` |
| L13 | Public content & legal | `app/src/screens/public/**, docs/gov-access/**, legal docs` |
| L14 | QA, ops & release | `app/e2e/**, project-control/**, docs/ registers` |

## Wave summary

| Wave | Tasks | Lanes active | Of which human-gated |
|---:|---:|---|---:|
| 0 | 2 | L0, L5 | 2 |
| 1 | 13 | L0, L1, L2, L3, L4, L5, L14 | 6 |
| 2 | 12 | L0, L1, L2, L3, L5, L13, L14 | 4 |
| 3 | 32 | L2, L3, L4, L5, L6, L7, L8, L11, L12, L13 | 4 |
| 4 | 13 | L4, L6, L8, L11, L13 | 0 |
| 5 | 5 | L5, L7, L10 | 0 |
| 6 | 5 | L2, L4, L5, L14 | 1 |
| 7 | 7 | L2, L5, L6, L14 | 3 |
| 8 | 140 | L4, L5, L6, L7, L8, L9, L10, L11, L12, L13, L14 | 46 |
| 9 | 4 | L0, L13, L14 | 2 |
| 10 | 8 | L0, L2, L13, L14 | 5 |

## Wave 0 — 2 tasks

| ID | P | Lane | Assigned agent | Gate | Task |
|---|---|---|---|---|---|
| REM-T00 | P0 | L0 | orchestrator (you) + repo owner | ✋ | Preserve and rebaseline the authoritative working tree |
| SET-001 | P0 | L5 | salis-gate-keeper | ✋ | Confirm authorized board scope |

## Wave 1 — 13 tasks

| ID | P | Lane | Assigned agent | Gate | Task |
|---|---|---|---|---|---|
| UNF-017 | P1 | L0 | orchestrator (you) + repo owner |  | Check repository object integrity and preserve recovery options |
| REM-T01 | P0 | L1 | build-error-resolver |  | Restore CI, lockfile, and documentation tooling |
| REM-T03 | P0 | L2 | typescript-reviewer |  | Classify and repair server compilation blockers |
| REM-T02 | P0 | L3 | salis-db-guard |  | Reconcile migration journals, snapshots, and upgrade lineage |
| REM-T10 | P1 | L4 | security-reviewer | ✋ | Verify/rotate documented credentials and scan history |
| UNF-012 | P1 | L4 | security-reviewer | ✋ | Establish effective main-branch merge protection |
| REM-T04 | P0 | L5 | salis-gate-keeper |  | Restore frontend type correctness by contract cluster |
| SET-002 | P0 | L5 | salis-gate-keeper | ✋ | Decide design-source precedence |
| SET-004 | P0 | L5 | salis-gate-keeper | ✋ | Archive an immutable design source |
| QA-001 | P1 | L14 | e2e-runner |  | Complete route inventory and settled revisits |
| QA-006 | P1 | L14 | e2e-runner |  | Map deployed demo to repository release provenance |
| UNF-003 | P0 | L14 | release owner (human) + orchestrator | ✋ | Reconcile outstanding owner actions and sign-offs |
| UNF-013 | P1 | L14 | release owner (human) + orchestrator | ✋ | Restore staging test connectivity and account configuration |

## Wave 2 — 12 tasks

| ID | P | Lane | Assigned agent | Gate | Task |
|---|---|---|---|---|---|
| UNF-008 | P2 | L0 | orchestrator (you) + repo owner | ✋ | Disposition the zero-byte key-shaped artifact |
| REM-T24 | P2 | L1 | build-error-resolver |  | Triage TODO/FIXME markers and explicit `any` occurrences |
| UNF-011 | P0 | L1 | build-error-resolver |  | Diagnose hosted CI startup failures |
| UNF-016 | P1 | L1 | build-error-resolver |  | Wire and validate currently required build and runtime gates |
| REM-T07 | P0 | L2 | typescript-reviewer |  | Complete the backend suite and stabilize worker teardown |
| UNF-019 | P1 | L3 | salis-db-guard |  | Repair non-monotonic migration timestamps and DEF-094 evidence |
| SET-003 | P0 | L5 | salis-gate-keeper | ✋ | Select dashboard direction and resolve Main/Dashboard |
| SET-006 | P0 | L5 | salis-gate-keeper |  | Resolve board identities and route ownership |
| SET-010 | P1 | L5 | salis-gate-keeper |  | Audit shared tokens and bilingual primitives |
| UNF-005 | P1 | L13 | legal/compliance owner (human) | ✋ | Reconcile government-access register and GV-01 requirement |
| SAL-PARITY | P0 | L14 | release owner (human) + orchestrator | ✋ | Establish release/source parity before each focused batch |
| UNF-002 | P0 | L14 | release owner (human) + orchestrator |  | Configure API origin and CSP for the release build |

## Wave 3 — 32 tasks

| ID | P | Lane | Assigned agent | Gate | Task |
|---|---|---|---|---|---|
| REM-T17 | P2 | L2 | typescript-reviewer |  | Close or explicitly disposition unmatched endpoint tests |
| REM-T15 | P2 | L3 | salis-db-guard |  | Disposition convention-only relationships and referential integrity |
| REM-T16 | P2 | L3 | salis-db-guard |  | Disposition undeclared lifecycle transitions |
| UNF-020 | P2 | L3 | salis-db-guard |  | Audit shared-contract request validation boundaries |
| REM-T08 | P1 | L4 | security-reviewer |  | Make authorization-policy failure behavior safe |
| REM-T12 | P1 | L4 | security-reviewer |  | Repair RLS audit and expand behavioral isolation evidence |
| UNF-007 | P0 | L4 | security-reviewer |  | Revalidate security evidence gaps beyond known audit findings |
| FIX-001 | P1 | L5 | salis-gate-keeper |  | Resolve sidebar role-filtered navigation deviation |
| FIX-002 | P1 | L5 | salis-gate-keeper |  | Implement live sidebar counts or record approved exclusion |
| FIX-003 | P1 | L5 | salis-gate-keeper |  | Resolve branch badge versus switcher |
| FIX-005 | P1 | L5 | salis-gate-keeper |  | Integrate shared breadcrumbs |
| FIX-014 | P1 | L5 | salis-gate-keeper |  | Audit all historical commit deferrals |
| SAL-18 | P3 | L5 | salis-gate-keeper |  | Owner sees inaccessible admin destinations (Low) |
| SET-007 | P1 | L5 | salis-gate-keeper |  | Add versioned mappings and coverage checks |
| SAL-D1 | P1 | L6 | salis (skill: salis-verify) | ✋ | Confirm one demo-write contract |
| FIX-004 | P1 | L7 | salis (skill: salis-frontend) |  | Add technician and bay assignment at check-in |
| FIX-006 | P1 | L7 | salis (skill: salis-frontend) |  | Integrate canonical job-card stage filtering |
| FIX-007 | P1 | L7 | salis (skill: salis-frontend) |  | Deliver job-card bulk actions or record approved exclusion |
| FIX-008 | P1 | L7 | salis (skill: salis-frontend) |  | Resolve inspection measured-readings deferral |
| FIX-009 | P1 | L7 | salis (skill: salis-frontend) |  | Resolve job-card total deferral |
| FIX-010 | P1 | L7 | salis (skill: salis-frontend) |  | Resolve estimate validity deferral |
| FIX-011 | P1 | L7 | salis (skill: salis-frontend) |  | Deliver estimate channel sending or record approved exclusion |
| FIX-012 | P1 | L7 | salis (skill: salis-frontend) |  | Verify customer per-line acceptance flow |
| SAL-22 | P3 | L7 | salis (skill: tdd-guide first) → react-reviewer |  | Empty job-card sections use filter copy (Low) |
| SAL-23 | P3 | L7 | salis (skill: tdd-guide first) → react-reviewer |  | Arabic mobile Job Cards placeholder remains English (Low) |
| SAL-D2 | P1 | L7 | product owner (human) + architect | ✋ | Decide estimate approval eligibility across layers |
| FIX-013 | P1 | L8 | salis (skill: salis-frontend) |  | Resolve onboarding submission contract |
| SAL-17 | P2 | L8 | salis (skill: tdd-guide first) → react-reviewer |  | Registration consent has no legal links (Medium) |
| SAL-24 | P3 | L11 | salis (skill: tdd-guide first) → react-reviewer |  | Brand Identity link resolves to 404 (Low) |
| SAL-D3 | P1 | L12 | product owner (human) + architect | ✋ | Define integration status vocabulary |
| SAL-16 | P2 | L13 | salis-marketing → a11y-architect |  | Find a Garage duplicates main landmarks and IDs (Medium) |
| SAL-D4 | P1 | L13 | legal/compliance owner (human) | ✋ | Approve public claims and hosting root policy |

## Wave 4 — 13 tasks

| ID | P | Lane | Assigned agent | Gate | Task |
|---|---|---|---|---|---|
| REM-T09 | P1 | L4 | security-reviewer |  | Enforce tenant suspension on existing sessions |
| UNF-026 | P0 | L4 | security-reviewer |  | Verify staff write-deny for notification preferences and consent |
| REM-T05 | P0 | L6 | salis (skill: salis-verify) |  | Remove fake persistence and restore repository parity |
| SAL-02 | P1 | L8 | salis (skill: tdd-guide first) → react-reviewer |  | Lead creation throws after a success toast (High) |
| SAL-03 | P1 | L8 | salis (skill: tdd-guide first) → react-reviewer |  | Convert to Opportunity is a silent no-op (High) |
| SAL-05 | P2 | L8 | salis (skill: tdd-guide first) → react-reviewer |  | Seeded customer and vehicle edits fail with missing IDs (Medium) |
| SAL-01 | P1 | L11 | salis (skill: tdd-guide first) → react-reviewer |  | Template creation crashes the screen (High) |
| SAL-13 | P2 | L13 | salis-marketing → a11y-architect |  | Public capability claims exceed deployed experience (Medium) |
| SAL-14 | P2 | L13 | salis-marketing → a11y-architect |  | Audit-trail claims conflict (Medium) |
| SAL-15 | P2 | L13 | salis-marketing → a11y-architect |  | Bare domain opens the future-concept page (Medium) |
| SAL-19 | P3 | L13 | salis-marketing → a11y-architect |  | Resource links do not lead to named resources (Low) |
| SAL-20 | P3 | L13 | salis-marketing → a11y-architect |  | Live Chat is only a Contact link (Low) |
| SAL-21 | P3 | L13 | salis-marketing → a11y-architect |  | Plan comparison points to nonexistent price figures (Low) |

## Wave 5 — 5 tasks

| ID | P | Lane | Assigned agent | Gate | Task |
|---|---|---|---|---|---|
| REM-T06 | P0 | L5 | salis-gate-keeper |  | Drive the complete frontend suite to green |
| SAL-08 | P2 | L7 | salis (skill: tdd-guide first) → react-reviewer |  | Dashboard and Job Cards status data disagree (Medium) |
| SAL-11 | P1 | L7 | salis (skill: tdd-guide first) → react-reviewer |  | Draft estimates expose approval actions (Medium) |
| SAL-12 | P2 | L7 | salis (skill: tdd-guide first) → react-reviewer |  | Customer approval shows work without an estimate (Medium) |
| SAL-07 | P1 | L10 | salis (skill: tdd-guide first) → react-reviewer |  | Paid invoices expose payment and cancellation (Medium) |

## Wave 6 — 5 tasks

| ID | P | Lane | Assigned agent | Gate | Task |
|---|---|---|---|---|---|
| UNF-023 | P2 | L2 | typescript-reviewer |  | Make shared component test selectors intentional |
| REM-T11 | P1 | L4 | security-reviewer |  | Remediate production dependency advisories |
| REM-T13 | P1 | L5 | salis-gate-keeper |  | Restore Arabic literal and text-prop completeness |
| REM-T14 | P1 | L5 | salis-gate-keeper |  | Restore UX states and remove pending-route placeholders |
| REM-T21 | P1 | L14 | release owner (human) + orchestrator | ✋ | Validate native claims and operational recovery evidence |

## Wave 7 — 7 tasks

| ID | P | Lane | Assigned agent | Gate | Task |
|---|---|---|---|---|---|
| REM-T23 | P2 | L2 | architect → typescript-reviewer |  | Modularize oversized hand-written server modules incrementally |
| BOARD-076 | P1 | L5 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Sidebar |
| BOARD-077 | P1 | L5 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Stepper |
| UNF-021 | P3 | L5 | salis-gate-keeper | ✋ | Obtain Arabic-speaking owner terminology review |
| REM-T18 | P2 | L6 | salis (skill: salis-verify) |  | Verify live-API and unwired-screen classifications |
| UNF-014 | P1 | L14 | release owner (human) + orchestrator | ✋ | Verify operational telemetry and on-call alert delivery |
| UNF-015 | P1 | L14 | release owner (human) + orchestrator | ✋ | Expand backup assurance beyond a local drill |

## Wave 8 — 140 tasks

| ID | P | Lane | Assigned agent | Gate | Task |
|---|---|---|---|---|---|
| API-010 | P1 | L4 | security-reviewer | ✋ | Audit event history |
| BOARD-062 | P2 | L4 | security-reviewer |  | Port and verify SettingsRoles |
| BOARD-039 | P2 | L5 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify States |
| BOARD-065 | P2 | L5 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify SystemStates |
| LIVE-D08 | P2 | L5 | salis-gate-keeper |  | Mixed localization |
| UNF-022 | P1 | L5 | salis-gate-keeper |  | Resolve feature-layout definitions and stale route mappings |
| UNF-024 | P1 | L5 | salis-gate-keeper |  | Repair registry attribution and overstated capability metadata |
| LIVE-D04 | P1 | L6 | salis (skill: salis-verify) |  | Demo records described as real server records |
| API-002 | P1 | L7 | salis + product owner (disposition) | ✋ | Reception arrival queue |
| API-003 | P1 | L7 | salis + product owner (disposition) | ✋ | Job hold tracking |
| API-004 | P1 | L7 | salis + product owner (disposition) | ✋ | Staff-side customer approval context |
| API-043 | P2 | L7 | salis + product owner (disposition) | ✋ | Selected-job workshop navigation |
| API-044 | P2 | L7 | salis + product owner (disposition) | ✋ | Replaced-part registration and job histories |
| BOARD-004 | P1 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify AppointmentsCalendar |
| BOARD-005 | P1 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify CheckIn |
| BOARD-006 | P1 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify JobCards |
| BOARD-007 | P1 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify JobCardDetail |
| BOARD-008 | P1 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Inspection |
| BOARD-009 | P1 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Delivery |
| BOARD-010 | P1 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Estimate |
| BOARD-015 | P1 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify TechMyJobs |
| BOARD-028 | P2 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Approvals |
| BOARD-038 | P2 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify CustomerEstimate |
| BOARD-042 | P1 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify BookAppointment |
| BOARD-043 | P2 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify InspectionTemplates |
| BOARD-044 | P2 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify RepairGuide |
| BOARD-045 | P1 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify QualityCheck |
| BOARD-049 | P1 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify TechBoard |
| BOARD-050 | P2 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify TechnicianProfile |
| BOARD-063 | P2 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify CustomerBooking |
| BOARD-066 | P1 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Arrivals |
| BOARD-067 | P2 | L7 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify CustomerJob |
| LIVE-D07 | P2 | L7 | salis → react-reviewer |  | Inconsistent demo technician workload |
| API-005 | P1 | L8 | salis + product owner (disposition) | ✋ | Customer feedback save |
| API-009 | P1 | L8 | salis + product owner (disposition) | ✋ | Manual call logging and telephony disposition |
| BOARD-001 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify SignIn |
| BOARD-002 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify VerifyCode |
| BOARD-003 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify WorkshopSetup |
| BOARD-011 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Customers |
| BOARD-012 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify CustomerProfile |
| BOARD-013 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Vehicles |
| BOARD-014 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify VehicleProfile |
| BOARD-029 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Reviews |
| BOARD-030 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Campaigns |
| BOARD-037 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify CustomerHome |
| BOARD-048 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify NewCustomer |
| BOARD-056 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify FleetPortal |
| BOARD-057 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify FleetAccount |
| BOARD-058 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Inbox |
| BOARD-059 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify CallScreen |
| BOARD-060 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify NotificationSettings |
| BOARD-074 | P2 | L8 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify FleetPlan |
| LIVE-D09 | P3 | L8 | salis → react-reviewer |  | CRM calendar opens on an old month |
| API-031 | P2 | L9 | salis + product owner (disposition) | ✋ | Supplier messaging |
| API-041 | P2 | L9 | salis + product owner (disposition) | ✋ | Inventory movement ledger |
| BOARD-016 | P2 | L9 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Inventory |
| BOARD-017 | P2 | L9 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify PartsQuotes |
| BOARD-018 | P2 | L9 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify PurchaseOrder |
| BOARD-019 | P2 | L9 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Suppliers |
| BOARD-020 | P2 | L9 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify SupplierBills |
| BOARD-051 | P2 | L9 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify PartsRequest |
| BOARD-069 | P2 | L9 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify PartDetail |
| BOARD-070 | P2 | L9 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify GoodsReceipt |
| LIVE-D10 | P2 | L9 | salis → react-reviewer |  | Supplier performance has no visible supporting records |
| API-001 | P1 | L10 | salis + product owner (disposition) | ✋ | Dashboard live KPIs |
| API-008 | P1 | L10 | salis + product owner (disposition) | ✋ | Bank import and matching |
| API-022 | P2 | L10 | salis + product owner (disposition) | ✋ | Vehicle cost aggregation |
| API-023 | P2 | L10 | salis + product owner (disposition) | ✋ | Insurance reporting |
| API-024 | P2 | L10 | salis + product owner (disposition) | ✋ | Loan reporting |
| API-032 | P2 | L10 | salis + product owner (disposition) | ✋ | Financial statement export |
| API-033 | P2 | L10 | salis + product owner (disposition) | ✋ | Financial report export |
| API-034 | P2 | L10 | salis + product owner (disposition) | ✋ | Executive report export |
| API-035 | P2 | L10 | salis + product owner (disposition) | ✋ | Operational report export |
| API-036 | P2 | L10 | salis + product owner (disposition) | ✋ | BI export |
| API-037 | P2 | L10 | salis + product owner (disposition) | ✋ | Saved custom report definitions |
| API-038 | P2 | L10 | salis + product owner (disposition) | ✋ | Sales period/paid/balance aggregation |
| API-039 | P2 | L10 | salis + product owner (disposition) | ✋ | Tax return aggregation and net/VAT values |
| API-040 | P2 | L10 | salis + product owner (disposition) | ✋ | Workshop trend/QC/bay aggregation |
| API-045 | P2 | L10 | salis + product owner (disposition) | ✋ | Report analytics period aggregation |
| BOARD-021 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Invoices |
| BOARD-022 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify InvoiceDetail |
| BOARD-023 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Receivables |
| BOARD-024 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Expenses |
| BOARD-025 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify BankRecon |
| BOARD-026 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify ReportsHome |
| BOARD-027 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Claims |
| BOARD-040 | P1 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Main |
| BOARD-041 | P1 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Dashboard |
| BOARD-046 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Quotes |
| BOARD-047 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify QuoteNew |
| BOARD-052 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify RecordPayment |
| BOARD-053 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify ProfitLoss |
| BOARD-054 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify ReportExport |
| BOARD-055 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify ClaimDetail |
| BOARD-064 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify CustomerPay |
| BOARD-068 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify RevenueReport |
| BOARD-071 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify DailyClose |
| BOARD-072 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify ClaimSubmit |
| BOARD-073 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify ClaimSettlement |
| BOARD-075 | P2 | L10 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify FleetInvoice |
| LIVE-D01 | P2 | L10 | salis → react-reviewer |  | Job counts formatted as currency |
| LIVE-D02 | P2 | L10 | salis → react-reviewer |  | Active-job totals disagree |
| LIVE-D03 | P2 | L10 | salis → react-reviewer |  | Rejected expense included in approved/pending breakdown |
| LIVE-D11 | P2 | L10 | salis → react-reviewer |  | Receipt and invoice demonstration records disagree |
| API-006 | P1 | L11 | salis + product owner (disposition) | ✋ | Workshop settings |
| API-007 | P1 | L11 | salis + product owner (disposition) | ✋ | Advanced settings |
| API-021 | P2 | L11 | salis + product owner (disposition) | ✋ | HR payroll summary |
| API-025 | P2 | L11 | salis + product owner (disposition) | ✋ | Subscription data |
| API-028 | P2 | L11 | salis + product owner (disposition) | ✋ | Branch creation |
| API-029 | P2 | L11 | salis + product owner (disposition) | ✋ | Staff and team creation |
| API-030 | P2 | L11 | salis + product owner (disposition) | ✋ | Knowledge article creation |
| BOARD-031 | P2 | L11 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify Staff |
| BOARD-032 | P2 | L11 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify ShiftRoster |
| BOARD-033 | P2 | L11 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify LeaveRequests |
| BOARD-034 | P2 | L11 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify SettingsHome |
| BOARD-035 | P2 | L11 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify SettingsTemplates |
| BOARD-036 | P2 | L11 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify SettingsZatca |
| BOARD-061 | P2 | L11 | salis (skill: salis-frontend) → salis-gate-keeper |  | Port and verify PayrollPrep |
| API-011 | P1 | L12 | salis + product owner (disposition) | ✋ | AI assistant |
| API-012 | P1 | L12 | salis + product owner (disposition) | ✋ | Prompt library |
| API-013 | P1 | L12 | salis + product owner (disposition) | ✋ | Model settings |
| API-014 | P1 | L12 | salis + product owner (disposition) | ✋ | Automation rules |
| API-015 | P1 | L12 | salis + product owner (disposition) | ✋ | AI automation |
| API-016 | P1 | L12 | salis + product owner (disposition) | ✋ | Damage assessment |
| API-017 | P1 | L12 | salis + product owner (disposition) | ✋ | Fraud assessment |
| API-018 | P1 | L12 | salis + product owner (disposition) | ✋ | Neural prediction |
| API-019 | P1 | L12 | salis + product owner (disposition) | ✋ | Voice commands |
| API-020 | P1 | L12 | salis + product owner (disposition) | ✋ | Voice interface |
| API-027 | P2 | L12 | salis + product owner (disposition) | ✋ | Integration status and 15-provider catalog |
| API-042 | P2 | L12 | salis + product owner (disposition) | ✋ | AI usage aggregation |
| LIVE-D05 | P1 | L12 | salis → react-reviewer |  | Live-looking diagnostic and agent status conflicts with unavailable integrations |
| LIVE-D06 | P2 | L12 | salis → react-reviewer |  | Expired OEM license shown active |
| UNF-010 | P1 | L12 | salis (investigate) + named owner |  | Establish provider evidence ledger and commercial-registry test coverage |
| UNF-004 | P0 | L13 | legal/compliance owner (human) | ✋ | Identify TAM and reconcile commercial-registry service identities |
| API-026 | P2 | L14 | release owner (human) + orchestrator | ✋ | Backup and restore evidence display |
| QA-002 | P1 | L14 | e2e-runner |  | Exercise enabled forms, tabs and navigation |
| QA-003 | P1 | L14 | e2e-runner |  | Verify durable workshop golden path |
| QA-004 | P1 | L14 | e2e-runner |  | Verify true role and tenant boundaries |
| QA-005 | P1 | L14 | e2e-runner |  | Complete multilingual responsive and output checks |
| REM-T19 | P2 | L14 | doc-updater |  | Regenerate canonical documentation and governance registers |

## Wave 9 — 4 tasks

| ID | P | Lane | Assigned agent | Gate | Task |
|---|---|---|---|---|---|
| REM-T25 | P2 | L0 | orchestrator (you) + repo owner | ✋ | Establish repository ownership and safely remove accidental clutter |
| REM-T22 | P1 | L13 | legal/compliance owner (human) | ✋ | Complete legal, government, payment, and commercial human review |
| REM-T20 | P1 | L14 | e2e-runner |  | Run browser, golden-path, responsive, accessibility, and RTL evidence |
| UNF-027 | P1 | L14 | doc-updater |  | Reconcile legacy sprint, phase, risk and defect ledgers |

## Wave 10 — 8 tasks

| ID | P | Lane | Assigned agent | Gate | Task |
|---|---|---|---|---|---|
| UNF-018 | P1 | L0 | orchestrator (you) + repo owner |  | Triage historical database dump and repository slimming proposal |
| UNF-025 | P1 | L0 | orchestrator (you) + repo owner | ✋ | Reconcile unmerged branches, worktrees and stashes |
| UNF-028 | P1 | L2 | typescript-reviewer |  | Make conditional E2E and Arabic completeness checks meaningful |
| UNF-006 | P0 | L13 | legal/compliance owner (human) | ✋ | Resolve payment/ZATCA and PDPL counsel questions |
| UNF-009 | P1 | L13 | legal/compliance owner (human) | ✋ | Align public privacy, DPA, hosting and font claims |
| REM-T26 | P0 | L14 | release owner (human) + orchestrator | ✋ | Regenerate release gates and make the final certification decision |
| SAL-REGRESSION | P1 | L14 | e2e-runner |  | Execute focused regression lanes and batch closeout |
| UNF-001 | P0 | L14 | release owner (human) + orchestrator | ✋ | Release cutover prerequisites and operating ownership |

---

Total rows: **241**. Human-gated: **73**. Agent-closable: **168**.
