# The Ransomware Day — A Cybersecurity Incident Inside SalisAuto

## Executive Summary

At 04:17 on a Wednesday in October, a single encrypted Excel attachment in an unsolicited supplier-quote email — opened the previous afternoon by a junior parts agent in a Jeddah workshop called Bahar Auto Services — finishes its silent traversal of the workshop's local network, lands its payload on the shared file server, and begins encrypting customer records, scanned invoices, and the unsynchronized local cache of two technician tablets. By 06:00 the workshop's lead technician arrives, opens his tablet, and sees a ransom note. By 06:14 a frantic WhatsApp message reaches SalisAuto's on-call security engineer, Hadi Al-Qarni, who is sleeping in Riyadh and answers within four minutes. By 23:00 that night the workshop is back operating, customers have been informed, ZATCA has been notified, the National Cybersecurity Authority has received a preliminary incident report, and the workshop owner Yusuf Bahar is sitting at his desk re-reading the lessons-learned document with his head in his hands. This document is the hour-by-hour, role-by-role narrative of that day.

## Table of Contents

1. 04:17 — The Detonation
2. 06:00 — The Discovery
3. 07:00 — The Containment Window
4. 09:30 — The Customer Notification Decision
5. 12:00 — The Recovery Operation
6. 16:00 — The Regulatory and Compliance Steps
7. 19:00 — The Return to Operation
8. 22:00 — The Lessons-Learned Document
9. Common Stumbling Blocks and Use Case Variants
10. Related Topics and Sources

---

## 1. 04:17 — The Detonation

Bahar Auto Services sits on a side street off Madinah Road in north Jeddah, three kilometers from the Red Sea. It is a mid-size independent workshop — eight bays, fourteen staff, owned and run by Yusuf Bahar, a fifty-one-year-old former Aramco employee who left the company in 2014 to take over the workshop his father had founded in 1992. Yusuf moved to SalisAuto eighteen months ago. His workshop is, on paper, a model of operational discipline — clean books, low rework, high customer satisfaction, regular ZATCA compliance.

The attack vector is mundane. On Tuesday afternoon at 14:32, Rayan Al-Otaibi — twenty-two years old, junior parts agent, two months on the job — receives an email at his work address. The email purports to come from a parts supplier in Sharjah he has never dealt with. The subject is *"Urgent quote for brake components — please review by Wednesday"* and the body is a brief Arabic sentence asking him to open the attached Excel for the catalogue. The attachment is named *"Brake_Catalogue_Q4.xlsx"*. He opens it. He sees a blank spreadsheet, decides it must be corrupted, and closes it without comment.

The macro that has just executed is a downloader. Over the next fourteen hours, while Rayan finishes his shift and goes home and the workshop closes and the cleaning crew comes in and the building falls silent, the downloader silently maps the workshop's local network, identifies the on-premise file server (used by the workshop for scanned invoices and a small QuickBooks file that pre-dates the SalisAuto migration), identifies the two technician tablets that are docked overnight, fetches its primary payload from a command-and-control server in Eastern Europe, and at 04:17 Wednesday morning begins encryption.

The encryption is fast. The on-premise file server is fully encrypted by 04:42. The two technician tablets — sitting in their charging dock — are encrypted by 04:51. The ransom note is written to every encrypted directory: *"Your files have been encrypted. Pay 12 BTC within 72 hours to recover. Email proof of payment to recover@[redacted]."*

### 1.1 What the Attack Could Not Touch

The attack could not touch the SalisAuto cloud tenant. The workshop's SalisAuto data — customer records, job cards, invoices, inventory, accounting — lives in SalisAuto's multi-tenant cloud database in the AWS me-south-1 region with strict tenant isolation, automated daily backups, point-in-time recovery, and no inbound network path from the workshop's local LAN. The attack could not touch any technician tablet that was *not* docked overnight (two tablets were taken home by senior technicians and were not on the LAN at the time of detonation). The attack could not touch the workshop's customer-facing portal, the payment-processing integration, the ZATCA submission queue, or any of the workshop's WhatsApp or SMS communications, all of which run through the SalisAuto cloud.

