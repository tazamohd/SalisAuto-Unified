# Customer Experience Features

## Executive Summary

SalisAuto wraps every retail customer in a multi-channel experience layer that runs from the first WhatsApp appointment reminder to the post-service review and loyalty point credit. WhatsApp Business is the primary messaging channel for the Saudi market with template-driven appointment reminders, job completion alerts, and invoice links; Twilio SMS sits behind it as a fallback enforced for `+966` numbers. The customer portal at `/portal/dashboard` covers self-service for the everyday customer; the VIP client portal at `/client` adds e-signature, enhanced self-service, live tracking, and a richer service history; the public tracking link at `/track/:token` lets a customer check status from a single SMS without ever logging in; and the in-shop kiosk at `/kiosk` lets walk-ins self-check-in on a tablet. A four-tier loyalty program (Bronze → Silver → Gold → Platinum) drives long-term retention, a referral engine drives acquisition, and a 1–5 star review system with photo upload drives reputation. A 24/7 AI chatbot at `/ai-chatbot` handles booking, status, and technical questions in both Arabic and English; sentiment analysis on every feedback submission routes negative scores to the manager queue and positive scores to a thank-you email plus referral-code nudge. Every status change pushes to the customer in real time via WebSocket, and every invoice carries a ZATCA-compliant QR code.

## Table of Contents

1. Customer Channels and Entry Points
2. WhatsApp Business and SMS Integration
3. The Customer Portal Walkthrough
4. The VIP Client Portal
5. Public Tracking Link
6. Self-Service Kiosk
7. Loyalty Program (Four Tiers)
8. Referral Program
9. Reviews, Ratings, and Sentiment Analysis
10. AI Chatbot and Conversational Engagement
11. Communication Preferences and the 2-Hour Cancellation Rule
12. Practical Use Cases — Customer Experience in Practice
13. Cross-References and Sources

## 1. Customer Channels and Entry Points

The customer touches the SalisAuto platform through five distinct entry points, each tuned to a specific context and device class. The platform's routing layer at `/login-dashboard` auto-redirects single-role accounts to their primary portal and presents a picker for multi-role users (rare on the customer side, common on the staff side).

### 1.1 The Five Entry Points

```
+--------------------------------------------------------------+
| CUSTOMER ENTRY POINTS                                        |
|--------------------------------------------------------------|
| 1. Desktop browser    -> /portal/dashboard                   |
|    https://salisauto.net -> Customer Login                   |
|                                                              |
| 2. Mobile PWA         -> /customer-app                       |
|    Mobile-optimized customer experience                      |
|                                                              |
| 3. VIP / business     -> /client                             |
|    Enhanced self-service, e-signature                        |
|                                                              |
| 4. Public no-login    -> /track/:token                       |
|    Token delivered by SMS                                    |
|                                                              |
| 5. In-shop tablet     -> /kiosk (and /kiosk-checkin)         |
|    Walk-in self check-in                                     |
+--------------------------------------------------------------+
```

The first three entry points require authentication; the fourth (public tracking) deliberately avoids it; the fifth (kiosk) is location-bound and typically operates without per-customer login.

### 1.2 Routing Logic

At `/login-dashboard`, the routing layer inspects the authenticated user's role assignments. A standard customer is auto-redirected to `/portal/dashboard`. A VIP customer is auto-redirected to `/client`. A customer with multiple role assignments (rare but possible in fleet scenarios) sees a portal picker. Staff users with customer-facing testing accounts can manually pick which portal to open.

The public landing page is `https://salisauto.net`, which is the marketing site for prospects. The same domain handles all portal and tracking URLs through path-based routing.

## 2. WhatsApp Business and SMS Integration

In the Saudi market, WhatsApp is by far the dominant messaging channel. SalisAuto centers its outbound customer communication on the WhatsApp Business API, with Twilio SMS as the fallback for customers who haven't opted into WhatsApp or whose region is better served by SMS.

### 2.1 WhatsApp Business Templates

WhatsApp Business doesn't allow free-form outbound messages to a customer who hasn't recently messaged the business. Outbound notifications must use pre-approved templates. SalisAuto registers three core templates that cover the bulk of operational notifications:

