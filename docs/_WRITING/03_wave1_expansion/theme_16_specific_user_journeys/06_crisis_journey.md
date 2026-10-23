# The Crisis Journey — Six Hours of a Bay Fire

## Executive Summary

On a Tuesday in October at 14:23, a fuel leak on a 2014 Toyota Camry inside bay 3 at Wasl Auto Care in Riyadh ignited from a worklight that had been left too close to the engine bay. The fire was small. It was put out by Faisal the senior technician with a portable extinguisher within forty seconds. No one was hurt. The Camry sustained moderate engine-bay damage. The bay floor scorched. The customer, Mr. Saud Al-Mutairi, whose Hilux was three bays over and entirely unharmed, did not even know there had been a fire until Khalid the owner walked over to tell him forty-five minutes later. This document is the six-hour account of what happened next: how the SalisAuto incident-logging workflow captured every detail in real time, how the safety-and-compliance module triggered the right notifications to the right people in the right sequence, how the customer-recovery flow turned a probable lost customer into a Platinum-tier advocate, how the insurance claim moved from incident to payout in eleven days instead of the industry-typical sixty, and how the regulatory notification to the Saudi Civil Defense was filed within the required four-hour window with the right documentation. It is the journey every garage owner hopes they never need but every garage owner should rehearse. The platform's role is supporting infrastructure; the people involved are what matter, and the platform's design choices are explicitly meant to free them to focus on the people.

## Table of Contents

1. 14:23 — The Ignition
2. 14:24 — The Forty Seconds
3. 14:30 — Initial Incident Logging
4. 15:00 — The Customer Recovery
5. 15:45 — Regulatory Notification
6. 17:00 — The Insurance Workflow
7. 19:30 — End-of-Day Debrief
8. The Following Eleven Days — Payout and Learning Loop
9. Use Case Variants
10. Related Topics and Sources

---

## 1. 14:23 — The Ignition

The afternoon of the fire begins like any other. The bay has settled into its post-Dhuhr rhythm. Four cars are in the bays, two are waiting in the lot, the customer waiting area has three people in it. Faisal is in bay 3 working on the 2014 Toyota Camry belonging to a Mr. Yousef Al-Hejailan. The complaint is a slight engine misfire. The diagnostic has identified a leaking fuel injector. Faisal has the engine bay open, the injector partially disassembled, and a worklight clipped to the hood liner — the same worklight he has used for fifteen years.

Two things happen in sequence. First, Faisal pulls the fuel-line fitting from the injector with slightly more force than usual; a small amount of fuel, perhaps thirty millilitres, drips onto the engine block. Second, the worklight bulb — which is older than Faisal realizes — has been running for forty-five minutes and is hotter than the safety rating allows. The fuel vapour hits the hot bulb. The bulb does not break; it simply ignites the vapour.

The flash is small. It is contained to the engine bay. It would, if left, be a serious fire within ninety seconds. Faisal sees it happen, half-turns, and is already reaching for the wall-mounted portable extinguisher before his brain has fully processed what he has seen. This is the part of his training that matters most: the body knows before the mind. Twenty-two years of workshop reflexes do their work.

## 2. 14:24 — The Forty Seconds

Faisal pulls the pin, sweeps the extinguisher across the engine bay, and the fire is out by 14:24:18. Total burn time: thirty-eight seconds. The engine bay is covered in white powder. The hood is closed. The Camry's engine bay has scorch marks on the air-intake plenum, the upper plastic engine cover is partially melted, and the worklight's cable is fused. There is no visible damage to the rest of the vehicle. The bay floor has a small darkened ring under the engine.

Ahmed the service advisor, who was at the front desk, hears the sharp hiss of the extinguisher and the shout from Faisal, walks fast into the bay, and is there by 14:24:50. Khalid the owner, in his back office, hears the same shout through the open door and arrives at 14:25:10. Sami and Bilal in bays 1 and 2 have heard it too and have stopped work. Yusuf is on lunch. Rashid the parts agent is at the parts counter and walks toward the bay but stops at the doorway.

Faisal stands holding the extinguisher. His hands are shaking now that the fire is out, which is normal. He says, *"Fuel leak. Worklight. I got it."* Khalid says, *"Anyone hurt?"* Faisal shakes his head. Ahmed checks the customer waiting area — none of the three customers have noticed. He pulls the partition curtain across the bay-side window to keep it that way for the next few minutes.

The platform has not yet been touched. This is correct. The first thirty seconds belong to the people in the room.

## 3. 14:30 — Initial Incident Logging

At 14:30, with the bay stabilized, Khalid walks to his back office, sits down, and opens the SalisAuto **Incident Logging** workflow at `/safety/incidents/new`. The workflow is one of the platform's compliance modules and is configured during onboarding for any garage operating under Saudi Civil Defense and ZATCA-linked safety reporting requirements.

