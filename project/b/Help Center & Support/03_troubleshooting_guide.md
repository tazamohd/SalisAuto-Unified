# Troubleshooting Guide

| | |
|---|---|
| **Audience** | Support agents (Tier 1 and 2), garage administrators, on-call engineers for escalation context |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_help_center_structure.md](./01_help_center_structure.md), [02_top_help_articles.md](./02_top_help_articles.md), `../10_Customer Experience & Support/02_support_operations.md`, `../08_Deployment & Maintenance/02_maintenance_schedule_and_runbooks.md` |

## Summary

This guide lists the symptoms SALIS AUTO users report most, the likely cause, the fix, and when to escalate. It restates the knowledge-base troubleshooting table and adds an escalation column mapped to the support tiers. All amounts are SAR and VAT is 15%. Where a fix requires configuration, the guide names the setting, never the value.

## How to use this guide

1. Match the symptom in the table.
2. Apply the fix at the lowest tier that can do it.
3. If the fix requires a role you do not have, hand to the named tier with the ticket tagged.
4. Escalate a Sev-1 immediately; do not work through the table first.

## Access and navigation

| Symptom | Likely cause | Fix | Escalate to |
|---|---|---|---|
| Cannot log in | Wrong email or password, Caps Lock, inactive account | Re-check email; confirm Caps Lock; admin confirms the account is active and resets the password | Tier 1 |
| "Unauthorized" or session expired | Not signed in or session ended | Sign in again; sessions are server-side and end after inactivity or sign-out elsewhere | Tier 1 |
| Menu item missing | Role does not include it, or plan does not unlock it | Admin checks role; Subscription page to change plan (ADMIN, MANAGER only) | Tier 1 |
| Newly unlocked menus do not appear after upgrade | Sidebar not refreshed | Refresh the page | Tier 1 |
| Language did not fully switch; RTL looks partial | Translation still rolling out for some strings | Expected; untranslated fragments remain English while layout mirrors | Tier 1; log the screen |
| Cannot see a report | Report is role-restricted | Revenue, inventory, summary are ADMIN, MANAGER, ACCOUNTANT; technician and customer analytics are ADMIN, MANAGER | Tier 1 |

## Invoicing, VAT, and ZATCA

| Symptom | Likely cause | Fix | Escalate to |
|---|---|---|---|
| Cannot edit an invoice | Editing allowed only in Draft | Edit before sending; afterwards use allowed status transitions | Tier 1 |
| Invalid invoice status change | Workflow only allows certain transitions | Draft to Sent or Cancelled; Sent to Paid, Overdue, or Cancelled; Overdue to Paid or Cancelled; Paid and Cancelled are final | Tier 1 |
| Cannot delete an invoice | Restricted to ADMIN and MANAGER | Ask an admin; deletion removes line items and payments and cannot be undone | Tier 1 |
| ZATCA submission returns a stub or development result | Live credentials not configured | Admin sets `ZATCA_CSID` and `ZATCA_API_URL`; verify before real filings | Tier 2 |
| ZATCA validation reports errors | Invoice missing required fields | Check Recent Compliance Issues on the Saudi Compliance Dashboard; add seller name, VAT registration number, timestamp, totals, or VAT amount; re-validate | Tier 2 |
| ZATCA clearance rejected after validation passed | Schema or signature issue | Tier 3 with the invoice id and response; replacement invoice within 1 hour | Tier 3 |
| Many invoices stuck in queue | Fatoora outage; retry with backoff | Watch backlog; alert if over 1 hour; B2C reporting window is 24 hours | Tier 3, on-call |
| Certificate expired; cannot issue invoices | CSID expired or revoked | Renewal flow (macro M03); alerts fire at 30, 7, and 1 days | Tier 2 |
| VAT total looks wrong | Line marked zero-rated or exempt, or VAT-inclusive pricing | Check line tax settings; SAR 300 net gives SAR 45 VAT and SAR 345 total | Tier 1 |

## Payments

| Symptom | Likely cause | Fix | Escalate to |
|---|---|---|---|
| Staff cannot take payment online | No payment gateway enabled | Admin enables and configures a gateway; otherwise record manually (Cash, Card, Bank Transfer, Check) | Tier 1 |
| Customer "Pay Now" shows a message instead of paying | Online card payment still rolling out | Expected; customer contacts the garage; record payment manually | Tier 1 |
| Mada payment failed | Card, network, or gateway issue | Use macro M06; retry or take another method; check gateway status | Tier 2 |
| Payment recorded but invoice still open | Partial payment or reversed payment | Check payment list; a refund re-opens the invoice; post the correcting journal entry | Tier 2 |

## Job cards, appointments, and technicians

| Symptom | Likely cause | Fix | Escalate to |
|---|---|---|---|
| Assign-technician list is empty or wrong | List scoped to the selected garage | Choose the garage first | Tier 1 |
| Technician cannot check in (GPS) | Not at the garage or out of range | Check in from the garage location; button is disabled when out of range | Tier 1 |
| Technician cannot edit profile | Profile read-only for technicians | Manager changes level, rate, speciality, certifications | Tier 1 |
| VIN decode fails | VIN not 17 characters, or external lookup failed | Re-check length; enter make, model, year manually | Tier 1 |
| Customer tracking link stopped working | Links expire after 7 days | Issue a fresh link from the job card | Tier 1 |
| Real-time status not updating on dashboard | WebSocket disconnected (mobile reconnection known issue) | Refresh; if persistent across users, escalate | Tier 3 |

## Notifications and integrations

| Symptom | Likely cause | Fix | Escalate to |
|---|---|---|---|
| SMS not sending | SMS gateway not configured | Admin configures the gateway; campaigns save but do not deliver until connected | Tier 1 |
| WhatsApp not sending | WhatsApp Business API not configured or verified | Admin completes the WhatsApp settings tab and runs Test Connection | Tier 1 |
| Email campaign did not go out | Email provider not configured | Admin connects the provider; sample campaigns may show until real ones exist | Tier 1 |
| Notifications not arriving | Notifications switch off, or channel integration missing | Settings, General, Notifications on; confirm the provider is connected | Tier 1 |
| AI chatbot or AI feature errors immediately | AI integration key not configured | Admin configures the AI integration; the app never displays keys | Tier 1 |

## Reports and data

| Symptom | Likely cause | Fix | Escalate to |
|---|---|---|---|
| Report shows numbers that look like samples | Screen shows representative figures until wired to live data | Treat Profit Analysis, Customer LTV, Business Heat Maps, BI Dashboard as illustrative; use Reports and Advanced Reports for real numbers | Tier 1; log for product |
| Report export does nothing | Advanced Reports export not yet available | Use Custom Reports (PDF and Excel export) | Tier 1 |
| PDF export very slow on a large table | Known performance issue | Narrow the period or filters; escalate with row count | Tier 3 |
| Backup or export fails | Role guard or storage issue | ADMIN role required; if it still fails, escalate with the request id | Tier 3 |

## Platform-level checks (Platform Admin)

The Help and Support area for platform administrators shows subsystem health for the API server, database, WebSocket, file storage, email, SMS, AI services, and the ZATCA e-invoice API. If a subsystem is red, follow the maintenance runbooks rather than the tables above.

## Escalation checklist

1. Tenant id, user role, screen, exact time.
2. The `x-request-id` from the failing response when available.
3. Steps to reproduce and a redacted screenshot.
4. Severity set honestly: Sev-1 pages the on-call engineer.

## Open items

- Confirm whether online card payment in the customer portal is now live.
- Confirm which sample-data screens have been wired to live data since the FAQ was written.
- Confirm the mobile WebSocket reconnection fix status.
