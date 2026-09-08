# System Settings Reference

| | |
|---|---|
| **Audience** | Garage ADMIN and MANAGER users; support staff answering settings questions; all users for the personal-preference sections |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_platform_admin_guide.md](01_platform_admin_guide.md) · [03_maintenance_and_backup_procedures.md](03_maintenance_and_backup_procedures.md) · [../User Documentation/03_back_office_how_to.md](../User%20Documentation/03_back_office_how_to.md) |

## Summary
This reference lists every page in the System & Settings navigation group, who can open it, and what each setting does. It condenses chapter 12 of the user manual and the settings-related knowledge-base articles. Use it to answer "where do I change X" questions and to decide which settings an administrator should lock down during onboarding.

## Pages in the group

| Page | Path | Who can open it |
|---|---|---|
| Subscription | `/subscriptions` | ADMIN, MANAGER |
| Settings | `/settings` | All roles |
| Backup & Export | `/data-backup` | ADMIN, MANAGER |
| Profile | `/profile` | All roles |
| Notifications | `/notifications` | All roles |
| Notification Center | `/notification-center` | All roles |
| Document Management | `/document-management` | All roles |
| Data Import/Export | `/data-import-export` | All roles |
| Integrations | `/integrations` | All roles |
| Digital Signage | `/digital-signage` | All roles |

All pages are available on every plan tier (STARTER, PRO, ENTERPRISE). Some actions inside them, notably connecting certain integrations, depend on plan. Every page works in English, Arabic (right-to-left) and the other supported languages.

## Subscription

Shows the garage's current tier and lets ADMIN or MANAGER review or upgrade it. Higher tiers unlock more navigation groups; the current tier appears as a pill next to the role badge in the sidebar, and STARTER shows an Upgrade hint. After a change, newly unlocked groups appear in the sidebar (refresh if not). Changing plan affects billing; confirm with the garage owner first. Cancelling schedules a downgrade to STARTER at period end and can be resumed before then.

## Settings tabs

| Tab | Settings | Notes |
|---|---|---|
| General | Timezone, date format (for example DD/MM/YYYY), time format (12 or 24 hour), Notifications switch, Sound Effects switch | Changes save automatically with a "Settings Updated" confirmation |
| Language | Interface language | English, Arabic and the other supported languages; Arabic mirrors the layout to RTL; some languages are still rolling out so parts may stay in English |
| Currency | Currency used for money amounts | SAR is the default for KSA garages |
| Appearance | Theme (Light, Dark, System), font size (Small, Medium, Large), Compact Mode | Dark mode suits dim workshop lighting; the top-bar toggle flips theme instantly |
| Print | Paper size; include header, footer and logo on printed pages | Affects invoices and reports printed from the browser |
| Shortcuts | Enable or disable keyboard shortcuts; full shortcut list | Ctrl/Cmd+K quick actions, Ctrl/Cmd+S save, Ctrl/Cmd+P print, Esc close, `?` for the per-page overlay |

## Backup & Export

ADMIN and MANAGER only. Create a backup, wait for completion, then download a copy. Keep at least one recent backup away from the shop computer. Never email backups to personal accounts or store them where others can reach customer data. The maintenance document covers the server-side backup that platform operators run.

## Profile

Personal details and password. Technician profiles are read-only for technicians; level, rate, speciality and certifications are changed by a manager.

## Notifications and Notification Center

The bell icon in the top bar shows recent alerts. Notifications holds recent alerts and preferences; Notification Center is the full history. Content includes job updates, payments, appointments, invoices and system messages. Turning Notifications off under Settings → General stops system notifications. Channel reminders by SMS, email or WhatsApp send only when the provider integration is configured.

## Document Management

Central store for uploaded documents attached to customers, vehicles, jobs and employees. Use it for contracts, ID copies and certificates; respect PDPL by limiting access to roles that need them.

## Data Import/Export

Available to all roles, so administrators should coordinate large imports. Download the template, fill it, preview, then import customers, vehicles or parts in bulk. Keep the original file until results are spot-checked. Admin-only CSV and report exports are also available through the export endpoints.

## Integrations

Connect SMS gateway, WhatsApp Business API, email provider, Google My Business, social, video and AI model integrations. Each requires credentials entered by an administrator; the app stores keys server-side and never displays them. Until an integration is configured, the related feature either does nothing (SMS campaigns save but do not deliver) or returns a "not configured" message (AI chatbot). For WhatsApp, enter API key, phone number, business account ID and verify token, save, then Test Connection.

Environment-level configuration, such as `ZATCA_CSID`, `ZATCA_API_URL`, `SESSION_SECRET` and `DATABASE_URL`, is set by platform operators in the deployment environment, not in this screen. Refer to variables by name only; values never go in documents or tickets.

## Digital Signage

Configure waiting-room and bay screens that display queue, promotions and status. Content follows the tenant's branding.

## Recommended lock-down at onboarding

- [ ] ADMIN sets timezone (Asia/Riyadh), date format, currency (SAR) and print defaults before staff start
- [ ] 2FA enforced for ADMIN; backup codes stored offline
- [ ] Integrations configured by ADMIN only; staff told which channels are live
- [ ] A first backup created and downloaded once master data is imported
- [ ] Import templates distributed to whoever owns customer, vehicle and parts data
- [ ] Roles reviewed so that Backup & Export and Subscription remain ADMIN/MANAGER only

## Troubleshooting pointers

| Symptom | Likely cause | Fix |
|---|---|---|
| Menu item missing | Role or plan gate | Check role in Role Management; check plan on Subscription |
| Newly unlocked menus absent after upgrade | Sidebar not refreshed | Refresh the page |
| Language only partly switched | Language still rolling out | Expected; Arabic still mirrors to RTL |
| Notifications not arriving | Switch off or provider not configured | Enable under Settings → General; configure the channel integration |
| Report export does nothing | Advanced Reports export not yet live | Use Custom Reports, which exports PDF and Excel |

## Open items
- Confirm which languages beyond English and Arabic are fully translated in the current build.
- Confirm whether Digital Signage content is tenant-editable or platform-managed in the current release.
