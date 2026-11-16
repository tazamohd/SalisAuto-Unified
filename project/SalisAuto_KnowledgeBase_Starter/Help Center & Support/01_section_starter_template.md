# Section Starter Template — Help Center & Support

| | |
|---|---|
| **Audience** | Writers, support agents, and section owners producing how-to and troubleshooting articles |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_seed_article.md`, `../README.md`, `../../SalisAuto Knowledge Base/Help Center & Support/02_top_20_how_to_articles.md` |

## Summary

This template is the skeleton for the two article types in the help centre: a **how-to** (one task, numbered steps) and a **troubleshooting** article (symptom → cause → fix). Both are read by someone with a problem in front of them, so the template optimises for scanning: the task in the title, the role and plan in the first lines, the steps as a list, and the failure modes at the end.

## How-to skeleton (copy from here)

```markdown
# How to <do one task>

| | |
|---|---|
| **Audience** | <role or roles that perform this task> |
| **Status** | Draft v1.0 |
| **Last updated** | <YYYY-MM-DD> |
| **Related** | <the manual chapter, a neighbouring how-to, the troubleshooting article> |

## Summary
<2 to 4 sentences: when you would do this, and what you need first.>

## Before you start
<Role required, plan required, integration required, and any record that must already exist.>

## Steps
1. Open **<Sidebar group → Item>** (`/route` if useful).
2. Select **<button>**.
3. <Fill in fields; name required ones.>
4. <Save; say what confirms success.>

## What happens next
<Status changes, notifications sent, records created.>

## If it does not work
| Symptom | Likely cause | Fix |
|---|---|---|

## Open items
<Bullets, or "None".>
```

## Troubleshooting skeleton (copy from here)

```markdown
# Troubleshooting <area>

<metadata table as above>

## Summary
<What this covers and the first thing to check.>

## <Area 1>
| Symptom | Likely cause | Fix |
|---|---|---|

## <Area 2>
| Symptom | Likely cause | Fix |
|---|---|---|

## Escalation
<When to stop self-serving and open a ticket, with the priority.>

## Open items
```

## Writing guidance

1. **One task per how-to.** "Create an invoice" and "record a payment" are two articles. Combine only into a curated top-N list.
2. **Title starts with "How to"** for how-tos and "Troubleshooting" for symptom tables. Users search by those words.
3. **State the gate before the steps.** Role (for example Admin and Manager only for backups), plan (Emerging Technologies at PRO code, Enterprise & Franchise at ENTERPRISE), and integration (SMS gateway, WhatsApp Business API, AI key, payment gateway).
4. **Use real menu paths and button names** in bold, in the form `Sidebar group → Item`. Include the route (`/invoices`) when it helps a bookmark.
5. **Name required fields and their rules**: quantity minimum 1, unit price greater than 0, VIN 17 characters, due date default 30 days.
6. **Say what confirms success**: a toast, a status change, a stamped date, a downloaded PDF.
7. **Say what cannot be undone**: deleting an invoice removes line items and payments; a job card locks at Completed or Cancelled.
8. **Note stub and sample behaviour**: ZATCA returns a development stub until `ZATCA_CSID` and `ZATCA_API_URL` are configured; some analytics screens show sample data.
9. **Never include credentials.** Environment variables by name only; integration keys are entered by administrators and never shown.
10. **Cross-link to the manual chapter** so the reader can go deeper, and to the troubleshooting article so they can recover.
11. **Keep how-tos under 100 lines** and troubleshooting tables under 200. Long tables should be split by area.
12. **Re-check on every release.** Support agents log any article that failed to resolve a ticket; the section owner fixes it before the next train.

## Required metadata

| Field | Rule |
|---|---|
| Audience | The roles that perform the task, by badge name (Admin, Manager, Advisor, Technician, Accountant, Platform Admin) |
| Status | `Draft v1.0` until a support agent has followed the steps in a sandbox; then `Published` |
| Last updated | ISO date; refreshed whenever the menu path or gate changes |
| Related | The manual chapter and the troubleshooting article |

## Pre-publish checklist

- [ ] Title begins with "How to" or "Troubleshooting"
- [ ] Role, plan, and integration gates stated before the steps
- [ ] Menu paths and buttons are real and bold; routes included where useful
- [ ] Required fields and validation rules named
- [ ] Success confirmation and irreversible actions stated
- [ ] Stub, rolling-out, and sample-data behaviour noted where relevant
- [ ] No credentials, keys, or environment values
- [ ] Steps followed end to end in a sandbox by someone other than the author
- [ ] Links to manual chapter and troubleshooting article resolve
- [ ] Under the line limit for the article type
- [ ] Folder README updated

## Open items

- Confirm the section owner and the sandbox garage used for step verification `[to confirm]`.
