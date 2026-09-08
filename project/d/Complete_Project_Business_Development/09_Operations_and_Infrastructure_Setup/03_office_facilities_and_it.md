# Office, Facilities and IT

| | |
|---|---|
| **Audience** | Operations, IT, people operations, finance |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_operations_plan.md](01_operations_plan.md), [../10_Staffing_and_Team_Building/01_hr_and_team_plan.md](../10_Staffing_and_Team_Building/01_hr_and_team_plan.md), [../05_Legal_and_Regulatory_Setup/03_compliance_calendar.md](../05_Legal_and_Regulatory_Setup/03_compliance_calendar.md), <../../Lettered_Project_Structure/I Operations and Infrastructure/> |

## Summary

This document restates the office, facilities and internal IT plan: where the company works, the hybrid policy, equipment standards, the internal SaaS stack, office network and physical security, bring-your-own-device rules, provisioning and offboarding, internal AI tooling and cost discipline. It applies the same security baseline on site and off site.

## Principles

1. The office is a place to collaborate, not to clock in.
2. Hybrid by default; in person for collaboration-intensive work.
3. IT exists to remove friction, not to police people.
4. The security baseline is the same on site and off site.
5. Money spent on tools is money saved on time.

## Office strategy

| Stage | Locations | Seats |
|---|---|---|
| Year 1 | Riyadh HQ: small private office or co-working membership, meeting rooms, reception and mail handling, prayer space | Up to 20 desks |
| Year 2 | Riyadh HQ expanded; optional Jeddah satellite as a sales and customer-success hub | 40 |
| Year 3 | Riyadh HQ on a permanent lease; Dubai presence for UAE entry; Bahrain co-working presence | 80 across locations |

The founder record places the company at 70 staff in 2026 with Riyadh HQ office costs of roughly $10K a month.

## Hybrid policy

- Three days in the office (Sunday, Tuesday, Wednesday by default) for collaborative roles.
- Fully remote allowed for individual-contributor engineering and content after probation, with quarterly on-site weeks.
- One full cross-team week on site every quarter.

## Equipment standards

| Item | Standard |
|---|---|
| Laptop | 14-inch professional laptop for engineers; lighter model for non-engineering roles |
| Monitor | One 27-inch 4K at the office; remote allowance for a home setup |
| Peripherals | Standard keyboard and mouse; ergonomic alternatives available; noise-cancelling headsets for support and sales |
| Spare pool | 10% of headcount for rapid replacement |
| Phones | Bring your own, MDM-enforced; stipend for high-data roles |

## Internal SaaS stack

| Function | Tool (decision per stage where options are listed) |
|---|---|
| Identity and SSO | Microsoft 365 or Google Workspace |
| Device management | Intune for Windows; Jamf or Kandji for Mac |
| Communication | Slack |
| Documents and knowledge | Notion or Confluence |
| Applicant tracking | Greenhouse, Lever or Workable |
| CRM | HubSpot, Salesforce or Pipedrive |
| Support | Intercom or HubSpot Service |
| Billing | Stripe Billing or Chargebee |
| Finance | Zoho Books, Odoo or SAP by stage |
| Code and CI/CD | GitHub and GitHub Actions |
| Monitoring | Grafana stack |
| Product analytics | PostHog (self-hosted, in-Kingdom) |
| Design | Figma |
| Storage | Google Drive or OneDrive within the company tenant |

Renewals are reviewed annually and each vendor is checked against the security baseline.

## Office network and physical security

Guest Wi-Fi separated from internal; VPN by default for sensitive systems; endpoint protection mandatory; camera and door-access logs retained per policy; visitors signed in and escorted. The physical office access policy is one of the controls protecting trade secrets.

## Bring your own device

Phones only; no work files on personal laptops; MDM enrolment with selective wipe; a stipend for high-data roles.

## Provisioning and offboarding

| Moment | Actions |
|---|---|
| Day 0 | Laptop ordered, accounts pre-staged, welcome kit prepared |
| Day 1 | Laptop handover, SSO login, MDM enrolment, equipment training |
| Offboarding | Access revoked within one hour; equipment returned within seven days; exit interview |

## Internal AI tooling

Approved enterprise LLM endpoints only, with no customer personal data; logs retained for audit; annual policy training. This mirrors the product-side rule that no PII enters AI queries and the PDPL training refresh on the compliance calendar.

## Cost discipline

SaaS sprawl audited quarterly; duplicate tools sunset; licence utilisation tracked and seats reclaimed from inactive users; annual benchmarking. Software tools ran at roughly $12K a month in the 2026 burn profile.

## Open items

- Confirm the identity provider, device-management tool and document platform actually adopted `[to confirm]`.
- Confirm whether the Jeddah satellite and the Dubai presence have been opened.
