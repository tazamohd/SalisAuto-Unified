# Upsell and Cross-Sell Scripts: Bilingual Playbook for Service Advisors

## Executive Summary

The service advisor is the single largest controllable lever on workshop revenue. A well-trained advisor with a structured menu and proven scripts closes 40-55% of recommended additional work; an untrained advisor closes 18-25%. The gap is worth hundreds of thousands of SAR per advisor per year. Yet most Saudi workshops invest almost nothing in advisor scripting — the conversation is improvised, varies enormously by individual, and frequently devolves into apologetic pricing rather than confident value communication. This document is the SalisAuto bilingual playbook for service-advisor upsell and cross-sell: the underlying conversation architecture, the trigger map that links observable signals (mileage, vehicle age, season, condition findings) to recommended services, fully scripted conversations in Arabic and English for the most common scenarios, hand-off discipline between technician and advisor, objection handling, and conversion tracking with feedback loops that lift performance over time. The scripts are not memorized scripts; they are scaffolds that give the advisor confident structure while preserving authenticity. Properly deployed, the playbook lifts advisor close rates by 60-90% and average repair-order value by 22-30% within the first quarter.

## Table of Contents

1. The Philosophy: Recommend, Don't Sell
2. The Conversation Architecture
3. The Trigger Map
4. Mileage-Based Triggers
5. Age-Based Triggers
6. Seasonal Triggers
7. Inspection-Findings Triggers
8. The Bilingual Scripts
9. Hand-Off Discipline
10. Objection Handling
11. Conversion Tracking and Coaching
12. Compliance and Ethical Boundaries
13. Use Cases
14. Related Topics
15. Sources
16. Audiences

---

## 1. The Philosophy: Recommend, Don't Sell

The Saudi customer's reaction to a service advisor depends almost entirely on whether they feel the advisor is *recommending* (offering expertise in their interest) or *selling* (pushing services to hit a target). The same words can land either way depending on the underlying intent and the surrounding behavior.

The SalisAuto philosophy is unambiguous: every recommendation must be one that the advisor would make for their own family's vehicle in the same situation. This is not a marketing slogan; it is a screening rule. If the advisor would not personally recommend it for their cousin, they do not recommend it to the customer. This rule, internalized, produces an authentic posture that customers detect and reward.

From this rule flow three practices. First, every recommendation is tied to a visible reason — a mileage milestone, a manufacturer schedule, a finding from inspection, a measurable condition. Second, the customer is given a decision frame — what happens if you do this, what happens if you defer, what happens if you decline. Third, the advisor accepts "no" gracefully and does not re-pitch in the same visit. These three practices distinguish recommendation from sales pressure.

## 2. The Conversation Architecture

Every service-advisor conversation, regardless of the specific scenario, follows the same five-stage architecture.

```
1. WELCOME      Build rapport, establish trust posture
2. INTAKE       Capture customer concern, vehicle context, expectations
3. DIAGNOSE    Confirm findings, set up the recommendation
4. RECOMMEND  Present options, frame the decision
5. CONFIRM    Lock the agreement, set expectations for delivery
```

### 2.1 Welcome (60-90 seconds)

The advisor greets the customer by name if they have been served before. Recognition is the most powerful element in this stage. The advisor's posture is relaxed, eye contact is steady, the body language is open. The conversation opens with a question that is not about the car ("How was the drive in this morning?" / كيف كانت الرحلة الصباحية؟).

### 2.2 Intake (3-5 minutes)

The advisor listens. The customer describes the concern. The advisor takes notes in SalisAuto in front of the customer — note-taking is an act of respect. Open-ended questions are used: "When did you first notice it?" / "Does it happen in any particular condition?" The advisor does not interrupt with diagnostic theories.

### 2.3 Diagnose (variable)

The technical work happens. The advisor returns when the diagnosis is complete with structured findings: the primary issue, any secondary findings, recommended actions, and condition-of-vehicle observations. The hand-off discipline (section 9) is critical here.

### 2.4 Recommend (5-10 minutes)

The advisor presents findings in a defined sequence: (1) the original concern and how it will be resolved; (2) any safety or urgent items found; (3) maintenance items due or near-due; (4) optional or future items. Each recommendation is paired with the reason, the consequence of deferral, and the price.

