# How to Read a Release Note

| | |
|---|---|
| **Audience** | Garage administrators and managers; partner integrators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_section_starter_template.md`, `../../SalisAuto Knowledge Base/02_Project Management & Strategy/02_roadmap_and_release_cadence.md`, `../../SalisAuto Knowledge Base/Help Center & Support/01_getting_help.md` |

## Summary

This is a worked example of a short Project Management & Strategy article. SALIS AUTO ships a release train every four weeks, and each release comes with a note. This article explains what each part of a release note means and what a garage administrator should do about it, so that nothing that requires action is missed and nothing that does not is worried about.

## Where release notes come from

Release notes are generated from the engineering team's Conventional Commits, then edited into plain Arabic and English. They are published in the in-app Knowledge Base, sent through the lifecycle email programme, and summarised in the customer newsletter. Hot-fix releases between trains carry a shorter note.

## Anatomy of a release note

| Part | What it tells you | What to do |
|---|---|---|
| **Version and code name** | Which release this is (for example 1.2 Naseem). Versions increase; code names are memorable labels. | Note it in your support tickets so the team knows what you are running. |
| **Release date** | The day the train left. | Compare with your own change calendar. |
| **Action required** | Anything an administrator must do: configure a new integration key, review a permission, re-run a report. | Do these first. They are the only items that can break your day if ignored. |
| **New features** | Capabilities added, with the navigation group they appear in and the plan that unlocks them. | Check the plan column. A feature listed at PRO or ENTERPRISE will not appear on a lower plan. |
| **Changed behaviour** | Existing screens that now work differently: a renamed status, a new required field, a moved menu item. | Tell the staff who use that screen. Update your internal how-to if you keep one. |
| **Fixes** | Defects resolved, often referencing the symptom users reported. | If you had an open ticket on one, confirm it is resolved and close it. |
| **Deprecations** | Features or API endpoints scheduled for removal, with the removal date. | Integrators: plan the migration before the date. |
| **Known issues** | Problems the team knows about that are not fixed yet, with workarounds. | Share the workaround with affected staff rather than opening a duplicate ticket. |
| **Compliance notes** | Changes touching ZATCA, VAT, GOSI, PDPL, or NCA-ECC. | The accountant and compliance officer should read these in full. |

## A five-minute routine for administrators

1. Read **Action required** and do each item, or schedule it, the same day.
2. Skim **Changed behaviour** and forward the relevant rows to the roles affected (advisors, technicians, accountant).
3. Check **New features** against your plan pill in the sidebar; if a feature you want is above your tier, raise it with the owner.
4. Refresh the page after any plan or feature-flag change; newly unlocked menus do not appear until you do.
5. File the note with your change records so the audit trail shows when behaviour changed.

## Reading the fine print

- **"Rolling out"** means not every garage has it yet; do not raise a ticket if you cannot see it on release day.
- **"Requires configuration"** means an integration key or credential must be set by an administrator; the app never displays keys.
- **"Sample data"** on an analytics screen means the numbers are illustrative until wired to live data; use Reports and Custom Reports for real figures.
- **Month labels** (M14, M16) in roadmap references are planning horizons, not promised calendar dates.

## An illustrative note, annotated

The rows below show the shape of a release note with placeholder content; the feature names are examples of the kind of entry each section holds, not a record of a specific release.

| Section | Example entry | How an administrator reads it |
|---|---|---|
| Version | 1.x, code name as announced, release date | Record the version in your change log |
| Action required | "Administrators must enter the WhatsApp Business API credentials on the WhatsApp Settings tab and run Test Connection before reminders resume" | Do it today; reminders through that channel are silent until you do |
| New feature | "Payment plans: attach scheduled installments to an invoice (all plans)" | Tell advisors and the accountant; no plan gate |
| New feature | "Digital Twin viewer (Emerging Technologies group, PRO and above)" | Visible only if your plan pill reads PRO or ENTERPRISE |
| Changed behaviour | "Invoice status Overdue can now move directly to Paid" | Update any internal cheat sheet that shows the old workflow |
| Fix | "Assign-technician list no longer empty when the garage filter is cleared" | Close your open ticket if you had one |
| Deprecation | "Legacy report export endpoint retires in two release trains; use Custom Reports export" | Integrators migrate before the stated date |
| Known issue | "Some analytics tiles still show sample data until wired to live sources; use Reports for real figures" | Share the workaround; do not raise a duplicate ticket |
| Compliance | "ZATCA validation now reports a missing VAT registration number as a blocking error" | Accountant checks the Saudi Compliance Dashboard after the release |

## Who should read which section

| Role | Read in full | Skim |
|---|---|---|
| Administrator | Action required, Changed behaviour, Deprecations | New features, Fixes |
| Accountant or compliance officer | Compliance notes, Changed behaviour touching invoices or payments | Everything else |
| Service advisor and receptionist | Changed behaviour in Operations screens | New features |
| Technician | Changes to the technician mobile portal | Nothing else required |
| Partner integrator | Deprecations, API changes | Action required |

## What the note will never contain

Release notes do not contain credentials, environment values, internal repository links, or customer names. If a note appears to contain any of these, do not act on it; report it to support@salisauto.app.

## Open items

- Confirm the address where administrators can subscribe to release notes outside the app `[to confirm]`.
