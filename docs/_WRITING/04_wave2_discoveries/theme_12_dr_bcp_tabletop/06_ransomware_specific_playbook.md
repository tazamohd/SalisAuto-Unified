# SalisAuto Ransomware Specific Playbook — Containment to Lessons Learned

## Executive Summary

Ransomware is the single highest-impact cyber scenario in SalisAuto's (SLIS-GMS) risk register. A successful encryption event against the SaaS multi-tenant database, the Manila operations file shares, or the engineering laptop fleet would simultaneously threaten customer service, dealership operating cash (workshops cannot invoice), SaudiPDPL-regulated personal data, and the company's runway. This playbook defines the end-to-end response: detection triage, the first 60 minutes of containment, eradication, forensic preservation, the decryption-versus-restore decision, recovery sequencing, regulatory and customer notification under the Saudi PDPL 72-hour window, and the post-incident review. It is written for the CISO, COO, and incident commander cohort, is aligned to ISO 22301:2019 §8.4 and ISO/IEC 27035 incident management, and is exercised in tabletop format twice per year. The crew commitment is unambiguous: SalisAuto does not pay ransoms as a first option, and the playbook is engineered to make restore-without-pay the credible default.

## Table of Contents

1. Threat Model and Attack Surface
2. Detection, Triage, and Declaration
3. Containment in the First 60 Minutes
4. Eradication and Forensic Preservation
5. Decryption vs. Restore Decision Framework
6. Recovery Sequencing and RTO/RPO
7. Notification Obligations and Customer Communication
8. Tabletop Scenarios and Lessons Capture
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Threat Model and Attack Surface

### 1.1 Realistic ransomware vectors against SalisAuto

The threat actors most likely to hit a Saudi B2B SaaS in the automotive vertical fall into three buckets: financially-motivated affiliates of established ransomware-as-a-service brands (LockBit successors, BlackCat lineage, 8base), regional commodity actors that purchase initial access from broker forums, and opportunistic supply-chain attackers exploiting a compromised third-party vendor (the MOVEit-class scenario). SalisAuto's attack surface presents three usable doors. The first is the engineering laptop fleet — 38 endpoints, mostly macOS, occasionally Windows, with admin-equivalent access to AWS via IAM Identity Center. The second is the Manila operations file share — historically less hardened, with 24/7 RPA bots holding credentials in plain configuration. The third is a vendor pivot — a compromised marketing automation account, a malicious npm package introduced into the build chain, or a supplier's SSO connector. The playbook is written against the assumption that an event will originate from one of these three, not from a customer-facing attack on the multi-tenant database directly (which sits behind VPC isolation and is not internet-routable).

### 1.2 The cascade we plan against

A modern ransomware event is not one moment but a 7-to-21-day cascade. Initial access happens; the attacker dwells for days establishing persistence and mapping; data is exfiltrated (the "double extortion" stage) before encryption; encryption fires on a Thursday or Friday evening to maximise weekend pressure; the ransom demand is paired with a public leak-site countdown. The defensive posture is therefore not "stop the encryption" alone — it is "detect the dwell, contain the lateral movement, refuse to be a useful hostage." Backups that have been silently encrypted, exfiltrated customer data already on a leak site, and identity tokens that survive workstation re-imaging are the three failure modes that make the unprepared organisation pay.

### 1.3 What we protect, in order

The order of restore priority — agreed by the COO and CISO and reviewed every six months — is: (1) the multi-tenant production database (workshop jobs, invoices, customer PII), (2) the authentication plane (SSO and customer login), (3) the customer-facing API gateway, (4) outbound notifications (workshops calling customers), (5) internal financial systems, (6) the Manila operations centre file share, (7) marketing and CRM systems, (8) engineering productivity tooling. This ordering is hardcoded in the recovery runbook (§6) and exercised in every tabletop.

---

## 2. Detection, Triage, and Declaration

### 2.1 Detection inputs

