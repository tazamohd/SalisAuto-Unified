# 11 — Risk Management Plan

## 1. Risk framework

Risks are scored on a 5×5 matrix (Likelihood × Impact). Anything Red (>= 16) or Amber (8–15) gets an owner, a mitigation plan, and a quarterly review. Greens are tracked but not actively worked.

## 2. Risk register (rolling)

### 2.1 Strategic risks

| ID | Risk | L | I | Score | Owner | Mitigation |
|---|---|---|---|---|---|---|
| S1 | Larger international competitor enters KSA with localized pricing | 3 | 5 | 15 (A) | Founder | Sustain ZATCA / Arabic / pricing moat; build referral network |
| S2 | Saudi government mandates a different invoicing standard than ZATCA | 1 | 5 | 5 (G) | Tech Lead | Monitor regulator quarterly; modular signer |
| S3 | OEM-backed software offered free to franchise garages | 2 | 4 | 8 (A) | Founder | Target independent (non-franchise) segment first; partnerships with multi-brand independents |
| S4 | Vision-2030 SME programmes shift demand to specific approved vendors | 2 | 3 | 6 (G) | Founder | Apply for approved-vendor status; track programme calendars |
| S5 | Founder key-person risk | 2 | 5 | 10 (A) | Founder | Document delegation, hire VPs, board observers |

### 2.2 Product risks

| ID | Risk | L | I | Score | Owner | Mitigation |
|---|---|---|---|---|---|---|
| P1 | MVP misses critical workflow (parts kits, multi-bay) | 3 | 4 | 12 (A) | Product | Design-partner-led validation; rigorous demo discovery |
| P2 | Arabic UX is technically right but culturally off | 3 | 3 | 9 (A) | Product | Native reviewer for every release; field testing |
| P3 | Customer portal goes unused | 4 | 2 | 8 (A) | Product | Set kill criterion at M9; measure activation |
| P4 | Performance issues at multi-branch scale | 2 | 4 | 8 (A) | Tech Lead | Load testing in pre-GA; multi-tenant pressure tests |
| P5 | Telemetry / analytics gaps blind decisions | 3 | 3 | 9 (A) | Data Lead | Tracking plan from day 0 (already in place) |

### 2.3 Technical / security risks

| ID | Risk | L | I | Score | Owner | Mitigation |
|---|---|---|---|---|---|---|
| T1 | ZATCA signer key compromise | 1 | 5 | 5 (G) | Tech Lead | HSM-equivalent KMS, key rotation, alerting |
| T2 | RLS misconfiguration leaks cross-tenant data | 2 | 5 | 10 (A) | Tech Lead | Automated multi-tenant test suite, pre-prod audit |
| T3 | Cloud region outage | 2 | 4 | 8 (A) | DevOps | Multi-AZ in region; DR drill quarterly |
| T4 | PDPL violation (data outside Kingdom) | 2 | 5 | 10 (A) | Tech Lead + Legal | Data-residency policy; vendor PDPL audits |
| T5 | Penetration-test finding: high severity in billing | 3 | 4 | 12 (A) | Tech Lead | Annual pen-test; remediation SLA |
| T6 | Backup not actually restorable | 2 | 5 | 10 (A) | DevOps | Quarterly restore drill |

### 2.4 Financial risks

| ID | Risk | L | I | Score | Owner | Mitigation |
|---|---|---|---|---|---|---|
| F1 | Seed funding delays | 3 | 5 | 15 (A) | Founder | Start fundraising at M6; bridge from F&F |
| F2 | CAC blows past plan | 3 | 4 | 12 (A) | Sales + Marketing | Weekly tracking; freeze marketing spend if CAC > LTV/4 |
| F3 | Cloud cost inflation > 20% YoY | 3 | 3 | 9 (A) | DevOps | Reserved instances; multi-vendor benchmarking |
| F4 | FX volatility on USD vendors | 3 | 2 | 6 (G) | Finance | Annual prepay for major USD vendors |
| F5 | Late payment by chain customer | 3 | 3 | 9 (A) | Finance | Annual prepay incentive; credit checks |
| F6 | ZATCA penalty due to a defect | 1 | 5 | 5 (G) | Tech Lead | Compliance review every release; insurance |

