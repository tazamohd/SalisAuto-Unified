# Engineer Site Visit Journey — SalisAuto / SLIS-GMS

## Executive Summary
The engineer site visit is the moment when SalisAuto's promise meets the customer's reality. A field engineer arrives at a customer site to commission, troubleshoot, integrate, or audit — and the quality of that visit creates or destroys account credibility. This document maps the end-to-end journey of a SalisAuto field engineer responding to a customer site visit: from the request through preparation, on-site execution, documentation, and follow-up. We focus on a representative scenario: workshop integration commissioning at a Tier-2 customer's facility in Jeddah. The journey reveals seven friction points, four moments that earn loyalty, and operational improvements that compound across visits. Goal: every site visit closes with the customer believing SalisAuto invests in their success.

## Table of Contents
1. Journey Overview and Scenario Definition
2. Stage 1 — Request Intake and Triage (T-7 to T-3)
3. Stage 2 — Engineer Prep and Travel (T-3 to T-0)
4. Stage 3 — On-Site Execution (T-0)
5. Stage 4 — Wrap-up, Documentation, Follow-through (T+1 to T+14)
6. Friction Points and Improvement Opportunities
7. Metrics and Closing the Loop

## 1. Journey Overview and Scenario Definition
**Scenario:** Customer "Jeddah Logistics Co" has 80 vehicles and recently signed a 3-year managed-workshop contract. SalisAuto installing telematics, integrating with customer's existing fleet management system, training their dispatch team, and running a 30-day stabilization. Field engineer Mohammed is the assigned lead, supported remotely by integration architect Sara from Riyadh.

**Personas:**
- Mohammed Al-Harbi — Senior Field Integration Engineer, 6 years tenure, Jeddah-based
- Sara Saleh — Integration Architect, Riyadh HQ, supports remotely
- Customer: Operations Director Khalid + IT lead Faisal + workshop supervisor Ahmed

**Timeline:** Request received Monday; visit scheduled Thursday-Saturday; stabilization 30 days.

```
JOURNEY STAGES
[Intake] -> [Prep] -> [Travel] -> [On-site] -> [Wrap] -> [Follow-up] -> [Closure]
   T-7      T-5      T-1        T+0          T+1      T+2 to T+14    T+30
```

## 2. Stage 1 — Request Intake and Triage (T-7 to T-3)
**What happens:** Customer success manager (CSM) Aisha captures the customer's commissioning request and creates a Field Service Request (FSR) in our system. The FSR auto-routes to the regional dispatcher based on location, type, and skill required.

**Mohammed's experience:** Notification at 4:15 PM. FSR includes customer name, address, scope, customer contacts, vehicle list, and a pre-built integration checklist. He skims, sees three telematics device variants in the vehicle list — one of which requires a specific firmware update he hasn't done in 6 months.

**Friction:** The pre-visit briefing call between Mohammed and Sara doesn't auto-schedule; he has to chase Sara's calendar. He pings her on WhatsApp; she responds 90 minutes later.

**What good looks like:** FSR routing auto-schedules a 30-minute prep call between field engineer and remote architect within 24 hours. Calendar holds proposed by system, accepted by humans.

**Customer's experience at this stage:** Khalid received a confirmation email with engineer name, photo, arrival window, and contact phone. He forwarded it to Faisal and Ahmed. Faisal asked Khalid "what should I prepare?" — Khalid wasn't sure. (Friction: pre-visit checklist for customer absent.)

## 3. Stage 2 — Engineer Prep and Travel (T-3 to T-0)
**Prep day (Wednesday):** Mohammed reviews the customer's prior support tickets (3 open, 2 about a separate billing issue), their last QBR notes (recent change in operations leadership), the technical environment (existing GPS provider being phased out — there's a transition risk).

He spends 90 minutes:
- Reviewing the integration architecture diagram with Sara on a 25-min video call
- Updating his test laptop's firmware tooling
- Packing field kit: 3 telematics device spares (2 standard, 1 ruggedized), cabling, OBD adapters, sealed-label printer, Arabic + English work-completion forms, snacks (because on-site time slips)
- Confirming hotel and transport

**Friction:** His field kit hasn't been audited in 4 months; one cable variant is missing. He realizes Thursday morning at 6am that he needs a part from a colleague — calls them, swings by their location for pickup before driving to Jeddah. 90-minute delay.

**Travel:** Riyadh-Jeddah flight at 9am, arrive 10:30am, customer site at noon.

**Customer's experience:** They received a WhatsApp message Wednesday confirming arrival at 12:00 Thursday. Faisal cleared the morning. Ahmed prepped the vehicles per email instruction. Khalid blocked 30 minutes for opening conversation.

## 4. Stage 3 — On-Site Execution (T-0)
**Day 1 (Thursday):**

*Arrival (12:00).* Mohammed greeted at reception. Khalid available within 5 minutes. Opening conversation: 15 minutes. Mohammed listens first; learns that the operations director who signed the contract has changed; new director Khalid is supportive but skeptical. Mohammed adjusts approach: more visible early wins, less reliance on past promises.

*Site walkthrough (12:30-13:30).* Mohammed walks the workshop bays, the dispatch office, and meets Ahmed (workshop supervisor) and Faisal (IT lead). Notes: Wi-Fi coverage in workshop is poor (will affect device commissioning); existing GPS provider has 12 vehicles still wired (transition complexity); workshop staff don't know Mohammed is coming for telematics, not maintenance.

*Lunch (13:30-14:15).* Hosted by Khalid in office. This is a relationship-building investment, not a delay.

*Commissioning begins (14:30-18:30).* Mohammed installs telematics on 8 vehicles. Faisal shadows; learns the install procedure. One device fails post-install — replaced from spares. Mohammed documents serial numbers, GPS lock status, telematics-portal verification.

