# Customer Experience Features

SALIS AUTO surrounds every retail customer with a multi-channel experience layer: WhatsApp Business as primary KSA messaging channel, Twilio SMS as fallback, a self-service customer portal, an upgraded VIP client portal with e-signature, a public no-login tracking link, a tablet kiosk for walk-ins, a four-tier loyalty program, a referral engine, photo-attached reviews, a 24/7 AI chatbot, and sentiment-driven follow-up. All customer-facing messages exist in bilingual Arabic + English variants, all invoices carry ZATCA QR codes, and every status change is pushed in real time via WebSocket.

## Key facts

- Primary KSA channel: WhatsApp Business API with pre-approved templates (appointment reminders, job completion alerts, invoice ready notifications).
- SMS fallback: Twilio with `+966` enforcement; admin surface at `/sms-campaigns`.
- Customer Portal URL: `/portal/dashboard` (also reachable via `/customer-portal`).
- VIP / Client Portal URL: `/client` — adds e-signature, enhanced self-service, live tracking, full service history.
- Public Tracking Link: `/track/:token` — no login; token delivered by SMS.
- Self-Service Kiosk: `/kiosk` (and `/kiosk-checkin`) — large-button tablet UI for walk-ins.
- Customer Mobile App entry: `/customer-app`; booking at `/customer-app/booking`.
- Loyalty tiers: Bronze → Silver → Gold → Platinum (docs also reference 3-tier Bronze/Silver/Gold strategy file).
- Loyalty earning: subscription renewals, referrals, training attendance, feature usage, feedback contributions.
- Loyalty redemption: discounts, exclusive content, branded merch; Gold/Platinum unlock dedicated support, invite-only webinars, beta access.
- Referral codes are shareable from the portal and yield bonus loyalty points.
- Reviews: 1–5 stars + text + photo upload, scoped per completed service.
- AI Chatbot (`/ai-chatbot`): GPT-4o, 87% accuracy, handles booking, status, technical Q&A, full Arabic/English support.
- Sentiment Analysis (`/customer-feedback`): 92% accuracy; negative scores auto-alert manager, positive scores trigger thank-you email.
- Six job statuses surfaced to the customer: Pending, In Progress, On Hold, Quality Check, Ready for Pickup, Delivered.
- Communication preferences (WhatsApp vs SMS vs in-portal chat) are selectable per customer.
- In-portal chat lives at `/client/review-chat` for direct dialog with the assigned service advisor.
- Cancellation policy: customers must give at least 2 hours notice.
- Payment rails inside the portal: Stripe + PayPal, with saved payment methods and downloadable ZATCA-compliant receipts.
- Public landing for tracking and signup: `https://salisauto.net`.
- Auto-reminders driven by CRM module across SMS, email, WhatsApp.
- Recommended-maintenance reminders triggered by mileage or time interval, searchable by VIN or plate.

## Channels and entry points

The customer touches the platform through five distinct entry points: (1) the desktop browser at `https://salisauto.net` → Customer Login → `/portal/dashboard`; (2) the mobile-optimized PWA at `/customer-app`; (3) the VIP `/client` workspace for high-value or business accounts; (4) the unauthenticated `/track/:token` link delivered by SMS; and (5) the in-shop tablet kiosk at `/kiosk`. Routing logic at `/login-dashboard` auto-redirects single-role accounts to their primary portal and presents a picker for multi-role users.

## Portal feature surface

The customer dashboard exposes My Vehicles, Upcoming Appointments, Active Jobs, Outstanding Invoices, and Loyalty Points. Vehicle-scoped sections include `/client/appointments`, `/client/vehicles`, `/client/invoices`, `/client/live-tracking`, `/client/service-history`, and `/client/review-chat`. Booking is a five-step wizard (vehicle → service type → date/time → notes → confirm). Service-type catalog: Oil Change, Tire Service, Brake Service, General Inspection, Other (free-text). Customers can reschedule or cancel from the same screen subject to the 2-hour notice rule.