This is the design principle that will, over the next twenty hours, save Bahar Auto Services from existential damage. But it does not save them from the immediate operational chaos.

## 2. 06:00 — The Discovery

At 06:00 Wednesday morning, Mahmoud Al-Sharif — Bahar's lead technician, fifty-three years old, thirty years on the bay floor — arrives at the workshop, unlocks the side door, walks to the technician charging dock, and picks up the first of the two docked tablets. The screen wakes; instead of the SalisAuto morning-prep view, it shows a black screen with red text and an English-language ransom note.

Mahmoud does not panic. He puts the tablet down. He picks up the second one. Same message. He walks to the file-server room (a small closet at the back of the office area) and sees that the server's normally-green status light is solid red. He picks up his phone, scrolls to find Yusuf's WhatsApp, and types: *"Yusuf — something is very wrong. Tablets and the server are showing a ransom message. Please come quickly."*

Yusuf wakes at 06:11. He reads the message twice. He calls Mahmoud immediately. They speak for ninety seconds. Mahmoud describes what he sees. Yusuf tells him to do three things: do not touch anything else, lock the office door, and wait for him to call SalisAuto's emergency line.

### 2.1 The Call to SalisAuto

Yusuf calls SalisAuto's 24/7 emergency security number at 06:14. The line is answered within twelve seconds by an automated system that routes him to the on-call security engineer. Hadi Al-Qarni — twenty-nine years old, three years at SalisAuto, sleeping at his apartment in north Riyadh — answers on the third ring.

Hadi listens. He asks four questions in succession. *"Can you tell me what message is on the screen? Word for word."* *"How many devices are showing the message?"* *"Are any of those devices currently connected to the workshop's WiFi or local network right now?"* *"Have you logged into your SalisAuto cloud dashboard from any workshop device this morning?"* Yusuf answers each one. The answer to the fourth question — *"no, no one has logged in yet"* — is the critical answer.

Hadi tells Yusuf two things: *"First, immediately have Mahmoud unplug every device from the network — pull the cables out of the router and the server, unplug the WiFi access points, do not touch the encrypted devices themselves. Second, do not log into SalisAuto from any workshop device until I tell you to. I will be on a video call with you in fifteen minutes from my laptop here. We will do everything else together."* Yusuf relays the instructions to Mahmoud. By 06:23 the workshop's local network is physically disconnected.

### 2.2 What Hadi Does in Those Fifteen Minutes

