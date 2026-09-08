# Payments, SMS, and WhatsApp Integrations

| | |
|---|---|
| **Audience** | Integration engineers, tenant admins configuring gateways and messaging, support staff diagnosing delivery issues |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_integration_catalogue.md`, `04_partner_api_onboarding.md`, `../salisauto_HelpCenter_Tutorial_Bundle15/02_tutorial_service_advisor_day_one.md` |

## Summary

Money and messages are the two integrations every tenant turns on first. This guide covers the payment stack (Stripe with Saudi methods including Mada, PayPal, webhook verification, refunds, gate passes) and the messaging stack (Twilio SMS with +966 enforcement, WhatsApp Business templates as the primary Saudi channel, Gmail templates, push notifications, and the notification centre), with the endpoints, configuration names, and the security notes an admin must act on before go-live.

## 1. Payments

### 1.1 Providers and methods

| Provider | Capabilities | Saudi methods |
|---|---|---|
| Stripe | Online invoice payment links, in-person card via Stripe Terminal, recurring subscriptions, refunds API, signed webhooks | Visa, Mastercard, Mada (domestic debit), Apple Pay, Google Pay |
| PayPal (Commerce Platform, server SDK) | PayPal account payments, Pay Later, international currencies | For international customers |
| Cash and bank transfer | Recorded manually on the invoice | Always available |

Card data never touches SALIS AUTO; Stripe handles it, which keeps the platform in PCI DSS scope reduction. The partner-channel documents also describe STC Pay and BNPL providers (Tabby, Tamara) as embedded-finance partnerships in commercial discussion; they are not in the active integration list.

Configuration names: `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLIC_KEY`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`. Values live only in environment configuration.

### 1.2 Payment flow

```
Invoice issued
  → Record manual payment                     POST /api/payments
  → or initiate gateway payment               POST /api/payments/initiate  (also /api/payments/create-intent, /api/create-payment-intent)
  → PayPal order and capture                  POST /api/paypal/create-order, POST /api/paypal/capture-order
  → Gateway confirms by signed webhook        POST /api/payments/webhook/:gateway  (also /api/stripe/webhook)
  → Poll status if needed                     GET  /api/payments/:id/status
  → Invoice balance and status update: issued → partially paid → paid
  → Refund                                    /api/refunds; or reverse the payment and post a journal entry
  → Gate pass once paid                       POST /api/gate-pass/issue → POST /api/gate-pass/verify (ADMIN, MANAGER, ADVISOR)
```

Rules that matter operationally:
- The webhook is public by design but signature-verified; never mark a card payment paid by hand.
- Partial payments show *partially paid*; payment plans track instalments.
- Reversing a payment re-opens the invoice; the accountant must post the matching journal entry.
- Gate passes are issued only for fully paid invoices, cannot be duplicated, and are marked used on verification.

### 1.3 Subscription billing for the platform itself

Tenant subscriptions (Basic, Standard, Premium, Enterprise) are billed monthly or annually through the same Stripe integration; the platform admin can change a tenant's plan, which drives plan gating of menu groups and AI features.

## 2. SMS via Twilio

- Numbers are normalised to E.164 `+966XXXXXXXXX`; anything else is rejected before sending.
- Categories: appointment reminders (24 hours and 1 hour before), status updates (checked in, estimate ready, work started, work complete, ready for pickup), payment notifications (invoice generated, payment received, payment reminder), opt-in marketing, two-factor codes, emergency notices.
- Templates are bilingual. Example Arabic confirmation: مرحباً [اسم العميل]، تم تأكيد موعدك في صالس أوتو يوم [التاريخ] الساعة [الوقت]. رقم الموعد: [الرقم]
- Quiet hours default to 22:00 to 08:00 per user and can be adjusted with prayer-time consideration; non-urgent messages can be batched into daily or weekly digests.
- Configuration names: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`.

Campaign endpoints: list and create SMS campaigns, campaign detail with delivery rates, send a campaign, list templates, overall statistics. The marketing KPI targets are 98% or better reminder delivery and a 40 to 60% no-show reduction.

## 3. WhatsApp Business

WhatsApp is the primary customer channel in Saudi Arabia and is delivered through Twilio. Templates cover appointment reminders, completion notifications, and invoice delivery; the customer tracking link (`/track/:token`) is typically sent this way.

| Endpoint | Purpose |
|---|---|
| `POST /api/whatsapp/send` | Send a message using an approved template |
| `GET /api/whatsapp/templates` | List templates |
| `GET /api/whatsapp/conversations` | Recent conversations |
| `POST /api/whatsapp/webhook` | Receiver for inbound messages (public by design) |
| `GET /api/whatsapp/stats` | Delivery and response statistics |

Template changes go through WhatsApp's approval process; keep an Arabic and an English variant of each.

## 4. Email via Gmail

Gmail is connected through OAuth 2.0 with automatic token refresh. Uses: invoice and estimate delivery, appointment confirmations, welcome and password-reset emails, marketing campaigns, service reminders, ZATCA communications, receipts. Templates are responsive HTML, bilingual, branded, and carry compliance unsubscribe links.

## 5. Push and in-app notifications

- Firebase Cloud Messaging delivers web, iOS, and Android push; tokens are stored per user, device token, and platform. Endpoints list push notifications and unread counts and manage subscriptions.
- The notification centre exposes notifications with filters and unread count, mark-read (single and all), delete, and per-user preferences (validated on update).
- Real-time in-app updates ride the WebSocket notification channel.

## 6. Security notes an admin must act on

| Area | Finding in the endpoint catalogue | Action before go-live |
|---|---|---|
| SMS and WhatsApp routes | No auth guard on send, templates, conversations, stats (webhook is intentionally public) | Restrict to authenticated marketing roles; rate-limit |
| Marketing routes | Public | Restrict |
| Notification centre | Public except preference update | Restrict to the signed-in user |
| Payment webhook | Public but signature-verified | Keep; monitor signature failures |
| Currency settings | No auth guard | Restrict to ADMIN before production |

Rate-limit defaults from the API brief: authentication 5 per minute; authenticated general traffic 1,000 per hour; unauthenticated 100 per hour; AI 20 per minute; uploads 100 per hour; exports 10 per hour.

## 7. Go-live checklist

- [ ] Stripe keys set; Mada enabled; a SAR 1 test payment confirmed via webhook, not by hand.
- [ ] PayPal enabled only if the tenant serves international customers.
- [ ] Twilio sender number set; a test SMS delivered to a +966 number.
- [ ] WhatsApp templates approved in Arabic and English; a test reminder sent.
- [ ] Gmail connected; a test invoice email received with the QR visible.
- [ ] Quiet hours and language preference set per customer default.
- [ ] Unauthenticated messaging routes restricted; rate limits confirmed.
- [ ] Support knows how to read delivery statistics for SMS and WhatsApp.

## 8. Troubleshooting

| Symptom | Check |
|---|---|
| SMS not delivered | Number format (+966), quiet hours, Twilio balance, delivery statistics |
| WhatsApp template rejected | Template approval status; variable count matches the template |
| Payment shows pending forever | Webhook signature failure or endpoint unreachable; poll payment status |
| Duplicate payment on invoice | Manual entry plus webhook; reverse the manual one and post the journal entry |
| Emails land in spam | Sending domain authentication `[to confirm DKIM and SPF setup]` |

## Open items

- STC Pay, Tabby, and Tamara: commercial or technical status `[to confirm]`.
- Email domain authentication setup for tenant-branded sending `[to confirm]`.
- Which messaging routes have been secured since the endpoint catalogue was generated `[to confirm]`.