### 2.5 Operational risks

| ID | Risk | L | I | Score | Owner | Mitigation |
|---|---|---|---|---|---|---|
| O1 | Customer onboarding slip causes pilot churn | 3 | 4 | 12 (A) | CS | Capacity planning; standard playbook |
| O2 | Support overwhelmed at GA | 3 | 4 | 12 (A) | CS | Hire ahead of GA; macros + self-serve |
| O3 | Payment partner outage | 2 | 4 | 8 (A) | Tech Lead | Dual-provider strategy |
| O4 | SMS / WhatsApp partner outage | 2 | 3 | 6 (G) | Tech Lead | Dual-provider strategy |
| O5 | Sales hire churn in first 6 months | 3 | 3 | 9 (A) | Founder | Strong screening; clear comp plan |
| O6 | Vendor PDPL non-compliance | 2 | 4 | 8 (A) | Ops | Annual vendor audit |

### 2.6 People risks

| ID | Risk | L | I | Score | Owner | Mitigation |
|---|---|---|---|---|---|---|
| H1 | Key engineer leaves before GA | 3 | 4 | 12 (A) | Founder | Pair programming; documentation; retention bonus |
| H2 | Hiring lag delays roadmap | 3 | 4 | 12 (A) | Founder | Pipeline 2 candidates per role at all times |
| H3 | Saudization tier falls below required | 2 | 4 | 8 (A) | Ops | Track monthly; pipeline Saudi candidates intentionally |
| H4 | Burnout from compressed launch timeline | 3 | 3 | 9 (A) | Founder | Sprint-level capacity discipline; mandatory leave |

### 2.7 Legal risks

| ID | Risk | L | I | Score | Owner | Mitigation |
|---|---|---|---|---|---|---|
| L1 | Customer data subject request mishandled | 2 | 4 | 8 (A) | Legal + Tech | Documented PDPL processes |
| L2 | IP dispute (logo, trademark) | 2 | 3 | 6 (G) | Legal | Trademark registration in KSA + GCC |
| L3 | Labour-law claim | 2 | 3 | 6 (G) | Ops + Legal | Saudi-licensed labour counsel; clean contracts |
| L4 | Failed acquisition / partnership disputes | 1 | 3 | 3 (G) | Founder | Use vetted templates; outside counsel for material deals |

## 3. Top-5 risks summary

1. **F1 — seed funding delays** — actively de-risk via early fundraising and F&F bridge.
2. **S1 — international competitor with localized pricing** — defend with ZATCA, Arabic, owner pricing.
3. **P1 — MVP misses critical workflow** — design-partner discipline.
4. **T5 — penetration-test high-severity finding in billing** — automate scanning + pre-launch pen-test.
5. **H1 — key engineer leaves before GA** — pairing + documentation + retention.

## 4. Risk-owner responsibilities

- Maintain mitigation status (Open / In-Progress / Mitigated / Accepted).
- Report quarterly at the strategy review.
- Update the register when a risk materializes or a new one emerges.

## 5. Insurance

- General liability
- Professional indemnity / errors & omissions
- Cyber-liability (includes regulatory penalty cover where insurable)
- Directors & officers (once a board exists)

## 6. Incident response (summary; full runbook elsewhere)

- Sev-1 (data leak, payment failure, ZATCA outage) — Founder + Tech Lead notified within 15 min; Saudi cyber agency notification per regulation.
- Sev-2 (degraded core flow) — Tech Lead notified, status page updated within 30 min.
- Sev-3 (non-blocking) — fix in next sprint.
- Postmortems published within 5 business days for any Sev-1 / Sev-2.

## 7. Quarterly risk review

The register is reviewed every quarter. Risks downgraded to Green are archived; new risks are added. A simple narrative summary is written for the leadership team noting what got worse, what got better, and what to watch.