### 2.5 Confirm (2-3 minutes)

The advisor confirms the agreed scope in writing through SalisAuto's customer-portal confirmation flow. The expected completion time is stated. The advisor confirms how the customer wants to be updated. A clear handshake or verbal close ends the conversation.

## 3. The Trigger Map

The trigger map is the lookup table that links observable customer or vehicle signals to recommended services. The map is built into SalisAuto so that when the customer's vehicle is registered or the inspection is logged, the system surfaces the relevant recommendations on the advisor's screen.

The map is organized into four categories: mileage-based, age-based, seasonal, and inspection-findings-based.

## 4. Mileage-Based Triggers

```
Mileage range     Recommended services (illustrative; vehicle-specific)
─────────────────────────────────────────────────────────────────────
10,000 km         Oil change, tire rotation, fluid check, multi-point inspection
20,000 km         Above + cabin air filter, engine air filter check
30,000 km         Above + brake fluid check, transmission fluid check
40,000 km         Above + spark plug check (petrol), DEF check (diesel)
50,000 km         Above + brake pad measurement, suspension visual
60,000 km         Major service: timing belt (per manufacturer), serpentine belt, water pump, coolant flush
80,000 km         Above + transmission service, differential service (if AWD/4WD)
100,000 km        Comprehensive: timing chain inspection, ignition coils, fuel system clean
120,000 km        Suspension components review, CV joint inspection
```

The trigger map is vehicle-specific in production; the table above is illustrative. SalisAuto's database holds manufacturer schedules for the top 30 vehicle models in KSA covering ~85% of the parc.

## 5. Age-Based Triggers

```
Vehicle age           Recommended services
─────────────────────────────────────────────────────────────────
< 3 years             Maintenance per schedule; warranty-respecting work only
3-5 years             Battery condition test (KSA heat ages batteries fast)
5-7 years             Cooling system inspection, suspension review, AC compressor check
7-10 years            Comprehensive inspection, rust check (coastal areas), wiring review
10+ years             Annual safety audit, scheduled component-life replacements
```

KSA's climate ages vehicles faster than temperate markets. Batteries that last 4-5 years in Europe last 2-3 years in Riyadh; the trigger map reflects this.

## 6. Seasonal Triggers

```
Period                    Recommended services
────────────────────────────────────────────────────────────────────
April-May (pre-summer)    AC service, cooling system flush, cabin air filter
June-September (peak)     AC top-up, battery check, tire pressure
October (post-summer)     Cooling system check, AC system de-load
November-February          Visibility & lighting, washer fluid, tire condition
March                       Pre-Ramadan vehicle readiness (if Ramadan upcoming)
```

The AC season runs longer in KSA than in any other major market. AC service alone can represent 18-25% of summer revenue. The trigger to recommend AC service in April is one of the highest-conversion triggers in the playbook.

## 7. Inspection-Findings Triggers

These are condition-based and therefore the most credible to the customer.

```
Finding                       Recommendation
────────────────────────────────────────────────────────────────
Brake pad < 3 mm              Brake pad replacement
Brake pad 3-5 mm              "Consider replacement at next service"
Tire tread < 2 mm             Tire replacement (safety)
Tire tread 2-3 mm             Plan replacement within 5,000 km
Battery voltage < 12.4V       Battery test, likely replacement
Coolant condition degraded    Flush and refill
Transmission fluid dark       Service per manufacturer recommendation
Air filter visibly soiled     Replacement
Cabin filter visibly soiled   Replacement
Suspension boot torn          Replacement (safety + leak prevention)
```

Inspection findings come with photographs in SalisAuto's multi-point inspection report. The photograph is the single most powerful close in modern service: the customer cannot deny what they see.

## 8. The Bilingual Scripts

The scripts below are scaffolds. The advisor is trained to use them as flexible structure, not memorized text. Each script has an English version and an Arabic version, both pretested with frontline staff.

### 8.1 Script: Welcome and Intake (Returning Customer)

**English:**
"Good morning Mr. Al-Otaibi, welcome back. How was the drive? Last time we serviced your Land Cruiser at 47,000 km — I see you're at 53,000 now. Before I look at the system, tell me — anything you've noticed since your last visit?"

