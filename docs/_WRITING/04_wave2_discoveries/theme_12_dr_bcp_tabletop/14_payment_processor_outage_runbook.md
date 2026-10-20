# Payment Processor Outage Runbook — Stripe / PayPal / Tap

## Executive Summary

Payment processors are SalisAuto's single largest external availability dependency by revenue. A two-hour Stripe outage during peak Thursday-evening service-pickup window costs ~SAR 240,000 in deferred revenue, ~SAR 60,000 in reactivation labour and an estimated 1.4 NPS-point drop with customers whose vehicles are stuck in the workshop until they can pay. This runbook codifies the cash-only fallback, redundant-processor routing, customer-comms templates and post-incident reconciliation for the three processors integrated into SLIS-GMS: Stripe (cards), PayPal (cards + wallet), Tap Payments (Mada, STC Pay, Apple Pay, Knet for Kuwait flows). It is the operational complement to the BCP, exercised quarterly.

## Table of Contents

1. Why This Runbook Exists
2. Architecture and Failure Modes
3. Detection and Severity Classification
4. The First 15 Minutes
5. Fallback Modes (Redundant Routing, Cash-Only, Deferred Payment)
6. Customer Communications
7. Reconciliation and Recovery
8. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why This Runbook Exists

In 2024 Stripe had three regional incidents lasting >30 minutes; PayPal had a global card-vault degradation in March 2025; Tap had a 6-hour Mada-routing issue in November 2025 that affected several KSA SaaS platforms. SalisAuto's own internal data shows we lost 2.3% of monthly transaction value to upstream-processor incidents over the trailing 12 months — small as a percentage, but concentrated in painful windows.

A runbook converts panic into procedure. Each section below is written for the on-call Service Manager and the on-call Engineer; both should be able to execute it without prior context.

## 2. Architecture and Failure Modes

```
   Customer (web/mobile/in-shop POS)
              |
              v
   +-----------------------+
   |   SLIS-GMS Checkout   |
   +-----+-----+-----+-----+
         |     |     |
       Tap  Stripe  PayPal
         |     |     |
         v     v     v
    Banks/Schemes (Mada, Visa, MC, etc.)
```

Failure modes:

1. **Processor full outage** — all API calls fail. Status page red.
2. **Partial degradation** — elevated 5xx, slow 3DS challenges, intermittent timeouts.
3. **Single payment method failure** — e.g., Mada down but card rails up; or 3DS provider degraded.
4. **Webhook lag** — payments succeed but confirmations delayed; risk of duplicate charges if users retry.
5. **Bank-side issuer issue** — looks like a processor problem from our angle but is downstream.
6. **Fraud-engine block** — processor blocks our traffic suspecting compromise.

## 3. Detection and Severity Classification

Detection sources (in order of speed):

- Datadog synthetic checks every 60s for each processor checkout flow → PagerDuty alert.
- Real-User Monitoring (RUM) `checkout_error_rate` > 3% over 5m.
- Processor status pages (Stripe, PayPal, Tap) — RSS scraped by `status-watcher` Lambda.
- Service desk tickets via Intercom — slowest signal but high signal-to-noise.

Severity matrix:

| Sev | Definition | Examples | First responder |
|---|---|---|---|
| SEV-1 | All processors degraded OR primary down >15m | Major outage | CTO + COO |
| SEV-2 | Single processor full outage | Stripe down, Tap up | Eng Mgr + Service Mgr |
| SEV-3 | Single method degraded | Mada slow, cards OK | On-call Eng |
| SEV-4 | Webhook lag only | Reconciliation deferred | On-call Eng |

## 4. The First 15 Minutes

Minute 0 — Alert fires (PagerDuty incident `payments.processor.down`).

Minute 1-3 — On-call engineer joins the bridge (Google Meet link auto-attached). Acknowledges incident. Pulls processor status page screenshots into the incident channel `#inc-payments`.

Minute 4-6 — Confirm scope: is it us or them? Run the canary check: `make payment-canary` invokes a $1 charge through each processor; results in 60s.

Minute 7-9 — Declare severity. Page Service Manager. If SEV-1 or SEV-2, page COO.

Minute 10-12 — Activate fallback. Toggle feature flag `payment.fallback.mode` to one of: `route_to_secondary`, `cash_only`, `deferred_invoice`, `mixed`.

Minute 13-15 — Push customer-facing banner. Send first comms (template P1 below). Update Statuspage.

## 5. Fallback Modes

### Mode A — Redundant Routing

Implemented via the **Smart Router** service: when Stripe returns 5xx for 3 consecutive attempts within 60s, traffic auto-routes to Tap or PayPal based on payment method support. Configuration:

```yaml
router:
  primary: stripe
  secondary:
    - tap        # for Mada/Apple Pay
    - paypal     # for international cards/wallet
  failover:
    error_threshold: 0.03
    window_seconds: 60
    cooldown_seconds: 300
  feature_flag: payment.router.failover
```

Pros: invisible to most customers. Cons: requires 3DS to be available on the secondary; some niche cards may not work; fee profile differs (Tap is ~30bps cheaper for Mada, ~25bps more expensive for international).

### Mode B — Cash-Only Fallback

When all electronic routes fail (rare but happened to a peer Saudi SaaS during the Tap-Mada incident), workshops switch to cash collection.

POS-side procedure:

1. Service Advisor prints a **manual settlement slip** from SLIS-GMS (Action menu → "Print manual receipt"). It carries a unique fallback reference number, customer details, line items, total and a QR code.
2. Cashier collects cash, signs slip, hands customer-facing portion to customer.
3. SLIS-GMS records the transaction as `pending_reconciliation` with method `cash_fallback`.
4. End-of-day: branch deposits cash, captures bank deposit slip number, attaches in SLIS-GMS.
5. Finance reconciles within 24h.

Compliance considerations:

- ZATCA Phase-2 e-invoicing: the manual slip must include the QR code; SLIS-GMS pre-generates it because the underlying invoice still exists in our system; ZATCA reporting still occurs after the outage.
- VAT: no change — VAT collected as normal, surfaced on the slip.
- Cash-handling limits: per branch policy, single transaction cash cap is SAR 25,000; over that, customer signs a deferred-invoice arrangement (Mode C).
- AML: cumulative single-customer cash >SAR 50,000 in a day triggers SAMA-aligned reporting.

### Mode C — Deferred Invoice

Used for trusted fleet customers and B2B accounts during outages.

The Service Manager approves a deferred-payment ticket. SLIS-GMS releases the vehicle, issues a 7-day terms invoice, attaches the incident reference. Customer pays via bank transfer or returns once processors are up.

Eligibility:

- Active SLIS-GMS account >90 days OR fleet contract.
- Outstanding balance <SAR 100,000.
- No past-due invoice >30 days.

### Mode D — Mixed

A blend used in partial degradations: card payments via secondary processor, cash for small tickets, deferred invoice for B2B.

## 6. Customer Communications

Templates are pre-approved in the comms library `comms/payments/`.

**P1 — Initial banner (within 15m)**

> We are currently experiencing intermittent issues processing card payments due to a third-party service disruption. Your vehicle is safe with us. Our team will guide you through alternative payment options including Mada, cash, or invoice. We sincerely apologise for the inconvenience.

**P2 — SMS to in-progress customers (within 30m)**

> SalisAuto: Card payments are temporarily affected. Please ask the service advisor for the easiest way to settle today's invoice. Reference: {incident_id}. Thank you for your patience.

**P3 — Update at 1h, 2h, 4h** — actual cadence and content templated.

**P4 — All-clear** — once processors return, SMS + banner removed.

**P5 — Post-incident apology** (within 48h) — for SEV-1 incidents lasting >2h. Sometimes paired with a service credit (e.g., 10% discount on next service, capped at SAR 200).

Channels:

- In-product banner (Pendo)
- Statuspage (subscribers)
- SMS (Unifonic) for active orders
- Email for B2B accounts
- WhatsApp Business for VIP customers
- Twitter/X @SalisAuto for SEV-1

## 7. Reconciliation and Recovery

Within 4 hours of restoration:

1. Pull processor settlement files; cross-check against SLIS-GMS transactions.
2. Identify duplicate charges (customers who retried during the outage). Refund automatically; notify by email.
3. Convert `cash_fallback` records into permanent paid status once deposit slips are uploaded.
4. Convert `deferred_invoice` records into receivables in QuickBooks; trigger collections workflow.
5. Reconcile fees vs expected — outage may have shifted volume to a more expensive processor.

Within 7 days:

- Publish post-incident review (PIR) on Statuspage.
- File feedback ticket with the affected processor.
- Update this runbook if any procedural friction was discovered.

## ASCII Workflow

```
Detect -> Triage -> Declare Sev -> Activate Fallback -> Comms -> Run -> Restore -> Reconcile -> PIR
   |        |          |              |                  |        |        |          |          |
   60s     3m         6m             10m                15m     ...     restore  +4h        +7d
```

## Use Cases

**Use Case A — Stripe regional outage Thursday 7pm.** SEV-2 declared. Smart Router fails over to Tap for Mada and PayPal for international cards. Customer impact: <2% see a failed first attempt then succeed on retry. Total deferred revenue: SAR 18,000 (recovered next morning). Reconciliation clean.

**Use Case B — Full payment-stack outage during Eid surge.** All three processors degraded simultaneously due to a fibre cut affecting a shared upstream. SEV-1. Cash-only mode activated across 14 branches. Manual slips printed. Comms cadence runs as scripted. 1,200 cash transactions reconciled within 36h. Service credits issued totalling SAR 60,000. NPS recovery within 30 days.

**Use Case C — Webhook lag, no visible impact.** SEV-4. Payments are succeeding but order confirmations are delayed 8 minutes. Customer-service team briefed; minor banner shown. No fallback activated. Reconciliation script re-runs once webhooks catch up.

## Related Topics

- `08_aws_region_outage_runbook.md`
- `09_ddos_attack_response.md`
- `10_vendor_critical_failure_playbook.md`
- `_TOPIC_FINANCE/Payment Reconciliation`
- `_TOPIC_COMPLIANCE/ZATCA e-invoicing`

## Sources

- Stripe Engineering — Incident Best Practices
- PayPal Developer — Status & Incident Reporting
- Tap Payments — Operational SLAs and Status
- ZATCA Phase-2 (Fatoorah) e-invoicing requirements
- SAMA Payment Services Provider Regulations
- SalisAuto internal incident reports IR-2025-014, IR-2025-029, IR-2025-031

## Audiences

CTO, COO, Service Managers, Cashiers, On-call Engineers, Customer Support, Finance, Communications, Branch Managers, BCP Manager, Independent Auditor.
