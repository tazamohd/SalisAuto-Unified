# WhatsApp Template Library

> **The full Meta-approved WhatsApp Business template catalogue.** In KSA, WhatsApp is not a marketing channel — it is the primary customer-communication channel. Customers prefer it for appointment confirmations, service updates, invoice notifications, and even billing questions. This document specifies category classification (Marketing vs Utility vs Authentication), the Meta submission and approval workflow, variable substitution patterns, parallel Arabic and English versions, quality-rating mechanics, and the operational recovery playbook for templates that get paused or downgraded.

---

## Executive Summary

WhatsApp Business templates are the most operationally complex template surface SalisAuto runs because every template requires explicit Meta approval before it can be sent, the approval criteria change as Meta tightens platform integrity, the cost structure shifts annually (conversation-based pricing since 2023, free service-window conversations since November 2024), and quality-rating drops can cap or pause sending without warning. SalisAuto operates approximately 28 active templates across the three Meta categories — 11 Utility templates (appointment confirmation, reminder, in-service updates, ready-for-pickup, invoice issued, payment received, payment failed, follow-up scheduling, parts arrival, service postponement, safety recall), 14 Marketing templates (newsletter excerpt, feature announcement, win-back offer, seasonal campaign, event invite, partner co-marketing, loyalty milestone, upsell prompt, referral programme, satisfaction survey invite, Ramadan/Eid greeting, year-end summary, NPS follow-up, customer-story share), and 3 Authentication templates (OTP verification, password reset code, two-factor login code). Each template is authored bilingually with the intent-first method, submitted through Meta Business Manager with rigorous category classification (a Marketing template miscategorised as Utility will be rejected or, worse, approved-then-paused with quality-rating damage), and operationally monitored on per-template delivery rate, read rate, response rate, and block rate. The document also specifies the recovery playbook for quality-rating downgrades (the three-strike pattern Meta enforces) and the cost-optimisation logic that routes service-window-eligible messages through free conversations.

---

## Table of Contents

1. WhatsApp Business Platform Architecture
2. The Three Meta Categories — Marketing, Utility, Authentication
3. Template Catalogue by Category
4. Variable Substitution and Header Components
5. Bilingual Authoring and Submission Workflow
6. Meta Approval Workflow and Common Rejection Reasons
7. Quality Rating and Recovery Playbook
8. Cost Optimisation — Service Window and Conversation Pricing
9. Compliance — PDPL, Opt-In, and Opt-Out
10. Use Cases
11. Related Topics
12. Sources
13. Audiences

---

## 1. WhatsApp Business Platform Architecture

SalisAuto uses the WhatsApp Business Platform via a Business Solution Provider (BSP) — typically one of Meta's approved partners (360dialog, Twilio, Infobip, MessageBird, or similar). The architecture stack:

- **WhatsApp Business Account (WABA)** — One per legal entity, registered in Meta Business Manager.
- **Phone numbers** — Two registered numbers: one for customer-facing communication, one for support reply. Both have the green-tick "Official Business Account" status earned through verification.
- **Display name** — "SalisAuto" with verified business profile (logo, description, business category, address, hours, website, email).
- **Webhooks** — Inbound messages, delivery receipts, read receipts, status updates routed to the platform via webhook endpoints in `services/whatsapp/` of the application backend.
- **BSP integration** — Outbound sends, template management, quality-rating monitoring exposed via BSP API.

Phone-number assignment is per-region in larger deployments — a dedicated Riyadh number, a dedicated Jeddah number — but most workshops use a single platform-wide number that the customer recognises.

## 2. The Three Meta Categories — Marketing, Utility, Authentication

Meta classifies every template into one of three categories. The classification determines cost, approval criteria, and quality enforcement. Misclassification is the single largest operational risk.

**Marketing.** Promotional content. Newsletter excerpts, offers, campaign announcements, win-back, loyalty milestones, event invitations. Marketing templates require explicit opt-in (a checkbox at signup or a documented consent record). Marketing templates are the most expensive category. Marketing templates have the strictest approval criteria — Meta rejects anything that reads "salesy" without clear opt-in language.

**Utility.** Transactional, account-related, post-purchase service-related. Appointment confirmations, service updates, invoice notifications, payment receipts, follow-up scheduling, recall notices. Utility templates are cheaper and approve faster but must genuinely relate to a transaction the customer initiated. A "your appointment is tomorrow" message is utility. A "your appointment is tomorrow — also we have a tyre special" message is marketing because it mixes promotional content with the utility purpose.