**Arabic:**
"صباح الخير أستاذ العتيبي، حياك الله من جديد. كيف كانت الرحلة؟ آخر مرة سويناها على الكيلو سبعة وأربعين ألف، وأشوفك اليوم تجاوزت الثلاثة وخمسين. قبل ما أفتح النظام، عطني صورة — في شي لاحظته بعد آخر زيارة؟"

### 8.2 Script: Recommending the 60K Major Service

**English:**
"Mr. Al-Otaibi, your Land Cruiser is at 53,000 km. The manufacturer recommends a major service at 60K — that's timing belt, water pump, serpentine belt, and coolant flush. I'd recommend you plan it now, even a few thousand km early, for two reasons. First, the timing belt is the only one of these items where failure can damage the engine — so a small margin is good. Second, doing them together saves you about 4 hours of labor versus doing each separately. The full package is SAR 2,840. If you'd rather defer, we can do today's oil and inspection at SAR 365 and book the major for your next visit. What works best for you?"

**Arabic:**
"الكيلو متراك حالياً ثلاثة وخمسين ألف، والشركة توصي بصيانة كبيرة عند الستين ألف — وهي تشمل سير المكينة، طرمبة الماء، السير الكبير، وغسيل الردياتير. أقترح عليك أنك تسويها الحين، حتى لو قبل وقتها بشوي، لسببين. الأول، سير المكينة إذا قطع يمكن يخرب المكينة، فاحتياط الوقت مفيد. الثاني، إذا سويناها مرة وحدة توفر عليك حوالي أربع ساعات شغل مقارنة بسواها متفرقة. السعر الكامل ألفين وثمانمئة وأربعين ريال. وإذا تفضل تأجلها، نسوي اليوم تغيير الزيت والفحص بثلاثمئة وخمسة وستين ريال ونحجز لك الصيانة الكبيرة في الزيارة القادمة. وش الأنسب لك؟"

### 8.3 Script: Recommending AC Service (Pre-Summer)

**English:**
"Mr. Al-Otaibi, while we have the car here, I want to mention — we're heading into May. KSA summers are tough on AC systems. Your last AC service was 14 months ago. We recommend a pre-summer AC service: refrigerant check, condenser clean, cabin filter, system pressure test. SAR 295. It's not urgent today but it's the difference between cool air in July and an emergency visit. Would you like me to add it?"

**Arabic:**
"بمناسبة أن السيارة عندنا اليوم، أحب أنبهك إن إحنا داخلين على شهر مايو. الصيف عندنا قاسي على المكيف. آخر صيانة مكيف لك كانت قبل أربعة عشر شهر. أنصح بصيانة مكيف قبل الصيف: فحص الفريون، تنظيف المكثف، فلتر المقصورة، واختبار الضغط. السعر مئتين وخمسة وتسعين ريال. مو مستعجل اليوم، بس الفرق بين تكييف بارد في يوليو، وزيارة طارئة في الزحمة. ودك أضيفها؟"

### 8.4 Script: Presenting an Inspection Finding (Brake Pads)

**English:**
"Mr. Al-Otaibi, let me show you this photo from the inspection. These are your front brake pads — measured at 3.2 mm. The new pads are 12 mm, the safe minimum is 3 mm. So you're at the edge. They will be unsafe within 2,000-3,000 km. Replacement now is SAR 680 including the pads, labor, and a brake fluid top-up. If you wait until they're metal-on-metal, it becomes pads plus rotors — usually around SAR 1,650. My honest recommendation is do them now. What do you think?"

**Arabic:**
"خل أوريك هالصورة من الفحص. هذي هي قطع تيل الفرامل الأمامية، قياسها ثلاثة فاصلة اثنين ملم. التيل الجديد قياسه اثنا عشر ملم، والحد الآمن ثلاثة. يعني أنت على الخط. خلال ألفين أو ثلاثة آلاف كيلو راح يصير غير آمن. التغيير الحين بستمئة وثمانين ريال، يشمل التيل، الشغل، وإضافة سائل الفرامل. إذا تأخرت لين يصير حديد على حديد، يتحول لتيل مع هوبات، وعادة يطلع حوالي ألف وستمئة وخمسين ريال. نصيحتي الصادقة، سويها الحين. وش رايك؟"

