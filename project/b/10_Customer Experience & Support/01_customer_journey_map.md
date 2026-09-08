# Customer Journey Map

| | |
|---|---|
| **Audience** | Customer Success managers, product managers, marketing, sales engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_support_operations.md](./02_support_operations.md), [03_csat_nps_program.md](./03_csat_nps_program.md), `../11_Training & Development/`, `../06_Product & Module Documentation/` |

## Summary

SALIS AUTO has two customers: the garage that subscribes (the tenant) and the vehicle owner the garage serves (the end customer). This document maps both journeys, the touchpoints and product surfaces at each stage, the activation definition that gates the tenant journey, and the loyalty and engagement features that shape the end-customer journey. It draws on the customer success plan, the customer experience brief, and the lifecycle marketing theme.

## Two journeys, one platform

| Journey | Who | Owned by | North-star signal |
|---|---|---|---|
| Tenant lifecycle | Garage owner and staff | Customer Success | Activation, retention, expansion |
| End-customer experience | Vehicle owner | The garage, enabled by product | Repeat visits, reviews, loyalty tier |

The lifecycle theme notes that 78% of revenue comes from existing tenants expanding into more branches and modules, which is why the post-sale stages get as much design attention as acquisition.

## Tenant lifecycle: eight stages

| Stage | Goal | Key touchpoints | Warning sign |
|---|---|---|---|
| 1 Awareness | Garage owner learns the platform exists | Word of mouth between Riyadh, Jeddah, Dammam owners; Arabic content; events | Traffic without demo requests |
| 2 Consideration | Owner evaluates fit | Demo, ROI calculator, competitor comparison | Long stalls after demo |
| 3 Purchase | Contract and payment | Tier selection, contract, payment method | Payment method not set |
| 4 Onboarding | First value in 14 days | Day 0 welcome, day 1 call, daily WhatsApp pulse, first job card and sandbox invoice | No second user invited |
| 5 Adoption | Activation reached | Activation criteria below; 30-day review | Not activated by day 21 |
| 6 Retention | Renewal secured | Health score, quarterly business review (Pro and above), renewal alerts at T-90, T-60, T-30, T-7 | Health score below 40 |
| 7 Expansion | More branches, modules, seats | 60-day usage review, multi-branch playbook | Flat usage after month 3 |
| 8 Advocacy | References, reviews, referrals | Customer Advisory Board, reference program, customer of the quarter | Declined reference request |

### Activation definition

A tenant is activated only after all four are true:

- 5 or more job cards created
- 1 or more invoice issued through ZATCA
- 1 or more active user other than the owner
- 1 or more customer-portal view by an end customer

Any tenant not activated by day 21 is escalated to a Customer Success concierge intervention.

### Onboarding timeline

```
Day 0    welcome email (Arabic primary) + WhatsApp from CSM + calendar link
Day 1    onboarding call: branding, users, roles, first 3 customers and vehicles,
         first job card end to end, first sandbox invoice, first appointment
Day 2-7  daily WhatsApp check-ins; push to invite a manager or accountant
Week 2   first weekly check-in; push to issue a real invoice
Day 30   activation review, month-1 NPS, renewal-likelihood score
Day 60   usage review; expansion conversation if Growth tier or above
Day 90   quarterly business review (Pro and above)
```

### Tiered service model

| Tier (CS plan naming) | CSM access | Onboarding | Reviews |
|---|---|---|---|
| Starter | Shared pool, email | 30-minute call | None |
| Growth | Shared pool, WhatsApp | 60-minute call, week-1 check-in | Quarterly health check |
| Pro | Named CSM | Full plan, 30/60/90 reviews | Monthly plus QBR |
| Chain | Named CSM and manager | Multi-branch rollout playbook | Monthly, QBR, on-site in Year 1 |
| Enterprise | Named CSM and dedicated SE | Bespoke | Monthly, QBR, executive sponsor |

Discrepancy note: the commercial fact sheet names the tiers Basic, Standard, Premium, and Enterprise; the CS plan uses Starter, Growth, Pro, Chain, Enterprise; the in-app plan gating uses STARTER, PRO, ENTERPRISE. Map them explicitly in any customer-facing document `[to confirm]`.

### Customer health score (0 to 100)

| Component | Points |
|---|---|
| Activation status | 0 to 30 |
| Recent usage trend | 0 to 25 |
| Support ticket density and sentiment | 0 to 20 |
| NPS and qualitative pulse | 0 to 15 |
| Billing health | 0 to 10 |

Bands: Green 70 and above (expand), Yellow 40 to 69 (nurture, reviewed weekly), Red below 40 (rescue plan with a 14-day timeline).

## End-customer journey

### Entry points

| Entry | Surface | Login |
|---|---|---|
| Desktop browser | Customer portal dashboard | Yes |
| Mobile PWA | Customer app with booking flow | Yes |
| VIP or business client workspace | Client portal with e-signature, live tracking, full history | Yes |
| Public tracking link | Token link delivered by SMS; expires after 7 days | No |
| In-shop kiosk | Large-button tablet check-in | No |

### Visit flow

1. **Book.** Five-step wizard: vehicle, service type (oil change, tyre, brake, general inspection, other), date and time, notes, confirm. Reschedule or cancel with at least 2 hours' notice.
2. **Arrive.** Kiosk or advisor check-in; digital walkaround with photos.
3. **Approve.** Estimate sent by WhatsApp or SMS; approval in portal or by e-signature.
4. **Track.** Six statuses visible to the customer: Pending, In Progress, On Hold, Quality Check, Ready for Pickup, Delivered. Pushed in real time.
5. **Pay.** Portal payment via saved methods; ZATCA-compliant receipt download; gate pass issued after full payment.
6. **Follow up.** Review request (1 to 5 stars, text, photo), sentiment analysis routes negative reviews to the manager and sends a thank-you for positive ones. Maintenance reminders by mileage or time.

### Channels

WhatsApp Business is the primary KSA channel with pre-approved bilingual templates (appointment reminder, job complete, invoice ready). SMS via Twilio is the fallback with `+966` enforcement. In-portal chat connects the customer to the assigned advisor. Customers choose their preferred channel.

### Loyalty and advocacy

- Automatic enrolment on first invoice.
- Tiers: Bronze, Silver, Gold in the strategy document; the product surface adds Platinum.
- Earning: renewals, referrals, feedback, feature use. Redemption: discounts, exclusive content, merchandise; Gold and above unlock dedicated support and beta access.
- Referral codes shareable by WhatsApp, SMS, or link; both parties credited.
- A 24/7 AI chatbot (GPT-4o, reported 87% accuracy) handles booking, status, and technical questions in Arabic and English.

## Open items

- Publish the official mapping between commercial tier names and CS and in-app tier names.
- Confirm whether the loyalty program runs three or four tiers in production.
- Confirm the chatbot accuracy figure with a current measurement.