The first screen asks for the incident type. Khalid selects *Fire — Workshop Floor*. The second screen asks for severity. He selects *Minor — Contained, No Injuries*. The third screen asks for the affected vehicle; he picks Mr. Yousef Al-Hejailan's Camry from the list of currently-in-bay vehicles. The fourth screen asks for the time of ignition; he enters 14:23. The fifth screen asks who was on the scene; he taps Faisal, Ahmed, and his own name from the staff list.

The wizard then opens into the **Evidence Capture** sub-flow. This is the part of the workflow that the safety officer trained Khalid on during onboarding but that Khalid has, until today, never actually used. The flow asks for photos of the scene before any clean-up. Khalid stands up and walks back to the bay. He uses his phone — the SalisAuto app on his phone has been pre-linked to the open incident — and takes twelve photos in sequence: the engine bay, the worklight, the bay floor, the wall extinguisher mount, the wider bay context, and four photos of the Camry from each side as a baseline-of-condition record.

The photos auto-attach to the incident record with timestamps and geolocation. The platform has, by 14:38, a fifteen-minute-old incident record with twelve photos, four named witnesses, the affected vehicle, the customer's contact information, and the open job card.

### 3.1 What the Platform Does Automatically

While Khalid is capturing photos, the platform is doing several things automatically.

It notifies Norah, Khalid's CSM. The notification is high-priority; she receives a WhatsApp within ninety seconds of the incident-record creation. (Norah is in a meeting; she will see it in eight minutes and step out to call Khalid back.)

It generates a **First-Hour Checklist** — a workflow-driven list of actions Khalid must complete in the first sixty minutes. The list has eight items: (1) ensure no injuries (already confirmed), (2) photograph scene before clean-up (in progress), (3) preserve all involved tools and equipment as evidence (the extinguisher, the worklight), (4) notify the customer (next action), (5) notify the insurance broker (within four hours), (6) file Civil Defense notification (within four hours for any fire incident regardless of severity), (7) suspend the affected bay from production scheduling (auto-done by the platform when the bay was marked as incident-affected), (8) brief the rest of the staff (Khalid will do at 17:00 closing).

It writes an audit-log entry every time anyone touches the incident record. The audit log will become legally important.

It blocks the affected bay's job card from being closed or modified by anyone other than Khalid or the safety officer until the incident is resolved.

It generates a **Customer Pre-Notification Template** for Khalid to review before he calls Mr. Yousef. The template is a script — not for Khalid to read verbatim but as a guide. The script reflects industry best practice for incident notification: lead with the customer's safety, then the vehicle status, then the path forward, then the apology, in that specific order.

## 4. 15:00 — The Customer Recovery

Mr. Yousef Al-Hejailan, the owner of the Camry, is at his office downtown when Khalid calls at 14:52. The conversation lasts six minutes and is one of the most important six minutes in the entire incident.

Khalid follows the script structure but not the exact wording. He says, *"Mr. Yousef, this is Khalid from Wasl Auto Care. I am calling personally to tell you that there was a small fire in our bay this afternoon while we were working on your Camry. I want to start by saying that no one is hurt — my team is fine and no other vehicles were affected. The fire was put out within forty seconds by our senior technician. There is moderate damage to your engine bay. I am calling you within thirty minutes of the incident because I think you deserve to hear this from me directly and immediately."*

He continues. *"Your Camry will not be drivable today. We will of course cover all repair costs. We have already started the insurance claim process and our broker will be in touch with your insurer within the hour. In the meantime, I want to offer you three things. First, I will personally arrange a rental car for the duration of the repair, at our cost, delivered to your office before 17:00 today. Second, the original work you brought us in for — the misfire diagnostic and injector replacement — we will complete at no charge. Third, when you collect your vehicle, I will personally inspect it with you. If you want to look at the photos of what happened today, I have them ready."*

Mr. Yousef is silent for several seconds. He then says, *"You are calling me yourself?"*

Khalid says, *"Yes."*

Mr. Yousef says, *"How long for the repair?"*

Khalid says, *"Honestly — I don't know yet. The engine block looks unaffected but I need our diagnostics team and the insurance assessor to confirm. I will know by tomorrow morning. I will call you tomorrow at 09:30 with a confirmed timeline."*

Mr. Yousef says, *"Thank you for calling me. Send me the photos. I will wait for your call tomorrow."*

The call ends. Khalid logs the call summary on the incident record — three sentences and a checkbox confirming the customer was notified within the first hour. The platform automatically generates a customer-side incident summary that is linked from Mr. Yousef's customer portal, including the photos with Khalid's permission. Mr. Yousef receives an SMS at 14:59 with the link.

