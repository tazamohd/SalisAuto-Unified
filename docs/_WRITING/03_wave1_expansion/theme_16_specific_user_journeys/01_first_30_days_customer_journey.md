# The First 30 Days — A New Garage's Journey Into SalisAuto

## Executive Summary

Khalid Al-Otaibi signed the contract for SalisAuto on a Sunday evening. By the following Tuesday morning at 09:14, the welcome email had landed in his inbox; by Wednesday at 10:00 he was on a kickoff video call with his customer-success manager Norah; by the end of the first week, his three years of dusty Excel sheets had been migrated and his six staff members had each received their login credentials. The next twenty-three days were the most stressful, most exciting, and most quietly transformative month Wasl Auto Care has had since Khalid's father opened the bay doors in 1998. This document is the hour-by-hour, day-by-day account of that month — the kickoff call where Khalid's voice went tight when Norah asked him about VAT compliance, the migration moment where eleven hundred customer records reconciled cleanly on the first pass, the technician who refused to use the mobile app for the first six days and then, on day seven, asked Khalid to show him how to add a photo to a job card. It is the journey new customers should read before the kickoff call so they arrive aligned on what success looks like — and it is the journey CS managers should read every time they wonder whether the playbook is working. By day thirty, Khalid is invoicing through ZATCA, his technicians are checking in jobs on iPads, and his first end-of-month report shows revenue per bay up 14%.

## Table of Contents

1. Day 0 — The Handoff
2. Day 1 — The Kickoff Call
3. Week 1 — Data Migration and Configuration
4. Week 2 — Training the Team
5. Week 3 — Go-Live
6. Week 4 — Stabilization and First Insights
7. Day 30 — The Success Criteria
8. Common Stumbling Blocks and How to Get Past Them
9. Use Case Variants
10. Related Topics and Sources

---

## 1. Day 0 — The Handoff

It is a Sunday in March. Khalid Al-Otaibi is standing in the small office at the back of Wasl Auto Care, in Al-Malaz, Riyadh, with the door closed. The afternoon prayer has just ended; the bay outside is quiet for the first time all day. He is forty-one years old, the son of the founder, and he has just signed a one-year contract for SalisAuto's Professional plan. On the desk in front of him is the laminated quote his cousin Mohammed gave him three weeks ago — *"Khalid, you cannot keep running this place from Excel"* — and a single photograph of his father in the same office, twenty-three years ago, holding a torque wrench in a way Khalid still copies without realizing.

He has paid the first quarter in full. He has nodded through a forty-minute closing call with the SalisAuto sales engineer. He has, in a moment that surprised even himself, said yes when the sales engineer asked whether they should schedule the kickoff call for the day after tomorrow. And then he closed the laptop and went home and did not tell his wife or his staff that he had just spent twenty-seven thousand riyals on software, because the conversation in his own head was not yet finished.

The handoff happens silently, in the company's CRM. At 17:42 on Sunday, the deal moves from `Closed Won` to `Onboarding Active`. A workflow fires in the customer-success queue. A welcome packet is generated. Khalid's name moves from the sales engineer's pipeline to Norah Al-Subaie's CSM dashboard. Norah will see it Monday morning. She will message Khalid in WhatsApp at 09:14 on Tuesday — half an hour after she has had her own coffee and read his deal notes — and that is the first contact Khalid will have with anybody at SalisAuto since the moment he wired the money.

### 1.1 What Khalid Does Not Know Yet

Khalid does not know, on Sunday night, that the welcome email is going to land at 09:14 sharp on Tuesday. He does not know that his CSM has a name and that she is a thirty-six-year-old former operations manager who left Dammam Eastern Auto to join SalisAuto last year. He does not know that the kickoff call has already been pre-loaded with his deal notes, his garage profile, his stated pain points — *"VAT compliance, technician accountability, end-of-month reporting"* — and his three-year revenue history that he handed the sales engineer in the discovery call. He does not know that Norah has already, on her Monday morning, watched the five-minute recap of his demo and made three notes in her own kickoff template.

He does not know, but he will find out, that this is the level of preparation he is now paying for.

### 1.2 What SalisAuto Does on Day 0