Hadi is on his laptop within ninety seconds of hanging up. He opens the SalisAuto security operations console, locates Bahar Auto Services' tenant, and triggers a series of pre-built containment actions: he forces a credential reset on every user account associated with the tenant (any active session is invalidated immediately), he blocks the tenant's API access from any non-cloud origin (the workshop's local devices can no longer authenticate even if a credential were to leak), he locks the tenant's outbound email and SMS sending temporarily (to prevent the attacker from using the platform to phish the workshop's customers), and he creates an incident ticket in SalisAuto's internal SIEM with priority P1.

He also pings two colleagues on Slack: Salem Al-Otaibi, the senior security engineer who is awake in Dammam and starts his shift in forty minutes anyway, and Layla Al-Dossary, the customer-success lead for Bahar Auto Services, who Hadi knows will need to be the calm voice on the line with Yusuf for the next eighteen hours. Both respond within two minutes.

## 3. 07:00 — The Containment Window

The video call between Hadi (Riyadh), Salem (Dammam, joining at 06:45), Layla (Riyadh, joining at 07:00), and Yusuf (Jeddah, with Mahmoud beside him at the workshop) begins at 07:02 in a Zoom that Hadi opens. The first decisions are made here.

### 3.1 The First Three Decisions

**Decision one: do we pay the ransom?** Hadi's recommendation, drawing on SalisAuto's standing incident-response playbook and on Saudi National Cybersecurity Authority guidance, is no. Three reasons: payment encourages further attacks, payment does not guarantee decryption, and the SalisAuto cloud data is intact — the workshop's operational continuity does not depend on recovering the encrypted local data. Yusuf agrees within thirty seconds. The decision is recorded in the incident ticket.

**Decision two: do we open the workshop today?** This is harder. The bay floor is unaffected — the tools, the lifts, the diagnostic equipment, the vehicles in process are all fine. The cloud-based SalisAuto operational platform is fine. The technicians can be issued spare tablets from SalisAuto's emergency-replacement program. But the workshop's local file cache (scanned invoices from the pre-SalisAuto era, a folder of warranty documents, a small collection of body-shop reference photos) is encrypted and unavailable. Layla makes the recommendation: open the workshop at 09:00 as planned, with a thirty-minute morning standup at 08:30 to brief the staff. Yusuf accepts.

**Decision three: who needs to know now?** The customers do not need to know yet (Hadi explicitly recommends against premature customer notification until the containment is verified and the scope is understood). The staff need to know at the 08:30 standup. ZATCA does not need to be told yet — the obligation to notify depends on whether any taxpayer data was exfiltrated, which Hadi has not yet confirmed. The Saudi National Cybersecurity Authority must be notified within a defined window; Hadi commits to filing a preliminary report within four hours and a full report within twenty-four. The bank does not need to know unless evidence of financial fraud appears.

### 3.2 The Staff Briefing at 08:30

Yusuf addresses the fourteen staff at 08:30. He is calm. He says, in plain Arabic: *"This morning we discovered that one of our office computers was attacked overnight by malicious software. The attackers encrypted some of our files and asked for a ransom. We are not paying. Our SalisAuto system is safe — the customer data, your job cards, the inventory, the accounting — all of it is in the cloud and is fine. Today we will work as normal. SalisAuto's security team is helping us. Some of you will be issued new tablets because the two that were in the dock are no longer usable. If a customer asks, the answer is: there has been a minor IT problem, our systems are fine, the service is unaffected. If you have any concerns or questions, please come to me. We will get through today and we will be more careful tomorrow."*

He pauses. Then he says: *"Rayan, please come and see me in my office at 10:00."*

```
   INCIDENT TIMELINE (Bahar Auto Services)
   
   Tuesday 14:32  Rayan opens attachment
   Tuesday 23:00  Building falls silent
   
   Wednesday 04:17  Encryption begins
   Wednesday 04:51  Encryption complete
   Wednesday 06:00  Mahmoud discovers
   Wednesday 06:14  Yusuf calls SalisAuto
   Wednesday 06:18  Hadi triggers containment
   Wednesday 06:23  LAN disconnected
   Wednesday 07:02  Cross-team video call begins
   Wednesday 08:30  Staff briefing
   Wednesday 09:00  Workshop opens as normal
   Wednesday 10:30  Hadi confirms scope
   Wednesday 12:00  Recovery begins
   Wednesday 14:00  NCA preliminary report filed
   Wednesday 16:00  Replacement tablets arrive
   Wednesday 19:00  All systems verified, full operation
   Wednesday 22:00  Lessons-learned drafted
   Thursday 09:00  Customer-facing letter sent
   Thursday 14:00  NCA full report filed
   Friday 09:00    Post-incident review with staff
```

## 4. 09:30 — The Customer Notification Decision

By 09:30 Hadi has completed the initial scope analysis. He has, working from the SalisAuto cloud-side logs and from a forensic image of one of the encrypted tablets that Yusuf has couriered to a Jeddah-based digital-forensics firm SalisAuto contracts with, confirmed three things: the attack was a single-strain commodity ransomware (a known variant with a published behavior profile), the attack did not exfiltrate data (the command-and-control traffic was encryption-instruction-only with no outbound data payload), and no customer personally identifiable information was sent off the network.

This last point is critical. Saudi Arabia's Personal Data Protection Law (PDPL), administered by the Saudi Data and AI Authority (SDAIA), requires notification of affected individuals when a personal-data breach involves a risk to those individuals. Without exfiltration, there is no breach in the PDPL sense — encrypted-in-place data is treated as an availability incident, not a confidentiality incident.

### 4.1 What Bahar Auto Services Decides To Tell Customers

Yusuf, Layla, and Hadi discuss the customer-communication question at 10:30. The decision is to send a short, transparent message to every customer within 24 hours, even though there is no legal obligation to do so. The reasoning is reputational: Bahar Auto Services is a community business, the staff will talk to family and friends, the story will surface in some form, and proactive transparency is better than reactive denial.

Layla drafts the message. It is short, in Arabic and English, and goes out as a WhatsApp/SMS broadcast through SalisAuto's customer-communication module (which Hadi has re-enabled at 10:00 after verifying that no malicious sender has gained control). It reads: *"Dear customers — yesterday we experienced a cybersecurity incident affecting two office computers at our workshop. We want to inform you transparently. Our customer records, invoices, and service history are stored in our secure SalisAuto cloud system and were not affected. No customer information was exposed or stolen. Our service operations are continuing as normal. If you have any questions, please contact us on this number. Thank you for your trust — Yusuf Bahar."*

The message goes out at 09:00 Thursday morning — eighteen hours after the discovery — to all twelve hundred active customers. The response is overwhelmingly supportive. Forty-three customers reply with messages of solidarity. Two customers ask follow-up questions and are handled by Yusuf personally. Zero customers cancel future appointments.

## 5. 12:00 — The Recovery Operation

The recovery operation runs through the afternoon and evening. The work splits into four parallel streams.

### 5.1 Stream One: Operational Continuity

Operational continuity is led by Layla. Two replacement tablets are couriered from SalisAuto's Jeddah office to Bahar Auto Services and arrive at 14:30. They are pre-provisioned with the workshop's SalisAuto credentials (with the new post-incident passwords) and ready to use within twenty minutes. The two technicians who lost their tablets — Mahmoud and Ibrahim — are operating on a paper-job-card workaround in the interim, which Mahmoud finds nostalgic and Ibrahim finds intolerable. By 15:30 both are back on the platform. By 17:00 the morning's job cards have been backfilled into the system, including the small number of paper-job-cards from 09:00-15:00.

### 5.2 Stream Two: Forensic Investigation

Forensic investigation is led by Hadi, supported by the Jeddah forensics firm. The forensic image of the encrypted tablet and the on-premise server is analyzed to confirm the attack vector, the extent of network traversal, and the malware variant. The findings, by 18:00, are clean: the attack was opportunistic, not targeted; the attacker did not access any cloud credentials; the malware was a known commodity variant; the workshop's exposure was limited to the local file cache and the two tablets.

### 5.3 Stream Three: Local Restoration

Local restoration is led by an external IT vendor that Bahar Auto Services has worked with for five years. The two encrypted tablets are wiped and re-imaged with a fresh build. The on-premise file server is wiped, re-imaged, and restored from a six-day-old offsite backup (the workshop's local backup policy was one weekly offsite copy plus daily incremental copies to a separate disk — the daily incremental disk was also encrypted, but the weekly offsite copy was untouched). The lost six days of local file changes — mostly scanned invoices and a few warranty documents — are recoverable from email archives or from the SalisAuto system where digital equivalents exist. The non-recoverable loss is small: a handful of body-shop photographs and two warranty documents that will need to be re-requested from suppliers.

### 5.4 Stream Four: Communication

Communication is led by Yusuf, supported by Layla. Customer communication is described above. Staff communication continues through the day with two further informal check-ins at 12:00 and 17:00. The conversation with Rayan — the parts agent who opened the attachment — is conducted by Yusuf at 10:00. Yusuf is firm but not punitive. He tells Rayan that the attack was sophisticated, that Rayan is not to blame in any moral sense, that the workshop's defenses should have prevented this from being possible regardless of Rayan's action, and that Rayan will participate fully in the post-incident review and the security retraining program. Rayan apologizes through tears. Yusuf accepts the apology and tells him to go home for the day.

## 6. 16:00 — The Regulatory and Compliance Steps

The regulatory thread runs in parallel through the afternoon.

### 6.1 The National Cybersecurity Authority Report

The Saudi National Cybersecurity Authority (NCA) requires reporting of significant cybersecurity incidents under the Essential Cybersecurity Controls (ECC) framework. The reporting timeline depends on incident classification. Hadi, with input from SalisAuto's compliance lead, classifies the incident as Medium severity (impacting operations but not exposing data or critical national infrastructure). A preliminary report is filed through the NCA's reporting portal at 14:00 — eight hours after detonation, comfortably within the required window for medium-severity incidents.

The preliminary report describes the incident, the immediate containment, the affected systems, and the status of the recovery. A full report follows on Thursday at 14:00, including the forensic findings, the lessons learned, and the remediation plan.

### 6.2 The ZATCA Position

ZATCA's e-invoicing platform is unaffected. The workshop's invoicing has continued without interruption (Bahar Auto Services processed thirty-one invoices on Wednesday, all of which submitted to Fatoora successfully). The accountant — who comes in Thursdays — runs the standard checks on Thursday morning and confirms that no e-invoicing data was at risk. No ZATCA notification is required.

### 6.3 The SDAIA Position

The Saudi Data and AI Authority's PDPL framework requires breach notification when personal data is compromised. Hadi documents, with the forensics firm's confirmation, that no personal data was exfiltrated, only encrypted-in-place. The legal interpretation — confirmed by SalisAuto's external counsel — is that an availability-only incident with full restoration capability does not constitute a notifiable breach. No SDAIA notification is required. The documentation of this decision goes into the incident record.

### 6.4 The Insurance Position

Bahar Auto Services carries a small cyber-insurance policy through a Saudi insurer. Yusuf reports the incident to the insurer at 11:00 Wednesday. The insurer assigns a claims handler. The forensic report and the lessons-learned document will be filed with the insurer next week. The expected coverage is limited (the policy is small) but it will cover the forensic-firm fees and the replacement tablet costs.

## 7. 19:00 — The Return to Operation

By 19:00 the workshop has been operating normally for ten hours. The afternoon shift is winding down. Mahmoud and Ibrahim are on their new tablets. The on-premise file server is restored and running. The replacement passwords have been rotated. The customer-communication module is back to normal sending. The day's revenue is down about 8% from a typical Wednesday — entirely explained by the morning's slow start and a handful of customers who came in later than scheduled because of road traffic — but the workshop has, by any reasonable measure, survived the day intact.

Yusuf walks the bay floor at 19:30. He stops to talk to Mahmoud, to Ibrahim, to the technicians on the evening shift, to the front-desk staff. He thanks each one individually. He tells them that tomorrow's morning standup will start ten minutes early and will include a brief discussion of what happened and what changes the workshop will make. He goes back to his office and sits down to write the lessons-learned document with Hadi and Layla on a final Zoom of the day at 22:00.

## 8. 22:00 — The Lessons-Learned Document

The lessons-learned document — drafted at 22:00 and finalized at 23:00 — captures both what worked and what failed.

### 8.1 What Worked

The SalisAuto cloud architecture's tenant isolation prevented the attack from reaching the platform. The pre-built containment actions in the security operations console allowed Hadi to lock down the tenant in under four minutes. The cross-team incident response (Hadi, Salem, Layla, plus the forensics firm) was fast and coordinated. The customer-communication module's flexibility allowed a thoughtful, proactive customer message. The forensic capability confirmed scope quickly enough to make the customer-notification and regulatory decisions with confidence. The replacement tablet program (an emergency-replacement reserve SalisAuto maintains for incidents like this) restored technician productivity by mid-afternoon.

### 8.2 What Failed

The workshop's local email-attachment-handling discipline failed. Rayan should not have been able to open an attachment from an unknown supplier without it being flagged. The workshop's email-security tooling was inadequate. The workshop's macro policy was too permissive (Excel macros should have been blocked by default for files from external sources). The workshop's daily local backups were on a connected drive that was also encrypted; only the weekly offsite copy was safe. The workshop's incident-response runbook (which existed but had not been rehearsed in twelve months) was useful only because the SalisAuto team carried the response. Rayan and the wider parts and front-desk team had no recent phishing-recognition training.

### 8.3 The Remediation Plan

The remediation plan has eight items with owners and due dates. Email-attachment scanning will be upgraded (Yusuf, two weeks). Excel macro policy will be locked down (the IT vendor, one week). Phishing-recognition training will be conducted for every staff member (Layla coordinating with a Riyadh-based security training firm, four weeks). The local backup architecture will be redesigned with an air-gapped offline daily copy (the IT vendor, two weeks). The incident-response runbook will be rehearsed quarterly (Yusuf, ongoing). The SalisAuto tenant's security configuration will be reviewed for hardening (Hadi, two weeks). A staff communication on incident transparency will be drafted as a permanent reference (Layla, one week). The forensic-firm relationship will be formalized as a standing retainer (Yusuf, one month).

## 9. Common Stumbling Blocks and Use Case Variants

The cybersecurity incident journey has six recurring stumbling blocks that SalisAuto's security team coaches every customer through.

**The instinct to pay.** Owners under pressure often want to pay the ransom to make the problem disappear. The SalisAuto security playbook documents why payment is rarely the right answer when cloud data is intact.

**The instinct to hide.** Owners often want to keep the incident quiet from staff and customers. The transparency principle — staff first, then customers within 24 hours if reputationally warranted — is the documented default.

**The instinct to blame the user.** The junior staff member who opened the attachment was the proximate cause, not the root cause. The root cause is the absence of defense-in-depth.

**The under-rehearsed runbook.** Runbooks that exist on paper but have never been exercised in practice are nearly useless when the incident happens. Quarterly tabletop exercises are the documented best practice.

**The local-backup illusion.** Daily backups on connected disks are encrypted by the same ransomware. Air-gapped or immutable backups are the only durable defense.

**The regulatory reflex to over-notify.** Some workshops, under panic, file unnecessary regulatory notifications that create their own complications. The decision tree for ZATCA, NCA, and SDAIA notifications is documented in the SalisAuto compliance pack.

**Use Case Variants.**

**Variant A — Targeted Spear-Phishing Attack on the Owner.** A more sophisticated attack targeting Yusuf personally rather than a junior parts agent would shift the response: credential rotation would happen earlier and faster, customer-communication would be more careful, and the regulatory threshold for SDAIA notification would be more likely to be crossed.

**Variant B — Data Exfiltration Confirmed.** If the forensic investigation confirmed that customer PII was exfiltrated, SDAIA notification within 72 hours would be required, customer-communication would be more detailed, and the regulatory and reputational stakes would escalate sharply.

**Variant C — Multi-Branch Workshop Network Attack.** An attack on a multi-branch network with shared local infrastructure would require coordinated containment across branches and a longer recovery timeline. The SalisAuto cloud isolation still protects the cloud data, but the operational chaos compounds.

**Variant D — Insider Threat.** A malicious insider rather than an external attacker would shift the response toward HR coordination, evidence preservation, and potentially law enforcement involvement.

**Variant E — Supply-Chain Attack on SalisAuto Itself.** A theoretical attack on SalisAuto's cloud infrastructure rather than the customer's local infrastructure would invert the response: the SalisAuto incident response team would lead, customers would be notified, and the recovery would be cloud-wide.

## 10. Related Topics and Sources

**Related Topics**

- `_TOPIC_FULL/13_security_and_compliance.md` — Underlying security architecture and tenant-isolation model.
- `_TOPIC_FULL/14_user_workflows_and_scenarios.md` — Scenarios `SEC-IR-01` through `SEC-IR-09`.
- File 02 in this theme — Day in Life: Accountant, where Norah's audit trail becomes evidence in incident investigations.
- Saudi National Cybersecurity Authority (NCA) Essential Cybersecurity Controls framework.
- Saudi Data and AI Authority (SDAIA) Personal Data Protection Law.

**Sources**

- The SalisAuto security operations runbook.
- The SalisAuto incident-response playbook used by the on-call security team.
- The Bahar Auto Services post-incident lessons-learned document, anonymized for reuse.
- NCA's published ECC framework and incident-reporting guidance.
- The Jeddah-based digital forensics firm's incident report (under NDA, summarized).

**Audiences**

- Workshop owners reading to understand the realistic shape of a cybersecurity incident on the platform.
- IT vendors supporting workshop clients on local infrastructure.
- SalisAuto security engineers as a canonical case study.
- CSMs onboarding customers in markets with elevated cyber risk.
- Compliance and legal leads designing the platform's regulatory-response posture.