### 8.5 Script: Handling Customer Objection (Price)

**English:**
"I hear you, that's a real consideration. Let me show you exactly what's included in the price [pulls up the breakdown]. If price is the main concern, we do have an alternative — we can use a quality aftermarket pad at SAR 510 instead of the OEM pad at SAR 680. Lifetime is about 15% shorter but it's a safe and tested option. Or, if you'd prefer, we can do just the front pads today and defer the brake fluid top-up to next service, which saves SAR 80. Which works better for you?"

**Arabic:**
"فاهم عليك، هذا اعتبار مهم. خل أوريك التفاصيل بالضبط [يفتح التفاصيل]. إذا السعر هو الأهم، عندنا بديل — نستخدم تيل عالي الجودة من السوق التجاري بخمسمئة وعشرة ريال بدل الأصلي بستمئة وثمانين. عمره أقصر بحوالي خمسة عشر بالمئة، بس آمن ومجرب. أو إذا تفضل، نسوي اليوم التيل بس ونؤجل سائل الفرامل للصيانة القادمة، وهذا يوفر ثمانين ريال. وش الأنسب لك؟"

### 8.6 Script: Customer Declines an Option

**English:**
"Understood, no problem at all. I'll note in your file that the brake pad replacement was recommended today and you've chosen to defer. When you come in next, we'll re-measure and discuss. Is there anything else you'd like to ask before we start the work?"

**Arabic:**
"تمام، لا تشيل هم. أسجل في ملفك إنا اقترحنا تغيير التيل اليوم وأنت اخترت التأجيل. في الزيارة القادمة، نقيس مرة ثانية ونتناقش. في شي ثاني تحب تسأل عنه قبل ما نبدأ الشغل؟"

The graceful acceptance of "no" is critical. The advisor's posture in this moment determines whether the customer trusts the next recommendation or becomes wary.

### 8.7 Script: Hand-Off from Technician to Advisor

**Internal, English:**
"Here's what I found on the Al-Otaibi Land Cruiser. Primary concern was a slight pull right, which is a slight alignment drift — easy fix, SAR 195. While inspecting, I noted: front brake pads at 3.2 mm, AC system 14 months since last service, oil at the planned mileage so due anyway. No safety-critical items beyond the brakes which are on the threshold. Photographs are in the system."

This internal hand-off is structured: primary, secondary findings ranked by urgency, anything safety-critical called out separately, evidence available.

## 9. Hand-Off Discipline

The advisor-technician hand-off is where most upsell opportunity is destroyed. Three disciplines apply.

### 9.1 Structured Findings

The technician submits findings in the SalisAuto multi-point inspection format — never verbally only, never on paper. The structure forces completeness.

### 9.2 Photograph Standard

Every condition-based finding requires a photograph. The advisor will show this photograph to the customer; ambiguous photos undermine the recommendation. SalisAuto's mobile inspection app includes a photo-quality check that rejects blurry images.

### 9.3 Time Discipline

The advisor receives findings within 10 minutes of the technician completing the inspection. Delay erodes the freshness of the findings and burns customer wait time. The platform alerts both parties on threshold breaches.

## 10. Objection Handling

The five most common objections and the trained responses.

### 10.1 "It's too expensive."

Acknowledge, never argue. Show the value breakdown. Offer a tiered alternative if appropriate (aftermarket part, deferred component). Accept the answer graciously. Never apply pressure.

### 10.2 "I'll do it next time."

Note the recommendation in the file with the customer's explicit deferral. Offer to schedule the next visit now if appropriate. Do not re-pitch.

### 10.3 "My friend does this cheaper."

Acknowledge the option. Describe what is included in this workshop's service — warranty, parts quality, multi-point inspection, written report. Let the customer choose.

### 10.4 "I just had this done."

Pull the history. If the service was recent, do not recommend the duplicate; this builds enormous trust. If it was longer ago than the customer thinks, show them the date in the system gently.

### 10.5 "I don't have time today."

Offer to schedule. Offer to do part now and part later. Offer a courtesy vehicle if available. Never guilt-trip.

