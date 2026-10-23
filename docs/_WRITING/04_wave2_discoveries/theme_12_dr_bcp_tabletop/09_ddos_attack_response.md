# SalisAuto DDoS Attack Response — Mitigation, Capacity, Communication

## Executive Summary

A distributed denial-of-service event against SalisAuto's (SLIS-GMS) customer-facing endpoints would impact every dealership and workshop simultaneously, blocking job-sheet creation, customer notifications, and inbound payment confirmation. The platform's profile — a Saudi B2B SaaS visible to industry press, holding commercially-valuable workshop data, and increasingly integrated with insurer and OEM systems — makes it a plausible target for both opportunistic botnet floods and targeted layer-7 attacks. This runbook codifies SalisAuto's DDoS mitigation posture across the layered defences (Cloudflare, AWS Shield Advanced, in-application rate limiting), the operational runbook for an active event, the capacity buffers maintained against attack, and the customer communication plan that preserves trust during what looks externally indistinguishable from an outage. It is owned by the Head of SRE with the CISO as co-signatory and aligns to ISO 22301:2019 and the NIST SP 800-61 incident response framework.

## Table of Contents

1. DDoS Threat Profile and Attack Vectors
2. Layered Defence Architecture
3. Active-Event Runbook (DDoS-001)
4. Capacity Buffers and Cost Control
5. Customer Communication During DDoS
6. Post-Event Analysis and Hardening
7. Tabletop and Game-Day Exercises
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. DDoS Threat Profile and Attack Vectors

### 1.1 The four attack categories we plan against

The DDoS landscape SalisAuto plans against fits four categories. Volumetric attacks (UDP floods, amplified reflection attacks via DNS, NTP, memcached) saturate inbound bandwidth and require upstream scrubbing — they are not something SalisAuto can solve at the application tier. Protocol attacks (SYN floods, fragmented packet attacks) exhaust connection tables at edge devices and load balancers. Layer-7 application attacks (HTTP flood, slowloris, deliberately-expensive query attacks) mimic legitimate traffic and require behavioural detection. Hybrid attacks combine all three and are characteristic of more capable actors.

### 1.2 The actor profile

Three actor profiles drive the threat model. Booter/stresser-as-a-service operators motivated by low-cost extortion (the historical "pay us a Bitcoin or we keep flooding" pattern, now declining but persistent). Hacktivist or politically-motivated actors targeting Saudi infrastructure during periods of regional tension. Competitive or contracted actors with specific operational objectives — these are rarer but plan for longer, more sophisticated campaigns including layer-7 targeting of the most expensive backend endpoints.

### 1.3 The economic attack vector

A specifically Saudi-relevant pattern is the "economic attack" — not a flood but a targeted set of expensive API calls designed to drive up SalisAuto's AWS bill and trigger budget alarms. A handful of carefully-crafted GraphQL queries against deeply nested customer-history endpoints can do more damage per packet than a UDP flood. The defensive posture against this is query-cost analysis and per-tenant rate limiting at the application tier, not at the network tier.

### 1.4 The assumed baseline

Steady-state production traffic is approximately 1,200 requests per second mean, with peaks to 3,500 rps during Saturday morning workshop opening. The platform is designed to handle 10x peak (35,000 rps) at the application tier without degradation; the CloudFront and Cloudflare edges absorb materially more.

---

## 2. Layered Defence Architecture

### 2.1 The defence stack

```
+--------------------------------------+
|  Customer browser / mobile app       |
+--------------------------------------+
                |
                v
+--------------------------------------+
|  Cloudflare (DNS, WAF, Bot Manager)  |  <-- Layer 3-7
+--------------------------------------+
                |
                v
+--------------------------------------+
|  AWS Shield Advanced + CloudFront    |  <-- Layer 3-4 + caching
+--------------------------------------+
                |
                v
+--------------------------------------+
|  AWS WAF (managed rules + custom)    |  <-- Layer 7 rules
+--------------------------------------+
                |
                v
+--------------------------------------+
|  ALB with per-tenant rate limits     |  <-- Application tier
+--------------------------------------+
                |
                v
+--------------------------------------+
|  EKS application + Redis-backed RL   |  <-- Last line of defence
+--------------------------------------+
```

