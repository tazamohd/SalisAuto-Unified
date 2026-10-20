# Theme 16 — Specific User Journeys (Cinematic Detail) — Overview

## Executive Summary

The SalisAuto / SLIS-GMS scenario library in `_TOPIC_FULL/14_user_workflows_and_scenarios.md` describes **what** users do in numbered, system-precise steps. It is the right artifact for QA acceptance, for permission-matrix verification, and for training a new implementation consultant. But it is the wrong artifact for two of the platform's most important audiences: **prospects who need to feel themselves inside the product before buying**, and **customer-success managers who need to coach a frustrated user through an unfamiliar moment**. For those audiences, the team needs cinematic, character-driven, hour-by-hour journeys that read more like short fiction than software documentation — with named protagonists, sensory detail, internal dialogue, and the rhythm of a real working day. Theme 16 fills that gap with nine long-form journeys: the first thirty days of a new garage, a full day in the life of a service advisor and of a technician, a power-user's flow, a reluctant-user's slow conversion, a crisis (a car fire in the bay), a five-year customer relationship arc, and the moment a single-garage operator becomes a two-branch one. Each journey is set in a specific Saudi city, populated with named Saudi characters, and grounded in the exact screens and shortcuts the product actually exposes. The journeys are designed to be lifted directly into sales decks, onboarding kits, marketing landing pages, internal CS playbooks, and product-storytelling reviews — and to compound, over time, into a corpus of shared institutional myth that everyone selling, building, or supporting SalisAuto can quote from.

## Table of Contents

1. Why Cinematic User Journeys Are a Distinct Artifact
2. How These Journeys Complement the Named Scenario Library
3. The Journey-Mapping Framework We Use
4. The Cast — Recurring Characters Across the Theme
5. The Settings — Three Saudi Garages, Three Stories
6. Reading Each File — Structure and Conventions
7. How Each Audience Uses These Documents
8. The Editorial Bar — Specificity, Sensory Detail, Restraint
9. The Nine Journeys at a Glance
10. Related Topics and Sources

---

## 1. Why Cinematic User Journeys Are a Distinct Artifact

Most enterprise software documentation is written for people who already believe the product is going to work. The scenario library is structured for QA engineers verifying that step 7 calls the right endpoint, for trainers checking that role permissions hold, for implementation consultants who already know what `userRoleBranch` means. That documentation is essential — it is the backbone of everything we ship — but it is also, by design, drained of feeling. A line like *"Service Advisor creates Job Card; system writes audit log entry"* does not tell a prospect what it is like to be a service advisor with seven cars in the queue, the front desk phone ringing, a customer in the lobby asking for an update, and a senior technician asking which bay to take the Camry into next.

Cinematic journeys are the opposite artifact. They are first-person or close-third narratives that follow one named character through a bounded period — an hour, a day, a quarter, five years — and render every interaction with the product as a specific moment in that character's life. They are slower. They are richer. They are also, when written well, much more persuasive than any feature list, because a prospect who can imagine themselves inside the story has already half-decided to buy.

The team has three reasons for investing in this distinct artifact.

The first is **sales velocity**. Mid-funnel deals stall when the buying committee cannot picture how the product will live inside their daily operations. A service-advisor-day journey, dropped into a follow-up email after a demo, closes that gap faster than a recorded screen tour, because it lets the reader supply the mental video themselves. Customer success has measured this on the existing library: prospects who receive a journey document in the seven days after their first demo book a second meeting at materially higher rates than those who receive only a feature summary.

The second is **onboarding consistency**. A brand-new SalisAuto customer signs up because they bought a vision — their workshop, but smoother, faster, more profitable, less stressful. The thirty-day journey document is the bridge between that vision and the operational reality of week one's data migration, week two's training schedule, week three's go-live. New customers read the journey before the kickoff call; they arrive aligned on what success looks like; the first month runs better.