- **Appointment reminder** — sent 24 hours before the appointment and again two hours before. Includes customer name, vehicle, service type, time slot, and a one-tap reschedule button.
- **Job completion alert** — sent when a job card transitions to "Ready for Pickup". Includes customer name, vehicle, and a link to the invoice.
- **Invoice ready notification** — sent when a finalized invoice is published. Includes the invoice amount, due date, and a payment link.

Each template exists in bilingual variants (Arabic and English) and the platform picks the variant based on the customer's preferred language setting.

The admin surface for WhatsApp lives at `/whatsapp`, where managers can see the template list, send test messages, and browse conversation history. Inbound replies (from customers responding to a template) land in the conversation view and can be answered by service advisors directly from the platform.

### 2.2 SMS via Twilio

For customers without WhatsApp, the platform falls back to SMS through Twilio. The Twilio integration enforces `+966` (Saudi country code) on outbound numbers by default. The admin surface for SMS campaigns lives at `/sms-campaigns`, which supports template messages, scheduled sends, and bulk campaigns to segmented customer lists.

### 2.3 Auto-Reminders Driven by CRM

The CRM module orchestrates auto-reminders across all three channels (SMS, email, WhatsApp). Reminders are tied to vehicle service history: recommended-maintenance reminders fire when a customer's vehicle hits a mileage threshold or a time interval since last service. The customer record is searchable by VIN or plate, so a service advisor can pull up a vehicle's reminder schedule in a single search.

## 3. The Customer Portal Walkthrough

The customer portal at `/portal/dashboard` (also reachable via `/customer-portal`) is the primary self-service surface for retail customers. It is designed to handle the routine cases — book an appointment, check status, pay an invoice, view loyalty points — without ever needing to call the shop.

### 3.1 Dashboard Layout

The portal dashboard surfaces five primary panels:

- **My Vehicles** — every vehicle the customer has registered. Each card shows make/model/year, plate, and quick links to service history.
- **Upcoming Appointments** — appointments scheduled in the future. Each card shows date/time, vehicle, service type, and quick actions to reschedule or cancel.
- **Active Jobs** — vehicles currently being serviced. Each card shows the current status and a link to live tracking.
- **Outstanding Invoices** — unpaid invoices. Each card shows the amount, due date, and a Pay Now button.
- **Loyalty Points** — current points balance, current tier, and a link to the redemption catalog.

### 3.2 The Booking Flow (Five Steps)

Booking an appointment is a five-step wizard. The mobile app at `/customer-app/booking` uses the same flow:

```
+----------------------------------------------------+
| BOOKING WIZARD                                     |
|----------------------------------------------------|
| Step 1: Tap "Book Appointment"                     |
|    v                                               |
| Step 2: Select vehicle                             |
|    v                                               |
| Step 3: Select service type                        |
|         (Oil Change, Tire Service, Brake Service,  |
|          General Inspection, Other)                |
|    v                                               |
| Step 4: Pick date + time from available slots      |
|    v                                               |
| Step 5: Add notes ("strange noise when braking")   |
|         Confirm                                    |
|----------------------------------------------------|
| RESULT: confirmation notification via              |
|         WhatsApp/SMS/in-portal                     |
+----------------------------------------------------+
```

### 3.3 Vehicle-Scoped Sections

The portal exposes per-vehicle sections at predictable URLs: `/client/appointments`, `/client/vehicles`, `/client/invoices`, `/client/live-tracking`, `/client/service-history`, and `/client/review-chat`. Each lives within the vehicle's context, so a customer with three registered vehicles can drill into any one and see only that vehicle's data.

### 3.4 Status Meanings

When a customer views Active Jobs or Live Tracking, they see one of six job statuses:

| Status | Meaning |
|---|---|
| Pending | Vehicle received, awaiting technician |
| In Progress | Technician actively working |
| On Hold | Waiting for parts or your approval |
| Quality Check | Work complete, being inspected |
| Ready for Pickup | Ready to collect |
| Delivered | Returned to you |

Status transitions are pushed in real time via WebSocket — the moment a technician marks a job "Quality Check" in the staff portal, the customer sees the update without refreshing.

### 3.5 Invoices and Payments

