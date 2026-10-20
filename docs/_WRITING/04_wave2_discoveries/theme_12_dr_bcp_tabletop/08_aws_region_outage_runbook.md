# SalisAuto AWS Region Outage Runbook — me-south-1 to me-central-1 Failover

## Executive Summary

SalisAuto (SLIS-GMS) runs production in AWS me-south-1 (Bahrain) with a designated warm standby in AWS me-central-1 (UAE). A regional event — extended cooling failure, fibre landing damage, control-plane impairment, or geopolitical access disruption — must not be the same thing as a SalisAuto outage. This runbook codifies the technical and human procedure for executing a regional failover: the declaration criteria, the step-by-step technical runbook with verifications, the database and identity considerations, the customer communication cadence, the failback decision criteria, and the post-event review. It is owned by the Head of SRE and signed off by the COO and CISO. Targets are an 8-hour RTO and a 1-hour RPO at the multi-tenant database tier under regional-outage conditions, with sub-1-hour RTO on stateless services. The runbook is exercised twice yearly as a live game day, with the most recent rehearsal in March 2026 closing within targets.

## Table of Contents

1. Failover Architecture Overview
2. Declaration Criteria and Decision Authority
3. Technical Failover Runbook (AWS-FO-001)
4. Database and Stateful Service Considerations
5. Identity, DNS, and Customer Traffic Cutover
6. Customer Communication Plan
7. Failback and Post-Event Review
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Failover Architecture Overview

### 1.1 The two regions

me-south-1 (Bahrain) is the primary region: 2 AZs, full production footprint including application services on EKS, Neon Postgres primary, S3 for object storage, OpenSearch for log indexing, and the CloudFront origin for the customer SaaS. me-central-1 (UAE, Dubai) is the warm standby: 3 AZs, scaled-down EKS node groups (capacity for 100% of primary traffic but only 30% running), Neon Postgres replica with continuous WAL streaming, S3 with cross-region replication, OpenSearch with daily snapshots only, and CloudFront origin pre-provisioned but inactive.

### 1.2 The regional choice

The choice of me-central-1 as standby rather than eu-central-1 is deliberate and recent: latency to Saudi customers from Dubai is approximately 25ms versus 110ms from Frankfurt, and PDPL data-residency posture is materially simpler within the GCC. eu-central-1 retains a role for absolute-disaster scenarios (a regional event affecting both Bahrain and UAE simultaneously, which the threat model rates as low-likelihood but high-impact). The eu-central-1 footprint is cold-standby backup-only and is documented in a separate runbook.

### 1.3 The replication topology

```
+-----------------+   continuous WAL    +-----------------+
| me-south-1      | -------------------> | me-central-1    |
| Postgres PRIMARY|                      | Postgres REPLICA|
+-----------------+                      +-----------------+
        |                                          |
        v                                          v
+-----------------+    CRR (S3)          +-----------------+
| S3 buckets PRI  | -------------------> | S3 buckets STBY |
+-----------------+                      +-----------------+
        |                                          |
        v                                          v
+-----------------+   route 53 weighted  +-----------------+
| CloudFront PRI  | <------------------> | CloudFront STBY |
+-----------------+                      +-----------------+
```

### 1.4 What is and is not in scope

In scope: customer-facing SaaS, authentication, API gateway, asynchronous job processing, file uploads. Out of scope (handled separately, with longer RTO accepted): internal analytics warehouse, ML training pipeline, marketing data lake. The COO has signed off that these are not customer-impacting on the failover-relevant timescale.

---

## 2. Declaration Criteria and Decision Authority

### 2.1 The four declaration triggers

Failover is declared by the Incident Commander (Head of SRE on duty) when any one of four triggers fires.

| Trigger | Threshold | Verification |
|---------|-----------|--------------|
| AWS Health Dashboard issue | Region-wide impairment posted | Cross-check with personal accounts in other regions |
| Customer-impact SLO breach | Error rate > 5% for 10 minutes | Datadog SLO alert |
| Control plane degradation | EC2/EKS/RDS API errors > 50% | CloudWatch metrics |
| Geopolitical access loss | Sovereign or sanctions disruption | COO + CISO confirmation |

### 2.2 The escalation order

The Head of SRE has unilateral authority to declare failover in the first three trigger categories. The fourth requires COO and CISO joint approval because the reversal cost and political signalling are different. In all cases, the COO is notified within five minutes of declaration and can countermand only with documented executive reasoning.

### 2.3 The cost-of-decision asymmetry

A failover takes approximately 60-90 minutes of degraded customer experience during cutover (some sessions are interrupted; some long-running jobs are killed and restarted). A missed failover that should have happened can mean four-plus hours of unavailable service. The asymmetry is deliberately weighted toward declare-early: false-positive failovers are exercise material, not career events.

---

## 3. Technical Failover Runbook (AWS-FO-001)

### 3.1 The runbook