### 2.2 Cloudflare's role

Cloudflare sits in front of the AWS edge as a second-opinion network. It handles authoritative DNS, providing anycast resolution that is harder to flood than a single-region DNS service. It runs the WAF that enforces a custom rule set against known-bad patterns, geographic restrictions (SalisAuto's customers are Saudi-located by contract; traffic from non-target geographies is challenged), and Bot Manager scoring. Cloudflare's "I'm under attack" mode is the single-button escalation that converts every request to a JavaScript challenge — a heavy customer-experience cost that is acceptable for the duration of an active attack.

### 2.3 AWS Shield Advanced

Shield Advanced provides AWS-side DDoS mitigation, the AWS DDoS Response Team (DRT) consultation under attack, and cost protection against scale-out billing during a DDoS event. The annual subscription cost (approximately USD 36,000) is dominated by the cost-protection value alone. Shield Advanced is enabled on the CloudFront distribution, the ALB, and Route 53 hosted zones.

### 2.4 AWS WAF rule set

The WAF runs three rule sets: AWS managed rules (Common Rule Set, Known Bad Inputs, IP reputation), the OWASP Core Rule Set adapted from open-source, and SalisAuto custom rules. The custom rules include per-endpoint rate limits, GraphQL query depth limits (max 7 levels), maximum query cost (computed via a complexity-analysis library at the application tier but mirrored as a WAF size limit), and a deny rule on TOR exit nodes for authenticated endpoints.

### 2.5 The application tier

The last line of defence is per-tenant rate limiting at the application gateway, implemented in the API layer with Redis-backed token buckets. Each tenant has a baseline of 600 rpm and a burst of 1,200 rpm; enterprise tenants have higher tiers under contract. The rate limit returns 429 with a Retry-After header — a real client backs off; a flood does not.

---

## 3. Active-Event Runbook (DDoS-001)

### 3.1 The runbook

```
T+00:00  Detection. Datadog alert on either:
         - 5xx error rate > 2% sustained 3 minutes
         - p95 latency > 2x baseline sustained 3 minutes
         - Cloudflare under-attack signals
         - WAF block rate > 1000/min sustained 2 minutes

T+00:03  Triage: is this DDoS or legitimate spike?
         Check: known event (sale, marketing push, OEM release)?
         Cloudflare Bot Manager scores?
         Geographic distribution of source IPs?

T+00:08  If DDoS confirmed:
         - Page CISO and Head of SRE
         - Open AWS Shield Advanced DRT ticket
         - Open Cloudflare support ticket marked DDoS

T+00:12  Tighten WAF: enable rate-limit rules at half their default.
         Enable Cloudflare "I'm under attack" mode for unauthenticated
         endpoints only. Authenticated tenant traffic stays smooth.

T+00:20  Geographic restriction: temporarily deny traffic from
         non-target geographies (everywhere outside GCC + Manila ops
         IPs). Document the change for the post-event review.

T+00:30  Scale-out check: ALB target group health, EKS pod count,
         Redis cluster capacity. Pre-scale if metrics indicate.

T+00:45  Customer communication: status page set to "Investigating
         elevated error rates", named-account managers begin proactive
         outreach to top-50 ARR if event persists.

T+01:00  First retrospective: are mitigations working? Cloudflare DRT
         and AWS DRT both engaged? Estimate event duration.

T+continuous  Monitor, adjust, communicate at minimum hourly cadence.
```

### 3.2 The is-this-actually-a-DDoS check

The triage step is critical because operationally most "DDoS-looking" events are legitimate: a marketing push that landed unexpectedly well, an OEM that included SalisAuto's URL in a national TV ad, a Saturday morning that happened to coincide with multiple new-tenant onboarding events. The triage check looks for diversity of source IPs (real spike has thousands of unique residential IPs; flood has thousands of datacentre IPs), session behaviour (real users land on the home page, then log in, then act; floods skip the funnel), and referer patterns. Calling a marketing success a DDoS and blocking it is a meaningful own-goal.

### 3.3 The DRT engagement

AWS Shield Advanced includes 24/7 access to the DRT. The engagement model is collaborative — the DRT does not act unilaterally on the customer's infrastructure but advises on rule changes, identifies attack patterns from the AWS-wide vantage, and confirms cost-protection eligibility. SalisAuto's runbook treats the DRT as an extended team member; the engagement is opened proactively rather than as a last resort.

---

## 4. Capacity Buffers and Cost Control

### 4.1 The capacity model

SalisAuto's capacity is planned against three levels: baseline (steady-state), surge (planned events, expected 5x baseline), and attack (DDoS scenario, designed-for 20x baseline at the application tier, materially higher at the edge). The application tier auto-scales with a 2-minute scale-out lag and a 10-minute scale-in lag; the attack-mode runbook can pre-scale to attack capacity in under 5 minutes.

### 4.2 The cost-protection envelope

A DDoS event can produce a five-figure AWS bill for a single day if scale-out is uncontrolled. The cost-control envelope: Shield Advanced provides cost protection on documented DDoS events (CloudFront data transfer, EC2 scale-out, Route 53 queries are within the credit envelope). For non-eligible cost components, the SRE budget includes a SAR 200,000 monthly contingency for incident-driven cloud spend, which has been used twice in the last 18 months (once for a real event, once for a stress test).

### 4.3 The "shed before serve" principle

Under sustained attack, the application tier is permitted to shed unauthenticated traffic aggressively while preserving authenticated tenant traffic. The product principle is that during a DDoS, an existing logged-in dealership should continue working even if the public marketing site goes through a JavaScript challenge gate. The technical realisation is separate Cloudflare zones for marketing.salisauto.com versus app.salisauto.com with different defensive postures.

### 4.4 The capacity table

| Tier | Baseline rps | Surge rps | Attack-mode rps | Time to attack-mode |
|------|--------------|-----------|-----------------|---------------------|
| Cloudflare edge | Unlimited absorbed | Unlimited | Unlimited | Instant |
| CloudFront edge | 3,500 | 17,500 | 70,000 | Instant |
| ALB | 3,500 | 17,500 | 35,000 | < 1 min |
| Application pods | 3,500 | 10,000 | 25,000 | 5 min pre-scale |
| Postgres | 2,000 query/s | 6,000 | 10,000 | Bounded |

Postgres is the tightest constraint in the stack. The application's read path uses Redis caching and replica reads aggressively to keep load off the primary; the WAF rate-limit thresholds are deliberately set below what Postgres can absorb.

---

## 5. Customer Communication During DDoS

### 5.1 What we say, what we do not

The communication discipline during DDoS is to acknowledge service impact honestly without naming "DDoS" in the first hours unless we are certain — partly because misattribution is embarrassing, partly because confirming a DDoS encourages copycat traffic, partly because the regulatory and insurance angles benefit from precision rather than speed. The status page reads "elevated error rates" or "performance degradation"; the named-account outreach can say "we are seeing an apparent attack and are mitigating."

### 5.2 The cadence

The communication cadence during DDoS is more frequent than during a normal incident because the customer experience is intermittent — some requests succeed, some fail — and customers will keep retrying. Status page updates every 30 minutes during the active phase, named-account outreach within the first hour, full post-event summary within 72 hours.

### 5.3 The "we are aware and mitigating" line

A specific phrase tested for KSA customer reception is "we are seeing degraded performance and are actively applying mitigation." The phrasing avoids "downtime" (technically inaccurate during a degradation), avoids "attack" (premature in the early phase), and avoids "investigating" (sounds like we do not know what is happening, even when we do). The named-account managers use the same phrasing.

### 5.4 Regulator engagement

Saudi cyber-regulatory authorities (NCA, CST) appreciate proactive notification of significant DDoS events affecting national-economy infrastructure. The CISO maintains an informal contact and notifies them as a courtesy on any event exceeding 4 hours or producing customer-facing impact. The notification is informational, not statutory, but the relationship value is significant during a future event.

---

## 6. Post-Event Analysis and Hardening

### 6.1 The post-event report

Within 14 days of any DDoS event lasting more than 30 minutes, the SRE team produces a post-event report covering the attack profile (source distribution, vector mix, peak rates), the mitigation timeline, the customer impact metrics, what worked, what did not, and what is changing. The report is shared with the CISO, COO, and the AWS TAM as part of the Shield Advanced relationship.

### 6.2 The hardening backlog

Each event feeds the hardening backlog with specific items: new WAF rules, new alerting thresholds, capacity adjustments, runbook clarifications. The backlog is reviewed monthly. The standing target is to absorb each attack with less customer impact than the previous one.

### 6.3 Threat intelligence integration

Cloudflare and AWS share aggregated attack pattern intelligence across their customer bases. SalisAuto consumes this through both provider feeds and through informal industry contacts (CISO peer group in the GCC tech sector). Attack patterns observed against peer SaaS companies are pre-emptively reflected in SalisAuto's defensive rule set.

---

## 7. Tabletop and Game-Day Exercises

### 7.1 The exercise cadence

Twice yearly: one tabletop in March (paper exercise, full incident command convened, hypothetical scenario walked through), one live game day in September (controlled load-generation against production from a known source, with full runbook executed). The September game day requires CISO approval and 48 hours' advance notification to AWS DRT.

### 7.2 Three tabletop scenarios

The first scenario is a volumetric flood from a residential botnet — the textbook event. The second is a layer-7 application attack targeting the GraphQL endpoint with deliberately expensive queries — the harder detection problem. The third is the hybrid event combined with a real but unrelated production issue (a deploy that introduces a memory leak), testing the team's ability to disambiguate.

### 7.3 The success criteria

Exercise success is measured against four criteria: time to detect (target < 5 minutes), time to mitigate (target < 30 minutes for customer-visible impact reduction), customer communication latency (target < 30 minutes from declaration to status page), and post-event report quality (target < 14 days from event close).

---

## 8. Use Cases

**Use Case A — Friday afternoon volumetric flood.** A 40 Gbps UDP-amplification flood targets the public marketing site. Cloudflare absorbs the volume without customer-side impact on the application tier. The SRE team confirms the event but takes no extraordinary action because the layered defence is already absorbing it. AWS DRT is notified informationally. Status page is unchanged. Post-event report notes the absorption capacity remained well within thresholds.

**Use Case B — Layer-7 GraphQL attack.** A small but persistent attack sends carefully-crafted GraphQL queries from approximately 200 source IPs, each query designed to consume 10x normal compute. The application's query-cost analysis flags and rate-limits the queries; the WAF custom rule blocks the patterns within 20 minutes. One legitimate customer is briefly affected by false-positive WAF blocks and is contacted directly. The hardening backlog gains a "tighter query-cost limit on the customer-history endpoint" item.

**Use Case C — Extortion attempt during regional tension.** A demand letter to the CISO threatens sustained DDoS unless paid in Bitcoin. The threat is taken seriously: Cloudflare under-attack mode is preventatively enabled on unauthenticated endpoints, named-account customers are warned of possible disruption, AWS DRT is engaged in advance. The flood arrives, lasts 90 minutes, is absorbed with minor latency degradation. No payment is made. Saudi cyber authorities are notified after the event.

---

## 9. Related Topics

- 06_ransomware_specific_playbook.md — DDoS sometimes precedes ransomware as a distraction
- 08_aws_region_outage_runbook.md — DDoS may look like a regional event initially
- 10_vendor_critical_failure_playbook.md — Cloudflare or AWS Shield is itself a vendor dependency
- theme_03_security_and_compliance — WAF rule governance

## 10. Sources

- AWS Shield Advanced documentation and DRT engagement guide
- Cloudflare DDoS Protection product documentation and incident reports
- NIST SP 800-61 Rev 2 — Computer Security Incident Handling Guide
- ISO 22301:2019 §8.4
- Cloudflare and AWS quarterly DDoS trends reports

## 11. Audiences

Head of SRE; CISO; COO; Head of Customer Success; AWS TAM; Cloudflare account team; SalisAuto board reporting summary.