The SIEM (Datadog Cloud SIEM with Sumo Logic archive) consumes EDR telemetry from CrowdStrike Falcon on all endpoints and Linux EDR on container hosts, AWS CloudTrail and GuardDuty findings, Identity Center login anomalies, S3 bucket metadata anomalies (mass renames, mass deletions), and Neon Postgres connection volume anomalies. Three detection patterns escalate immediately to a ransomware-suspected status: (a) EDR canary process killed on more than one host within ten minutes, (b) GuardDuty "Discovery:S3/MaliciousIPCaller" or "Impact:S3/PutBucketEncryption" on a production bucket, (c) a privileged IAM role assuming itself from a geography outside KSA, Bahrain, Philippines, or the on-call SRE's declared travel location.

### 2.2 Triage decision tree

```
+----------------------------+
|  EDR or GuardDuty alert     |
+--------------+-------------+
               |
               v
   +-----------+-----------+
   |  Single host affected? |
   +---+-----------------+--+
       | Yes             | No
       v                 v
  Isolate host      Declare RANSOM-SUSPECTED
  Forensic image    Page CISO + COO
  Continue work     Activate war room
                    Begin §3 containment
```

The declaration threshold is deliberately low: two hosts or a single S3-impact GuardDuty finding triggers a full declaration. The cost of a false positive is a four-hour exercise; the cost of a missed true positive is the company.

### 2.3 War room composition

The declared incident convenes an incident command with five fixed roles: Incident Commander (Head of SRE, by default), Communications Lead (Head of Customer Success), Legal/Regulatory Lead (Head of Legal or external counsel on retainer), Forensics Lead (CISO), and Executive Sponsor (COO). A scribe is appointed in the first ten minutes and writes the running log to a dedicated Notion page that is mirrored to S3-Object-Lock every five minutes (so the log itself survives a deeper attack).

---

## 3. Containment in the First 60 Minutes

### 3.1 The 60-minute containment runbook (RAN-001)

```
T+00:00  Declaration. War room convened on out-of-band conference bridge.
         Assume corporate Slack and Google Workspace are compromised
         until proven otherwise. Bridge is on personal-phone WhatsApp
         group "SalisAuto IR Bridge".

T+00:05  CISO disables all IAM Identity Center sessions globally and
         forces re-auth with hardware key only. Service-linked roles
         remain (production must keep running).

T+00:10  Isolate identified compromised endpoints via CrowdStrike
         Network Containment. Do NOT power down — preserve memory for
         forensics.

T+00:15  Snapshot all production EBS volumes and RDS clusters to a
         dedicated forensic AWS account with immutable Object Lock.
         These are gold copies, never to be mounted on production.

T+00:20  Enable S3 Object Lock on all production backup buckets if not
         already enabled. Verify backup buckets are owned by the
         backup account, not the production account.

T+00:30  Lock down the build pipeline: revoke all CI/CD runner tokens,
         disable auto-deploy, freeze production deployments.

T+00:40  Communications Lead drafts internal "stand-by" message to all
         staff. NO public statement yet. Customer Success readies a
         "we are aware of a service issue" holding line.

T+00:50  Legal Lead opens the regulator-notification clock. Saudi PDPL
         72-hour window has begun whether we have confirmed a breach
         or not.

T+01:00  First retrospective: do we have evidence of encryption, of
         exfiltration, or only of access? Set the working hypothesis
         and assign §4 eradication leads.
```

### 3.2 Containment principles

Three principles govern containment. First, isolate the identity plane before the network plane — a ransomware operator with a valid token can re-enter through any allowed path, so revoking the token matters more than firewalling the host. Second, preserve before you remediate — every action must consider whether it destroys forensic evidence; CrowdStrike Network Containment is preferred over shutdown precisely because it keeps memory live. Third, assume backups are the target — silent backup corruption is the modern ransomware playbook, so verifying backup integrity is a containment task, not a recovery task.

### 3.3 What we deliberately do not do

We do not communicate to customers in the first 60 minutes. We do not post on status.salisauto.com until the §7 communication plan has been ratified by Legal. We do not contact the attacker. We do not browse to the leak site URL from a corporate device (Tor on a clean burner laptop only, performed by the Forensics Lead). We do not pay anything to anyone in the first 60 minutes — that decision belongs to §5.

---

## 4. Eradication and Forensic Preservation

### 4.1 The eradication checklist

Eradication is the deliberate removal of attacker presence and the closure of the entry vector. The checklist below is exercised quarterly and signed off by the CISO before a system is permitted to rejoin the production network.

