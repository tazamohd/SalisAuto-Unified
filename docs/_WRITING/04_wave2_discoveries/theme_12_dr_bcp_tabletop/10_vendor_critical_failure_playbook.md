# SalisAuto Vendor Critical Failure Playbook — OpenAI, Stripe, and the Long Tail

## Executive Summary

SalisAuto (SLIS-GMS) depends on a portfolio of third-party vendors that, while individually reliable, collectively represent a concentration of operational risk that no amount of in-house engineering excellence can paper over. A four-hour OpenAI API outage degrades the AI-assisted job-sheet drafting feature that 60% of customers now consider table stakes. A Stripe partial outage during Saturday morning means workshops cannot collect payments at the moment of peak transaction volume. A Twilio failure silences both customer SMS and engineer pager. This playbook codifies the vendor failure model: the criticality classification, the failover patterns implemented per vendor, the runbooks for the highest-impact vendor outages, the customer-facing messaging that protects the SalisAuto brand without throwing vendors under the bus, and the continuous-improvement loop that reduces concentration over time. It is owned by the Head of SRE with the COO as executive sponsor and is aligned to ISO 22301:2019 supplier continuity requirements.

## Table of Contents

1. Vendor Criticality Map
2. Failover Patterns by Vendor Type
3. OpenAI Outage Runbook (VEN-OAI-001)
4. Stripe Outage Runbook (VEN-STR-001)
5. Other High-Criticality Vendor Runbooks
6. Customer-Facing Messaging During Vendor Failure
7. Vendor Risk Governance and Concentration Reduction
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Vendor Criticality Map

### 1.1 The classification framework

SalisAuto classifies vendors into four tiers based on the impact of their failure. Tier 1 vendors are those whose outage causes immediate customer-visible service degradation that the customer cannot work around. Tier 2 vendors are those whose outage causes immediate impact that customers can work around imperfectly. Tier 3 vendors are those whose outage causes delayed or partial impact. Tier 4 vendors are those whose outage causes internal disruption but no customer-visible effect. The tiering drives the failover investment, the runbook depth, and the contract terms required.

### 1.2 The current map

| Vendor | Function | Tier | Failover pattern |
|--------|----------|------|------------------|
| AWS | Cloud infrastructure | 1 | Cross-region (see file 08) |
| Cloudflare | DNS, WAF, edge | 1 | Limited; AWS-native fallback at degraded service |
| Neon | Postgres | 1 | Multi-region replicas |
| Stripe | Payment processing | 1 | Tap (KSA local processor) as warm secondary |
| Twilio | SMS, voice | 1 | Unifonic (KSA local) as warm secondary |
| OpenAI | LLM API | 2 | Anthropic Claude + open-source via Bedrock as secondary |
| Anthropic | LLM API | 2 | OpenAI + open-source via Bedrock as secondary |
| Sentry | Error tracking | 3 | Datadog APM picks up partial visibility |
| Datadog | Observability | 2 | CloudWatch as degraded fallback |
| Atlassian Statuspage | Customer status | 2 | Hand-maintained Notion page as fallback |
| Notion | Internal docs | 4 | Cached local copies of runbooks |
| Slack | Team comms | 2 | WhatsApp groups as IR-out-of-band default |
| GitHub | Source control | 3 | Read-only Git mirror in CodeCommit |
| HubSpot | CRM | 4 | Manual operations during outage |
| Fireflies | Meeting transcription | 4 | Manual notes |

### 1.3 The concentration concerns

The most concerning concentration is at the LLM tier. Even with Anthropic as a secondary to OpenAI (and vice versa), both vendors share underlying chip supply, cloud infrastructure, and threat surfaces; a genuinely correlated outage (CrowdStrike-style global event affecting both) is plausible. The fallback to open-source models via Amazon Bedrock provides a third leg but at materially degraded output quality. The COO and CISO have agreed that for AI-assisted features, degraded availability with degraded quality is acceptable; total loss is not.

### 1.4 The contract layer

Tier 1 vendor contracts mandate SLA credits, breach notification within 24 hours of vendor-confirmed incident, named technical account manager, and 12-month price stability. Tier 2 vendors are required to provide standard enterprise SLA. Tier 3 and 4 are on standard commercial terms. The Head of Legal and Head of Procurement review the matrix annually.

---

## 2. Failover Patterns by Vendor Type

