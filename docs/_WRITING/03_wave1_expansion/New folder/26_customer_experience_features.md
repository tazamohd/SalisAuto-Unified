# Customer Experience Features

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_06_brand_marketing_assets`. Source: `_ORGANIZED/overview/customer_experience_features_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SALIS AUTO surrounds every retail customer with a multi-channel experience layer: WhatsApp Business as primary KSA messaging channel, Twilio SMS as fallback, a self-service customer portal, an upgraded VIP client portal with e-signature, a public no-login tracking link, a tablet kiosk for walk-ins, a four-tier loyalty program, a referral engine, photo-attached reviews, a 24/7 AI chatbot, and sentiment-driven follow-up. All customer-facing messages exist in bilingual Arabic + English variants, all invoices carry ZATCA QR codes, and every status change is pushed in real time via WebSocket. - Primary KSA channel: WhatsApp Business API with pre-approved templates (appointment reminders, job completion alerts, invoice ready notifications). - SMS fallback: Twilio with `+966` enforcement; admin surface at `/sms-campaigns`. - Customer Portal URL: `/portal/dashboard` (also reachable via `/customer-portal`). - VIP / Client Portal URL: `/client` — adds e-signature, enhanced self-service, live tra

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/customer_experience_features_v2.md` as material that belongs in theme `theme_06_brand_marketing_assets` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- Public Tracking Link: `/track/:token` — no login; token delivered by SMS. - Self-Service Kiosk: `/kiosk` (and `/kiosk-checkin`) — large-button tablet UI for walk-ins. - Customer Mobile App entry: `/customer-app`; booking at `/customer-app/booking`. - Loyalty tiers: Bronze → Silver → Gold → Platinum (docs also reference 3-tier Bronze/Silver/Gold strategy file).

## Connection to the parent theme

- Loyalty earning: subscription renewals, referrals, training attendance, feature usage, feedback contributions. - Loyalty redemption: discounts, exclusive content, branded merch; Gold/Platinum unlock dedicated support, invite-only webinars, beta access. - Referral codes are shareable from the portal and yield bonus loyalty points. - Reviews: 1–5 stars + text + photo upload, scoped per completed service.

## Differences from existing wave-1 expansions

- AI Chatbot (`/ai-chatbot`): GPT-4o, 87% accuracy, handles booking, status, technical Q&A, full Arabic/English support. - Sentiment Analysis (`/customer-feedback`): 92% accuracy; negative scores auto-alert manager, positive scores trigger thank-you email. - Six job statuses surfaced to the customer: Pending, In Progress, On Hold, Quality Check, Ready for Pickup, Delivered. - Communication preferences (WhatsApp vs SMS vs in-portal chat) are selectable per customer.

## Open questions raised

- In-portal chat lives at `/client/review-chat` for direct dialog with the assigned service advisor. - Cancellation policy: customers must give at least 2 hours notice. - Payment rails inside the portal: Stripe + PayPal, with saved payment methods and downloadable ZATCA-compliant receipts. - Public landing for tracking and signup: `https://salisauto.net`.

## Recommended next steps

- Auto-reminders driven by CRM module across SMS, email, WhatsApp. - Recommended-maintenance reminders triggered by mileage or time interval, searchable by VIN or plate. The customer touches the platform through five distinct entry points: (1) the desktop browser at `https://salisauto.net` → Customer Login → `/portal/dashboard`; (2) the mobile-optimized PWA at `/customer-app`; (3) the VIP `/client` workspace for high-value or business accounts; (4) the unauthenticated `/track/:token` link delivered by SMS; and (5) the in-shop tablet kiosk at `/kiosk`. Routing logic at `/login-dashboard` auto-redirects single-role accounts to their primary portal and presents a picker for multi-role users.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_06_brand_marketing_assets` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/customer_experience_features_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