The third is **internal mythology**. Every great software company has a few recurring characters its team members reach for when arguing about design decisions. *"Would Khalid the service advisor actually click that?"* *"Does this break the day-in-life of Fatimah the technician?"* Cinematic journeys give the SalisAuto team a shared cast and a shared set of working days to reason from. Product reviews become richer. Edge cases get caught earlier. New joiners absorb the customer's reality in a week instead of a quarter.

## 2. How These Journeys Complement the Named Scenario Library

The named scenario library and the cinematic journey library are siblings, not substitutes. They share the same source-of-truth product (the same screens, the same role names, the same job-card lifecycle), but they answer different questions and serve different readers.

| Dimension | Named Scenario Library | Cinematic Journey Library |
|---|---|---|
| Lead question | What does the system do? | What does it feel like to use? |
| Style | Numbered steps, system precision | Narrative prose, sensory detail |
| Protagonist | A role | A named person |
| Time scale | A flow (minutes) | A day, month, year |
| Primary reader | QA, trainer, implementation | Sales, CS, marketing, product |
| Output medium | Test scripts, training matrices | Decks, emails, landing pages |
| Edit cadence | Per-release | Per-quarter (or per-character) |

In practice, the two libraries cross-reference each other heavily. The first-30-days journey explicitly references `SC-A01`, `SC-A02`, `SC-A03`, `SA-01`, `T-02`, and `CS-001`. The day-in-life journeys ground their narrative beats in the same screens (`/dashboard`, `/job-cards`, `/invoices`, `/customer-portal`) that the scenarios touch. When the scenario library evolves — when a new role is added, when a workflow changes — the journey library inherits that change and folds it into the next narrative pass.

The reverse traffic is equally important. When a cinematic journey reveals that a particular sequence feels clumsy in prose — too many clicks, too much context-switching, an unclear handoff — that observation becomes a product brief. The journey library is one of the most reliable ways the team has of catching workflow friction that the numbered scenarios miss precisely because their numbering hides the cumulative drag of small bad moments.

## 3. The Journey-Mapping Framework We Use

Every cinematic journey in this theme follows a five-part framework. The framework is deliberately flexible — a thirty-day journey applies it at the day scale, a day-in-life journey at the fifteen-minute scale, a five-year journey at the quarter scale — but every file uses the same vocabulary so that readers can move between them without recalibrating.

### 3.1 Anchor — The Triggering Moment

Every journey opens on a specific, dated, sensory moment. The first morning. A particular customer's arrival. A phone call. A sale closed. The anchor establishes who the protagonist is, where they are, what they want, and what they fear. It is never abstract. The anchor for the first-30-days journey is Khalid Al-Otaibi — the new owner of Wasl Auto Care in Riyadh — receiving a welcome email at 09:14 on a Tuesday in March, two days after he wired SalisAuto the first payment. He has not yet logged in. He has not yet told his staff. The anchor renders that one moment in three or four sentences and then opens out.

### 3.2 Path — The Sequence of Touches

The path is the spine of the journey: every product touch in order, every conversation, every minor decision. It is where the product walkthrough lives, but it lives diluted in narrative. We never write *"Khalid clicks Settings → System Configuration."* We write *"Khalid hesitates over the navigation rail — there are sixteen icons, far more than he expected — and finally clicks the gear at the bottom, which opens into a setup wizard he is grateful to find."* Both sentences carry the same product information, but only the second carries the **feeling** that decides whether the customer stays.

### 3.3 Friction — Where The Real Story Lives

Every cinematic journey makes friction explicit. We do not pretend the platform is frictionless; we earn trust by naming the moments where things are hard, then showing how the product, the CS team, or the customer's own resilience absorbs them. The friction for a day-in-life-of-service-advisor journey is not the system at all — it is the phone ringing while the customer in front of you is asking a question. The product's job is to make that friction lighter; the journey's job is to show, honestly, that it does.

### 3.4 Resolution — The Moment It Works