### 2.1 The four failover patterns

SalisAuto uses four distinct failover patterns depending on vendor type.

```
+----------------+        +----------------+
|  Active-Active |        |  Active-Standby|
+----------------+        +----------------+
| Both vendors    |       | Primary used    |
| serve traffic   |       | unless degraded |
| simultaneously  |       | Standby warmed  |
| Health-based    |       | Cutover seconds |
| routing         |       | not minutes     |
+----------------+        +----------------+

+----------------+        +----------------+
|  Degraded-Only |        |  Manual-Only   |
+----------------+        +----------------+
| Fallback exists |       | No automatic    |
| but feature is  |       | failover. Human |
| materially      |       | runbook only.   |
| reduced         |       | Acceptable for  |
|                 |       | Tier 3/4 only.  |
+----------------+        +----------------+
```

### 2.2 Pattern selection rationale

Active-active is the gold standard but is rarely justifiable on cost — running two LLM providers in parallel for every request roughly doubles inference cost without changing latency for the common case. Active-standby with health-based cutover is the dominant pattern for Tier 1 and Tier 2 vendors. Degraded-only is acceptable for features where the customer accepts a reduced experience. Manual-only is acceptable only for Tier 3 and 4.

### 2.3 The "graceful degradation" principle

Every customer-facing feature dependent on a Tier 1 or Tier 2 vendor has an explicit graceful-degradation specification. The AI job-sheet drafting feature, on full LLM unavailability, falls back to template-based drafting with a banner "AI assistance temporarily unavailable; you can write the job sheet manually." Payment processing on Stripe outage falls back to the secondary processor with a different settlement timeline, communicated in-app. SMS on Twilio outage falls back to in-app push notifications with a banner reminder. The product specification document captures every degradation mode explicitly.

---

## 3. OpenAI Outage Runbook (VEN-OAI-001)

### 3.1 Detection

Detection inputs: OpenAI status page scraper (5-minute polling), p50 latency on the LLM gateway > 5 seconds for 3 minutes, error rate > 10% for 3 minutes, customer support tickets mentioning AI features (manual escalation by CS).

### 3.2 The runbook

```
T+00:00  Detection. SRE on-call paged.

T+00:03  Confirm: is this OpenAI-specific or our gateway?
         Check Anthropic gateway health side-by-side. If Anthropic
         is healthy, OpenAI is the cause. If both are unhealthy,
         escalate to broader IR.

T+00:05  Flip the LLM gateway primary from OpenAI to Anthropic.
         Feature flag: LLM_PRIMARY=anthropic
         Cutover propagates within 60 seconds.

T+00:08  Verify: success rate restored on the AI features?
         If yes, proceed to T+00:15.
         If no, fall back to Bedrock open-source models.
         Feature flag: LLM_PRIMARY=bedrock-llama

T+00:15  Update internal status (Notion incident page).
         Decide on customer messaging: if customers are still seeing
         normal feature behaviour, no external message yet.

T+00:30  If using Bedrock fallback (degraded quality), set in-app
         banner: "AI assistance is operating in a degraded mode while
         we resolve an upstream issue."

T+continuous  Monitor OpenAI status. When recovery is reported,
         dry-run a small percentage of traffic against OpenAI for
         15 minutes before full cutover back.
```

### 3.3 The cost consideration

Anthropic and OpenAI have different per-token pricing. A sustained failover to Anthropic costs approximately 15-30% more than steady-state OpenAI for the SalisAuto query mix. The SRE budget includes a vendor-failover contingency that covers up to 72 hours of fallback at maximum spend. Beyond 72 hours, the COO is informed for budget reauthorisation; the COO has standing pre-approval to extend up to 30 days.

### 3.4 The quality consideration

The AI features are tuned against OpenAI's models specifically. Anthropic equivalents produce subtly different outputs — sometimes better, sometimes worse for the specific tuning task. The customer-impact assessment during fallback acknowledges this; customer feedback during fallback windows is collected and reviewed.

---

## 4. Stripe Outage Runbook (VEN-STR-001)

### 4.1 The criticality

Stripe handles approximately 75% of SalisAuto-mediated payments by volume; the rest are processed through Tap, a KSA local processor with stronger Mada (KSA national debit network) coverage but a more limited international card surface. A Stripe outage during Saturday morning peak directly translates to workshop revenue not being collected, which directly translates to customer escalation within hours.

