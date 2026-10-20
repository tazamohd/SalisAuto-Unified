# Email Template Library

> **Every transactional and promotional email that SalisAuto sends, authored bilingually from intent.** This document specifies the full catalogue of email templates — fifteen transactional templates triggered by platform events, nine promotional templates triggered by lifecycle marketing programmes, and four operational templates for internal workflows — with parallel Arabic and English mockups, subject-line patterns, pre-header text, body structure, variable substitution maps, sender authentication setup (SPF, DKIM, DMARC), deliverability monitoring, and the engineering integration points that connect platform events to the lifecycle-marketing platform.

---

## Executive Summary

Email is the highest-volume, highest-trust channel SalisAuto operates. The platform sends transactional email on roughly 17 distinct event triggers (appointment created, appointment confirmed 24h before, appointment cancelled, service started, service complete, invoice issued, payment received, follow-up scheduled, satisfaction survey, password reset, account created, user invited, plan upgraded, plan downgraded, payment failed, contract renewal upcoming, contract renewed) and operates a parallel promotional programme covering the monthly newsletter, feature announcements, win-back sequences for inactive customers, renewal-notice sequences for subscriptions, upsell offers tied to usage milestones, loyalty-tier upgrade notifications, partner co-marketing emails, event invitations, and Eid greetings. Every template is authored bilingually in Arabic and English with side-by-side intent-first writing (not translation), specifies subject-line and pre-header pairs that work in inbox lists for both languages, defines body structure and variable maps, ships as MJML source in a private repo with rendered HTML and plain-text fallbacks, and is registered in the lifecycle-marketing platform with explicit trigger conditions, frequency caps, and unsubscribe handling. SPF, DKIM, and DMARC are configured per sending domain (`send.salis.auto` for transactional, `news.salis.auto` for promotional, separated so promotional reputation issues do not affect transactional deliverability), and the brand maintains an active deliverability monitoring posture against Gmail, Outlook, Apple Mail, and the regional ISPs that dominate KSA inboxes (STC, Mobily, Zain).

---

## Table of Contents

1. Architecture — Sending Domains, Auth, and Deliverability
2. Transactional Template Catalogue
3. Promotional Template Catalogue
4. Operational and Internal Templates
5. Subject Line and Pre-Header Patterns
6. Body Structure and Component Library
7. Variable Substitution Map
8. Bilingual Mockup Method — Side-by-Side Intent Authoring
9. Trigger Logic and Frequency Caps
10. Compliance Footers, Unsubscribe, and PDPL
11. Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. Architecture — Sending Domains, Auth, and Deliverability

SalisAuto separates email sending into three subdomains, each with distinct authentication and reputation:

- **`send.salis.auto`** — Transactional. Account, appointment, service, billing, security. Volume high, content predictable, recipient expectation explicit.
- **`news.salis.auto`** — Promotional. Newsletter, announcements, win-back, upsell, loyalty. Volume controlled, content marketing.
- **`reply.salis.auto`** — Reply-to address for inbound responses, monitored by Customer Success during business hours and queued otherwise.

Each subdomain has its own SPF, DKIM, and DMARC records. SPF enumerates the sending IPs of the chosen ESP (HubSpot Marketing Hub for promotional, Customer.io or similar for transactional, behind SendGrid or AWS SES for high-volume transactional). DKIM rotates keys every 90 days. DMARC is set to `p=reject` for both subdomains with `rua` and `ruf` reporting to a dedicated mailbox monitored by the Asset Librarian.

Inbox reputation is monitored via Google Postmaster Tools and Microsoft Smart Network Data Services. KSA-specific monitoring covers STC, Mobily, and Zain delivery via test mailboxes maintained for daily seed sends. Bounce thresholds: transactional hard-bounce rate kept under 1.0%; promotional complaint rate kept under 0.1%. Any breach triggers automatic pause of the affected sending stream and an incident review.

## 2. Transactional Template Catalogue

### TX-01 — Account Created