## 11. Conversion Tracking and Coaching

Performance improves only when measured.

### 11.1 The Advisor Scorecard

Each advisor's monthly scorecard reports:

- Number of jobs handled
- Recommended ARO (additional repair orders) suggested
- Recommended ARO value (SAR)
- Recommended ARO accepted (count and value)
- Close rate (%)
- Average ROI per job
- CSAT score
- Comeback rate on jobs they advised

### 11.2 Coaching Cadence

Each advisor sits with their supervisor twice a month for 30 minutes. The session reviews the scorecard, discusses three specific jobs (one a strong close, one a missed close, one a difficult case), and identifies one specific behavior to practice in the next two weeks.

### 11.3 The Recording Sample

Where the customer has consented (signage, verbal opt-in), a sample of advisor conversations is recorded for coaching. The recordings are reviewed monthly and used in training. This dramatically accelerates improvement compared to verbal feedback alone.

### 11.4 Peer Learning

Top-performing advisors run quarterly "best calls" sessions where they walk through a particularly well-handled customer interaction. Peer-to-peer learning is more effective than top-down training because the language and norms are authentic.

## 12. Compliance and Ethical Boundaries

The playbook operates inside ethical and regulatory constraints.

### 12.1 No Phantom Services

Every recommendation must correspond to an actual finding or schedule. Recommending services without basis is fraud and grounds for immediate termination at SalisAuto customers and reportable to MoMRAH.

### 12.2 Photographic Evidence

Recommendations based on inspection findings must have photographic evidence in the file. This protects the workshop in dispute and ensures the recommendation was honest.

### 12.3 Warranty Respect

The advisor must not recommend out-of-warranty work on vehicles still under manufacturer warranty if it would void the warranty. The system blocks such recommendations.

### 12.4 Customer Recording Consent

Saudi telecommunications regulation requires consent for call recording. Workshop signage and verbal opt-in for in-person conversations comply with current MoCI guidance.

## 13. Use Cases

**Case 13.1 — Riyadh 8-bay garage advisor training pilot.** Four advisors trained on the playbook over 3 days with 30 days of supervised practice. Pre-training close rate 24%; post-training (90 days later) 47%. ARO value per job up 38%.

**Case 13.2 — Bilingual fluency case.** A non-Arabic-native advisor adopted the scripted Arabic with explicit acknowledgment of imperfect pronunciation. Saudi customers responded with warmth to the effort; close rate actually exceeded that of native Arabic advisors with weaker structure.

**Case 13.3 — Conversion tracking insight.** The scorecard surfaced that one advisor's close rate was 51% on weekdays and 29% on weekends. Investigation showed weekend supervision was thinner and the advisor was rushing. Restructured weekend shift; rate normalized to 47%.

**Case 13.4 — Failed pilot.** A workshop adopted the scripts as memorized text rather than scaffolds. Advisors sounded robotic; close rates fell. Re-trained with the scaffold framing; close rates recovered.

**Case 13.5 — Senior advisor resistance.** A 22-year-veteran advisor felt the scripts were beneath him. The supervisor invited him to review the scripts, suggest improvements, and lead the coaching of younger advisors. He became the strongest advocate; his own close rate improved 12 points from the discipline of articulating his own technique.

## 14. Related Topics

- Theme 14 / 04 — Service Menu Engineering (the menu the advisor sells)
- Theme 14 / 07 — Customer Recovery Playbook (recovery scripts)
- Theme 14 / 08 — Service Warranty Management
- Theme 09 — HR Talent Strategy (advisor recruiting and training)
- Theme 06 — Brand and Marketing Assets (customer-facing materials)
- Topic 15 — Core Service Operations Workflows

## 15. Sources

- Sandler, *The Sandler Rules* (2009)
- Rackham, *SPIN Selling* (1988)
- NADA (National Automobile Dealers Association) service advisor training materials
- SalisAuto Advisor Performance Database 2024-2025
- KSA MoCI Consumer Protection guidance (2023, 2024 updates)

## 16. Audiences

- Service Advisors
- Service Managers and Supervisors
- Training and Development teams
- Customer Experience teams
- SalisAuto Customer Success and Industrial Engineering