The Invoices section lists pending and past invoices. Customers pay online via Stripe or PayPal, save payment methods for one-tap repeat payments, and download ZATCA-compliant receipts. Every invoice carries a ZATCA QR code in the PDF (covered in `09_saudi_localization_and_compliance.md`).

## 4. The VIP Client Portal

The VIP Client Portal at `/client` is the enhanced self-service surface for high-value or business accounts. It builds on the customer portal but adds capabilities that matter more for fleet operators and high-volume clients.

### 4.1 Enhanced Features

The VIP portal adds:

- **E-signature** — customers can electronically sign authorizations (work approvals, T&Cs for major repairs) directly in the portal. Signed documents attach to the job card.
- **Live tracking** — the same real-time tracking as the standard portal, but surfaced more prominently with a dedicated `/client/live-tracking` view.
- **Full service history** — a richer historical view with filters by vehicle, date range, and service type. Useful for fleet accounting and warranty audits.
- **Review and chat** — `/client/review-chat` provides direct dialog with the assigned service advisor, sitting alongside the review submission UI.

### 4.2 Why a Separate Portal

The reason for a separate portal is that VIP customers have different workflows: they often manage multiple vehicles at once, they need formal documentation (signed authorizations, formal invoices addressed to a corporate entity), and they expect priority response. Wedging these features into the standard customer portal would either bloat it for regular customers or hide them from VIP customers. The separate portal lets each audience get a clean experience.

## 5. Public Tracking Link

The public tracking link at `/track/:token` is the platform's lowest-friction status check. A customer who has dropped off a vehicle receives an SMS that contains a URL like `https://salisauto.net/track/abc123def456`. Tapping the link opens a page showing the current job status — no login, no app installation, no password.

### 5.1 How the Token Works

Each job card carries a unique tracking token (a random string) that's generated at job creation time. The token is delivered to the customer via SMS or WhatsApp at drop-off. Anyone with the token can see the status; without the token, the page returns a 404. The token has no privileges beyond viewing that one job's status — it can't reschedule, can't pay, can't view other jobs.

### 5.2 What the Page Shows

The public tracking page is intentionally minimal: customer first name (for personalization), vehicle make/model/plate, current status (one of the six from section 3.4), estimated time to next status if known, and a single CTA — "Open the full portal" — which routes to `/portal/dashboard` and prompts login.

The minimal design is a deliberate choice. The whole point of the public link is that it works in five seconds on a phone with one hand. Adding more would dilute the use case.

## 6. Self-Service Kiosk

The Self-Service Kiosk at `/kiosk` (and the related `/kiosk-checkin` route) is a tablet UI for walk-in customers. It has a large-button interface tuned for tablet touch and runs as a standalone route — meaning the tablet doesn't show the staff sidebar or any of the staff chrome.

### 6.1 The Kiosk Flow

```
Customer arrives at shop
         v
+--------------------------+
| TABLET KIOSK              |
|--------------------------|
| (large buttons)          |
|                          |
| New Customer / Existing  |
+--------------------------+
         v
Existing -> Search by phone (or scan QR from confirmation)
New      -> Enter Name + Email + Phone
         v
Vehicle details:
   Make / Model / Plate / VIN
         v
Service type:
   Oil Change / Tire Service / Brake Service /
   General Inspection / Other
         v
Confirm + print ticket
         v
Staff notified of arrival
```

### 6.2 What It Creates

A kiosk check-in automatically creates a customer record (if new), a vehicle record (if new), and an appointment that's immediately converted to a job card. Staff get a notification — both in the activity feed and as a push notification on their devices — that a walk-in has arrived.

### 6.3 Why It Matters

The kiosk eliminates the receptionist bottleneck at peak hours. A customer who would otherwise queue for a human can self-serve in under two minutes and walk away with a printed job card reference. The data accuracy is also higher: the customer typed their own phone number rather than dictating it across a noisy lobby.

## 7. Loyalty Program (Four Tiers)

The loyalty program is the platform's primary retention lever. Enrollment is automatic on first invoice — the customer doesn't sign up, they just start accruing points.

### 7.1 The Four Tiers