This is the customer-recovery flow at its load-bearing moment. Khalid did the call. The platform documented it.

## 5. 15:45 — Regulatory Notification

The Saudi Civil Defense requires that any fire incident at a commercial premises be reported within four hours of the event, regardless of severity. Wasl Auto Care, under its operating licence, also has a notification obligation to its insurance broker and to its commercial-registration-linked Civil Defense regional office.

The platform's **Regulatory Notification** sub-flow handles this. At 15:30, Khalid opens it. The flow has been pre-populated with the incident details, the affected-vehicle details, the staff present, the photos, and a system-generated incident summary. Khalid reviews the summary, makes two small edits (he clarifies that the worklight bulb is suspected to be the ignition source pending insurance assessor confirmation), and submits.

The platform generates three documents in parallel:

| Document | Recipient | Format |
|---|---|---|
| Civil Defense Form CD-INC-FIRE-V2 | Saudi Civil Defense regional office | PDF + XML |
| Insurance Notification Letter | Broker (Tawuniya, via API) | PDF + structured payload |
| Internal Incident Report | Wasl management + safety officer | PDF |

The Civil Defense form is filed electronically through the Civil Defense's public-facing portal — the SalisAuto compliance module has an integration that submits the form on the garage's behalf using the garage's pre-configured CR-bound credentials. The submission timestamp is 15:43. The four-hour window — which would have expired at 18:23 — is comfortably met. Khalid receives an acknowledgement reference number within nine minutes.

The insurance notification goes via the broker's API. Tawuniya, Wasl's commercial insurer, supports a direct-submission API that SalisAuto has integrated against. The notification arrives with the photos, the incident summary, and a request for an adjuster visit. The broker's automated acknowledgement triggers a callback workflow: an adjuster will be in touch within twenty-four hours. The actual call comes at 16:48 from a man named Faisal Al-Saleem — not the technician Faisal — who introduces himself as the lead adjuster and asks whether he can come tomorrow morning at 08:30. Khalid says yes.

The internal incident report is a longer document, intended for the safety officer and for Wasl's annual safety review. It includes the photos, the timeline, the staff statements (Faisal the technician dictates a one-paragraph statement into the platform's voice-note feature at 16:00; Ahmed does the same; Khalid himself writes his summary).

## 6. 17:00 — The Insurance Workflow

At 17:00, Khalid sits with Ahmed and they walk through the insurance workflow on the platform. The platform's **Claim Tracking** module has, by this point, automatically created an open claim record linked to the incident, the affected vehicle, the customer, and the insurer.

The claim record has seven fields the platform is going to ask Khalid to fill in over the next several days as the assessment progresses: incident summary (done), photo evidence (done), customer details (done), affected-vehicle pre-incident value, affected-vehicle post-incident estimated damage, repair scope and estimate, and broker correspondence log.

The platform's most valuable contribution to the claim process is **document completeness**. Insurance claims fail or stall when the documentation is incomplete. The platform tracks every required document, flags missing items, and ensures that when the adjuster visits tomorrow morning the file is ready.

A second contribution is **timing**. The platform's claim-aging widget shows the claim's days-since-filing against the broker's published response SLA. Khalid will, over the next eleven days, watch this number tick and act when it drifts.

## 7. 19:30 — End-of-Day Debrief

The bay closes at 18:00. At 18:30, Khalid gathers the full team in the conference area — including Yusuf and the part-time accountant Abdulrahman, who came in when he heard. He does the debrief himself; Norah is on the speakerphone from Riyadh.

The debrief covers four things in this order. First, a confirmation that everyone is okay. Faisal is shaken but fine; he says he wants to come in tomorrow as normal. Khalid says, *"Take tomorrow off. We will see you Thursday."* Faisal accepts. Second, an honest accounting of what happened — Khalid walks through the timeline using the incident record on the wall display, including the photos. Third, the path forward for the customer and the insurance claim. Fourth, the learning loop.

The learning loop is the longest part of the debrief. Khalid asks: *"What needs to change so this does not happen again?"* The team identifies four things:

- **Worklight bulbs need replacement on a documented schedule.** Bilal volunteers to do the replacement Wednesday morning and to set up a quarterly replacement calendar.
- **Fuel-system work needs a dedicated procedure** that includes a written checklist on the iPad, including the position of any worklight relative to fuel components.
- **Bay 3's wall-mounted extinguisher needs to be re-inspected** along with the other three in the workshop. The platform's compliance module shows that the next inspection is in six weeks; Khalid moves it to tomorrow.
- **A short staff training on fire response** is scheduled for the following Tuesday with the Civil Defense's free safety-training program.

All four items are added to the **Corrective Actions** track on the incident record. The platform will track each one to completion. The safety officer will sign off on the closure of the incident only when all four are done.