| # | Task | Owner | Evidence required |
|---|------|-------|-------------------|
| 1 | Identify initial access vector (phishing, vendor, exploit) | Forensics | Timeline document |
| 2 | Identify all persistence mechanisms (scheduled tasks, cron, registry, AWS roles) | Forensics | EDR report |
| 3 | Rotate all secrets touched by compromised identities (DB passwords, API keys, OAuth tokens, SSH keys) | SRE | Vault audit log |
| 4 | Revoke and reissue all customer-facing API keys if any IAM role with read access was used | SRE + CS | Customer notification log |
| 5 | Rebuild affected endpoints from gold images, not restored from backup | IT | Asset register |
| 6 | Patch the entry vector vulnerability and verify across the fleet | SRE | Vulnerability scan |
| 7 | Hunt for unknown persistence using fresh EDR sweep with updated IOCs | CISO | Sweep report |

### 4.2 Forensic preservation

The forensic AWS account is isolated by an SCP that blocks any role from deleting Object-Lock-protected snapshots for 30 days. The CISO and the external forensics retainer (CrowdStrike Services on a 4-hour SLA) are the only humans with read access. Volatile memory images from compromised endpoints are captured with CrowdStrike Real-Time Response and uploaded to a dedicated S3 prefix. The legal hold notice is issued to the entire engineering organisation within the first hour: deletion of any potentially relevant log, message, or document is prohibited until the CISO formally releases the hold.

---

## 5. Decryption vs. Restore Decision Framework

### 5.1 The default position

SalisAuto's default is restore, not pay. The board has ratified this position in writing. Paying is reserved for situations where restore is demonstrably infeasible and where the COO, CISO, CEO, and external counsel jointly conclude that paying serves customer protection rather than only shareholder convenience. Even when paying is considered, OFAC and KSA sanctions compliance is checked first — paying a sanctioned entity is itself a crime independent of the ransomware.

### 5.2 The decision matrix

| Factor | Lean toward restore | Lean toward consider payment |
|--------|---------------------|------------------------------|
| Backup integrity confirmed | Yes — restore | Backups compromised |
| RTO achievable from backup | < 24h | > 72h with material customer harm |
| Exfiltrated data already public | Yes — paying does not help | No — paying might delay leak |
| Decryptor reputationally reliable | N/A — restore | Yes (known working from threat intel) |
| Sanctions status of actor | N/A | Must be cleared by counsel |
| Insurance coverage | N/A | Confirmed in writing |

Even in the right-hand column, the answer "consider payment" is never automatic. The pre-condition is a documented executive vote and external counsel sign-off, both captured in the war-room log.

### 5.3 Why we engineer restore-first

The engineering investment that makes restore viable: immutable Object Lock on all production backups with a 35-day retention floor; cross-account isolation so a compromised production account cannot delete backups in the backup account; weekly automated restore drills against staging; documented restore runbooks per service with measured RTO; and a 90-day quarterly DR exercise that fails over to eu-central-1 with backup-sourced data. These controls collectively cost approximately SAR 380,000 per year and are the single highest-leverage cyber spend in the budget.

---

## 6. Recovery Sequencing and RTO/RPO

### 6.1 The recovery RTO/RPO matrix

| System | Normal RTO | Normal RPO | Ransomware RTO | Ransomware RPO |
|--------|------------|------------|----------------|----------------|
| Multi-tenant Postgres (production) | 2h | 15min | 8h | 1h |
| Authentication (SSO) | 1h | 5min | 4h | 15min |
| Customer API gateway | 2h | 0min stateless | 6h | 0min stateless |
| Notifications (SMS/WhatsApp) | 4h | 1h | 12h | 4h |
| Internal finance | 24h | 4h | 72h | 24h |
| Manila ops file share | 8h | 4h | 48h | 12h |

The ransomware-scenario targets are deliberately wider than the normal SLO — recovery from a hostile-state event involves rebuilding from gold images, verifying integrity, re-establishing trust in identities, and re-pointing DNS. The COO has authority to relax these further if Forensics has not yet confirmed full eradication.

### 6.2 Recovery sequencing