**Trigger:** User account creation event on the platform.
**Channel:** Email + optional in-app welcome banner.
**Subject (EN):** "Welcome to SalisAuto — let's set up your workshop"
**Subject (AR):** "أهلًا بك في SalisAuto — لنُجهّز ورشتك"
**Pre-header (EN):** "Three quick steps and you're ready for your first job card."
**Pre-header (AR):** "ثلاث خطوات سريعة وأنت جاهز لأول بطاقة عمل."
**Body structure:** Greeting → one-sentence value statement → three-step setup checklist → primary CTA (Start Setup) → secondary CTA (Schedule Onboarding Call) → support footer.
**Variables:** `{{user.first_name}}`, `{{workshop.name}}`, `{{setup_link}}`, `{{onboarding_calendly_link}}`.

### TX-02 — User Invited

**Trigger:** Workshop admin invites a new user.
**Subject (EN):** "{{inviter.first_name}} invited you to {{workshop.name}} on SalisAuto"
**Subject (AR):** "دعاك {{inviter.first_name}} للانضمام إلى {{workshop.name}} على SalisAuto"
**Body:** Brief explanation of who invited them and what role they have, accept-invitation button, role permissions summary.

### TX-03 — Appointment Created

**Trigger:** Customer-portal booking or staff-created appointment.
**Subject (EN):** "Appointment confirmed: {{vehicle.make}} {{vehicle.model}}, {{appointment.date}}"
**Subject (AR):** "تأكيد الموعد: {{vehicle.make}} {{vehicle.model}}، {{appointment.date}}"
**Body:** Confirmation summary (date, time, branch, vehicle, service), what-to-bring checklist, reschedule/cancel CTAs, location map link.

### TX-04 — Appointment Reminder (24h)

**Trigger:** 24 hours before scheduled appointment.
**Subject (EN):** "Tomorrow at {{appointment.time}}: your {{vehicle.short_name}} service"
**Subject (AR):** "غدًا الساعة {{appointment.time}}: صيانة {{vehicle.short_name}}"
**Body:** Brief reminder, reschedule CTA, branch contact info.

### TX-05 — Service Started

**Trigger:** Job card moved to "In Progress" status.
**Subject (EN):** "We've started on your {{vehicle.short_name}}"
**Subject (AR):** "بدأنا العمل على {{vehicle.short_name}}"
**Body:** Note from the assigned service advisor, estimated completion time, link to live job-card status in customer portal.

### TX-06 — Service Complete

**Trigger:** Job card moved to "Ready for Pickup" status.
**Subject (EN):** "Your {{vehicle.short_name}} is ready — SAR {{invoice.total}}"
**Subject (AR):** "{{vehicle.short_name}} جاهزة — {{invoice.total}} ريال"
**Body:** Pickup details, total invoice with VAT breakdown, link to inspection photos and report, pickup deadline.

### TX-07 — Invoice Issued

**Trigger:** Invoice generated and ZATCA-cleared.
**Subject (EN):** "Invoice {{invoice.number}} — SAR {{invoice.total}}"
**Subject (AR):** "الفاتورة {{invoice.number}} — {{invoice.total}} ريال"
**Body:** Invoice summary table (lines, VAT, total), PDF attachment, payment-link CTA, due date.

### TX-08 — Payment Received

**Trigger:** Successful payment posted.
**Subject (EN):** "Payment received — thanks"
**Subject (AR):** "تم استلام الدفعة — شكرًا"
**Body:** Receipt detail, payment method, reference number, contact info for billing questions.

### TX-09 — Payment Failed

**Trigger:** Payment attempt failed.
**Subject (EN):** "Payment didn't go through — quick fix"
**Subject (AR):** "ما نجحت الدفعة — حل سريع"
**Body:** Specific reason for failure (insufficient funds, expired card, declined by issuer), retry CTA with payment-update link, support contact.

### TX-10 — Invoice Past Due (First Reminder)

**Trigger:** 5 days past invoice due date with no payment.
**Subject (EN):** "Invoice {{invoice.number}} — 5 days past due"
**Subject (AR):** "الفاتورة {{invoice.number}} — متأخرة 5 أيام"
**Body:** Gentle reminder per voice scenario 3, payment link, "if you've already paid, ignore this" line.

### TX-11 — Follow-up Scheduled

**Trigger:** Service advisor schedules a follow-up appointment.
**Subject (EN):** "Follow-up booked: {{followup.date}}"
**Subject (AR):** "موعد المتابعة محجوز: {{followup.date}}"
**Body:** Follow-up summary, reason for follow-up, reschedule/cancel CTAs.

### TX-12 — Satisfaction Survey

