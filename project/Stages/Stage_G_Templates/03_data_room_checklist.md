# Data Room Checklist

| | |
|---|---|
| **Audience** | Founder, finance lead, operations lead, external counsel preparing for diligence |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_pitch_deck_template.md`, `02_investor_update_template.md`, `../Stage_E_Templates/02_compliance_register_template.md`, `/c/docs/_WRITING/_PROJECT_PLANS/18_investor_fundraising_plan.md` |

## Summary
The data room checklist lists every document an investor or acquirer expects, by folder, with a readiness state, an owner, and redaction rules. It exists so that the preparation phase (M6 to M8 before a seed round) audits a known list instead of assembling one under pressure. The worked example is the SALIS AUTO seed data room per the fundraising plan.

## Purpose and when to use
Audit the room at M6 to M8 before opening a round, keep it current monthly afterwards, and re-audit before Series A and any M&A conversation. Nothing containing credentials, connection strings, or unredacted personal data enters the room.

## Fill-in structure

| Folder | Document | Owner | State (Ready / Draft / Missing / N/A) | Redaction | Last updated |
|---|---|---|---|---|---|

States: Ready means reviewed by the owner and counsel; Draft means exists but not reviewed; Missing means to be produced; N/A means not applicable at this stage.

## SALIS AUTO worked example (seed round)

### 1. Corporate
| Document | Owner | State | Redaction |
|---|---|---|---|
| Certificate of incorporation and commercial registration | Operations | `[to confirm]` | None |
| Bylaws and articles | Legal | `[to confirm]` | None |
| Shareholder agreement template | Legal | `[to confirm]` | None |
| Cap table, current and post-money | Founder, Finance | `[to confirm]` | None |
| ESOP plan and grant register (12% pool, 4-year vest, 1-year cliff) | Finance | `[to confirm]` | Individual grants summarised |
| Board minutes and written consents | Operations | `[to confirm]` | None |

### 2. Financial
| Document | Owner | State | Redaction |
|---|---|---|---|
| P&L, balance sheet, cash statement (monthly) | Finance | `[to confirm]` | None |
| Operating model with base, downside, upside cases | Finance | `[to confirm]` | None |
| Bank statements summary | Finance | `[to confirm]` | Account numbers removed |
| VAT returns and Zakat filings | Finance | `[to confirm]` | None |
| Unit economics summary (CAC, LTV, payback, GRR, NRR) | Finance | `[to confirm]` | None |

### 3. Commercial
| Document | Owner | State | Redaction |
|---|---|---|---|
| Customer pilot and subscription contracts | GTM | `[to confirm]` | Customer personal data redacted |
| Customer list with tier, start date, MRR | GTM | `[to confirm]` | Contact details removed |
| Pipeline snapshot | GTM | `[to confirm]` | None |
| Pricing sheet and SLA terms (99.5% / 99.9% / 99.95% uptime; 5% / 10% / 15% credits) | Product marketing | Ready | None |
| Partner and reseller agreements | GTM | `[to confirm]` | None |

### 4. Product and technology
| Document | Owner | State | Redaction |
|---|---|---|---|
| Product roadmap (now / next / later) | Product | `[to confirm]` | None |
| Architecture overview (React 18, Node/Express, Drizzle, PostgreSQL, Redis; multi-tenant by `garageId`) | Tech Lead | Ready (see PROJECT/2 architecture docs) | No credentials or hostnames |
| Telemetry sample (activation, usage) | Product | `[to confirm]` | Tenant identities anonymised |
| Security stance summary (RBAC 24 roles, audit trails, NCA-ECC alignment) | Tech Lead | `[to confirm]` | No configuration values |
| Release notes v1.0.0 to v14.0.0 | Tech Lead | Ready | None |

### 5. Compliance
| Document | Owner | State | Redaction |
|---|---|---|---|
| ZATCA Phase 2 clearance evidence and certificate letter | Tech Lead, Finance | `[to confirm]` | Certificate serials removed |
| PDPL stance and data-processing summary | Operations | `[to confirm]` | None |
| Compliance register (Stage E) | Operations | Ready (template) | None |
| Insurance certificates (D&O from seed) | Operations | `[to confirm]` | Policy numbers removed |

### 6. People
| Document | Owner | State | Redaction |
|---|---|---|---|
| Org chart and hiring plan (17 by end of Y1, about 35 by end of Y2) | Founder | Ready (Stage K pack) | None |
| Employee contracts and offer letters | HR | `[to confirm]` | Redacted: salaries summarised, IDs removed |
| IP assignment confirmations for all staff and contractors | Legal | `[to confirm]` | None |
| Saudization (Nitaqat) status | Operations | `[to confirm]` | None |

### 7. Brand, press, governance
| Document | Owner | State |
|---|---|---|
| Brand assets and press kit | Marketing | `[to confirm]` |
| Press and media coverage | Marketing | `[to confirm]` |
| Board pack templates and latest pack | Operations | `[to confirm]` |
| Monthly investor updates archive | Founder | `[to confirm]` |

## Preparation timeline (seed)
| Phase | Months | Activities |
|---|---|---|
| Preparation | M6 to M8 | Audit this room; refresh deck against traction; shortlist 15 firms; warm introductions; coffee chats without decks |
| Active | M9 to M12 | Open round; four weeks of pitches in batches; lead identified then party round; two weeks legal close; announcement |
| Post-round | Ongoing | Monthly updates; quarterly board; reverse-pitch the board on ICP, hiring, partnerships |

## Access rules
- Virtual data room with per-investor access and view logs.
- Watermarked PDFs for contracts and financials.
- No environment values, API keys, connection strings, or credentials anywhere; reference secrets by name only (for example `DATABASE_URL`) if a configuration document must be included.
- Personal data of customers and staff is redacted or summarised; PDPL applies to the data room as to any processing.

## Open items
- Set the state of every row after the M6 audit `[to confirm]`.
- Confirm the target investor shortlist against the plan's universe (Saudi VC first, GCC second, strategic third).