## Loyalty, referrals, reviews

Loyalty enrollment is automatic on first invoice. The platform's strategy file defines a three-tier base (Bronze/Silver/Gold), and the product surface extends this to four tiers (Bronze → Silver → Gold → Platinum). Tier progression is driven by usage milestones, referral count, and feedback contributions. Points accrue on subscription renewals, referrals, training-session attendance, and use of specific features. Redemption modes include service discounts, exclusive content, branded merchandise, dedicated support hotline (Gold+), invite-only webinars, and beta-feature early access. Referral codes generated in the portal are shareable via WhatsApp, SMS, or copy-link, and each successful referral credits both parties. Reviews carry 1–5 star rating, free text, and optional photo upload; sentiment analysis labels each review and routes negative ones to the manager queue.

## AI-powered engagement

The 24/7 customer-facing AI chatbot (`/ai-chatbot`) runs on GPT-4o with an automotive system prompt pre-loaded with garage name, current pricing, available slots, and the logged-in customer's vehicle history. It handles service questions, appointment booking, job-status queries, common technical questions ("knocking noise"), and full Arabic conversation. Conversations land in the `ai_chat_conversations` table for follow-up. Sentiment analysis on every feedback submission scores text positive/negative/neutral, extracts topics (service quality, wait time, staff behavior, pricing), predicts the corresponding star rating, and triggers a follow-up workflow: negative results notify the manager and create a callback task; positive results dispatch a templated thank-you email and a referral-code nudge.

## Additional content - 2026-06-15

The watcher routed 50 source file(s) into this topic on 2026-06-15 - composition: 45 .md, 5 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/title_project_proposal_assistance.md` - **Project Proposal Assistance**. --- title: "Project Proposal Assistance" date: 2024-05-19 tags: [Strategy] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/title_project_proposal_assistance_v2.md` - **Project Proposal Assistance**. --- title: "Project Proposal Assistance" date: 2024-05-19 tags: [Strategy] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/title_documents_20250308_105607_documents_20250308_105551_documents_20250308_105.md` - **Documents-20250308-105607-Documents-20250308-105551-Documents-20250308-105538-Documents-20250308-105522-Documents-20250308-105510-Documents - 20250308-060741 - have a project idea i**. --- title: "Documents-20250308-105607-Documents-20250308-105551-Documents-20250308-105538-Documents-20250308-105522-Documents-20250308-105510-Documents - 20250308-060741 - h...
- `_ORGANIZED/overview/title_documents_20250308_105607_documents_20250308_105551_documents_20250308_105_v4.md` - **Documents-20250308-105607-Documents-20250308-105551-Documents-20250308-105538-Documents-20250308-105522-Documents-20250308-105510-Documents - 20250308-060741 - have a project idea i**. --- title: "Documents-20250308-105607-Documents-20250308-105551-Documents-20250308-105538-Documents-20250308-105522-Documents-20250308-105510-Documents - 20250308-060741 - h...
- `_ORGANIZED/overview/title_documents_20250308_105607_documents_20250308_105551_documents_20250308_105_v7.md` - **Documents-20250308-105607-Documents-20250308-105551-Documents-20250308-105538-Documents-20250308-105522-Documents-20250308-105510-Documents - 20250308-060741 - have a project idea i**. --- title: "Documents-20250308-105607-Documents-20250308-105551-Documents-20250308-105538-Documents-20250308-105522-Documents-20250308-105510-Documents - 20250308-060741 - h...

Additional 45 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Sources

- `user_guides/customer_guide.md`
- `user_guides/portal_users_guide.md`
- `product_features/demo_sales_and_product_pitch.md`
- `product_features/ai_automation_and_workflows.md` (chatbot + sentiment)

## Audiences

- Customer Success and Loyalty program managers
- Marketing and CRM operators
- Customer-facing UX designers
- Sales engineers preparing customer-journey demos