The debrief ends at 19:20. Khalid stays alone in his office until 19:55, writes a personal note in the incident record summarizing his own reflection, and then goes home.

## 8. The Following Eleven Days — Payout and Learning Loop

The next eleven days follow the platform's claim-tracking workflow. The adjuster Faisal Al-Saleem visits the next morning at 08:32. He spends ninety minutes at the workshop, inspects the Camry, reviews the photo record (which the platform exports to a single PDF for him), interviews Khalid and Ahmed, and leaves with a complete file. He is, in his own words to Khalid, *"impressed with the documentation. Most workshops I deal with give me half this."*

The Camry's damage is assessed at 27,400 SAR — engine cover, intake plenum, fuel injector and rail, wiring harness, and labour. The adjuster files his report within forty-eight hours of his visit. The insurer approves the claim eight days later. The payout arrives on day eleven.

For the same incident at a workshop without SalisAuto's documentation discipline, the typical claim timeline is forty-five to sixty days, with two to three rounds of additional-information requests. Wasl's eleven-day timeline is, in the broker's words, *"a record"*.

Mr. Yousef Al-Hejailan's Camry is repaired by day fourteen. He picks it up himself, accompanied by his wife. Khalid does the personal walkaround with him as promised. Mr. Yousef shakes his hand at the door and says, *"You handled this the way my father would have handled it."* He becomes, over the following six months, one of Wasl's most loyal customers and refers two of his colleagues to the workshop. The platform's loyalty module bumps him to Platinum tier in February the following year.

The learning loop, meanwhile, has consolidated. Bilal's worklight-replacement schedule is in place. The fuel-system procedure checklist is live on every technician's iPad and is now triggered automatically when a job card is created for any fuel-system work. The four extinguishers have been re-inspected. The staff training is done. The incident record is closed on day twenty-eight by the safety officer's signature.

The Civil Defense's regional office, six weeks later, sends Wasl Auto Care a routine letter confirming the incident is closed in their files. There is no fine. There is no follow-up inspection. The letter is filed.

## 9. Use Case Variants

**Variant A — Customer Injury.** A version of the same incident where a customer in the waiting area inhales smoke and seeks medical attention triggers a more severe variant of the workflow. The platform's **Severe Incident** path adds: immediate notification to the safety officer (mandatory), 24-hour internal investigation, a separate insurance-claim track for the customer's medical, and a mandatory staff training on lessons learned within thirty days.

**Variant B — Catastrophic Fire.** A version where the fire is not contained and the workshop is partially destroyed activates the disaster-recovery side of the platform. The data is, of course, safe in the cloud; the question is how Wasl operates while rebuilding. The platform's temporary-location feature, the cross-branch customer-record sharing for franchise customers who can divert to sister workshops, and the customer-mass-notification flow all become relevant. This is the topic of Theme 12's tabletop exercises.

**Variant C — Theft or Vandalism Instead of Fire.** The same incident-logging workflow handles theft and vandalism with a different incident-type tag. The Civil Defense notification becomes a police notification; the insurance side is similar.

**Variant D — Customer-Caused Damage.** A customer who damages another customer's vehicle while moving their own in the lot triggers a variant with two affected parties. The platform handles the dual claim with separate-but-linked claim records and a third-party correspondence log.

**Variant E — Near-Miss.** A near-miss — a fuel leak that was discovered before ignition — uses an abbreviated version of the incident-logging workflow that captures the event for trend analysis without triggering regulatory notification. The trend-analysis dashboard surfaces near-misses across the network and is one of the platform's most valued safety features.

## 10. Related Topics and Sources

**Related Topics**

- `_TOPIC_FULL/09_saudi_localization_and_compliance.md` — Civil Defense, ZATCA, and Saudi regulatory landscape.
- `_TOPIC_FULL/12_security_and_hardening.md` — Audit log architecture used by incident records.
- `theme_01_saudi_regulatory/` — Detailed regulatory expansion for Saudi context.
- `theme_10_risk_management/` — Risk management framing.
- `theme_11_audit_compliance_playbooks/` — Compliance playbooks of which this is one application.
- `theme_12_dr_bcp_tabletop/` — DR/BCP tabletop exercises, of which the catastrophic-fire variant is one.

**Sources**

- The Civil Defense incident-reporting requirements (form CD-INC-FIRE-V2).
- Tawuniya broker integration specification.
- The SalisAuto incident-logging workflow specification.
- Field observations from a real (anonymized) incident at a pilot workshop.

**Audiences**

- Garage owners and safety officers rehearsing incident response.
- Compliance officers reviewing the platform's regulatory-notification readiness.
- Insurance brokers evaluating the platform's documentation discipline.
- Customer-success managers handling a real incident at a customer site.
- Sales engineers in late-funnel calls with safety-conscious buyers.