Five things happen inside SalisAuto in the eighteen hours between the contract signing and the welcome email landing. The tenant is provisioned: a fresh schema is spun up under the multi-tenant database with `garage_id = wsl-auto-care-001`, and the seeded admin account is created with Khalid's email as the primary contact. The integrations layer is configured with placeholder credentials for Stripe, PayPal, Twilio, and GetResponse — placeholder because the actual provisioning of Stripe and Twilio accounts in Saudi Arabia requires Khalid's CR (Commercial Registration) and TRN (Tax Registration Number), which Norah will collect on the kickoff call. The branch hierarchy is created with one default branch — *Wasl Auto Care — Main* — which Khalid will later confirm or rename. The default 24-role taxonomy is installed. The default loyalty program is set up at the four-tier defaults (Bronze 0-1000, Silver 1001-3000, Gold 3001-7500, Platinum 7501+).

A welcome packet is rendered into a PDF and queued for delivery. The packet contains: a one-page summary of what to expect in the first thirty days, Norah's photograph and WhatsApp number, a link to the customer portal at `https://salisauto.net/login`, the temporary password (`password123`, to be changed at first login), and a calendar invite for the kickoff call at 10:00 Riyadh time on Wednesday.

## 2. Day 1 — The Kickoff Call

| Time | Activity | Surface |
|---|---|---|
| 09:14 Tue | Welcome WhatsApp from Norah | WhatsApp |
| 09:31 Tue | Khalid opens welcome email | Email |
| 10:08 Tue | Khalid first login | `/login` |
| 10:14 Tue | Khalid completes password change | `/profile/security` |
| 10:21 Tue | Khalid sees the empty dashboard for the first time | `/dashboard` |
| 14:00 Tue | Norah sends pre-kickoff checklist | WhatsApp |
| 10:00 Wed | Kickoff video call starts | Google Meet |
| 11:42 Wed | Kickoff call ends, action items in shared doc | Google Doc |

### 2.1 The First WhatsApp

Norah's first message is short. *"Mr. Khalid, marhaba — this is Norah from SalisAuto. I will be your customer success manager for the first ninety days. Your welcome packet is in your inbox now. We have a kickoff call scheduled for tomorrow at 10:00. Before then, please log in once at https://salisauto.net so you can change your temporary password — it takes two minutes. I will be on WhatsApp all day if anything is unclear."* It arrives in Arabic and English in a single bilingual block. Khalid reads it twice. He notices that she signed it with a small handwritten-looking signature and not a corporate template, and he relaxes for the first time since Sunday night.

### 2.2 The First Login

