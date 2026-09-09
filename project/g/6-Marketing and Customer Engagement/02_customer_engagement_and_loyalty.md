# Customer Engagement and Loyalty

| | |
|---|---|
| **Audience** | Customer success, marketing, product, garage managers configuring the customer experience |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_marketing_plan_summary.md](01_marketing_plan_summary.md) · [03_content_and_campaign_calendar.md](03_content_and_campaign_calendar.md) · `/c/docs/_WRITING/01_briefs/21_customer_experience_features.md` · `/c/docs/_WRITING/_PROJECT_PLANS/96_customer_lifecycle_email_library.md` |

## Summary

SALIS AUTO surrounds two kinds of customer with an engagement layer: the garage (the paying tenant) and the garage's own vehicle-owner customers. This document covers both. For vehicle owners it describes the channels, portals, loyalty tiers, referrals, reviews and AI-driven follow-up the platform provides. For tenants it summarises the lifecycle communication library and the owner referral programme that drive retention and expansion.

## Vehicle-owner engagement layer

### Entry points

| Entry point | Route | Notes |
|---|---|---|
| Customer portal (desktop) | `/portal/dashboard` (also `/customer-portal`) | My vehicles, upcoming appointments, active jobs, outstanding invoices, loyalty points |
| Customer mobile PWA | `/customer-app`, booking at `/customer-app/booking` | Bottom tab bar, phone-optimised |
| VIP / client portal | `/client` | B2B and high-value accounts: e-signature, live tracking, full history, in-portal chat at `/client/review-chat` |
| Public tracking link | `/track/:token` | No login; token delivered by SMS |
| Self-service kiosk | `/kiosk`, `/kiosk-checkin` | Large-button tablet UI for walk-ins |

Routing at login sends single-role accounts to their portal and offers a picker to multi-role users.

### Messaging channels

- **WhatsApp Business API** is the primary Saudi channel with pre-approved templates for appointment reminders, job completion alerts and invoice-ready notifications.
- **SMS** (Twilio) is the fallback with +966 enforcement; campaigns are managed at `/sms-campaigns`.
- **Email** and **in-portal chat** complete the set; each customer selects a preferred channel.
- Every status change is pushed in real time over WebSocket; the six customer-visible job statuses are Pending, In Progress, On Hold, Quality Check, Ready for Pickup, Delivered.

### Booking and self-service

Booking is a five-step wizard (vehicle → service type → date and time → notes → confirm) with a catalog of Oil Change, Tire Service, Brake Service, General Inspection and Other. Customers can reschedule or cancel with at least 2 hours' notice. Estimates are approved with SMS plus OTP e-signature. Invoices carry ZATCA QR codes and can be paid in the portal with saved payment methods and downloadable receipts; the brief lists Stripe and PayPal rails, while the partnership plan adds Mada, Apple Pay and STC Pay as the Saudi requirement `[confirm live rails]`.

### Loyalty programme

| Tier | Progression | Benefits |
|---|---|---|
| Bronze | Automatic enrolment on first invoice | Points on renewals, referrals, feedback |
| Silver | Usage milestones and referrals | Discounts, exclusive content, beta-feature early access |
| Gold | Higher milestones, referral count, feedback contributions | Plus dedicated support line, invite-only webinars, networking events |
| Platinum | Product-surface extension of the three-tier strategy | Top-tier recognition `[confirm benefits]` |

The strategy file defines three tiers (Bronze, Silver, Gold); the customer experience surface extends to four with Platinum. Points accrue on subscription renewals, referrals, training attendance, feature usage and feedback; redemption covers service discounts, exclusive content and branded merchandise.

### Referrals and reviews

Referral codes are generated in the portal and shared by WhatsApp, SMS or link; each successful referral credits both parties with bonus points. Reviews carry a 1 to 5 star rating, free text and optional photo, scoped to a completed service.

### AI-driven follow-up