### 4.2 The runbook

```
T+00:00  Detection. Stripe webhook delivery latency or 5xx rate breach.

T+00:03  Verify against Stripe status page and direct Stripe ping.
         False positives from our side (webhook receiver issues) are
         common — rule out before declaring vendor outage.

T+00:08  If Stripe is confirmed degraded:
         - Flip payment router primary from Stripe to Tap
         - Feature flag: PAYMENT_PRIMARY=tap
         - Saudi-issued Mada cards route to Tap natively
         - Non-Mada cards (small minority) queue with retry

T+00:15  Customer messaging: in-app banner to dealerships:
         "Payments are being processed by an alternate provider while
         we resolve an issue. Settlement timing may be slightly
         delayed."

T+00:30  Named-account outreach to top-50 ARR dealerships if event
         persists past 30 minutes.

T+01:00  Finance team notified: reconciliation will need to handle
         multi-processor settlement.

T+continuous  Monitor Stripe; cut back over after sustained recovery
         (60 minutes of green metrics) and during low-traffic window.
```

### 4.3 The reconciliation complexity

Switching primary processors mid-stream creates a reconciliation challenge: some payments are at Stripe, some at Tap, with different settlement files and timelines. The Finance team runs a reconciliation script daily and produces an exception report; during a failover event, the exception report is reviewed by the Head of Finance personally rather than approved in batch. The reconciliation playbook is maintained as a separate finance document.

### 4.4 The card-network coverage

Mada is the dominant Saudi debit network; Tap has native Mada coverage that is in fact stronger than Stripe's. International Visa and Mastercard credit cards route through Tap acceptably, but the 3D Secure flow has slight UX differences that the CS team handles by note. The technical cutover is clean; the user-visible cutover requires the in-app banner.

---

## 5. Other High-Criticality Vendor Runbooks

### 5.1 Twilio outage (VEN-TWI-001)

Twilio handles outbound SMS to end-customers (job ready, vehicle delivered, payment confirmation). On Twilio degradation, the SMS router fails over to Unifonic, a KSA local provider. The cutover is feature-flagged and propagates within 60 seconds. Unifonic's coverage of Saudi mobile networks (STC, Mobily, Zain) is in fact stronger than Twilio's; the failover is to a higher-quality provider for the specific use case. The reason Twilio is primary is historical and price-driven; the contract review in 2026 is expected to swap primaries.

### 5.2 Cloudflare outage (VEN-CFR-001)

Cloudflare degradation is harder to fail over from because it sits in the DNS plane and the request path. The fallback runbook involves Route 53 taking over authoritative DNS (the records are continuously synchronised), AWS CloudFront serving traffic directly without Cloudflare's WAF, and tightened AWS WAF rules compensating for the missing Cloudflare protections. The cutover is materially slower than other vendor failovers — approximately 15-20 minutes — and customer impact during a Cloudflare event of similar duration may be unavoidable.

### 5.3 Datadog outage (VEN-DDG-001)

Datadog is the primary observability surface. On Datadog outage, CloudWatch takes over as a degraded fallback (less rich, no APM, but sufficient for triage). The IR runbook includes a "without Datadog" variant that uses CloudWatch dashboards bookmarked for this scenario.

### 5.4 The vendor outage that is also our outage

The trickiest category is a vendor outage that is simultaneously our outage — for instance, AWS me-south-1 going down (which is both a vendor incident and an internal incident, see file 08). The runbooks cross-reference each other; the incident commander treats the broader event as the priority and the vendor coordination as a sub-task.

---

## 6. Customer-Facing Messaging During Vendor Failure

### 6.1 The naming principle

SalisAuto's external messaging during a vendor outage does not, by default, name the vendor. The customer's relationship is with SalisAuto, and "our payment processor is down" reads as "we are passing the buck." The default phrasing is "we are experiencing an issue with one of our payment partners and have routed traffic to an alternate provider." This preserves customer trust without lying. Internally and to named accounts under NDA, the vendor is named where useful.

### 6.2 The exception: known global events

When the vendor outage is itself a publicly-known global event (a Cloudflare global outage, a Stripe global outage, an OpenAI global event covered in tech press), naming the vendor is appropriate because customers see it on Twitter anyway. The CS team's call script identifies these situations explicitly.

### 6.3 The status-page approach

