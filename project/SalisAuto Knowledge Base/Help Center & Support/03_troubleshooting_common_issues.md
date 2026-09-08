# Troubleshooting Common Issues

| | |
|---|---|
| **Audience** | All users; administrators triaging staff problems; support agents |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_getting_help.md`, `02_top_20_how_to_articles.md`, `../01_Introduction & Overview/03_key_concepts_and_glossary.md`, `../03_Business & Financial Documentation/02_billing_invoicing_and_payments_for_tenants.md` |

## Summary

This article lists the problems users report most often, grouped by area, in the form symptom → likely cause → fix. Most of them are role gates, plan gates, or an integration that has not been configured yet, and an administrator can clear them in minutes. Work through the matching row before opening a ticket; if the fix does not work, use the ticket checklist in `01_getting_help.md`.

## Access and menus

| Symptom | Likely cause | Fix |
|---|---|---|
| Cannot log in | Typo or trailing space in email, Caps Lock on, or inactive account | Re-check the email; passwords are case-sensitive. Ask your administrator to confirm the account is active and reset the password. |
| "Unauthorized" or session expired | Not signed in, or the session-based login ended | Sign in again. Idle sessions and sign-outs elsewhere end the session. |
| A menu item is missing | Role does not include it, or plan does not unlock it | Analytics = Admin, Manager, Accountant; Team & HR = Admin, Manager; Emerging Technologies = PRO plan code and above; Enterprise & Franchise = ENTERPRISE. Ask an administrator to check role or plan. |
| Newly unlocked menus do not appear after upgrade | Sidebar not refreshed | Refresh the page. |
| Cannot see a report | Report is role-restricted | Revenue, inventory, and summary reports = Admin, Manager, Accountant; technician and customer analytics = Admin, Manager. |

## Invoices and payments

| Symptom | Likely cause | Fix |
|---|---|---|
| Cannot edit an invoice | Editing is only allowed in Draft | Edit before sending. Afterwards use the allowed status transitions. |
| Invalid status change | Workflow allows only certain moves | Draft → Sent or Cancelled; Sent → Paid, Overdue, or Cancelled; Overdue → Paid or Cancelled. Paid and Cancelled are final. |
| Cannot delete an invoice | Restricted to Admin and Manager | Ask an administrator. Deletion removes line items and payments and cannot be undone. |
| Staff cannot take an online payment | No payment gateway enabled or configured | Administrator enables and configures a gateway; otherwise record Cash, Card, Bank Transfer, or Check manually. |
| Customer's Pay Now shows a message instead of paying | Online card payment is still rolling out | Expected for now; the customer contacts the garage and staff record the payment on receipt. |
| Cannot issue a gate pass | Invoice not fully paid, or an active pass already exists | Record the remaining payment first. Issuing is idempotent, so the existing pass is returned. |
| Refund left the books wrong | Payment reversed without a correcting entry | The invoice re-opens with a balance; post a journal entry so the General Ledger reflects the reversal. |

## ZATCA and compliance

| Symptom | Likely cause | Fix |
|---|---|---|
| ZATCA submission returns a stub or development result | Live credentials not configured | Administrator sets `ZATCA_CSID` and `ZATCA_API_URL`. Until then submissions do not reach Fatoorah, though the outcome is recorded. Verify live credentials before real filings. |
| ZATCA validation reports errors | Required fields missing | Check Recent Compliance Issues on the Saudi Compliance Dashboard; add seller name, VAT registration number, timestamp, totals, or VAT amount, then re-validate. |
| VAT summary looks wrong for the month | Wrong period selected, or invoices still Draft | Select the correct year and month; only issued invoices count. VAT returns are due by the end of the month following the tax period. |
| Journal entry will not post | Debits do not equal credits | Correct the amounts so the entry balances. |

## Integrations and AI

| Symptom | Likely cause | Fix |
|---|---|---|
| SMS not sending | SMS gateway not configured | Administrator connects the gateway. Campaigns save and schedule without it but deliver nothing. |
| WhatsApp not sending | WhatsApp Business API not configured or verified | On the WhatsApp Settings tab an administrator enters API Key, Phone Number, Business Account ID, and Verify Token, saves, and runs Test Connection. |
| Email campaign did not go out | Email provider not configured | Administrator connects the provider. Sample campaigns may show until real ones exist. |
| AI chatbot or AI feature errors immediately | AI model integration key not configured | Ask an administrator. No keys are shown in the app. Treat AI output as assistance, not authority. |
| Notifications not arriving | Notifications switch off, or channel integration missing | Turn on Settings → General → Notifications. Toggling a channel does not send until its integration is configured. |

## Reports and data

| Symptom | Likely cause | Fix |
|---|---|---|
| A report shows numbers that look like samples | Some screens display representative figures until wired to live data | Treat Profit Analysis, Customer LTV Analysis, Business Heat Maps, the BI Dashboard, Marketing Hub, and technician Pay, Leave, and Field figures as illustrative. Use Reports and Custom Reports for real numbers. |
| Report export does nothing | Advanced Reports export is not yet released | Use Custom Reports, which has working Export PDF and Export Excel. |
| Bulk import changed the wrong records | Import applied without preview | Keep the original file, coordinate with an administrator, and restore from the latest backup if needed. Always preview before importing. |
| Cannot create a backup | Backup & Export is Admin and Manager only | Ask an administrator. |

## Language and display

| Symptom | Likely cause | Fix |
|---|---|---|
| Language did not fully switch, RTL looks partial | Language still rolling out | Expected; untranslated parts stay in English. Arabic still mirrors the layout. |
| Screen too cramped or too sparse | Appearance settings | Settings → Appearance: Compact Mode, font size Small, Medium, Large, theme Light, Dark, or System. |
| Sidebar too wide or narrow | Resizable sidebar | Drag the handle on the sidebar edge; the width is remembered. |

## Technician and mobile

| Symptom | Likely cause | Fix |
|---|---|---|
| Check In button disabled | Not physically at the garage | GPS verifies location; the message reads "You must be at the garage to check in/out." Check in from the garage. |
| Technician cannot edit their profile | Profile is read-only for technicians | A manager changes level, rate, speciality, or certifications. |
| Assign-technician list is empty or wrong | List scoped to the selected garage | Choose the garage first; the assignable list follows the filter. |
| Work continues but nothing saves offline | No offline mode is documented | Stay connected; do not rely on working without a connection. |

## Customers and vehicles

| Symptom | Likely cause | Fix |
|---|---|---|
| VIN decode fails | VIN not 17 characters (Invalid VIN) or lookup failed (VIN Decode Failed) | Re-check the length; if the lookup fails, enter make, model, and year manually. |
| Customer tracking link stopped working | Links expire after 7 days | Generate a fresh tracking token and share the new link. |
| Duplicate customers | No automatic duplicate detection | Search by name, email, or phone before adding. Customers cannot register their own vehicles; the garage does. |
| Customer cannot sign in to the portal | Credentials issued by the garage are wrong or expired | The garage resets the customer's portal login; there is no customer self-service reset. |

## Escalation rule of thumb

1. Role or plan gate: administrator, same day.
2. Integration not configured: administrator, same day.
3. Behaviour contradicts a how-to article, or data looks lost: platform support with the ticket checklist, priority according to impact.
4. Platform down, cannot authenticate, or database errors for everyone: P1 to platform support immediately.

## Open items

- Confirm which analytics screens have moved from sample data to live data in the current release `[to confirm]`.
- Confirm whether customer-portal self-service password reset is planned `[to confirm]`.