Every journey contains at least one moment where the platform delivers a result the protagonist could not have achieved without it. In the thirty-day journey, the resolution is the moment Khalid pulls up the first end-of-month report and sees that revenue per technician is 18% higher than his old spreadsheet ever showed. In the crisis journey, the resolution is the moment the insurance adjuster says, *"You have a complete incident log? With photos and timestamps? Most garages I deal with have nothing."* These moments are the **emotional engine** of the journey — they are why the reader stays to the end.

### 3.5 Reflection — What The Protagonist Now Knows

Every journey closes with a brief reflection in the protagonist's voice — not a sales pitch, but a small, specific recognition of what has changed. *"I used to spend the last forty-five minutes of every day doing paperwork. I just finished the last job at 5:48 and I am walking to my car at 5:55. Seven minutes. That is the part I would never have believed."* The reflection is the line the sales team can quote.

## 4. The Cast — Recurring Characters Across the Theme

A small cast of recurring named characters runs through the nine journeys so that readers who consume more than one document get the compound benefit of returning to a known person. The cast is Saudi by default — Saudi names, Saudi cities, Saudi cultural rhythms — because that is the home market.

- **Khalid Al-Otaibi** — Owner of Wasl Auto Care, a six-bay independent garage in Al-Malaz, Riyadh. Forty-one years old. Took over the business from his father three years ago. Skeptical of software, persuaded by his cousin to try SalisAuto. The protagonist of the thirty-day journey and the long-term five-year journey.
- **Ahmed Al-Harbi** — Service advisor at Wasl Auto Care. Twenty-eight years old. Speaks Arabic, English, and serviceable Urdu (which matters more than the manual will tell you). The protagonist of the day-in-life-of-service-advisor journey.
- **Fatimah Al-Qahtani** — Senior technician at Jeddah Premier Motors, a twelve-bay franchise dealership in Al-Hamra. Thirty-three years old, ASE-certified, one of the small but growing number of Saudi women in the workshop trades. The protagonist of the day-in-life-of-technician journey and the reluctant-user journey (her cousin Mohammed, who works alongside her, is the reluctant one).
- **Norah Al-Subaie** — Operations manager at Dammam Eastern Auto, a four-branch network with the head office in Al-Khobar. Thirty-six years old, MBA, the power user. The protagonist of the power-user journey and the expansion journey.
- **Mohammed Al-Qahtani** — Fatimah's cousin and a senior body-shop technician at Jeddah Premier. Forty-seven years old, twenty-two years on the floor, deeply suspicious of the new mobile app. The protagonist of the reluctant-user journey.

Secondary characters — receptionists, customers, parts agents, CS managers, insurance adjusters — appear named and stay consistent across journeys when they recur. The intent is that a reader who finishes the whole theme has met fifteen or twenty real-feeling people and would recognize any of them in a hallway.

## 5. The Settings — Three Saudi Garages, Three Stories

Three workshops anchor the theme.

**Wasl Auto Care** sits on a side street off King Abdulaziz Road in Al-Malaz, Riyadh. Six bays. Twelve staff. A small reception with three plastic chairs and a Nescafé machine. Khalid's father's photograph hangs above the cashier station. This is the **independent garage** — the SMB persona — and its story is the story of a small operator discovering, slowly, that the platform built for the franchise can also work for him.

**Jeddah Premier Motors** is a brand-authorized service centre on Tahlia Street, Jeddah. Twelve bays, two body-shop bays, a customer lounge with espresso and a children's play area, and a fleet of loaner vehicles. Thirty-eight staff. This is the **dealer-grade workshop** — the medium-enterprise persona — and its story is the story of professional operators using the platform's depth without being overwhelmed by it.