**Trigger:** 24 hours after vehicle pickup.
**Subject (EN):** "How did we do with your {{vehicle.short_name}}?"
**Subject (AR):** "كيف كانت تجربتك مع صيانة {{vehicle.short_name}}؟"
**Body:** Brief intro, NPS question (1–10 scale), two follow-up text-field questions for low and high scorers, optional reward for completing.

### TX-13 — Password Reset

**Trigger:** User requests password reset.
**Subject (EN):** "Reset your SalisAuto password"
**Subject (AR):** "إعادة تعيين كلمة المرور — SalisAuto"
**Body:** Single-purpose template, reset-link CTA, 30-minute expiration notice, security context ("if you didn't request this, ignore").

### TX-14 — Plan Upgraded / Downgraded

**Trigger:** Subscription tier change.
**Subject (EN):** "Plan updated: now on {{plan.name}}"
**Subject (AR):** "تم تحديث الباقة: أنت الآن على {{plan.name}}"
**Body:** Confirmation of change, effective date, what's new (for upgrades) or what's no longer included (for downgrades), CTA to billing portal.

### TX-15 — Contract Renewal Upcoming

**Trigger:** 60 days before annual contract end.
**Subject (EN):** "Your SalisAuto renewal — {{renewal.date}}"
**Subject (AR):** "موعد تجديد اشتراكك — {{renewal.date}}"
**Body:** Renewal date, current plan, options (renew, upgrade, talk to account manager).

### TX-16 — Contract Renewed

**Trigger:** Successful renewal.
**Subject (EN):** "Renewal confirmed — see you for another year"
**Subject (AR):** "تم تأكيد التجديد — نراك سنة أخرى"
**Body:** Confirmation, invoice attached, contact details, thank you.

### TX-17 — Security Alert (Suspicious Login)

**Trigger:** Login from unusual IP, geography, or device.
**Subject (EN):** "Unusual sign-in to your SalisAuto account"
**Subject (AR):** "تسجيل دخول غير معتاد لحسابك في SalisAuto"
**Body:** Login detail (time, IP, geography, device), "this was me" / "this wasn't me" CTAs.

## 3. Promotional Template Catalogue

### PR-01 — Monthly Newsletter ("Workshop Brief")

**Cadence:** First Tuesday of each month at 09:00 AST.
**Subject pattern:** "Workshop Brief: {{topic_summary}}" (e.g., "Workshop Brief: ZATCA Phase 3, fleet pricing, customer story")
**Body:** Three-section format — what's new in the product, KSA market insight, customer or partner story. Each section under 100 words with a "read more" link.

### PR-02 — Feature Announcement

**Cadence:** Triggered by product launch.
**Subject pattern:** Specific feature benefit ("Now: scheduled WhatsApp follow-ups," not "Introducing WhatsApp scheduling")
**Body:** What it is, why it matters, how to enable, link to documentation.

### PR-03 — Win-Back (Inactive 90 Days)

**Cadence:** 90 days after last login by any user in the workshop's account.
**Subject (EN):** "We haven't seen you in a while, {{workshop.name}}"
**Body:** Per voice scenario 7 — honest question, optional incentive, easy unsubscribe.

### PR-04 — Renewal Reminder Sequence

**Cadence:** 60, 30, 14, 7 days before renewal.
**Tone progression:** Informational → considerate → action-oriented → urgent (but not alarmist).

### PR-05 — Upsell Offer (Usage-Triggered)

**Trigger:** Workshop hits usage thresholds suggesting upgrade fit (e.g., approaching seat limit, repeated use of features available only in higher tier).
**Subject pattern:** "You're using {{feature}} like a {{higher_tier}} workshop"
**Body:** Specific data ("you've issued 400 invoices this month, the most efficient way is..."), offer terms, CTA to talk.

### PR-06 — Loyalty Milestone

**Cadence:** Annual anniversary; loyalty-tier upgrades; specific use-milestones (e.g., 10,000 invoices issued).
**Body:** Celebratory tone, summary of impact, perk or recognition.

### PR-07 — Event Invitation

**Cadence:** As scheduled per event calendar.
**Subject pattern:** "Meet us at {{event.name}}, {{event.date}}, booth {{booth.number}}"
**Body:** Event detail, what SalisAuto is presenting, demo slots, RSVP CTA.

### PR-08 — Eid Greetings