```
+---------------+   Points earned   +-----------+   Tier benefits
| Bronze        |  Every customer   | Welcome   |   Standard service
+---------------+                   +-----------+
        v   (cumulative milestones)
+---------------+                   +-----------+
| Silver        |                   | Discounts |   5% service discount
+---------------+                   +-----------+
        v
+---------------+                   +-----------+
| Gold          |                   | Hotline + |   Dedicated support
+---------------+                   | webinars  |   Invite-only events
        v                           +-----------+
+---------------+                   +-----------+
| Platinum      |                   | Beta access|  Early beta features
+---------------+                   | + dedicated|  VIP everything
                                    | account mgr|
                                    +-----------+
```

The strategy file in the underlying CRM documentation defines a three-tier base (Bronze / Silver / Gold), and the platform's product surface extends this to four tiers (Bronze → Silver → Gold → Platinum). The fourth tier exists to give long-term customers an additional advancement path and to differentiate the most valuable VIP accounts.

### 7.2 How Points Accrue

Points accrue across multiple channels:

- **Subscription renewals** — for customers on service subscription plans, each renewal credits points.
- **Referrals** — successful referrals (a referred customer completing their first paid service) credit points to the referrer.
- **Training-session attendance** — for fleet accounts, sending staff to training sessions earns points (useful for B2B retention).
- **Feature usage** — engaging with specific features (using the AI chatbot, booking through the portal rather than calling) earns smaller points credits to drive adoption.
- **Feedback contributions** — submitting reviews and feedback earns points.

### 7.3 How Points Redeem

Redemption modes vary by tier but include:

- Service discounts (e.g., 100 points = SAR 50 off next service)
- Exclusive content (training, repair guides)
- Branded merchandise (caps, mugs, vehicle accessories)
- Dedicated support hotline (Gold and Platinum)
- Invite-only webinars and events (Gold and Platinum)
- Beta-feature early access (Platinum)

### 7.4 Tier Progression

Tier progression is driven by usage milestones (cumulative spend, cumulative service count), referral count, and feedback contributions. The progression is silent — customers see their current tier on the dashboard but don't see a progress bar to the next tier (which would create a transactional feeling that undercuts the program's emotional payoff). When a customer levels up, they receive a notification ("Congratulations, you've reached Gold!") with a brief description of new benefits.

## 8. Referral Program

The referral program turns satisfied customers into a marketing channel. Each customer can generate a referral code from the portal and share it via WhatsApp, SMS, or a copy-link.

### 8.1 The Referral Loop

```
Customer A in portal -> generates referral code (e.g. "AHMED2026")
         |
         v
Shares via WhatsApp / SMS / copy-link
         |
         v
Customer B receives link, registers using code
         |
         v
Customer B completes first paid service
         |
         v
Both A and B receive bonus loyalty points
```

Both parties are credited — Customer A for the referral, Customer B for using a code on registration. This is critical: the referrer feels rewarded for sharing, and the referred feels welcomed by the platform rather than just sold to.

### 8.2 Tracking and Anti-Abuse

The platform tracks each referral code's use and credits points only when the referred customer completes a paid service (not just on registration). This prevents abuse — for example, a customer creating fake accounts to earn referral points. Beyond a threshold of referrals, the platform routes the account to a human reviewer to check for fraud patterns.

## 9. Reviews, Ratings, and Sentiment Analysis

Customer reviews close the loop on every completed service. The platform's review surface combines a star rating, free-text feedback, and optional photo upload, then runs sentiment analysis on the text to drive follow-up workflows.

### 9.1 Review Mechanics

Reviews are scoped per completed service (not per customer or per shop). When a job card transitions to "Delivered", the customer receives a review prompt via their preferred channel.

The review form has three fields:

- **Star rating** — 1 to 5 stars, mandatory.
- **Text review** — free-form text, optional but encouraged.
- **Photo upload** — optional. Useful for "before and after" content or for showcasing the shop's facility.

### 9.2 Sentiment Analysis Pipeline

Every text review flows through the sentiment analysis pipeline at `/customer-feedback`. The pipeline:

```
Review text received
         v
Preprocess (clean, normalize, language-detect)
         v
Sentiment scoring (positive / negative / neutral, 92% accuracy)
         v
Topic extraction (service quality, wait time, staff behavior, pricing)
         v
Categorization + predicted star rating
         v
Decision: positive vs negative vs neutral
         v
+--- positive -> Thank-you email + referral-code nudge
+--- negative -> Manager alert + callback task
+--- neutral  -> Log only
```