```
Phase 1 (T+0 to T+8h):   Isolated rebuild of identity plane and DB
                          in fresh AWS account. No customer traffic.
Phase 2 (T+8 to T+24h):  Integrity verification; canary tenant brought
                          online with synthetic traffic.
Phase 3 (T+24 to T+48h): Top-10 ARR customers restored under
                          controlled traffic with elevated monitoring.
Phase 4 (T+48 to T+96h): Remaining tenants restored in cohorts of 20.
Phase 5 (T+96h+):        Old account decommissioned; lessons review.
```

---

## 7. Notification Obligations and Customer Communication

### 7.1 Saudi PDPL 72-hour window

The Saudi Personal Data Protection Law obliges notification to SDAIA when a breach is likely to cause harm to data subjects. SalisAuto's policy assumes notification is required and works backwards from that assumption. The Legal Lead drafts the SDAIA notification on a template held in the IR vault; the CISO supplies the technical facts; the COO signs. The clock starts at the moment of awareness, which is logged in the war-room timeline. Customers (the dealerships) are notified in parallel; affected data subjects (the end-customers of dealerships) are notified through the dealerships, with a SalisAuto-branded notification template provided so messaging is consistent.

### 7.2 The customer communication ladder

Communication is staged. The first message is a status-page acknowledgement: "we are investigating a service issue." The second, within 4 hours, names the incident type if confirmed: "we have confirmed a security incident affecting our systems." The third, within 24 hours, gives a preliminary scope. The fourth, within 72 hours, gives a structured incident summary. The fifth, within 30 days, gives a full post-incident report. Each message is reviewed by Legal and approved by the COO.

---

## 8. Tabletop Scenarios and Lessons Capture

### 8.1 Three rehearsed scenarios

The first scenario is "Friday Night Encryption": EDR detects mass encryption on three engineering laptops at 18:00 on a Friday; the team has 60 minutes to declare and contain. The second is "The Silent Backup": forensics discovers, during a routine restore drill, that production backups have been silently corrupted for the past 14 days; the response pivots from prevention to integrity-recovery. The third is "Vendor Pivot": a compromised marketing automation vendor has used its OAuth scope to enumerate customer data; the scope of exposure must be assessed without alerting the still-present attacker.

### 8.2 Lessons capture format

Every exercise produces a written lessons-learned document with three sections: what worked, what was painful, what was broken. Actions are assigned with owner and date and tracked in the IR backlog. The CISO presents the rollup to the board quarterly.

---

## 9. Use Cases

**Use Case A — Friday-evening declaration.** EDR fires on three laptops simultaneously at 18:14 on a Friday. The on-call SRE escalates within 90 seconds; the CISO declares at T+04:00; the war room is on the WhatsApp bridge by T+08:00. Identity sessions are killed by T+12:00. The attacker's lateral attempt to the Manila file share fails because the credentials they harvested were already revoked. Customer impact: none. Exercise time-to-contain: 47 minutes.

**Use Case B — Genuine production hit.** A vendor pivot results in an IAM role being assumed from an unfamiliar geography. GuardDuty fires; declaration follows. Forensics confirms exfiltration of a marketing-segment dataset (no PII). No encryption occurs because containment was fast. SDAIA notification is filed within 48 hours; customers are informed; no ransom is paid.

**Use Case C — Backup integrity failure during drill.** A scheduled restore drill against the Q2 backup discovers a checksum mismatch on a critical table. Forensics determines a misconfigured S3 lifecycle rule, not malicious activity. The discovery is treated as a near-miss incident; Object Lock is hardened; the lifecycle rule is removed; the drill cadence is increased from quarterly to monthly.

---

## 10. Related Topics

- 07_data_breach_playbook.md — the PDPL-specific notification mechanics
- 08_aws_region_outage_runbook.md — the failover infrastructure that ransomware recovery also depends on
- theme_03_security_and_compliance — IAM and EDR control catalogue
- theme_11_cyber_threat_modeling — the threat intelligence inputs

## 11. Sources

- ISO/IEC 27035-1:2023 — Information security incident management principles
- ISO 22301:2019 §8.4 — Business continuity procedures
- Saudi Personal Data Protection Law (2021, amended 2023) and SDAIA implementing regulations
- CISA #StopRansomware guide (2023 revision)
- AWS Security Incident Response Guide (2024)
- CrowdStrike Global Threat Report (current year)

## 12. Audiences

CISO; COO; Incident Commander cohort; Head of Customer Success; Head of Legal; Board Audit & Risk Committee; SDAIA on request.