**Cadence:** Eid Al-Fitr, Eid Al-Adha.
**Subject (AR):** "عيد مبارك من فريق SalisAuto"
**Body:** Brief greeting, no promotion, executive sign-off. English version sent to non-Arabic-language subscribers.

### PR-09 — Partner Co-Marketing

**Cadence:** Quarterly or per joint campaign.
**Body:** Co-branded per visual asset library co-branding rules, partner-specific content with SalisAuto framing.

## 4. Operational and Internal Templates

- **OP-01 Daily Digest** — End-of-day summary for workshop owners (jobs completed, revenue, pending invoices). Internal-recipient sender domain only.
- **OP-02 Weekly Performance** — Weekly KPI summary for GMs and multi-location directors.
- **OP-03 Incident Notice** — Service-disruption notice to all active customer accounts. Sent through transactional domain.
- **OP-04 Maintenance Window** — Advance notice of planned downtime.

## 5. Subject Line and Pre-Header Patterns

The subject line and pre-header are the inbox-list signal. The brand uses these patterns:

- **Specificity over intrigue.** Subject lines contain concrete facts (invoice number, vehicle, total, date) rather than teases.
- **Length.** English subjects target 35–50 characters to render fully on mobile inbox lists; longer subjects truncate gracefully because the most important content sits first.
- **Arabic length.** Arabic subjects target 30–40 characters because Arabic glyphs are wider in most inbox-rendering fonts.
- **Pre-header is complementary, not redundant.** It provides the next piece of context the subject does not contain.
- **No emojis in transactional subjects.** Emojis are reserved for newsletter and promotional contexts where they aid scanning (📅 for an event invitation, 🎉 for milestones).
- **Avoid spam triggers.** Excessive punctuation, all-caps, "FREE," "URGENT" without genuine cause — all banned.

## 6. Body Structure and Component Library

Email bodies are composed from a fixed set of reusable components, all built as MJML modules:

| Component | Purpose |
|-----------|---------|
| `header-logo` | Brand logo block, centred or left-aligned |
| `hero-text` | Single large heading + supporting line |
| `hero-image` | Image block with alt-text and fallback colour |
| `body-paragraph` | Standard prose block |
| `list-checklist` | Bulleted list with checkmark icons |
| `list-steps` | Numbered step list |
| `invoice-table` | Tabular invoice summary |
| `cta-primary` | Primary action button, brand gradient |
| `cta-secondary` | Secondary button or text link |
| `divider` | Horizontal rule |
| `footer-compliance` | Legal address, unsubscribe, contact |

Templates compose these components into final markup. MJML source is versioned in the `brand-templates` repo. Rendered HTML and plain-text fallbacks are auto-generated on commit.

## 7. Variable Substitution Map

Every variable used in templates is registered with type, source, fallback, and language-handling rules. Examples:

| Variable | Type | Source | Fallback | AR handling |
|----------|------|--------|----------|-------------|
| `{{user.first_name}}` | string | `users.first_name` | "there" / "صديقي" | Use user-stored preferred-language name field |
| `{{vehicle.make}}` | string | `vehicles.make` | "vehicle" / "السيارة" | Brand name kept Latin in Arabic copy |
| `{{vehicle.short_name}}` | string | computed from make + model | "vehicle" / "السيارة" | Latin make + Latin model |
| `{{invoice.total}}` | number | `invoices.total_with_vat` | n/a | Western numerals both languages |
| `{{invoice.number}}` | string | `invoices.invoice_number` | n/a | Same string both languages |
| `{{appointment.date}}` | datetime | `appointments.scheduled_at` | n/a | Hijri + Gregorian dual in formal contexts; Gregorian only in routine |
| `{{appointment.time}}` | datetime | `appointments.scheduled_at` | n/a | 12-hour with AM/PM in EN; 12-hour with ص/م in AR |
| `{{workshop.name}}` | string | `workshops.name` | "your workshop" / "ورشتك" | Native script as stored |
| `{{branch.address}}` | string | `branches.address_full` | n/a | Native script per branch |
| `{{setup_link}}` | URL | dynamic per user | n/a | Same URL both languages |

Missing variables that cannot be resolved before send abort the send and log an alert.

## 8. Bilingual Mockup Method — Side-by-Side Intent Authoring

Every template is authored using the intent-first method described in `01_brand_voice_and_tone_guide.md` section 4. The brief is captured in a shared document; two writers (or one bilingual writer with explicit language switch) draft each version from the brief; a bilingual reviewer checks both; the templates are committed together.