**Authentication.** One-time codes, login verification, password reset. Authentication templates have the lowest cost per send and the strictest content rules — they must contain only the auth code, expiration time, and "do not share this code" warning. Anything else makes them ineligible for the authentication category.

A template's category is set at submission and cannot be changed without re-submission. Meta increasingly auto-re-categorises templates that drift in purpose (a Utility template that includes promotional content gets auto-re-flagged Marketing on detection). SalisAuto's brand approach is to keep each template purpose-pure — Utility templates carry only utility content; promotional offers go through Marketing templates with explicit opt-in.

## 3. Template Catalogue by Category

### 3.1 Utility Templates

| Code | Name | Trigger | Variables |
|------|------|---------|-----------|
| WA-U01 | appointment_confirmation | Appointment created | `{{1}}` customer name, `{{2}}` vehicle, `{{3}}` date, `{{4}}` time, `{{5}}` branch |
| WA-U02 | appointment_reminder_24h | 24h before | `{{1}}` name, `{{2}}` vehicle, `{{3}}` time, `{{4}}` branch |
| WA-U03 | appointment_reminder_2h | 2h before | `{{1}}` name, `{{2}}` time |
| WA-U04 | service_started | Job moved to In Progress | `{{1}}` name, `{{2}}` vehicle, `{{3}}` advisor name |
| WA-U05 | service_update | Mid-service status update | `{{1}}` name, `{{2}}` update text |
| WA-U06 | service_ready_for_pickup | Job ready | `{{1}}` name, `{{2}}` vehicle, `{{3}}` total, `{{4}}` pickup deadline |
| WA-U07 | invoice_issued | Invoice generated | `{{1}}` name, `{{2}}` invoice number, `{{3}}` total |
| WA-U08 | payment_received | Payment posted | `{{1}}` name, `{{2}}` invoice number, `{{3}}` amount, `{{4}}` method |
| WA-U09 | payment_failed | Payment failed | `{{1}}` name, `{{2}}` invoice number, `{{3}}` reason |
| WA-U10 | parts_arrived | Ordered parts received | `{{1}}` name, `{{2}}` part description, `{{3}}` next-step note |
| WA-U11 | service_postponed | Service rescheduled by workshop | `{{1}}` name, `{{2}}` new date, `{{3}}` reason summary |

**Example — WA-U02 (English):**
> Hi {{1}}, reminder: your {{2}} service is tomorrow at {{3}} at {{4}}. Reply CONFIRM to keep it, RESCHEDULE to change. — SalisAuto

**Example — WA-U02 (Arabic):**
> أهلًا {{1}}، تذكير: موعد صيانة {{2}} غدًا الساعة {{3}} في {{4}}. رد بـ CONFIRM للتأكيد أو RESCHEDULE للتعديل. — SalisAuto

### 3.2 Marketing Templates

| Code | Name | Trigger | Notes |
|------|------|---------|-------|
| WA-M01 | newsletter_excerpt | Monthly newsletter | Short teaser + link |
| WA-M02 | feature_announcement | New feature launch | Single product feature |
| WA-M03 | winback_offer | 90-day inactivity | Per-recipient cap |
| WA-M04 | seasonal_campaign | Specific campaign window | E.g., pre-summer AC service |
| WA-M05 | event_invite | Event week | LEAP, Automechanika, customer events |
| WA-M06 | partner_co_marketing | Joint campaign | Partner approval required |
| WA-M07 | loyalty_milestone | Tier upgrade | Bronze/Silver/Gold |
| WA-M08 | upsell_prompt | Usage trigger | E.g., near seat limit |
| WA-M09 | referral_programme | Referral programme launch | One per recipient per quarter |
| WA-M10 | satisfaction_survey_invite | Post-service follow-up | Linked to TX-12 email survey |
| WA-M11 | ramadan_greeting | Ramadan period | Single send during Ramadan |
| WA-M12 | eid_greeting | Eid Al-Fitr, Eid Al-Adha | Single send per Eid |
| WA-M13 | year_end_summary | Year-end | Workshop's annual recap |
| WA-M14 | customer_story_share | Story published | Opt-in customers only |

**Example — WA-M11 (Arabic):**
> كل عام وأنتم بخير من فريق SalisAuto. رمضان كريم. — للإيقاف، رد بـ STOP.

### 3.3 Authentication Templates

| Code | Name | Trigger | Variables |
|------|------|---------|-----------|
| WA-A01 | otp_verification | Account verification | `{{1}}` 6-digit code |
| WA-A02 | password_reset_code | Password reset | `{{1}}` code, `{{2}}` expiration minutes |
| WA-A03 | two_factor_login | Login MFA | `{{1}}` code, `{{2}}` expiration minutes |

