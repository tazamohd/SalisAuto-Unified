# 35 — Multi-Branch & Enterprise Onboarding Playbook

## 1. Why a separate playbook

A 15-bay independent garage and a 4-branch chain or a 60-vehicle corporate fleet are different motions. The chain has a head office, a finance manager, sometimes IT — and politics. The fleet has procurement, SLAs, and security questionnaires. This playbook covers both.

## 2. Goals

- Activate every branch within 90 days
- Avoid the "rollout slip" pattern that kills chain SaaS deployments
- Establish a board / steering committee at the customer that owns the rollout
- Hit retention and expansion targets at 6 / 12 months

## 3. Phases

```
Phase 0  Discovery & contracting          Week 0
Phase 1  Pilot branch                     Weeks 1–3
Phase 2  Wave rollout                     Weeks 4–10
Phase 3  Stabilization                    Weeks 11–13
Phase 4  Optimization & business review   Months 4–6
Phase 5  Steady-state quarterly cadence   Month 7+
```

## 4. Phase 0 — Discovery & contracting

- Stakeholder map: executive sponsor, project owner, branch managers, accountant, IT
- Current-state audit: existing tools, data quality, peculiar workflows
- Goals: written success criteria signed by the executive sponsor
- Rollout plan: which branch first (pilot), wave sequence, dates
- Steering committee charter: members, cadence, escalation path
- Contract: master agreement + per-branch order forms (if billed by branch)

## 5. Phase 1 — Pilot branch

- Select the branch with strong management + medium complexity (not the easiest, not the hardest)
- Tenant + branch provisioned
- Branding, users, roles configured
- Data migrated (customers, vehicles, parts) — see §10
- Training delivered in Arabic, on-site
- Two-week shadow period with daily on-site CS presence
- Go-live readiness checklist signed off

## 6. Phase 2 — Wave rollout

- Wave size: 1–2 branches per week depending on size
- Branch playbook executed per wave:
  - 2 days: data prep
  - 1 day: configuration
  - 1 day: training (morning) + go-live (afternoon)
  - 2 days: shadow CS support
- Each branch has a local champion identified pre-rollout
- Steering committee reviews wave results weekly

## 7. Phase 3 — Stabilization

- All branches live
- Daily health monitoring per branch (tickets, usage, exception cases)
- Weekly check-ins with project owner
- Issue burn-down list
- Quick wins celebrated to the executive sponsor

## 8. Phase 4 — Optimization & business review

- Quarterly business review (QBR) prepared
- Branch-level KPIs reviewed
- Expansion conversations: additional modules, additional branches
- Pricing alignment (annual prepay, multi-branch discount)
- Renewal positioning starts

## 9. Phase 5 — Steady-state

- Monthly CSM check-in with project owner
- Quarterly QBR with executive sponsor
- Annual strategic review
- Renewal motion per plan 14 + plan 20

## 10. Data migration

- Mandatory: customers, vehicles, parts master, suppliers
- Optional: historical job cards, historical invoices (read-only)
- ZATCA: future invoices only via SLIS-GMS; historical archives remain at source

Tools:
- CSV / Excel import templates
- Connector to Zoho Books / Excel exports
- Custom ETL where needed

## 11. Integration topics

- SSO (SAML / OIDC) for chain head office
- Active Directory groups -> SLIS-GMS roles
- Accounting export to head-office system (Odoo / Zoho / SAP)
- File-storage integration (if customer requires)
- Custom reporting requirements

## 12. Change management

- Internal champion at each branch
- "Day in the life" demos for each role
- WhatsApp / Slack channel for daily Q&A during rollout
- Visible owner / executive sponsor support is non-negotiable
- Branch leaderboard for activation milestones

## 13. Enterprise (fleet / corporate) variant

- Stricter procurement
- Security questionnaire response (we maintain a pre-filled answer library)
- Tender or RFP response (per plan 36)
- Insurance integration coordination
- Service-level agreement specifics
- Custom pricing structures (per-vehicle, per-job, per-period)

## 14. Governance during rollout

- Steering committee
- Risk register (rollout-specific)
- Issue log
- Status reports (weekly to project owner, monthly to executive sponsor)
- Change requests handled via the steering committee

## 15. Failure-mode playbook

- Branch manager resists -> escalate to project owner + executive sponsor
- Branch IT delays -> on-site presence + concrete date commitments
- Data migration breaks -> rollback path; clean-room re-import
- Politics between branches -> steering committee mediation
- Sponsor turnover -> immediate re-engagement of replacement

## 16. KPIs

| KPI | Target |
|---|---|
| Pilot branch activation time | < 21 days |
| All-branch activation time (4 branches) | < 90 days |
| QBR delivery on time | 100% |
| NRR for multi-branch | >= 105% Y1 |
| Logo retention (chain / enterprise) | >= 95% Y1 |
| Time from go-live to first ZATCA-cleared invoice | < 5 days |
| Steering committee continuity (sponsor retention) | >= 90% Y1 |
| Reference-customer agreement | >= 50% of chains willing to publish |