```
T+00:00  Declaration. Incident Commander posts in the SRE war-room
         channel; out-of-band bridge is opened.

T+00:02  Acknowledge in CommandPoint (internal ops tool); status page
         is set to "Investigating".

T+00:05  Run pre-flight script: ./scripts/failover/preflight.sh
         Verifies replica health, S3 CRR lag, OpenSearch snapshot age,
         secret availability, DNS TTL settings. Stops on any failure.

T+00:08  Promote Neon Postgres replica in me-central-1 to writable.
         neonctl projects switch --primary-region me-central-1
         Wait for ack (~90 seconds).

T+00:12  Scale me-central-1 EKS node groups to full capacity.
         eksctl scale nodegroup --cluster slis-prod-mec1 --name app
         --nodes-min 30 --nodes-max 60 --nodes 30

T+00:18  Switch application secrets to me-central-1 secret manager.
         The Vault root token rotation runs against the new region.

T+00:25  Update Route 53 weighted records: shift 100% of weight to
         me-central-1 CloudFront. Existing TTL is 60 seconds.

T+00:28  Update CloudFront origin failover to remove me-south-1 as
         primary. (CloudFront origin failover does not handle full
         regional outage gracefully; the manual change is required.)

T+00:35  Reissue OAuth tokens for service-to-service traffic that is
         pinned to region. Most are region-agnostic but the
         notifications service is not (legacy).

T+00:45  Run smoke test: ./scripts/failover/smoke.sh
         Six synthetic flows including dealership login, job-sheet
         creation, customer SMS, file upload, payment-token redemption,
         and dashboard report.

T+01:00  All smoke flows pass: declare technical recovery.
         Update status page to "Recovered, monitoring".

T+01:30  Sustained-monitoring window concludes. Page the COO if any
         metric is still degraded; otherwise mark incident as
         "Recovery confirmed, post-event review scheduled".
```

### 3.2 The pre-flight verifications

The preflight script is the single most important safety control. It fails fast on conditions that would make failover destructive: replica lag over 5 minutes (would lose data), S3 CRR lag over 10 minutes (some uploads would be missing), missing OpenSearch snapshot in the last 25 hours (logs gap), secret-manager mismatch (auth would fail). If preflight fails, the incident commander either fixes the failure within the window or declares "degraded but staying primary" and notifies the COO of the elevated risk.

### 3.3 The dry-run cadence

The full runbook is dry-run monthly against a staging environment that mirrors production topology. The result is an automated report mailed to the SRE leadership. A failed dry-run is a P2 issue regardless of cause.

---

## 4. Database and Stateful Service Considerations

### 4.1 Neon Postgres specifics

Neon's serverless architecture makes regional failover materially easier than a managed-instance RDS failover. The replica is continuously catching up with the primary's WAL stream; promotion is a control-plane operation. The risk is the un-replicated tail: writes that committed on the primary but had not yet shipped to the replica. Under normal conditions this tail is under 1 second; under stress it is up to 5 minutes (the preflight check threshold). The RPO target of 1 hour during failover is intentionally conservative against this.

### 4.2 Idempotency and reconciliation

Customer-facing API operations are designed idempotently — duplicate requests with the same idempotency key are de-duplicated server-side. After failover, replayed writes from a brief client retry storm are absorbed. For non-idempotent operations (a small set, including some financial postings), a reconciliation job runs in the 2 hours following recovery to detect duplicate state and produce an exception report for the Finance team.

### 4.3 The notifications backlog

The SMS and WhatsApp notifications service holds an in-flight queue. After failover, the queue in the standby is replayed; in extreme cases this produces duplicate notifications to customers. The customer-facing template includes a single line about "you may receive a duplicate of an earlier message from us — please ignore" during the 24-hour window after a major event.

### 4.4 OpenSearch and observability

OpenSearch is restored from the daily snapshot in me-central-1, meaning up to 24 hours of log indexing may be missing during the recovery window. Datadog (multi-region by default) is unaffected and remains the primary observability surface during failover.

---

## 5. Identity, DNS, and Customer Traffic Cutover

### 5.1 The DNS plan

Route 53 holds two records for the primary customer endpoint: a weighted A-record set with both regions, currently weighted 100/0 to me-south-1. The TTL is 60 seconds — short enough for fast cutover, long enough not to spam the DNS plane. Failover updates the weighting to 0/100; existing connections are gracefully drained from the primary CloudFront edge.

### 5.2 Authentication continuity

The authentication tier is AWS Cognito with cross-region replication of user pools. Session tokens issued from me-south-1 are accepted by me-central-1 for their full lifetime; new logins after failover route to me-central-1 Cognito. The token rotation cadence is unchanged. A customer logged in during the cutover does not experience forced re-authentication.

### 5.3 SSO for enterprise customers

The top-25 enterprise customers use SAML SSO against their own identity providers. SalisAuto is a service provider in the SAML flow; the ACS URL is on the SalisAuto custom domain, which is what the DNS change points at. SSO continues to work after failover with no customer-side change.

### 5.4 The mobile app pinning consideration