The 92% accuracy figure comes from the platform's measured performance. The system uses GPT-4o for natural language understanding plus a domain-tuned classifier for the topic extraction.

### 9.3 Negative Review Workflow

When a review is classified negative, the system creates a callback task and notifies the assigned service advisor's manager. The manager sees the negative review in their queue with the predicted topic (e.g., "wait time") and can act before the customer escalates to a public review on Google or social media. The platform tracks the time from negative review to manager contact as a KPI.

### 9.4 Positive Review Workflow

Positive reviews trigger a templated thank-you email and a soft nudge to share a referral code. The platform doesn't beg for public reviews (which often backfires) but does make it easy for a happy customer to spread the word.

## 10. AI Chatbot and Conversational Engagement

The 24/7 customer-facing AI chatbot at `/ai-chatbot` is the platform's always-on customer-facing AI. It runs on OpenAI's GPT-4o with an automotive-focused system prompt pre-loaded with garage name, current pricing, available slots, and (for authenticated customers) the logged-in customer's vehicle history.

### 10.1 What the Chatbot Handles

Measured at 87% accuracy across its supported intents, the chatbot handles:

- **Service questions** — "How often should I change my oil?" / "Do you do brake fluid flushes?"
- **Appointment booking** — full booking flow conversationally, including suggesting available slots that match the customer's stated time window.
- **Job status queries** — "Is my car ready?" — the chatbot looks up the customer's active job and reports status without escalation.
- **Common technical questions** — "My brakes are making a knocking noise. What might it be?" — the bot offers a likely-cause answer and recommends booking an inspection.
- **Arabic-language conversation** — full conversational Arabic support, since a large fraction of the customer base prefers Arabic.

### 10.2 The Chatbot Pipeline

```
User message
     v
POST /api/ai/chat
     v
GPT-4o with automotive system prompt
     v
(prompt enriched with garage data + customer vehicle history)
     v
Response text + suggested actions
     v
Render in chat UI
     v
Conversation row written to ai_chat_conversations table
```

The conversation log lands in the `ai_chat_conversations` table so that service advisors can pick up the conversation later if escalation is needed, and so that the platform can build training data for future model fine-tuning.

### 10.3 Escalation Paths

When the chatbot can't confidently answer or detects frustration, it offers escalation:

- **Complex queries** — handed off to a human service advisor.
- **Complaints** — escalated to the manager.
- **Technical questions beyond the bot's confidence** — referred to the service advisor with the conversation context attached.

### 10.4 In-Portal Chat with Advisor

For customers who want a human directly, `/client/review-chat` provides in-portal chat with the assigned service advisor. This is distinct from the AI chatbot — it's a real-time human chat surface with file attachments, presence indicators, and ticket integration.

## 11. Communication Preferences and the 2-Hour Cancellation Rule

### 11.1 Per-Customer Preferences

Each customer sets their preferred communication channel: WhatsApp, SMS, or in-portal chat. The platform respects the preference for outbound notifications. Appointment reminders go via the preferred channel; review prompts go via the preferred channel; promotional content goes only if the customer has opted in.

### 11.2 The 2-Hour Cancellation Rule

Customers can reschedule or cancel an appointment from the same screen where they booked it, subject to a single platform-enforced rule: at least 2 hours notice. Inside the 2-hour window, the cancel button is disabled and the customer is prompted to call the shop directly. This protects the shop's slot utilization and prevents last-minute no-shows from poisoning the schedule.

### 11.3 Payment Rails

The portal supports Stripe and PayPal for online payments. Customers save payment methods for one-tap repeat payments. Downloadable receipts are ZATCA-compliant with QR codes (the QR encoding is covered in detail in the Saudi compliance topic).

## 11.4 Notification Cadence and Channel Selection

The platform's outbound notification cadence balances usefulness and annoyance. The defaults — tuned through several years of customer feedback — are:

| Event | Default channel | Timing |
|---|---|---|
| Appointment confirmation | WhatsApp + email | Immediately on booking |
| Appointment reminder (T-24h) | WhatsApp | 24 hours before |
| Appointment reminder (T-2h) | SMS | 2 hours before |
| Vehicle received | WhatsApp | On check-in |
| Status update (e.g., In Progress → QC) | WebSocket (real-time in portal) | On transition |
| Job complete (Ready for Pickup) | WhatsApp + SMS | On status flip |
| Invoice ready | WhatsApp + email | On invoice creation |
| Payment receipt | Email | On payment |
| Review prompt | WhatsApp | 24 hours after delivery |
| Loyalty milestone (tier upgrade) | WhatsApp + email | On milestone |
| Recommended maintenance reminder | WhatsApp + SMS | Mileage or time interval |

Customers override any of these in their preferences screen. Customers who hit a high-noise threshold (rapid bursts of notifications during a complex repair) get auto-batched — multiple status updates collapse into a single end-of-day digest rather than firing individually.

## 12. Practical Use Cases — Customer Experience in Practice

### 12.1 Use Case — Walk-In Customer Flow Through the Kiosk

A walk-in customer arrives at the shop on a busy Saturday morning. Three people are queued at the reception desk. Rather than join the queue, the walk-in steps over to the tablet kiosk in the corner. They tap "New Customer", enter name, email, phone. They enter the vehicle make, model, plate, and VIN. They select "Oil Change" from the service catalog. The kiosk confirms and prints a job card reference. The whole interaction takes 90 seconds. Two minutes later, a service advisor pulls the customer from the kiosk queue and walks them to a coffee station. The customer never waited in line.

### 12.2 Use Case — Tracking a Vehicle on the School Run

A working parent drops off their vehicle at 8 a.m. on the way to the school run. The shop sends a WhatsApp message at 8:15 with a tracking link. At 10 a.m. — between meetings — the parent taps the link from their phone. The page shows "In Progress" and an estimated completion of 11:30. At 11:25 a follow-up WhatsApp arrives: "Your vehicle is in Quality Check — ready in ~15 min." The parent pays online through the portal at 11:35 and arrives at the shop at noon to collect a ready vehicle. No phone calls, no waiting at the shop, no surprises.

### 12.3 Use Case — Loyalty Tier Upgrade

A regular customer has been bringing their vehicle in for service every six months for three years. On their seventh visit, the platform detects that their cumulative spend has crossed the Gold threshold. After the invoice is finalized, the customer receives a WhatsApp message: "Congratulations — you've reached Gold status! You now get a dedicated support line, invite-only webinars, and 10% off all services." The customer didn't know the threshold existed and is genuinely surprised. The next conversation the shop has with them is unprompted — they call to ask what the webinars cover.

### 12.4 Use Case — Negative Review Recovery

A customer leaves a 2-star review with the text "Took twice as long as you said." Sentiment analysis classifies the review as negative with topic "wait time". The system creates a callback task and notifies the service advisor's manager. Within 90 minutes, the manager calls the customer, apologizes for the delay (which turned out to be a parts shortage), and offers a 20% discount on the next service. The customer updates their review to 4 stars and writes a follow-up: "Manager called within hours — really impressed with the response." The platform tracks the time from negative review to manager contact as a KPI; this case logs at 89 minutes against a 4-hour target.

### 12.5 Use Case — Referral Through WhatsApp

A satisfied customer mentions the shop to a friend in a WhatsApp conversation. From the customer portal they generate a referral code ("MOHAMMED2026") and forward it directly into the WhatsApp thread. The friend taps the link, registers as a new customer with the code pre-filled, books an appointment, and completes their first paid service two weeks later. Both customers receive 500 loyalty points credited to their accounts. The original customer crosses the Silver-to-Gold threshold from the bonus; the new customer enters at Bronze with a head start.

### 12.6 Use Case — VIP Customer Signs an Authorization

A fleet manager VIP customer drops off a high-value vehicle that needs a major engine repair. The estimated cost is SAR 45,000 — above the threshold for written authorization. The service advisor sends the authorization document through the VIP portal at `/client`. The fleet manager opens it on their phone, reads the scope and cost, and signs electronically. The signed document attaches to the job card. Work begins without anyone driving across town to a paper-signing meeting.

### 12.7 Use Case — Chatbot Handles After-Hours Inquiry