**Example — WA-A01 (English):**
> Your SalisAuto verification code is {{1}}. Do not share this code. Expires in 10 minutes.

**Example — WA-A01 (Arabic):**
> رمز التحقق الخاص بك في SalisAuto: {{1}}. لا تشاركه مع أحد. ينتهي خلال 10 دقائق.

## 4. Variable Substitution and Header Components

WhatsApp templates have rigid structural rules:

- **Header** — Optional. Can be text (with at most one variable), media (image/video/document), or location.
- **Body** — Required. Up to 1024 characters. Can contain multiple variables in numbered placeholder format (`{{1}}`, `{{2}}`, etc.).
- **Footer** — Optional. Text-only, no variables, up to 60 characters. Typically used for opt-out instruction in Marketing templates.
- **Buttons** — Optional. Up to 3 quick-reply buttons or up to 2 call-to-action buttons (URL or phone).

Variables must be wrapped with literal content on both sides — Meta rejects templates where a variable appears at the very start or end of the body. This is to prevent unsubstituted variable abuse.

Media headers (image of the workshop, video of a service, document of an invoice) require approved sample media at submission time. Once approved, the sample is replaced at send time with the actual media URL.

## 5. Bilingual Authoring and Submission Workflow

Every template is created as a pair — an English version and an Arabic version — submitted to Meta separately because Meta treats them as separate templates with separate approval lifecycles. Meta allows assigning a "language code" to each (en, ar) so the runtime selects based on the recipient's stored language preference.

Authoring workflow:

1. **Brief.** Lifecycle marketing captures intent, category proposal, audience, trigger, variables, media.
2. **Drafting.** English and Arabic drafts written independently from the brief.
3. **Voice review.** Brand copywriter reviews both per `01_brand_voice_and_tone_guide.md`.
4. **Compliance review.** Legal validates category, opt-in/out language, claims.
5. **Submission.** Templates submitted via BSP API or Meta Business Manager. Both language variants submitted in the same batch.
6. **Tracking.** Submission ID logged with expected SLA (typically 24 hours for Utility, 48 hours for Marketing).
7. **Approval or rejection.** On approval, template activated in lifecycle platform. On rejection, rejection reason captured and revisions made.

## 6. Meta Approval Workflow and Common Rejection Reasons

The most common rejection reasons SalisAuto encounters and the documented fixes:

| Reason | Description | Fix |
|--------|-------------|-----|
| Category mismatch | Marketing content in Utility category | Re-categorise; remove promotional content |
| Variable misuse | Variable at start/end of body, or used to inject URL | Wrap variables with literal text; place URL in button |
| Promotional content in Utility | Mention of offers, discounts, sales in Utility | Move offer to a separate Marketing template |
| Missing opt-out (Marketing) | No clear way to stop receiving messages | Add footer: "Reply STOP to unsubscribe" |
| Unclear sample media | Media header sample is generic stock | Provide actual sample image representative of real send |
| Sensitive content | Health, financial advice, political | Reword neutrally |
| Bad translation | Arabic version reads as machine-translated | Rewrite per intent-first method |
| Excessive variables | Body is mostly variables with little static content | Add more static context |

Rejected templates can be revised and re-submitted. Repeated rejection for the same reason can negatively affect the WABA's overall quality posture.

## 7. Quality Rating and Recovery Playbook

Meta assigns each phone number a quality rating: Green (high), Yellow (medium), Red (low). The rating is driven by recipient signals — block rate, spam reports, message volume, response rate. A drop in rating triggers a messaging limit reduction (1K, 10K, 100K, unlimited tiers).

**Daily monitoring:**

- BSP dashboard reviewed every morning for quality-rating status.
- Per-template performance reviewed weekly: send count, delivery rate, read rate, block rate, complaint rate.
- A template with a block rate above 0.5% is flagged for review.
- A template with a read rate below 30% over 7 days is flagged for content review.

**Recovery playbook when quality drops to Yellow:**

1. Identify the offending template(s) — usually a Marketing template sent to a stale list.
2. Pause the offending template(s) immediately.
3. Reduce overall Marketing send volume by 50% for 7 days.
4. Re-validate opt-in records and suppress soft-bounce and non-engaged recipients.
5. Continue Utility and Authentication sending normally.
6. Monitor quality rating recovery — typically Yellow returns to Green within 14–21 days of corrective action.