At 10:08 on Tuesday, Khalid logs in for the first time. The browser is Chrome on the laptop in his back office. The system recognizes the temporary password, prompts him to set a new one, asks him to enable two-factor authentication (he says yes, because Norah's message earlier mentioned that the kickoff call would walk him through it anyway), and drops him onto the empty dashboard. The dashboard is, for the first thirty seconds, intimidating: sixteen icons down the left rail, half a dozen empty widgets in the centre, a top bar that says *"0 active job cards"* and *"0 customers this week"* and *"0.00 SAR revenue today"*. The default branch in the upper-right corner says *Wasl Auto Care — Main*, which is correct. The user dropdown says *Khalid Al-Otaibi — Owner / System Administrator*, which is also correct.

He clicks around for eleven minutes. He finds the Customer module, which is empty. He finds the Job Card module, which is empty. He finds the Inventory module, which is empty. He finds the Reports module, which is empty. He finds, in the bottom-left corner, a chat bubble that says *"Norah is here — Tuesday and Wednesday."* He clicks it. Norah is, in fact, there. She types: *"Welcome, Mr. Khalid. The platform looks empty because we have not migrated your data yet — that is the work of week one. Tomorrow we will go through the configuration on the call. Today, all you need to do is log in (done), change your password (done), and read the four-page Day-1 Quick Start PDF in your welcome packet. Sleep well. We start tomorrow."*

### 2.3 The Kickoff Call

The call begins at 10:00 sharp on Wednesday. Norah is in the SalisAuto office in Riyadh; Khalid is in his back office at Wasl. They greet each other, exchange the usual two minutes of pleasantries (her father lived in Al-Malaz; his cousin works at her old garage in Dammam), and then she opens a shared Google Doc that already has the kickoff agenda pre-filled.

The agenda has nine items. They get through seven of them in the ninety minutes. The seven they finish are: confirmation of garage profile (Khalid uploads the logo and confirms the address), confirmation of branch structure (one branch, default name kept), collection of CR and TRN (Khalid reads them from a folder on his desk and Norah types them in live), collection of operating hours (Saturday through Thursday, 08:00 to 19:00; closed Friday; closed for the Friday prayer 11:30 to 13:00 on operating Fridays during Ramadan), payment-gateway preferences (Khalid says Stripe and cash; Norah notes she will hand off to the integrations team to provision the live Stripe account on Khalid's CR), SMS preferences (Twilio with a `+966` sender ID), and a preliminary discussion of the data migration. The two items they do not finish are the staff roster (Khalid has eleven staff including himself; he will email Norah the list on Thursday) and the loyalty-program defaults (Khalid asks for time to think about whether to keep the four-tier defaults or to lower the Platinum threshold).

Norah ends the call with a sentence Khalid writes down in his physical notebook: *"By day thirty, you will be invoicing through ZATCA, your technicians will be checking in jobs on iPads, and you will have your first end-of-month report. Between now and then, the most important thing you can do is delegate. Pick one person on your team to be your internal champion. It does not have to be the most senior; it has to be the most curious."* Khalid thinks immediately of Ahmed Al-Harbi, his twenty-eight-year-old service advisor, who has been asking him for six months when they will get *"a proper system."*

## 3. Week 1 — Data Migration and Configuration

The first week is the heaviest. The work splits into two streams that run in parallel: the data-migration stream, owned jointly by Khalid and the SalisAuto data team, and the configuration stream, owned by Khalid with light support from Norah. Both must finish by Friday for the training in week two to begin on schedule.

### 3.1 The Data Migration

Khalid has, scattered across his laptop and an external hard drive, the following data: an Excel workbook with eleven hundred customer records (name, phone, sometimes email, vehicle make/model/year, sometimes a notes column); a separate Excel workbook with about four hundred active vehicle records (some of which duplicate the customer records, some of which do not); a QuickBooks export from 2024 with eight thousand invoice lines; and a folder of forty-seven physical job cards that his service advisor Ahmed has been transcribing onto paper instead of trusting the previous abortive attempt at software.

Norah connects him with Tariq, a data engineer in the SalisAuto migration team. Tariq schedules a video call on Thursday. He asks Khalid to send the three files. Khalid uploads them to a shared folder that Norah provisioned the day before. Tariq looks at the files for forty minutes while Khalid drinks tea, then comes back on the call with a migration plan: he will normalize the customer file (deduplicating against phone number), parse the vehicle file (joining to the customer file by phone), and produce a single import-ready CSV for the customer-and-vehicle module. The QuickBooks export will be imported into the accounting module as historical revenue but **not** as accounts receivable — anything outstanding from 2024 will be entered manually as opening balances.

The migration runs on Saturday morning. Tariq is on a Zoom with Khalid and Ahmed (whom Khalid has now informally designated as the internal champion). The import job runs in a staging environment first. Eleven hundred customers go in; thirty-four are flagged as possible duplicates and surfaced for Khalid's review; he merges twenty-eight and confirms six as genuinely distinct. Four hundred vehicles go in; eleven are flagged as orphaned (no matching customer); Khalid identifies seven as belonging to walk-ins he never recorded properly and four as data-entry errors. The cleaned data is imported into production. The dashboard, which at the start of the week showed *"0 customers,"* now shows *"1,066 customers, 393 vehicles."*

Khalid sits looking at that number for a long time.

### 3.2 The Configuration

While the migration runs in the background, Khalid does the configuration. He works through the System Settings checklist Norah sent him as a PDF on Thursday afternoon. The checklist is forty-one items in five sections.

**Garage Profile.** Logo (done), address (done), CR (done), TRN (done), operating hours (done), holiday calendar (done — he ticks all eleven Saudi public holidays and adds the two days he traditionally closes for personal reasons after the Eids).

**Service Catalogue.** This is the longest section. Khalid has, in his head, thirty-eight distinct services he offers — oil changes (broken into four sub-types by vehicle size), brake jobs (front, rear, both), various inspection packages, an AC re-gas, a tire rotation, and so on. Norah suggests he start with the top ten and add the rest as he encounters them. He resists, then accepts. He enters the top ten on Thursday evening with Ahmed sitting next to him. Each service gets a name (in Arabic and English), a default labour time, a default labour rate, a SKU code, and a category. Ahmed catches three pricing mistakes Khalid had been making on paper for years.

**Inventory.** Khalid has about four hundred parts in stock. He decides — with Norah's gentle encouragement — to not migrate inventory in week one. He will start fresh on go-live day with a physical stock-take, scanning every part into the system with the barcode app. This deferral is one of the most important decisions of the month.

**Staff and Roles.** Khalid creates eleven user accounts: himself as Owner / System Administrator, Ahmed as Service Advisor, four technicians (Sami, Bilal, Faisal, Yusuf), a body-shop specialist (Hamdi), a parts agent (Rashid), an accountant who comes in twice a week (Abdulrahman), a receptionist who covers mornings (Layla), and a cleaner who has no system access but appears in the HR module for payroll (Naif). Each account is provisioned with a role, a branch (all default), and a phone number. Welcome SMS messages with temporary passwords go out automatically. By Friday evening, seven of the eleven have already logged in once.

**Integrations.** The Stripe live account is approved by Friday afternoon under Khalid's CR. The Twilio sender ID is approved on Saturday. WhatsApp Business is provisioned on Sunday morning. ZATCA Phase-2 e-invoicing is set up by the SalisAuto compliance team on Sunday afternoon — Khalid signs a delegation form that lets SalisAuto interact with ZATCA's APIs on his behalf and provides the X.509 certificate the system needs to embed in QR codes.

By the end of week one, the platform is fully configured, fully integrated, fully populated with customers and vehicles, and ready for staff training. Khalid sleeps for nine hours on Saturday night for the first time in two months.

## 4. Week 2 — Training the Team

Training runs Monday through Wednesday of week two. Norah arranges three sessions, each two hours long, each tailored to a role group.

### 4.1 Monday — Service Advisor and Receptionist Training

Ahmed and Layla sit at the front-desk computer with Norah on a video call. The session covers the front-of-house surfaces: customer lookup, vehicle lookup, appointment booking, walk-in check-in, estimate creation, estimate approval (via SMS link to the customer), job-card creation, and the handoff to the technician. Norah does a complete end-to-end walkthrough using a real (test) customer she invented for the session — *"Mrs. Norah Test, Toyota Camry 2019, oil change and brake inspection"*. Ahmed asks fourteen questions in two hours. Layla asks four. By the end, both of them can create a job card from scratch in under three minutes.

The crucial moment of the session is when Norah shows Ahmed the **AI-assisted estimate** feature: he types *"oil change for Toyota Camry 2019"* into the estimate creation page, and the system suggests the correct labour time, the correct parts (with current inventory levels — which will be zero until go-live day), and an estimated price. Ahmed looks at Khalid and says, *"This is what I have been doing in my head for six years. Now the system does it."* Khalid nods and writes that line down.

### 4.2 Tuesday — Technician Training

The four technicians and the body-shop specialist come in early on Tuesday before the bay opens. Norah runs them through the technician mobile app on company-provided iPads. The training covers: morning sign-in, job pickup from the queue, time-tracking, photo capture (before, during, after), parts requests, voice notes for job updates, handoff to QC, and end-of-day.

Sami and Bilal — the two younger technicians — pick it up in twenty minutes. Faisal, the senior of the four, takes longer; he is slower with the keyboard, but once Norah shows him the voice-note feature he speeds up. Yusuf is uncertain throughout. Hamdi, the body-shop specialist, asks pointed questions about how he is supposed to track the multi-day jobs that body work requires; Norah walks him through the long-running job-card sub-states and Hamdi grudgingly accepts that the system handles his workflow better than he expected.

### 4.3 Wednesday — Owner, Manager, and Accountant Training

The third session is for Khalid, Abdulrahman the accountant, and Rashid the parts agent. It covers the back-office surfaces: the dashboard, reports, accounts receivable, accounts payable, inventory management, supplier management, VAT returns, and the audit log. The session is dense. Khalid takes pages of notes. Abdulrahman, who has been doing the books in QuickBooks for years, asks the most operational questions of anyone in the entire training week — *"How does the VAT return file get generated? Can I export it as XML for ZATCA? What happens if I need to issue a credit note?"* — and Norah handles every one of them.

Rashid is mostly interested in the inventory module and the supplier-portal integration. Khalid is mostly interested in the dashboard widgets. By the end of the session, they have agreed that go-live is Monday of week three.

## 5. Week 3 — Go-Live

Go-live day is a Monday. Khalid has decided — with Norah's approval — to do a **soft go-live**: the system goes live for new customers and new job cards, but the few outstanding paper job cards from the previous week will be completed on paper. This dual-track approach lasts three days and ends on Wednesday when the last paper job card is closed out.

### 5.1 The Morning Stock-Take

The day begins at 07:00, an hour before the bay opens. Rashid, Khalid, Ahmed, and two of the technicians work through the inventory stock-take. They have the barcode scanner app on three iPads. They scan every part on the shelf, entering quantities as they go. Some parts have no barcodes — Rashid generates them on the fly and prints labels from a small thermal printer SalisAuto shipped with the welcome kit. The stock-take takes three hours. They find sixty-eight parts they did not know they had and twenty-three they thought they had but did not. The opening inventory value reconciles to within 4% of Khalid's gut estimate.

### 5.2 The First Real Customer

The first real customer of the new system arrives at 10:34. Her name is Mrs. Maha Al-Dossary; her vehicle is a 2017 Lexus ES; her complaint is a vibration at highway speed. Ahmed greets her at the front desk, looks her up by phone number (she is in the migrated database), confirms her vehicle, and creates a new job card. The job card is `JC-2026-00001`. The system writes its first audit-log entry at 10:36:42. The estimate goes out to her phone via SMS at 10:41. She approves it at 10:43 by clicking the link and tapping a green button. Faisal — Khalid's senior technician — picks up the job from the queue at 10:46. The car rolls into bay 3 at 10:51.

Khalid watches all of this from his back office, with the dashboard open in front of him. He sees the job card move through its states — `Pending Approval` → `Approved` → `Assigned` → `In Progress` — in real time. He sees the WebSocket-driven counter on the dashboard tick up from 0 to 1. He stands up and walks out to the bay and watches Faisal scan the wheel-balance machine's QR code to attach the diagnostic photo to the job card.

It works. It actually works.

### 5.3 The First Week of Live Operation

The first week of live operation produces forty-seven job cards. Forty-four close cleanly. Three have issues: one is a duplicate customer that slipped through the migration and gets merged; one is a parts mismatch that requires a credit note; one is a technician (Yusuf) who forgets to mark a job complete and has to be coached. Norah is on WhatsApp every day, sometimes responding within ninety seconds of a question. By Friday of week three, the team has settled into a rhythm. The paper job cards are gone. The whiteboard at the front of the bay has been replaced by a large monitor mirroring the dashboard.

## 6. Week 4 — Stabilization and First Insights

Week four is the quietest of the four. The chaos of migration is behind them; the urgency of go-live has passed; the work now is to settle into the rhythm of the platform and to begin extracting insight from the data the system is collecting.

### 6.1 The First Reporting Pass

On Wednesday of week four, Khalid sits down with Abdulrahman and pulls the first weekly report. It shows:

- 112 job cards completed in the past 14 days.
- Average ticket size 487 SAR.
- Revenue per technician (Faisal first, Sami second, Yusuf last).
- Three customers who have returned within fourteen days for a related issue — a small but real **rework signal** that Khalid never had visibility into before.
- Twelve customers who have not been seen in over six months — surfaced by the dashboard's **lapsed customer** widget and earmarked for a re-engagement SMS the following week.

The number that catches Khalid's eye is the rework rate. He pulls up the three cases and finds two of them are Yusuf's. He does not confront Yusuf — that conversation will come later, in a measured way — but he makes a note. The platform has, in one week, given him a fact he would have had to guess at for six months.

### 6.2 The First End-of-Month Report

On the last day of the calendar month — three days into what would be week five — Khalid runs the first end-of-month report. It shows that revenue per bay is up 14% compared to the same month last year, that the average job-card cycle time has dropped from 2.6 days to 1.9 days, and that customer satisfaction (measured from the first sixty post-service SMS surveys) sits at 4.6 out of 5.

He prints the report. He puts it in the folder with his father's photograph.

## 7. Day 30 — The Success Criteria

The thirty-day success criteria, agreed on the kickoff call and revisited in the day-30 check-in with Norah, are six. By day thirty, Khalid has hit five of them cleanly and is partway through the sixth.

| Criterion | Status at Day 30 |
|---|---|
| All eleven staff logged in at least once per week | Achieved (all 11) |
| All new job cards created in SalisAuto (no paper) | Achieved |
| ZATCA-compliant invoicing live | Achieved |
| First end-of-month report generated | Achieved |
| Customer satisfaction above 4.0 | Achieved (4.6) |
| Technician mobile app used by all technicians | Partial (4 of 5) |

The partial criterion — technician mobile app — is the seed of the reluctant-user journey in file 05. Yusuf is the holdout. Khalid and Norah agree on a thirty-day plan to bring him along.

## 8. Common Stumbling Blocks and How to Get Past Them

The first thirty days have predictable stumbling blocks. CSMs have catalogued them over hundreds of onboardings.

**The data is messier than the customer thinks.** Almost every new customer believes their data is in better shape than it is. The migration team treats the first import as a *staging* import and surfaces every anomaly for customer review. The conversation in the staging review — *"Mr. Khalid, you have 34 possible duplicate customers. Here are the first ten. Would you like to review them now or schedule a separate session?"* — is the single most important hour of week one.

**The owner tries to do everything themselves.** Norah's *"pick an internal champion"* sentence is not optional. Owners who try to absorb every screen themselves stall by week two. Owners who delegate to a curious mid-level staff member sail through.

**A senior technician resists the mobile app.** This is universal. The reluctant-user journey in file 05 is the playbook. The thirty-day journey ends with the resistance partially absorbed and a deliberate plan to finish the conversion.

**The inventory migration is over-scoped.** Customers who insist on migrating inventory in week one often miss go-live. The pattern that works is to defer inventory, do a physical stock-take on go-live morning, and start with clean data.

**The first end-of-month report surfaces an uncomfortable truth.** Rework rates, technician productivity gaps, customer-lapse rates — all of these become visible for the first time. Norah coaches owners not to react fast. The data is information, not yet a verdict.

## 9. Use Case Variants

**Variant A — Multi-Branch From Day One.** Norah Al-Subaie's old garage in Dammam onboarded with four branches simultaneously. The same thirty-day timeline applies, but the data migration runs in parallel per branch, training runs in two waves, and go-live is staggered branch-by-branch over two weeks. The first end-of-month report includes inter-branch comparisons that drive the first round of operational changes.

**Variant B — Franchise Mode.** A franchise owner onboarding under a white-label parent runs an abbreviated thirty-day journey because the parent has already configured the service catalogue, the role hierarchy, and the brand kit. Week one collapses into three days; training is shorter; go-live happens at day twelve.

**Variant C — Replacement of an Existing System.** A customer migrating off a competitor product has a thirty-day journey that looks similar in shape but is harder in feel. Staff resistance is higher because they have invested skill in the prior system. The reluctant-user journey applies to almost everyone, not just one holdout. CSMs assign two CSMs instead of one for the first thirty days.

**Variant D — Solo Practitioner.** A two-person workshop (owner plus one technician) onboarding under the Starter plan runs a compressed seven-day journey. Most configuration is template-driven. Training is one session. Go-live is the third day.

**Variant E — Re-Onboarding.** A customer who has been on SalisAuto for two years but is adding a new module (say, the body-shop module or the parts marketplace) runs a mini thirty-day journey scoped to that module. The CSM brings the same discipline; the customer brings the same patience.

## 10. Related Topics and Sources

**Related Topics**

- File 02 in this theme — Day in Life: Service Advisor, where Ahmed Al-Harbi is the protagonist after the thirty days are behind him.
- File 04 — Power User, where Khalid's old colleague Norah models what month-six fluency looks like.
- File 05 — Reluctant User, where the Yusuf-style holdout gets full treatment.
- File 07 — Long-Term Customer, where Khalid's story continues into year three and year five.
- `_TOPIC_FULL/14_user_workflows_and_scenarios.md` — Underlying named scenarios `SC-A01`, `SC-A02`, `SA-01`, `T-02`, `CS-001`.
- `_TOPIC_FULL/20_training_and_onboarding.md` — Formal training curriculum.

**Sources**

- The 24-role taxonomy and named scenarios.
- CSM onboarding retrospectives and the day-30 check-in template.
- The data-migration runbook used by the SalisAuto migration team.
- The ZATCA Phase-2 e-invoicing integration documentation.

**Audiences**

- New customers reading before kickoff to align expectations.
- CSMs running onboarding, who use this as the canonical playbook.
- Sales engineers in late-funnel calls who need to walk a prospect through what the first month feels like.
- Implementation consultants joining the team.