*End of Day 1.* Brief recap with Khalid (10 minutes). 8/80 vehicles done; pace acceptable. Mohammed messages Sara in evening with two questions about the integration with customer's fleet management system; she responds with two screenshots within 90 minutes.

**Day 2 (Friday, Saudi weekend — half day):**

*Morning only.* Mohammed installs another 18 vehicles. Light staffing day at customer. Workshop break from 11:30 for Friday prayers; he uses break for documentation.

**Day 3 (Saturday):**

*Full day.* Final 54 vehicles. Faisal now independently installing some devices under Mohammed's oversight — knowledge transfer working. Workshop supervisor Ahmed observes a few sessions, asks practical questions about how telematics will change his shift planning. Mohammed gives a 20-minute informal briefing.

*Integration with FMS.* Sara joins remotely to walk through the system handshake. First try fails — schema mismatch on vehicle ID format. 90 minutes of troubleshooting; resolved by Sara updating mapping configuration. By 16:00, data flowing successfully.

*Customer demo (16:30).* Mohammed and Sara (joined by video) walk Khalid and Faisal through the dashboard. Khalid asks pointed questions about expected ROI metrics. Mohammed doesn't oversell — references the planned 30-day baseline + 60-day comparison study. Khalid appreciates the honesty.

*Closeout meeting (17:30).* Mohammed presents the day-3 closeout sheet: installations confirmed, integration verified, training delivered, open items (one device delayed shipping, one customer system question routed to Sara). Khalid signs the work-completion form (bilingual).

## 5. Stage 4 — Wrap-up, Documentation, Follow-through (T+1 to T+14)
**Sunday (T+1):** Mohammed returns to Riyadh. Files in our system:
- Photos of each install (bilingual labels visible)
- Serial number registry
- Configuration snapshot
- Knowledge transfer log (who learned what)
- Customer feedback notes
- Open items list with owners

**Monday-Tuesday (T+2 to T+3):** Sara handles the one remaining integration question; resolves in 2 hours. Open device backorder tracked. CSM Aisha calls Khalid at T+5 to confirm satisfaction (cNPS); Khalid scores 9/10.

**T+7:** First weekly stabilization review — telemetry health, dispatcher app usage by Faisal's team. Two vehicles showing intermittent GPS issues; Mohammed troubleshoots remotely.

**T+14:** Second review; one site revisit by Mohammed (4 hours) to resolve a stubborn antenna placement issue on two vehicles.

**T+30:** Stabilization complete. Baseline metrics published to Khalid (utilization, fuel efficiency, route compliance). Aisha presents at customer's monthly ops review.

## 6. Friction Points and Improvement Opportunities

| # | Friction | Owner | Improvement |
|---|----------|-------|-------------|
| 1 | Prep call not auto-scheduled | Operations | Auto-schedule on FSR creation |
| 2 | Customer pre-visit checklist absent | CSM Ops | Standard customer prep email template |
| 3 | Field kit not audited regularly | Field Ops | Monthly kit audit; logged |
| 4 | Workshop Wi-Fi often weak — surprises engineer | Pre-visit | Wi-Fi check item on pre-visit form |
| 5 | Workshop staff not pre-briefed | CSM | Customer-side briefing requirement |
| 6 | Integration schema mismatch surfaced live | Pre-visit | Pre-visit schema validation step |
| 7 | Closeout sheet signing slow if customer not prepared | Customer | Send draft 24 hours before |

**Moments that earned trust:**
- Listening first to Khalid, adjusting approach (10/10 relationship investment)
- Lunch hospitality reciprocated
- Honest ROI conversation (no oversell)
- Knowledge transfer to Faisal and informal Ahmed briefing
- T+14 revisit without escalation

## 7. Metrics and Closing the Loop
**Per-visit metrics:**
- Pre-visit checklist completion rate (target >95%)
- Visit-time variance vs estimate (target <15%)
- First-time-fix rate (target >85%)
- cNPS post-visit (target >55)
- Knowledge-transfer completion (target 100%)

**Pattern metrics (monthly):**
- Avg friction-point count per visit
- Repeat issues by category
- Field engineer eNPS (engineer experience matters for retention)

**Closing the loop:**
- Monthly field service review: top 5 friction patterns addressed
- Engineer-suggested improvements tracked; >50% acceptance target
- Customer feedback summarized to product team — installation UX improvements feed product roadmap

## Three Use Cases
1. **Scenario as documented above** — Jeddah Logistics 80-vehicle commissioning. Outcome: 9/10 cNPS, on-time stabilization, expansion conversation initiated within 90 days.
2. **Urgent troubleshooting visit, Khurais industrial customer.** Pattern: customer reported 6 vehicles "telematics down" mid-week. Site visit within 24 hours, root cause: power-supply issue on customer's vehicles unrelated to our hardware. Diagnosed, documented for customer's electrician, no charge. cNPS 10/10; customer signed expansion within month.
3. **Failed visit — counter-example.** Riyadh customer; engineer arrived without correct firmware kit; spent 4 hours waiting for emergency shipping. cNPS 4/10. Improvement: monthly kit audit instituted.

## Related Topics
- `01_day_in_life_purchase_agent.md` — adjacent journey
- `theme_05/03_customer_success_automation.md` — automation feeds visit prep
- `13_workshop_manager_journey.md` — workshop-side of visit
- `theme_03/...` — DevOps tooling underpinning telematics

## Sources
- Field service journey maps (internal workshop)
- FSR data Q1 2026
- Engineer interviews (n=6)
- Customer post-visit surveys

## Audiences
Primary: Field service leaders, engineers, CSMs.
Secondary: Product (installation UX), Operations (dispatch), Customer Marketing (case studies).
