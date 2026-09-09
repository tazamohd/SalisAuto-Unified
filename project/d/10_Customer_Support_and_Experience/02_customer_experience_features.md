# Customer Experience Features

| | |
|---|---|
| **Audience** | Customer success, support, product, marketing, sales engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_support_model_and_tiers.md](01_support_model_and_tiers.md) · [03_voice_of_customer_program.md](03_voice_of_customer_program.md) · [../06_Feature_Modules_and_Requirements/02_module_requirements_by_navigation_group.md](../06_Feature_Modules_and_Requirements/02_module_requirements_by_navigation_group.md) · [../12_Innovation_AI_and_Future_Trends/01_ai_strategy.md](../12_Innovation_AI_and_Future_Trends/01_ai_strategy.md) |

## Summary

SALIS AUTO surrounds the garage's end customers with a multi-channel experience layer: WhatsApp Business as the primary Saudi channel, SMS fallback, a self-service portal, a VIP client portal, a no-login tracking link, a tablet kiosk, a four-tier loyalty programme, referrals, photo reviews, a 24/7 AI chatbot, and sentiment-driven follow-up. This document catalogues those features, the entry points, the status model customers see, and the rules that govern them.

## Entry points

| Entry point | Route | Audience |
|---|---|---|
| Desktop customer portal | `/portal/dashboard` (also `/customer-portal`) | Retail customers after login at the public site |
| Mobile PWA | `/customer-app`, booking at `/customer-app/booking` | Customers on phones |
| VIP client portal | `/client` and sub-routes | High-value, corporate, and fleet accounts |
| Public tracking link | `/track/:token` | Anyone with the SMS-delivered token; no login |
| Self-service kiosk | `/kiosk`, `/kiosk-checkin` | Walk-ins on the in-shop tablet |

Login routing sends single-role accounts to their portal and shows a picker to multi-role users. The public landing and signup site is the company domain.

## Portal feature surface

| Area | Features |
|---|---|
| Dashboard | My Vehicles, Upcoming Appointments, Active Jobs, Outstanding Invoices, Loyalty Points |
| Vehicles | Registry, history, recommended maintenance by mileage or interval, searchable by VIN or plate |
| Appointments | Five-step booking wizard (vehicle → service type → date and time → notes → confirm); reschedule or cancel with at least 2 hours' notice |
| Estimates | Digital approval with e-signature (SMS OTP) recorded against the profile |
| Invoices and payments | Stripe and PayPal in the portal (Mada, Apple Pay, Google Pay in the payments module); saved methods; downloadable ZATCA-compliant receipts |
| Live tracking | Real-time job status via WebSocket; six customer-facing statuses: Pending, In Progress, On Hold, Quality Check, Ready for Pickup, Delivered |
| Service history | Filterable history with details; blockchain-hashed records where enabled |
| Chat | In-portal chat with the assigned service advisor (`/client/review-chat`) |
| Reviews | 1 to 5 stars, free text, optional photo, per completed service |
| Preferences | Communication channel choice: WhatsApp, SMS, or in-portal chat |

Service-type catalogue in booking: oil change, tyre service, brake service, general inspection, other (free text).

## Communication channels

| Channel | Role | Notes |
|---|---|---|
| WhatsApp Business API | Primary KSA channel | Pre-approved templates for appointment reminders, job completion, invoice ready |
| Twilio SMS | Fallback | +966 E.164 enforcement; admin surface at `/sms-campaigns`; bilingual templates for confirmations, reminders, vehicle ready, invoice, payment |
| Email | Campaigns and receipts | GetResponse or Gmail integration |
| In-app and push | Portal and PWA | Push tokens stored per device |
| Video | Video consultations and video estimates | Remote diagnosis and approval |

All customer-facing messages exist in Arabic and English; auto-reminders are driven by the CRM module across SMS, email, and WhatsApp.

## Loyalty, referrals, and reviews

- **Tiers.** Bronze → Silver → Gold → Platinum in the product surface (the strategy baseline is three tiers: Bronze, Silver, Gold). Enrolment is automatic on first invoice.
- **Earning.** Usage milestones, referrals, feedback contributions, and for business customers subscription renewals, training attendance, and feature use.
- **Redemption.** Service discounts, exclusive content, branded merchandise; Gold and above unlock a dedicated support hotline, invite-only webinars, and beta access.
- **Referrals.** Shareable codes via WhatsApp, SMS, or link; both parties credited on success.
- **Reviews.** Star rating with text and photo; sentiment analysis labels each and routes negatives to the manager queue.

## AI-powered engagement

| Feature | Behaviour |
|---|---|
| Customer AI chatbot (`/ai-chatbot`) | GPT-4o with an automotive system prompt loaded with garage name, current pricing, available slots, and the customer's vehicle history; handles booking, status, and common technical questions in Arabic and English; 87% accuracy, under 2 s; conversations stored for follow-up |
| Sentiment analysis (`/customer-feedback`) | Scores feedback positive, negative, or neutral; extracts topics (service quality, wait time, staff, pricing); predicts the star rating; 92% accuracy |
| Follow-up workflow | Negative: manager notified, callback task created. Positive: templated thank-you email and referral nudge |
| AI Service Advisor | Priority-ranked recommendations with a customer-communication script that advisors can send |

## In-shop experience

- **Kiosk check-in.** Large-button tablet UI; finds the appointment by plate or QR; prints a job-card reference; notifies staff.
- **Digital signage.** Waiting-area and workshop screens with promotions, the live job queue, safety messages, and scheduled content.
- **Digital walkaround.** Photo and video documentation at intake shared with the customer.
- **Gate pass.** Issued only on a fully paid invoice; verifiable by admin, manager, or advisor.

## Policies customers see

| Policy | Rule |
|---|---|
| Cancellation | At least 2 hours' notice |
| Estimate approval | Required before repair starts; digital signature recorded |
| Receipts | ZATCA QR on every invoice; 5-year archive accessible in portal |
| Data rights | Access, correction, deletion, and export per PDPL through the portal or support |
| Privacy | Communication preferences respected; opt-out for marketing |

## Measured experience outcomes

CSAT 4.6 / 5 (top driver: support responsiveness); NPS +62 (drivers: usability, support quality). Feature ratings: job scheduling 4.7, inventory 4.6, reporting 3.8, mobile experience 3.8. The last two are the known weak spots and are roadmap priorities.

## Open items

- Confirm whether Platinum is live in the loyalty engine or reserved for future use `[to confirm]`.
- Confirm the current list of payment rails exposed inside the customer portal versus the staff payments module.