**Recovery playbook when quality drops to Red:**

1. Immediate pause of all Marketing templates.
2. Audit the past 30 days of Marketing sends for category accuracy and opt-in validity.
3. Submit a corrective action plan to Meta if requested.
4. Resume Marketing with one template at a time, monitoring per-template metrics.
5. Consider transitioning some communications to a backup phone number if Red persists.

## 8. Cost Optimisation — Service Window and Conversation Pricing

WhatsApp's pricing model (as of 2024–2026) is conversation-based, with a 24-hour service window during which a customer-initiated conversation is free to respond to. SalisAuto's runtime logic optimises around this:

- **Service-window detection.** When a customer sends an inbound message, a 24-hour window opens. Any outbound message during that window is free.
- **Routing logic.** Where a service-window message can satisfy a notification (e.g., the customer just asked about pickup, the "service ready" notification fires inside the window), the runtime sends free-tier free-form messaging instead of a paid template.
- **Template vs free-form.** Outside the service window, only approved templates can be sent. Inside the window, free-form messages are allowed and free.
- **Conversation type pricing.** Marketing conversations cost more than Utility conversations, which cost more than Service conversations. Pricing varies by country — KSA pricing is published by Meta and updated annually.

The runtime tracks per-conversation cost and aggregates a daily cost report for finance.

## 9. Compliance — PDPL, Opt-In, and Opt-Out

WhatsApp Marketing requires explicit opt-in. SalisAuto's opt-in is captured at three points: account creation (a checkbox specifically for WhatsApp marketing, separate from email marketing), customer-portal preferences (granular per-channel opt-in), and at the start of any new programme (a "do you want to receive Ramadan greetings" type opt-in).

Opt-out mechanisms:

- Every Marketing template footer includes "Reply STOP to unsubscribe" (English) and "للإيقاف، رد بـ STOP" (Arabic).
- Inbound STOP messages are processed within 24 hours; recipient is suppressed from all Marketing templates and confirmed via a single suppression-confirmation message.
- Workshops can manage all their customers' WhatsApp preferences in the platform settings.
- PDPL data subject deletion requests propagate to the WhatsApp suppression list.

Authentication and Utility templates do not require opt-in beyond the implicit consent of having an account or having scheduled a service. They cannot be opted out of without closing the account.

## 10. Use Cases

**Use case 1: A customer books an appointment.** WA-U01 fires immediately. Twenty-four hours before the appointment WA-U02 fires. The customer replies CONFIRM. Two hours before, WA-U03 fires. When the technician starts work, WA-U04 fires. When ready, WA-U06 fires with the total. The customer arrives and pays. WA-U08 fires. All sends inside service windows are free; templates outside windows cost as Utility conversations.

**Use case 2: A new Marketing template gets rejected.** The lifecycle marketer sees the rejection in BSP dashboard: category mismatch. The template proposed Marketing copy framed as Utility. They split into two templates — a Utility version with the genuine appointment-related content, and a separate Marketing template for the offer with opt-in language. Both resubmitted; both approved within 48 hours.

**Use case 3: Quality rating drops to Yellow.** The Asset Librarian sees the BSP alert in the morning digest. Investigation shows a Marketing template sent to a 6-month-stale list had a 1.2% block rate. The template is paused, list is re-validated, the bulk Marketing schedule is halved for 7 days. Quality recovers to Green in 11 days.

**Use case 4: Ramadan greeting.** The lifecycle marketer schedules WA-M11 to send once during Ramadan. Recipients who have opted out of marketing don't receive it. Reply STOP processing remains active.

**Use case 5: A customer requests PDPL deletion.** Their phone number is added to a permanent suppression list. They no longer receive any template — Utility or Marketing — and any inbound from their number is logged but not auto-replied to.

## 11. Related Topics

- `01_brand_voice_and_tone_guide.md` — Voice rules applied to WhatsApp copy.
- `03_email_template_library.md` — Parallel template logic for email.
- `05_sms_template_library.md` — SMS as fallback for non-WhatsApp users.

## 12. Sources

- Meta WhatsApp Business Platform developer documentation.
- BSP partner documentation (360dialog, Twilio, Infobip, MessageBird).
- `_ORGANIZED/ui_screens/screen_docs/notifications.md`.
- SDAIA PDPL implementation guidance.
- Meta WABA quality rating documentation.

## 13. Audiences

- Lifecycle marketing manager (owner).
- Marketing operations engineer.
- BSP relationship owner.
- Brand copywriter.
- Legal/Compliance.
- Customer Success (recipient of escalations).