The SalisAuto field-tech mobile app pins certificates against the custom domain — the same domain that DNS-switches. No app update is required. A historical legacy version of the app (2.1, used by approximately 80 workshops that have not updated) pins an additional regional certificate; these workshops experience an outage during failover until they update. The CS team has a list and contacts them ahead of any planned game day.

---

## 6. Customer Communication Plan

### 6.1 The communication cadence

```
T+00:00  Internal declaration
T+00:05  Status page: "Investigating elevated error rates"
T+00:30  Status page: "We have identified a regional infrastructure
         issue and are executing failover to our secondary region"
T+01:00  Status page: "Failover complete; service is restored"
T+02:00  Status page: "Sustained recovery confirmed"
T+24h    Email to top-50 ARR customers with summary
T+72h    Public post-incident summary on the engineering blog
T+30d    Full post-incident report to affected customers on request
```

### 6.2 The named-account outreach

The Head of CS maintains a list of named-account contacts for the top-100 ARR customers. During a confirmed regional event, named-account managers proactively phone or WhatsApp the contacts within 30 minutes of declaration. The script is short: "We are aware, we are executing failover, expected recovery within the hour, we will follow up." The named-account principle prevents the situation where SalisAuto's biggest customers learn from Twitter.

### 6.3 The status-page hosting

status.salisauto.com runs on Atlassian Statuspage, externally hosted and intentionally not on AWS. A me-south-1 event does not take down the status page. This was a 2024 architectural change after an internal review showed that the prior in-house status page would have been unavailable during the very event it was designed to inform about.

---

## 7. Failback and Post-Event Review

### 7.1 The failback decision

Failback to me-south-1 is not automatic. The decision criteria are: (a) me-south-1 has been stable for 72 hours after AWS posts all-clear, (b) the team has bandwidth to do failback without competing with a fresh incident, (c) the data divergence is reconcilable. Failback is treated as a planned change, not an emergency operation, and is normally scheduled for a low-traffic window (Friday 22:00 KSA time).

### 7.2 The failback runbook (AWS-FB-001)

The failback runbook is the mirror image of failover with one critical addition: the writes that occurred in me-central-1 during the active phase must replicate cleanly back to me-south-1 before promotion is reversed. The pre-flight check verifies WAL drift in reverse direction.

### 7.3 Post-event review

Every executed failover (real or game day) produces a post-event review within 14 days. The format follows the SalisAuto blameless review template: timeline, what happened, what worked, what surprised us, what we will change. The reviews are shared internally and a sanitised version is published on the engineering blog for community benefit and customer transparency.

### 7.4 Insurance and AWS credit recovery

Real regional outages may produce AWS service credits and may trigger cyber-insurance coverage. The Finance team owns the credit-recovery process; the Head of Legal handles insurance notification. Both are part of the post-event checklist.

---

## 8. Use Cases

**Use Case A — Cooling event in Bahrain (June 2025).** A localised cooling event in one of two me-south-1 AZs triggers AWS-side AZ failover for some services but causes elevated latency on others. Customer-impact SLO breach fires at T+12 minutes. The incident commander assesses the impact as AZ-level rather than regional, opts for in-region remediation (scaling out healthy-AZ capacity), and does not invoke the regional runbook. Recovery in 45 minutes. The decision is reviewed in the post-event; the runbook is updated to make the AZ-vs-region decision more explicit.

**Use Case B — Planned game day (March 2026).** A scheduled game day exercises the full runbook against production traffic on a Saturday morning. Cutover completes in 58 minutes. Three customer support tickets are filed; all are about momentary session interruption and are resolved with a courtesy credit. The smoke test catches one regression — the notifications service had a region-pinned secret that was not in the failover automation — which is fixed before the next dry-run.

**Use Case C — Hypothetical sovereign access disruption.** A scenario where Bahrain network connectivity from KSA is disrupted (cable cut, political event). The runbook is invoked with the fourth declaration trigger; COO and CISO approve. Failover to me-central-1 routes all traffic via the UAE. This scenario is rehearsed annually with the legal team because the data-residency and licensing implications are non-trivial.

---

## 9. Related Topics

- 03_geopolitical_scenarios.md — the scenario that drives the fourth declaration trigger
- 06_ransomware_specific_playbook.md — recovery overlaps when both events apply
- 09_ddos_attack_response.md — a DDoS event may look like a regional event in the early minutes
- theme_07_aws_architecture — the underlying region-replication design

## 10. Sources

- AWS Well-Architected Framework, Reliability Pillar (current revision)
- AWS Regional Services SLAs (me-south-1 and me-central-1)
- ISO 22301:2019 §8.4 — Business continuity procedures
- Neon Postgres operational documentation on regional promotion
- SalisAuto internal game-day post-event reports (2024, 2025, 2026)

## 11. Audiences

Head of SRE; Incident Commander rotation; COO; CISO; Head of Customer Success; Head of Finance for credit recovery; AWS TAM as informational recipient.