**Dammam Eastern Auto** is a four-branch chain with its head office in a glass building on Prince Faisal bin Fahd Road in Al-Khobar. Branches in Dammam, Khobar, Dhahran, and Jubail. Sixty-eight total staff. This is the **multi-location enterprise** — the franchise / network persona — and its story is the story of an operator who pushes the platform's multi-branch, multi-currency, multi-region capabilities to their limit and then asks for the next one.

Each setting is described in enough sensory detail — the smell of coffee, the sound of impact wrenches, the angle of the afternoon sun through the bay doors — that a reader who has never been inside a Saudi workshop can still see the room. The settings recur. A reader who meets Wasl Auto Care in the thirty-day journey and then meets it again in the five-year journey gets the deeper payoff of seeing how it has grown.

## 6. Reading Each File — Structure and Conventions

Every cinematic journey file in this theme follows the same internal structure so that readers can navigate them predictably.

Each file opens with an **H1 title** and a **200-word executive summary** that gives the busy reader (a CS manager about to hop on a call, a sales rep about to send an email) enough to extract the load-bearing moment without reading the whole document. After the summary, a **table of contents** lists six to twelve H2 sections. Each H2 section opens with at least one paragraph of prose narrative — these documents are stories, not bullet lists — and may be subdivided by H3 sub-sections when a particular moment deserves its own micro-focus.

Inside the prose, three recurring elements break up the narrative:

- **Timing tables** — when the journey unfolds across hours or days, a table at the section head shows the time-of-day, the activity, and the system surfaces touched.
- **ASCII diagrams** — when a journey hinges on a sequence of system events, a small ASCII diagram makes the sequence legible.
- **Use case variants** — three to five short variants at the end of each journey show how the same flow plays out for adjacent personas (a different garage size, a different role, a different city).

Every file closes with a **Related Topics** section that cross-references other journeys in this theme and the named scenarios in `_TOPIC_FULL/14_user_workflows_and_scenarios.md`, plus customer-experience features in `_TOPIC_FULL/21_customer_experience_features.md`, a **Sources** section that names the documents and screens the journey drew on, and an **Audiences** section that tells the reader who this particular journey was written for.

## 7. How Each Audience Uses These Documents

Four audiences should reach for these journeys in distinct ways.

### 7.1 Sales

Sales teams use the journeys as mid-funnel and late-funnel assets. After the first demo, the rep sends the day-in-life journey closest to the prospect's persona — the service-advisor journey for an SMB, the technician journey for a workshop owner who came up through the tools, the power-user journey for an operations director who is evaluating us against an entrenched competitor. The journey arrives in the prospect's inbox with a two-line note: *"This is roughly what your Tuesday looks like, six weeks after go-live. Khalid is real-ish."* The journey does the second pitch for the rep.

The expansion journey and the five-year customer journey both function as **late-funnel closers** for buyers who are worried they will outgrow the platform. They are written specifically to show that the platform grows with the customer.

### 7.2 Customer Success

CSMs use the thirty-day journey as the **single most important onboarding asset** the company produces. It goes to the customer the day after the contract is signed, before the kickoff call, and it sets the expectations for the first month. CSMs report that customers who read the journey before kickoff arrive at the call ready to discuss roles, training, and go-live windows rather than basic questions about what the platform does.

The reluctant-user journey and the crisis journey are **mid-life intervention assets**. CSMs send the reluctant-user journey to managers struggling with adoption resistance. They send the crisis journey to compliance officers and to garage owners who are thinking through their incident-response plans.

### 7.3 Marketing

Marketing extracts moments from the journeys and uses them as **landing-page testimonials, blog posts, and ad copy**. The reflection paragraph at the end of every journey is, by design, quotable. Marketing also commissions video adaptations of the most-loved journeys — the day-in-life-of-service-advisor is the lead candidate for a three-minute video that runs on the homepage.

### 7.4 Product

Product reviews use the journeys as **friction-finding tools**. When a new feature is being designed, the product team asks: *"How does this change Khalid's first thirty days? Does it make Ahmed's day shorter or longer? Does it help Mohammed adopt the mobile app or push him further away?"* The journeys are the shared empathy infrastructure that grounds those conversations.

