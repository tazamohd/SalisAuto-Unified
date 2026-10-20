# Customer Experience Features

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_06_brand_marketing_assets`. Source: `_ORGANIZED/overview/customer_experience_features_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 06 Brand Marketing Assets angle in depth._

## Executive summary

SalisAuto wraps every retail customer in a multi-channel experience layer that runs from the first WhatsApp appointment reminder to the post-service review and loyalty point credit. WhatsApp Business is the primary messaging channel for the Saudi market with template-driven appointment reminders, job completion alerts, and invoice links; Twilio SMS sits behind it as a fallback enforced for `+966` numbers. The customer portal at `/portal/dashboard` covers self-service for the everyday customer; the VIP client portal at `/client` adds e-signature, enhanced self-service, live tracking, and a richer service history; the public tracking link at `/track/:token` lets a customer check status from a single SMS without ever logging in; and the in-shop kiosk at `/kiosk` lets walk-ins self-check-in on a tablet. A four-tier loyalty program (Bronze → Silver → Gold → Platinum) drives long-term retention, a referral engine drives acquisition, and a 1–5 star review system with photo upload drives reputation. A 24/7 AI chatbot at `/ai-chatbot` handles booking, status, and technical questions in both Arabic and English; sentiment analysis on every feedback submission routes negative scores to the man

## 1. Theme 06 Brand Marketing Assets - regulatory and policy context

The Customer Portal Walkthrough 4. The VIP Client Portal 5. Public Tracking Link 6. Self-Service Kiosk 7.

## 2. Source-document key facts

Loyalty Program (Four Tiers) 8. Reviews, Ratings, and Sentiment Analysis 10. AI Chatbot and Conversational Engagement 11. Communication Preferences and the 2-Hour Cancellation Rule 12.

## 3. Technical surface area

Practical Use Cases — Customer Experience in Practice 13. Cross-References and Sources The customer touches the SalisAuto platform through five distinct entry points, each tuned to a specific context and device class. The platform's routing layer at `/login-dashboard` auto-redirects single-role accounts to their primary portal and presents a picker for multi-role users (rare on the customer side, common on the staff side). ``` +--------------------------------------------------------------+ | CUSTOMER ENTRY POINTS | |--------------------------------------------------------------| | 1.

## 4. Operational workflows

Desktop browser -> /portal/dashboard | | https://salisauto.net -> Customer Login | | | | 2. Mobile PWA -> /customer-app | | Mobile-optimized customer experience | | | | 3. VIP / business -> /client | | Enhanced self-service, e-signature | | | | 4. Public no-login -> /track/:token | | Token delivered by SMS | | | | 5.

## 5. Compliance and audit posture

In-shop tablet -> /kiosk (and /kiosk-checkin) | | Walk-in self check-in | +--------------------------------------------------------------+ ``` The first three entry points require authentication; the fourth (public tracking) deliberately avoids it; the fifth (kiosk) is location-bound and typically operates without per-customer login. At `/login-dashboard`, the routing layer inspects the authenticated user's role assignments. A standard customer is auto-redirected to `/portal/dashboard`. A VIP customer is auto-redirected to `/client`.

## 6. Risk and exposure analysis

A customer with multiple role assignments (rare but possible in fleet scenarios) sees a portal picker. Staff users with customer-facing testing accounts can manually pick which portal to open. The public landing page is `https://salisauto.net`, which is the marketing site for prospects. The same domain handles all portal and tracking URLs through path-based routing.

## 7. Stakeholder map

In the Saudi market, WhatsApp is by far the dominant messaging channel. SalisAuto centers its outbound customer communication on the WhatsApp Business API, with Twilio SMS as the fallback for customers who haven't opted into WhatsApp or whose region is better served by SMS. WhatsApp Business doesn't allow free-form outbound messages to a customer who hasn't recently messaged the business. Outbound notifications must use pre-approved templates.

## 8. Implementation checklist

SalisAuto registers three core templates that cover the bulk of operational notifications: - **Appointment reminder** — sent 24 hours before the appointment and again two hours before. Includes customer name, vehicle, service type, time slot, and a one-tap reschedule button. - **Job completion alert** — sent when a job card transitions to "Ready for Pickup". Includes customer name, vehicle, and a link to the invoice.

## 9. KPIs and observability

- **Invoice ready notification** — sent when a finalized invoice is published. Includes the invoice amount, due date, and a payment link. Each template exists in bilingual variants (Arabic and English) and the platform picks the variant based on the customer's preferred language setting. The admin surface for WhatsApp lives at `/whatsapp`, where managers can see the template list, send test messages, and browse conversation history.

## 10. Roadmap and open questions

Inbound replies (from customers responding to a template) land in the conversation view and can be answered by service advisors directly from the platform. For customers without WhatsApp, the platform falls back to SMS through Twilio. The Twilio integration enforces `+966` (Saudi country code) on outbound numbers by default. The admin surface for SMS campaigns lives at `/sms-campaigns`, which supports template messages, scheduled sends, and bulk campaigns to segmented customer lists.

## Practical use cases

1. **Theme 06 Brand Marketing Assets compliance review** - Use this expansion to brief auditors and regulators on the Customer Experience Features surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Customer Experience Features module's Theme 06 Brand Marketing Assets angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Customer Experience Features architecture from a Theme 06 Brand Marketing Assets lens.

## Related topics

- Brief and full-topic counterparts for `Customer Experience Features` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_06_brand_marketing_assets`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_06_brand_marketing_assets/`.

## Sources

- `_ORGANIZED/overview/customer_experience_features_v3.md`

## Audiences

- Compliance officers and theme 06 brand marketing assets subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
