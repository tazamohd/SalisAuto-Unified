# 48 — Office, Facilities & IT Plan

## 1. Principles

1. Office is a place to collaborate, not to clock in.
2. Hybrid by default; in-person for collaboration-intensive work.
3. IT exists to remove friction, not to police people.
4. Security baseline is the same on-site and off-site.
5. Money spent on tools is money saved on time.

## 2. Office strategy

### 2.1 Y1
- Riyadh HQ: small private office or co-working membership
- Capacity: up to 20 desks
- Meeting rooms accessible
- Reception / mail handling
- Prayer space available

### 2.2 Y2
- Riyadh HQ expanded
- Optional Jeddah satellite (sales / CS hub)
- Total seats: 40

### 2.3 Y3
- Riyadh HQ becomes permanent lease
- Dubai presence (UAE entry)
- Bahrain co-working presence
- Total seats: 80 across locations

## 3. Hybrid policy

- 3 days in office (Sun-Tue-Wed default) for collaborative roles
- Fully remote allowed for individual-contributor engineering and content after probation, with quarterly on-site weeks
- Cross-team weeks: one full week per quarter, all on-site

## 4. Equipment standards

- Laptop: MacBook Pro 14" or equivalent Windows laptop for engineers; MacBook Air or equivalent for non-eng
- Monitor: 1 27" 4K at office; remote allowance for home setup
- Keyboard / mouse: standard issue; ergonomic alternatives available
- Headset: noise-cancelling for support / sales
- Spare-pool: 10% of headcount; rapid replacement
- BYOD allowed for phones only (MDM enforced)

## 5. Internal SaaS stack

- Identity: Microsoft 365 or Google Workspace + SSO
- MDM: Intune (Windows) + Jamf or Kandji (Mac)
- Comms: Slack
- Docs: Notion or Confluence
- ATS: Greenhouse / Lever / Workable
- CRM: HubSpot / Salesforce / Pipedrive (decision per stage)
- Support: Intercom / HubSpot Service
- Billing: Stripe Billing / Chargebee
- Finance: Zoho Books / Odoo / SAP (per stage)
- Code: GitHub
- CI / CD: GitHub Actions
- Monitoring: Grafana stack
- Analytics: PostHog
- Design: Figma
- Knowledge: same as Docs
- Storage: Google Drive / OneDrive within tenant

Annual review for renewals; vendor security baseline checked.

## 6. Network and security at office

- Guest Wi-Fi separated from internal
- VPN-by-default for sensitive systems
- Endpoint protection mandatory
- Office camera + door access logs retained per policy
- Visitors signed in and escorted

## 7. Bring-your-own-device

- Phones only (no work files on personal laptops)
- MDM-enrolled
- Selective wipe possible
- Stipend offered for high-data roles

## 8. Provisioning and offboarding

- Day-0: laptop ordered, accounts pre-staged, welcome kit prepared
- Day-1: laptop handover, SSO login, MDM enrolled, equipment trained
- Offboarding: revoke access within 1 hour; equipment returned within 7 days

## 9. Internal AI tooling

- Approved enterprise endpoints for LLMs (no customer PII)
- Logs retained for audit
- Annual training on policy

## 10. Cost discipline

- SaaS sprawl audited quarterly
- Sunset duplicate tools
- License utilisation tracked; reclaim seats from inactive users
- Annual benchmarking

## 11. Sustainability

- Energy-efficient equipment
- Default power settings strict
- Paper-light policies (digital signatures, e-receipts)
- Recycling programs supported

## 12. Office incidents

- First-aid trained staff (>= 1 per location)
- Fire safety drills annually
- Emergency contacts posted
- Incident report log

## 13. Hospitality

- Coffee + snacks
- Lunch budget on-site days
- Quarterly team meals
- Cultural observances (Ramadan iftar, Eid)

## 14. KPIs

| KPI | Target |
|---|---|
| Laptop-to-staff ready time | < 2 business days |
| SaaS license utilisation | > 75% per tool |
| Endpoint MDM coverage | 100% |
| MFA coverage | 100% |
| Office Sev-1 incidents (security, fire) | 0 |
| Office utilization (avg seat occupancy on in-person days) | > 70% |
| SaaS-tool consolidation (count reduction YoY) | -10% per year while headcount grows |