## 8. The Editorial Bar — Specificity, Sensory Detail, Restraint

These documents have a higher editorial bar than the rest of the documentation corpus. Three rules govern every paragraph.

**Specificity over abstraction.** *"The platform sends a notification"* is not allowed. *"Ahmed's phone vibrates twice in his apron pocket — short, short — the SalisAuto pattern he set up last week to distinguish job updates from personal WhatsApp"* is required. Every product touch carries weight, and weight comes from detail.

**Sensory detail without ornament.** A journey is allowed to mention the smell of coffee, the sound of an impact wrench, the angle of sunlight through a bay door. It is not allowed to indulge in metaphors that do not serve the moment. The bar is short-story-level prose, not novel-level prose: every line earns its place by advancing the reader's understanding of how the protagonist experiences the platform.

**Restraint about the product.** The protagonist is never a fan. They are a working professional. They notice when something is good and they notice when something is annoying. The journeys are persuasive precisely because they are honest about the friction. A document that reads as marketing copy fails its purpose; a document that reads as a working day succeeds.

## 9. The Nine Journeys at a Glance

| File | Protagonist | Setting | Time Scale | Word Target |
|---|---|---|---|---|
| 01 — First 30 Days | Khalid Al-Otaibi (owner) | Wasl Auto Care, Riyadh | 30 days | 5,500 |
| 02 — Day in Life: Service Advisor | Ahmed Al-Harbi | Wasl Auto Care, Riyadh | 10 hours | 5,500 |
| 03 — Day in Life: Technician | Fatimah Al-Qahtani | Jeddah Premier, Jeddah | 10 hours | 5,500 |
| 04 — Power User | Norah Al-Subaie | Dammam Eastern Auto | 4 hours | 5,000 |
| 05 — Reluctant User | Mohammed Al-Qahtani | Jeddah Premier, Jeddah | 8 weeks | 4,500 |
| 06 — Crisis | Multiple | Wasl Auto Care, Riyadh | 6 hours | 5,000 |
| 07 — Long-Term Customer | Khalid Al-Otaibi | Wasl Auto Care, Riyadh | 5 years | 5,000 |
| 08 — Expansion | Norah Al-Subaie | Dammam Eastern Auto | 6 months | 4,500 |
| 99 — Discovered Additional Journeys | — | — | — | catalogue |

## 10. Related Topics and Sources

**Related Topics**

- `_TOPIC_FULL/14_user_workflows_and_scenarios.md` — Named scenario library, the structural sibling of this theme.
- `_TOPIC_FULL/21_customer_experience_features.md` — The customer-facing surfaces that anchor several of these journeys.
- `_TOPIC_FULL/13_the_24_roles.md` — Role definitions for every protagonist.
- `_TOPIC_FULL/15_core_service_operations_workflows.md` — The operational backbone the day-in-life journeys depict.
- `_TOPIC_FULL/20_training_and_onboarding.md` — Training cadence referenced in the thirty-day journey.
- `theme_05_customer_lifecycle/` — Customer success operating model that frames CSM behaviour in these journeys.
- `theme_06_brand_marketing_assets/` — Marketing destination for extracted moments from these journeys.

**Sources**

- The 24-role taxonomy and scenario library.
- The screen catalogue at `_TOPIC_FULL/05_workflow_navigation_groups.md`.
- The customer-experience feature documentation.
- Internal CSM call notes and onboarding retrospectives synthesized into the thirty-day journey.

**Audiences**

- Sales engineering and AE teams running mid-funnel and late-funnel conversations.
- CSMs running onboarding, mid-life retention, and expansion conversations.
- Marketing for landing-page extraction and video adaptation.
- Product for empathy-grounded design reviews.
- Implementation consultants who need a narrative to hand new customers alongside the QA-grade scenario library.