Mockups are produced as side-by-side PNG previews (English on the left for LTR readers, Arabic on the right for RTL readers, or vertically stacked when the screen is narrow) and reviewed by the Brand Council before going live.

## 9. Trigger Logic and Frequency Caps

Trigger conditions are documented for each template and implemented in the lifecycle-marketing platform:

- **Transactional triggers** are 1:1 with platform events. No frequency cap, no opt-out (transactional email is exempt from PDPL marketing consent rules).
- **Promotional triggers** respect:
 - **Per-recipient cap:** Maximum 3 promotional emails per recipient per week.
 - **Per-account cap:** Maximum 8 promotional emails to any single workshop account per week.
 - **Quiet hours:** No promotional sends between 22:00–07:00 AST.
 - **Day-of-week:** Newsletter Tuesdays; announcements Wednesdays or Thursdays; no promotional sends on Fridays (the regional weekend).
- **Suppression rules:** Recipients who have hard-bounced, unsubscribed, or marked as spam are permanently suppressed from promotional. They continue to receive transactional unless they request global suppression in writing.

## 10. Compliance Footers, Unsubscribe, and PDPL

Every email — transactional and promotional — includes a compliance footer with:

- Legal entity name and CR (Commercial Registration) number.
- Registered physical address (SalisAuto's Riyadh office address).
- Contact email and phone.
- For promotional only: clearly visible unsubscribe link in both languages.
- PDPL data-handling statement linking to the privacy policy.

Unsubscribe is honoured within 24 hours globally across all promotional streams. PDPL data subject requests (access, rectification, deletion, portability) are handled through a dedicated mailbox (`privacy@salis.auto`) and acknowledged within 72 hours per regulation.

Promotional consent is captured during account setup with explicit opt-in checkboxes (not pre-checked). Workshops can manage their preferences in the platform settings, including per-category opt-in (newsletter only, no promotional offers, etc.).

## 11. Use Cases

**Use case 1: A workshop opens an account on a Tuesday at 16:45 AST.** TX-01 fires immediately in the user's preferred language. TX-02 fires for each user the admin invites. The newsletter signup state is captured but no promotional email is sent until the workshop is more than 14 days old.

**Use case 2: A customer's vehicle is ready for pickup.** TX-06 fires when the job card moves to "Ready." Subject includes the vehicle short name and invoice total. The pickup deadline is explicit. The customer arrives the same day.

**Use case 3: A subscription is approaching renewal.** PR-04 fires at 60, 30, 14, 7 days. Tone progresses from informational to action-oriented. The customer's Account Manager sees an internal alert if the workshop has not engaged by day 14 and reaches out personally.

**Use case 4: A workshop has not logged in for 90 days.** PR-03 win-back fires at 90 days. If unopened, a second nudge fires at 120 days. If still unopened, the workshop is moved to a churn-risk tier and the CSM is notified.

**Use case 5: PDPL data subject request lands.** Subject requests deletion of their personal data. The email lifecycle platform is queried; all promotional email subscriptions are removed; transactional sends are suppressed; the workshop is notified that customer communication for this contact is now blocked.

## 12. Related Topics

- `01_brand_voice_and_tone_guide.md` — Voice rules applied to email copy.
- `04_whatsapp_template_library.md` — WhatsApp templates with parallel logic.
- `05_sms_template_library.md` — SMS templates for shorter-form messaging.
- `06_in_app_notification_copy.md` — In-app micro-copy that complements email.

## 13. Sources

- `_ORGANIZED/business/financials_and_gtm.md` — Marketing automation references.
- `_ORGANIZED/ui_screens/screen_docs/email_marketing_campaigns.md` — In-platform marketing tooling.
- `_ORGANIZED/ui_screens/screen_docs/notifications.md` — Notification system.
- ESP documentation: HubSpot Marketing Hub, Customer.io, SendGrid, AWS SES.
- Saudi Data and AI Authority PDPL implementation guidance.

## 14. Audiences

- Lifecycle marketing manager (primary owner).
- Marketing operations engineer.
- Customer Success (consumers of digest templates).
- Brand copywriter (reviews voice in every new template).
- Legal/Compliance (reviews footers and consent flows).
- DevOps (sender authentication and deliverability monitoring).
