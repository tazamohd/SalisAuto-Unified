# Loyalty, Feedback, and Communication

| | |
|---|---|
| **Audience** | Marketing managers, customer success managers, service advisors, business owners, BDC specialists |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_customer_portal_and_mobile_app.md`, `../2. Core Functionalities/02_customers_vehicles_and_crm.md`, `../4. Emerging Technologies/01_ai_and_machine_learning.md`, `../9. Customization and Integration/02_integrations_and_api.md` |

## Summary

Retention is cheaper than acquisition, and SALIS AUTO builds the retention loop into the product: a loyalty programme that enrols on the first invoice, referral codes, reviews with AI sentiment analysis, and a multi-channel messaging layer with WhatsApp Business as the primary Saudi channel. This document explains each piece, how they connect, and the security caveat on the marketing endpoints.

## Loyalty programme

Enrolment is automatic on the first invoice. Loyalty programmes are created and managed at `/loyalty-program`, where staff define tiers, points rules, and rewards, view members, and track redemptions.

| Tier | Notes |
|---|---|
| Bronze | Entry tier on enrolment |
| Silver | Reached through spend, visits, or referrals |
| Gold | Unlocks dedicated support and invitations |
| Platinum | Present in the customer-experience documents; the product strategy file defines three tiers |

The fact sheet lists Bronze, Silver, and Gold with Platinum in CX documents; the handbook shows four and notes the discrepancy. Points accrue on renewals, referrals, training attendance, feature usage, and feedback contributions. Redemption options are service discounts, exclusive content, branded merchandise, a dedicated support line for Gold and above, invite-only webinars, and early access to beta features. Tier progression is driven by usage milestones, referral count, and feedback contributions.

## Referrals

Customers generate a referral code in the portal and share it by WhatsApp, SMS, or copy-link. When a referred customer completes a first service, both parties receive bonus points. The Referral Program screen tracks codes issued, conversions, and points awarded.

## Reviews and sentiment analysis

After a completed service the customer leaves a rating from 1 to 5 stars, free text, and an optional photo. Every submission goes through sentiment analysis at `/customer-feedback`, which scores the text positive, negative, or neutral, extracts topics such as service quality, wait time, staff behaviour, and pricing, and predicts the corresponding star rating with 92% reported accuracy.

| Sentiment | Automatic follow-up |
|---|---|
| Negative | Manager notified, callback task created |
| Positive | Templated thank-you email plus a referral-code nudge |
| Neutral | Logged for trend analysis |

Google My Business profiles connect at `/gmb` so public reviews sync into the same view, tenant-scoped, alongside portal reviews.

## Communication channels

| Channel | Role | Where configured |
|---|---|---|
| WhatsApp Business API | Primary Saudi channel with pre-approved templates for appointment reminders, job completion, and invoice ready | WhatsApp Messaging screen |
| SMS via Twilio | Fallback and campaigns; +966 E.164 enforced | `/sms-campaigns` |
| Email via Gmail integration | Invoices, confirmations, welcome, password reset, reminders, receipts, estimates | Email Marketing and Campaigns |
| Push | Web Push on the PWA; Firebase Cloud Messaging on planned native apps | Push subscriptions |
| In-portal chat | Direct dialogue with the assigned advisor | `/client/review-chat`, staff at `/support-chat-dashboard` |
| Call centre | Inbound calls logged and converted to bookings | `/call-center` |
| Video consultation | Advisor shows the fault to the customer | `/video-consultations` |
| AI chatbot | 24/7 booking, status, and technical questions in Arabic and English | `/ai-chatbot` |

Every message exists in Arabic and English. The customer's communication preference (WhatsApp, SMS, email, or in-portal chat) is stored on the profile and decides which channel reminders use. All customer-facing messages carry an unsubscribe path for marketing content.

## Reminders

Service and appointment reminders are configured once and run automatically: appointment confirmations the day before, maintenance reminders by date or mileage, and follow-ups after service. Staff can send a manual reminder for a specific customer. A no-show tracker records missed appointments so the garage can adjust confirmation timing. The briefs cite a 60% reduction in no-shows for early adopters who use automated reminders.

## Marketing campaigns and automation

| Screen | Purpose |
|---|---|
| Marketing Hub | Accounts, campaigns, tasks, and social conversations in one view |
| Email Marketing and Campaigns | Create, send, and review email campaigns with templates |
| SMS Campaigns | Draft or schedule, send, templates, delivery statistics |
| Marketing Automation at `/marketing-automation` | Trigger-based campaigns such as service-due or win-back, with analytics |
| Referral Program | Codes, sharing, analytics |
| Google My Business | Profiles, posts, review sync |

Campaign segments are built from customer and vehicle data such as last visit, vehicle age, or loyalty tier. The customer lifecycle email library in the project plans defines lifecycle messages from welcome to win-back that these tools can carry.

## Notification centre

The Notification Center at `/notification-center` gives every user an inbox with unread count, mark-as-read, delete, and per-user preferences. Push notifications are listed separately with their own unread count. Customers receive job status updates, technicians receive new assignments, managers receive approval requests, and everyone receives critical alerts.

## Security caveat on marketing endpoints

The endpoint catalog marks the marketing, SMS campaign, WhatsApp, and notification-center API routes as carrying no authentication guard in the modular catalog, apart from the WhatsApp webhook, which is intentionally public. Google My Business and push routes are authenticated. Administrators should confirm these routes are guarded before a production deployment exposes them, and treat this as a hardening item alongside the customer portal scoping described in Chapter 7.

## Measuring the loop

| Measure | Where to see it |
|---|---|
| Retention rate, churn, lifetime value | Customer analytics reports, Customer LTV Analysis |
| Review volume and average rating | Reviews view, GMB sync |
| Sentiment trend by topic | `/customer-feedback` |
| Campaign delivery, open, and response rates | SMS and WhatsApp statistics |
| Referral conversions | Referral Program analytics |
| No-show rate | Reminder tracker |

## Open items

- Final loyalty tier count for the current release `[to confirm]`.
- Authentication status of the marketing and notification-center routes in the production build `[to confirm]`.
- Whether WhatsApp templates are approved per tenant or shared platform-wide `[to confirm]`.
