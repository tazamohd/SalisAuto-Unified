# FAQ and Troubleshooting Digest

| | |
|---|---|
| **Audience** | Support agents (Tier 1), CSMs, customer admins; seed content for the Knowledge Base |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_help_center_design.md](01_help_center_design.md), [02_support_process_and_escalation.md](02_support_process_and_escalation.md), [../14_Knowledge_Base_and_Documentation/03_kb_article_templates.md](../14_Knowledge_Base_and_Documentation/03_kb_article_templates.md) |

## Summary

A condensed digest of the most common questions and failure symptoms across SALIS AUTO, drawn from the engineering FAQ and troubleshooting set. It exists so Tier 1 can resolve the majority of tickets without escalation and so KB authors have a vetted starting point. Every answer names the role that can act and states when a missing integration is the likely cause.

## FAQ by topic

### Account and access

| Question | Answer |
|---|---|
| Which role should a new staff member get? | ADMIN for the owner or top administrator; MANAGER for service or shop managers; ADVISOR for front desk; TECHNICIAN for mechanics (simplified dashboard); ACCOUNTANT for finance staff. PLATFORM_ADMIN is reserved for SALIS AUTO staff. |
| Why is a menu item missing? | The role does not include it, or the plan does not unlock it. Analytics needs ADMIN, MANAGER, or ACCOUNTANT; Team and HR needs ADMIN or MANAGER; Enterprise and Franchise needs the Enterprise plan. |
| Can a technician edit their own profile? | No. Profiles are read-only for technicians; a manager changes level, rate, speciality, and certifications. |
| Can one person hold different roles in different branches? | Yes. Roles attach per branch with one primary role per user-branch pair; permission overrides can grant or deny individually with optional expiry and are audit-tracked. |

### Plans and billing

| Question | Answer |
|---|---|
| Newly unlocked menus do not appear after upgrade | Refresh the page after the plan change. |
| What uptime and credits apply? | Basic 99.5% (5% credit), Standard 99.9% (10%), Premium 99.95% (15%). |
| How do I cancel and keep my data? | Cancellation confirmation includes a data export (macro M20); invoices remain archived for five years. |

### Language and RTL

| Question | Answer |
|---|---|
| Language did not fully switch | Untranslated fragments stay in English while a language is rolling out; Arabic still mirrors the layout to RTL. |
| Which languages are available? | Seven: English, Arabic (RTL primary), French, Spanish, German, Chinese, Hindi. |

### Customers and vehicles

| Question | Answer |
|---|---|
| VIN decode fails | VIN must be 17 characters ("Invalid VIN"). If the external lookup fails ("VIN Decode Failed"), enter make, model, and year manually. |
| Customer tracking link stopped working | Tracking links expire after 7 days; issue a fresh one from the job card. |

### Invoicing, VAT, and ZATCA

| Question | Answer |
|---|---|
| Cannot edit an invoice | Editing is allowed only in Draft. Afterwards use the allowed transitions: Draft → Sent or Cancelled; Sent → Paid, Overdue, or Cancelled; Overdue → Paid or Cancelled; Paid and Cancelled are final. |
| Cannot delete an invoice | Delete is restricted to ADMIN and MANAGER and also removes line items and payments; it cannot be undone. |
| ZATCA submission returns a stub or development result | Live credentials are not configured. An admin sets `ZATCA_CSID` and `ZATCA_API_URL`; until then submissions do not reach live Fatoora, though the outcome is recorded. |
| ZATCA validation reports errors | The invoice is missing required fields. Check Recent Compliance Issues on the Saudi Compliance Dashboard; add seller name, 15-digit VAT number, timestamp, totals, or VAT amount and re-validate. |
| What VAT rate is applied? | 15% on labour, parts, inspection fees, and taxable services; exports and international transport are zero-rated in VAT Settings. |

### Payments

| Question | Answer |
|---|---|
| Staff cannot take an online payment | No gateway is enabled. An admin enables and configures one; otherwise record the payment manually (cash, card, bank transfer, cheque). |
| Customer "Pay Now" shows a message instead of paying | Online card payment for the portal is still rolling out; the customer contacts the garage and staff record the payment once received. |

### Notifications and integrations

| Question | Answer |
|---|---|
| SMS not sending | SMS gateway not configured; campaigns save and schedule but deliver nothing until connected. |
| WhatsApp not sending | WhatsApp Business API not configured or verified. Admin fills API key, phone number, business account ID, and verify token in WhatsApp Settings, saves, and runs Test Connection. |
| Email campaign did not go out | Email provider not connected; the campaign list may show samples until real ones exist. |
| AI chatbot errors immediately | AI integration key not configured; the app never displays keys. |
| Notifications not arriving | Turn on Settings → General → Notifications and confirm the channel's provider is connected; toggling a channel does not send until its integration exists. |

### Mobile and technician

| Question | Answer |
|---|---|
| Technician cannot check in | GPS check-in requires being at the garage; the button is disabled with "You must be at the garage to check in/out" when out of range. |
| Assign-technician list is empty | The list is scoped to the selected garage; choose the garage first. |

### Reports

| Question | Answer |
|---|---|
| Report numbers look like samples | Profit Analysis, Customer LTV Analysis, Business Heat Maps, and the BI Dashboard show representative figures until wired; use Reports and Advanced Reports for live numbers. |
| Report export does nothing | Advanced Reports export is "coming soon"; Custom Reports has working PDF and Excel export. |
| Cannot see a report | Revenue, inventory, and summary need ADMIN, MANAGER, or ACCOUNTANT; technician and customer analytics need ADMIN or MANAGER. |

## Troubleshooting table (top symptoms)

| Symptom | Likely cause | Fix | Who |
|---|---|---|---|
| Can't log in | Typo, Caps Lock, inactive account | Re-check email; confirm Caps Lock off; admin confirms account active and resets password | User, Admin |
| "Unauthorized" / session expired | Session ended | Sign in again; authenticated pages require a valid session | User |
| Invalid invoice status change | Disallowed transition | Follow the status workflow above | Advisor, Accountant |
| Payment recorded twice | Manual entry after gateway retry | Void the duplicate; reconcile in Accounting | Accountant |
| Portal shows old vehicle data | Cache on customer device | Refresh; confirm vehicle record updated in Customers | Advisor |
| Scheduled report not delivered | Schedule inactive or nextRun in future; email provider missing | Check report schedule status and provider connection | Admin |

## Triage decision tree

1. Is it a configuration gap (missing integration key, role, plan)? → Tier 1 resolves with the answer above.
2. Is it a documented status or workflow rule? → Tier 1 explains and links the how-to.
3. Does a tenant lose the ability to operate (login, billing, ZATCA)? → Sev-1, escalate immediately.
4. Is a workflow broken with a workaround? → Sev-2, Tier 2 owns, engineering informed.
5. Anything else → Sev-3 or Sev-4, ticket tagged and queued.

## Open items

- Confirm current rollout status of customer-portal online card payment `[to confirm]`.
- Confirm which of the four illustrative analytics screens have since been wired to live data `[to confirm]`.