- The 24/7 customer chatbot at `/ai-chatbot` runs on GPT-4o with the garage name, pricing, slot availability and the customer's vehicle history pre-loaded; it handles booking, status, technical questions and full Arabic conversation (87% accuracy in the brief). Conversations are stored for follow-up.
- Sentiment analysis at `/customer-feedback` scores every feedback submission (92% accuracy in the brief), extracts topics (service quality, wait time, staff, pricing), predicts a star rating and triggers a workflow: negative results alert the manager and create a callback task; positive results send a thank-you email and a referral nudge.
- CRM-driven reminders run across SMS, email and WhatsApp; recommended-maintenance reminders trigger by mileage or time and are searchable by VIN or plate.

## Tenant (garage) lifecycle engagement

### Lifecycle communication library (plan 96)

All templates exist in Arabic (primary) and English, with WhatsApp and SMS variants, documented tokens, owner, trigger, channel and cadence.

| Stage | Template families | Examples |
|---|---|---|
| Pilot | PILOT_001 to 010 | Welcome within 1 hour, day 1, 7, 14, 21 check-ins, day 28 decision call, day 30 follow-up or thank-you, extension offer |
| Paid onboarding | ONBOARD_001 to 009 | Welcome, kickoff recap, daily WhatsApp pulse days 2 to 7, week 2 check-in, activation reminder at day 14, day 30 review and escalation |
| Steady-state engagement | ENGAGE_001 to 008 | Monthly product update, quarterly newsletter, customer-hero recognition, feature spotlight, webinar and roundtable invites, academy invitation |
| Health interventions | HEALTH_001 to 007 | Yellow-signal CSM outreach, red-signal founder note, inactivity and ticket-density outreach, NPS detractor and passive follow-ups, champion turnover |
| Renewal | RENEW_001 onward | T-90 usage report, T-60 proposal, T-30 payment method, T-7 confirmation |
| Compliance and operational | COMPLY_001 to 005 | ZATCA certificate renewal alerts (T-30, T-7, T-1), failed-clearance summary, Phase 3 readiness, PDPL request acknowledgement, VAT-period reminder |
| Incident | INCIDENT_001 to 005 | Sev-1 holding statement, 30-minute updates, resolution, postmortem summary, Sev-2 acknowledgement |
| Billing | BILL_001 to 006 | Card expiry, three failed-payment attempts, suspension warning, suspended, reinstated |
| Account changes | ACCT_001 to 005 | User added or removed, role changed, branch added, ownership transfer |
| Referral and advocacy | REFER_001 to 003, ADVOCATE_001 to 003 | Programme intro, status, credit confirmation; case study, video testimonial and advisory board invitations |

Library KPIs: transactional open rate above 60%, engagement open rate above 35%, action click-through above 12%, WhatsApp deliverability above 98%, zero personalisation-token errors, fewer than 3 localisation defects per quarter. Templates with under 50 sends per quarter are sunset; the top 20 by volume are reviewed quarterly.

### Owner referral programme (plan 06)

An owner who refers another garage receives SAR 500 credit after the new garage's first paid month; the referred garage gets one extra month free; an opt-in public leaderboard runs among design partners. Target: referrals at 20% or more of new customers and 25% or more of pipeline by month 12. The referral prompt is sent at day 45 to active customers.

### Customer success rhythm

Monthly check-ins at months 1, 3 and 6; high-value clients get an onboarding specialist and a customer success manager with quarterly account reviews; a customer advisory board (plan 55) and a customer reference programme (plan 61) formalise advocacy. Annual CSAT survey methodology is in plan 91.

## Open items

- Confirm the live in-portal payment rails (card gateway vs Mada, Apple Pay, STC Pay).
- Confirm Platinum tier benefits and whether the public loyalty programme is three or four tiers.
- Confirm which lifecycle templates are already loaded in the marketing-automation tool versus documented only.