status.salisauto.com lists vendor-related degradations using the format: "Degraded: AI Features — upstream issue affecting AI-assisted job sheets; fallback in effect." The status page does not name OpenAI or Anthropic specifically but is honest about what is degraded.

### 6.4 The named-account playbook

For the top-50 ARR dealerships, named-account managers proactively reach out during any vendor-driven degradation exceeding 30 minutes. The script is consistent: acknowledge, contextualise, commit to follow-up. The named-account principle prevents enterprise customers from feeling like they learn about issues from the in-app banner.

---

## 7. Vendor Risk Governance and Concentration Reduction

### 7.1 The quarterly vendor review

The Head of SRE and Head of Procurement co-own a quarterly vendor review covering: SLA performance against contract, incident history, financial health indicators, contract renewal timeline, and concentration reduction progress. The review is documented and presented to the COO.

### 7.2 The concentration reduction roadmap

SalisAuto operates a multi-year concentration reduction roadmap. Active workstreams include reducing single-vendor dependency on Twilio (Unifonic primary by Q4 2026), reducing OpenAI dependency by improving fallback quality (Bedrock fine-tuning), and exploring multi-cloud secondary for the analytics tier (not yet committed). The principle is that no Tier 1 vendor should represent more than 80% of its category by 2027.

### 7.3 The vendor-failure tabletop cadence

Vendor-failure tabletops are run quarterly: one Tier 1 vendor per quarter. Tabletops walk the team through the runbook, identify gaps, and produce a written report. Live game days are run annually for the two highest-criticality vendors (Stripe, Twilio).

### 7.4 The exit-strategy requirement

Tier 1 vendor contracts include a documented exit strategy: data portability commitments, transition assistance, contractual notice periods, and an estimated migration cost. The exit strategy is not theoretical — it is the input to the make-or-buy decision when contracts come up for renewal. The Head of Legal and Head of SRE jointly own the exit-strategy documentation.

---

## 8. Use Cases

**Use Case A — OpenAI 90-minute outage.** A widely-reported OpenAI service event takes the API offline for 90 minutes on a Wednesday. SalisAuto's gateway flips to Anthropic at T+5 minutes, then to Bedrock at T+8 when Anthropic also slows (correlated load). Customer experience is degraded — job-sheet drafts are noticeably more generic — but the feature remains available. Customer support receives 12 tickets, all acknowledged with the standard messaging. Post-event review highlights the Anthropic-correlation concern and accelerates the Bedrock fine-tuning workstream.

**Use Case B — Stripe Saturday morning partial outage.** A regional Stripe issue affects card authorisations from Saudi-issued cards for 4 hours on a Saturday morning. The payment router flips to Tap at T+8 minutes. Workshops continue to collect payments; settlement timing differs slightly. The Finance team runs reconciliation manually for two days afterward. The COO acknowledges in the weekly review that the in-app banner was helpful and the named-account outreach was well-received.

**Use Case C — Cloudflare partial outage.** A Cloudflare control-plane event causes intermittent WAF rule evaluation failures globally. SalisAuto's customer-visible impact is partial: some requests fail with 5xx, but the volume is small. The team opts not to fail away from Cloudflare (the cutover would itself cause disruption) and instead rides out the 40-minute event with extra capacity buffers in place. The decision is debated in the post-event review; the runbook is updated to make the "ride it out" decision criterion more explicit.

---

## 9. Related Topics

- 06_ransomware_specific_playbook.md — vendor pivot is a ransomware vector
- 07_data_breach_playbook.md — vendor-side data breach mechanics
- 08_aws_region_outage_runbook.md — AWS is the largest single vendor
- 09_ddos_attack_response.md — Cloudflare and AWS Shield are themselves vendor dependencies
- theme_05_vendor_management — the broader procurement and contract surface

## 10. Sources

- ISO 22301:2019 §8.3.4 — Supplier continuity requirements
- NIST SP 800-161 — Cybersecurity supply chain risk management
- SalisAuto vendor SLA contracts (Stripe, Twilio, OpenAI, Anthropic, Cloudflare, AWS Enterprise Support)
- AWS Bedrock service documentation
- Internal vendor incident history register (2023-2026)

## 11. Audiences

Head of SRE; COO; CISO; Head of Procurement; Head of Legal; Head of Finance; Head of Customer Success; vendor account managers; board reporting summary.