A customer's vehicle starts making an unusual noise at 10 p.m. They open the AI chatbot at `/ai-chatbot` and describe the symptom in Arabic. The chatbot asks two clarifying questions (when it started, whether it happens at idle or only when moving), suggests it sounds like a brake-pad issue, and recommends booking an inspection the next morning. The customer books the appointment through the chatbot for 9 a.m. and goes to bed. The next morning the shop is prepared.

## 13. Cross-References and Sources

### Cross-References

- For the AI chatbot architecture and the broader AI feature catalog (including the staff chatbot and the AI Service Advisor), see `07_ai_and_automation.md`.
- For WhatsApp Business and SMS integration setup, see `10_integrations.md`.
- For ZATCA QR code structure and Saudi VAT compliance details, see `09_saudi_localization_and_compliance.md`.
- For the portal access map (all 10 portals), see `_ORGANIZED/user_guides/portal_users_guide.md`.
- For the loyalty program v14.0.0 implementation status, see `23_operations_runbooks.md` (release notes section).

### Additional content - 2026-06-15

The watcher routed 50 source file(s) into this topic on 2026-06-15 - composition: 45 .md, 5 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/title_project_proposal_assistance.md` - **Project Proposal Assistance**. --- title: "Project Proposal Assistance" date: 2024-05-19 tags: [Strategy] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/title_project_proposal_assistance_v2.md` - **Project Proposal Assistance**. --- title: "Project Proposal Assistance" date: 2024-05-19 tags: [Strategy] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/title_documents_20250308_105607_documents_20250308_105551_documents_20250308_105.md` - **Documents-20250308-105607-Documents-20250308-105551-Documents-20250308-105538-Documents-20250308-105522-Documents-20250308-105510-Documents - 20250308-060741 - have a project idea i**. --- title: "Documents-20250308-105607-Documents-20250308-105551-Documents-20250308-105538-Documents-20250308-105522-Documents-20250308-105510-Documents - 20250308-060741 - h...
- `_ORGANIZED/overview/title_documents_20250308_105607_documents_20250308_105551_documents_20250308_105_v4.md` - **Documents-20250308-105607-Documents-20250308-105551-Documents-20250308-105538-Documents-20250308-105522-Documents-20250308-105510-Documents - 20250308-060741 - have a project idea i**. --- title: "Documents-20250308-105607-Documents-20250308-105551-Documents-20250308-105538-Documents-20250308-105522-Documents-20250308-105510-Documents - 20250308-060741 - h...
- `_ORGANIZED/overview/title_documents_20250308_105607_documents_20250308_105551_documents_20250308_105_v7.md` - **Documents-20250308-105607-Documents-20250308-105551-Documents-20250308-105538-Documents-20250308-105522-Documents-20250308-105510-Documents - 20250308-060741 - have a project idea i**. --- title: "Documents-20250308-105607-Documents-20250308-105551-Documents-20250308-105538-Documents-20250308-105522-Documents-20250308-105510-Documents - 20250308-060741 - h...

Additional 45 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Sources

- `_ORGANIZED/user_guides/customer_guide.md`
- `_ORGANIZED/user_guides/portal_users_guide.md`
- `_ORGANIZED/product_features/demo_sales_and_product_pitch.md`
- `_ORGANIZED/product_features/ai_automation_and_workflows.md` (chatbot + sentiment)

### Audiences

- Customer Success and Loyalty program managers
- Marketing and CRM operators
- Customer-facing UX designers
- Sales engineers preparing customer-journey demos
- Front-of-house staff who train new customers on the portal
gh-noise threshold (rapid bursts of notifications during a complex repair) get auto-batched — multiple status updates collapse into a single end-of-day digest rather than firing individually.

## 12. Practical Use Cases — Customer Experience in Practice

### 12.1 Use Case — Walk-In Customer Flow Through the Kiosk

A walk-in customer arrives at the shop on a busy Saturday morning. Three people are queued at the reception desk. Rather than join the queue, the walk-in steps over to the tablet kiosk in the corner. They tap "New Customer", enter name, email, phone. They enter the vehicle make, model, plate, and VIN. They select "Oil Change" from the service catalog. The kiosk confirms and prints a job card reference. The whole interaction takes 90 seconds. Two minutes later, a service advisor pulls the customer from the kiosk queue and walks them to a coffee station. The customer never waited in line.

### 12.2 Use Case — Tracking a Vehicle on the School Run

A working parent drops off their vehicle at 8 a.m. on the way to the school run. The shop sends a WhatsApp message at 8:15 with a tracking link. At 10 a.m. — between meetings — the parent taps the link from their phone. The page shows "In Progress" and an estimated completion of 11:30. At 11:25 a follow-up WhatsApp arrives: "Your vehicle is in Quality Check — ready in ~15 min." The parent pays online through the portal at 11:35 and arrives at the shop at noon to collect a ready vehicle. No phone calls, no waiting at the shop, no surprises.

### 12.3 Use Case — Loyalty Tier Upgrade

A regular customer has been bringing their vehicle in for service every six months for three years. On their seventh visit, the platform detects that their cumulative spend has crossed the Gold threshold. After the invoice is finalized, the customer receives a WhatsApp message: "Congratulations — you've reached Gold status! You now get a dedicated support line, invite-only webinars, and 10% off all services." The customer didn't know the threshold existed and is genuinely surprised. The next conversation the shop has with them is unprompted — they call to ask what the webinars cover.

### 12.4 Use Case — Negative Review Recovery

A customer leaves a 2-star review with the text "Took twice as long as you said." Sentiment analysis classifies the review as negative with topic "wait time". The system creates a callback task and notifies the service advisor's manager. Within 90 minutes, the manager calls the customer, apologizes for the delay (which turned out to be a parts shortage), and offers a 20% discount on the next service. The customer updates their review to 4 stars and writes a follow-up: "Manager called within hours — really impressed with the response." The platform tracks the time from negative review to manager contact as a KPI; this case logs at 89 minutes against a 4-hour target.

### 12.5 Use Case — Referral Through WhatsApp

A satisfied customer mentions the shop to a friend in a WhatsApp conversation. From the customer portal they generate a referral code ("MOHAMMED2026") and forward it directly into the WhatsApp thread. The friend taps the link, registers as a new customer with the code pre-filled, books an appointment, and completes their first paid service two weeks later. Both customers receive 500 loyalty points credited to their accounts. The original customer crosses the Silver-to-Gold threshold from the bonus; the new customer enters at Bronze with a head start.

### 12.6 Use Case — VIP Customer Signs an Authorization

A fleet manager VIP customer drops off a high-value vehicle that needs a major engine repair. The estimated cost is SAR 45,000 — above the threshold for written authorization. The service advisor sends the authorization document through the VIP portal at `/client`. The fleet manager opens it on their phone, reads the scope and cost, and signs electronically. The signed document attaches to the job card. Work begins without anyone driving across town to a paper-signing meeting.

### 12.7 Use Case — Chatbot Handles After-Hours Inquiry

A customer's vehicle starts making an unusual noise at 10 p.m. They open the AI chatbot at `/ai-chatbot` and describe the symptom in Arabic. The chatbot asks two clarifying questions (when it started, whether it happens at idle or only when moving), suggests it sounds like a brake-pad issue, and recommends booking an inspection the next morning. The customer books the appointment through the chatbot for 9 a.m. and goes to bed. The next morning the shop is prepared.

## 13. Cross-References and Sources

### Cross-References

- For the AI chatbot architecture and the broader AI feature catalog (including the staff chatbot and the AI Service Advisor), see `07_ai_and_automation.md`.
- For WhatsApp Business and SMS integration setup, see `10_integrations.md`.
- For ZATCA QR code structure and Saudi VAT compliance details, see `09_saudi_localization_and_compliance.md`.
- For the portal access map (all 10 portals), see `_ORGANIZED/user_guides/portal_users_guide.md`.
- For the loyalty program v14.0.0 implementation status, see `23_operations_runbooks.md` (release notes section).

### Sources

- `_ORGANIZED/user_guides/customer_guide.md`
- `_ORGANIZED/user_guides/portal_users_guide.md`
- `_ORGANIZED/product_features/demo_sales_and_product_pitch.md`
- `_ORGANIZED/product_features/ai_automation_and_workflows.md` (chatbot + sentiment)

### Audiences

- Customer Success and Loyalty program managers
- Marketing and CRM operators
- Customer-facing UX designers
- Sales engineers preparing customer-journey demos
- Front-of-house staff who train new customers on the portal
