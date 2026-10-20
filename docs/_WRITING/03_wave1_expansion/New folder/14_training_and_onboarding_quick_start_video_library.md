# Training And Onboarding Quick Start Video Library

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_06_brand_marketing_assets`. Source: `_ORGANIZED/overview/training_and_onboarding_quick_start_video_library_in_app_lms_v2.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 06 Brand Marketing Assets angle in depth._

## Executive summary

SalisAuto's training and onboarding program is built so a new hire can run an end-to-end service workflow on the platform within thirty minutes, and so a full role can be certified within a week of structured study. The program runs from a six-part Quick Start (login through job card creation), through ten core training videos totaling roughly 200 minutes of structured video, organized into a five-series video library that covers every workflow archetype on the platform, and into the in-app LMS at `/training-lms` for ongoing certification, refresher programs, and quiz tracking. The seeded demo environment makes the training immediately practical: 141+ modules, 6,250+ sample records, 70 staff users distributed across 24 professional roles, 200 customer accounts, and 35+ stock images guarantee that any training scenario has data to operate against. The onboarding program wraps everything into a five-stage flow — Welcome → Employee Handbook → Initial Setup → Platform Introduction → Role-Specific Overview — backed by a quarterly refresher cadence and an annual compliance refresh. Mandatory courses are configured at user creation time and flow into a per-user training queue that the HR 

## 1. Theme 06 Brand Marketing Assets - regulatory and policy context

10 Core Training Videos 5. The Five-Series Video Library 6. In-App LMS and Mandatory Courses 7. Role-Specific Training Tracks 8.

## 2. Source-document key facts

Refresher Programs and Certification Matrix 9. Onboarding Program Structure and MFA Setup 10. Module Navigation Tips and Self-Service Resources 11. Cross-References and Sources The starting point for every training scenario is the seeded demo environment.

## 3. Technical surface area

The platform ships production-ready with enough realistic data that a trainee can exercise every workflow without first having to construct test fixtures by hand. The snapshot: | Asset | Count | Purpose | |---|---|---| | Modules | 141+ | Full coverage of garage operations, AI, accounting, HR, customer experience | | Sample records | 6,250+ | Customers, vehicles, job cards, invoices, parts, transactions | | Staff users | 70 | Distributed across all 24 professional roles | | Customer accounts | 200 | Drives portal training and customer journeys | | Stock images | 35+ | Vehicles, parts, facilities for realistic UI | | Roles | 24 | Service Manager, Service Advisor, Technician, Parts Manager, Accountant, ... | Data integrity is guaranteed in the seed: every foreign key resolves, every status transition is consistent, and every transaction balances. This means a Quick Start trainee can create a job card from an existing customer's existing vehicle and not run into a missing reference part-way through.

## 4. Operational workflows

The seed is regenerable at any time via `npm run db:seed`, which is operationally useful when a training cohort has made a mess and the environment needs to be reset. The breadth of seeded modules also serves an important pedagogical purpose: when a trainee finishes the Quick Start, they have not just learned the end-to-end loop, they've also seen evidence of how broad the platform is — they've glimpsed inventory, reports, settings, the AI hub, the customer portal — and they leave the session with a mental map of where to go next. To accelerate role-specific training, the seed creates labeled accounts for six anchor roles. Every account uses the same default password — `password123` — to remove friction from credential management during training: | Role | Email | |---|---| | System Administrator | `admin@salisauto.com` | | Service Manager | `isaias.schumm@salisauto.com` | | Service Advisor | `sasha.emard@salisauto.com` | | Technician | `freddie.boyle70@gmail.com` | | Parts Manager | `fannie.deckow-howell@salisauto.com` | | Accountant | `edgar.heaney@salisauto.com` | The remaining 64 staff accounts in the seed are also usable for training and follow the same password convention.

## 5. Compliance and audit posture

The full staff roster is documented separately in the Staff and HR Guide. The administrator account additionally has the credentials `admin@slis.sa` / `admin123` documented in the deployment guide for parity with the production seed scripts. Both work; the salisauto.com address is preferred for training because it matches the customer-facing brand. When training in production environments, these passwords are obviously rotated and tightened — `password123` is permitted only in seeded demo or staging environments.

## 6. Risk and exposure analysis

The training materials warn explicitly against using the demo password for live tenants. The 30-Minute Quick Start is the canonical first session for every new hire, regardless of role. It runs the trainee through the end-to-end service loop — login, customer creation, vehicle creation, appointment, job card, and a tour of supporting modules — in six tightly scoped five-minute parts. The goal is not depth; it is to demystify the platform and to give the trainee a working mental model of the system in their first half-hour.

## 7. Stakeholder map

The trainee opens the SalisAuto URL, clicks Login, enters credentials, and signs in. The trainer walks them through the four headline cards on the Dashboard — Revenue Today, Active Jobs, Pending Appointments, Low Stock Alerts — and explains how each card surfaces live data from the appropriate module. The trainee should understand by the end of this section that the dashboard is a real-time mirror of operational state, not a static summary refreshed nightly. From the sidebar navigation the trainee clicks Customers and then "+ Add Customer".

## 8. Implementation checklist

They fill the three required fields (Name, Email, Phone) and click Save. The trainer points out that the new customer immediately appears in the list and that the platform has assigned them a unique ID. This is the trainee's first concrete artifact in the system. From the customer's profile page, the trainee opens the Vehicles tab and clicks "+ Add Vehicle".

## 9. KPIs and observability

They fill make, model, year, VIN, and plate, then Save. The trainer notes that the VIN can be decoded automatically (via the NHTSA API integration) but for training simplicity they enter values directly. The vehicle is now bound to the customer. The trainee navigates to Appointments and clicks New.

## 10. Roadmap and open questions

They select the customer they just created, the vehicle they just added, a service type from the dropdown, and a date/time. The appointment now appears on the calendar and in the customer's profile. The trainer simulates the customer arriving at the shop. The trainee opens the appointment and converts it to a job card.

## Practical use cases

1. **Theme 06 Brand Marketing Assets compliance review** - Use this expansion to brief auditors and regulators on the Training And Onboarding Quick Start Video Library surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Training And Onboarding Quick Start Video Library module's Theme 06 Brand Marketing Assets angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Training And Onboarding Quick Start Video Library architecture from a Theme 06 Brand Marketing Assets lens.

## Related topics

- Brief and full-topic counterparts for `Training And Onboarding Quick Start Video Library` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_06_brand_marketing_assets`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/`.

## Sources

- `_ORGANIZED/overview/training_and_onboarding_quick_start_video_library_in_app_lms_v2.md`

## Audiences

- Compliance officers and theme 06 brand marketing assets subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
