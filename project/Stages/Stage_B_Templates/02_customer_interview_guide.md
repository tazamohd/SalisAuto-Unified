# Customer Interview Guide Template

| | |
|---|---|
| **Audience** | Product managers, UX researchers, founders, customer success staff running discovery |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `../Stage_A_/02_problem_solution_fit_worksheet.md`, `01_market_sizing_template.md`, `/c/docs/_WRITING/_PROJECT_PLANS/23_ux_research_persona_library.md` |

## Summary
This guide is a reusable script and note-taking sheet for 30 to 45 minute discovery interviews. It follows the research principles in the UX research plan: every study answers a decision, Saudi context comes first, and quantitative "what" is paired with qualitative "why". The worked example gives persona-specific probes for the garage owner, service advisor, technician, and accountant personas.

## Purpose and when to use
Run interviews when a problem hypothesis needs evidence, when a feature is being scoped, or when churn or low adoption needs explaining. Aim for five interviews per persona before drawing a conclusion. Do not use this guide for usability testing of a specific screen; that needs a task-based protocol.

## Fill-in structure

### Section A: Study setup
| Field | Entry |
|---|---|
| Decision this study informs | |
| Personas to recruit | |
| Interviews per persona | |
| Recruiting channel | |
| Language and register | |
| Consent and PDPL notice used | |
| Owner and deadline | |

### Section B: Script skeleton (40 minutes)
| Minutes | Block | Purpose |
|---|---|---|
| 0 to 3 | Welcome, consent, permission to record | Trust and PDPL compliance |
| 3 to 8 | Background: role, garage size, daily rhythm | Context and persona confirmation |
| 8 to 20 | Problem exploration: "walk me through the last time..." | Evidence for hypotheses |
| 20 to 30 | Current tools and workarounds | Alternatives and switching cost |
| 30 to 37 | Reaction to concept (optional, only after problems) | Solution signal |
| 37 to 40 | Willingness to pay, referrals, close | Commercial signal |

### Section C: Question bank rules
- Ask about the past, not the future ("when did you last..." rather than "would you...").
- Ask for numbers only after the story ("how many times a week does that happen?").
- Never explain the product before minute 30.
- Silence is fine; wait for the interviewee to fill it.

### Section D: Note sheet
| Timestamp | Verbatim quote | Observation | Tag (problem / alternative / price / feature) |
|---|---|---|---|

### Section E: Synthesis
After each batch of five interviews: cluster quotes by tag, count how many interviewees raised each theme unprompted, and record the top three findings against the decision in Section A.

## SALIS AUTO worked example

### Study setup
| Field | Entry |
|---|---|
| Decision | Should the technician mobile app ship before the parts module in the next release? |
| Personas | Garage owner-operator, service advisor, technician, external accountant |
| Interviews per persona | 5 |
| Recruiting | Design-partner garages in Riyadh, Jeddah, Dammam; accountants via the trusted-accountant contacts |
| Language | Arabic, Saudi business register; English for accountants who prefer it |
| Consent | Verbal consent recorded; PDPL notice read aloud; no customer data captured |

### Persona-specific probes
**Garage owner-operator ("Abu Khalid", 48, 10-bay independent, Riyadh)**
- "Tell me about the last end of month. What did you have to do for ZATCA?"
- "When did you last find out parts were missing? What happened next?"
- "What do you use WhatsApp for in the garage on a normal day?"
- "If a tool cost the same as one technician's salary, what would it have to do?"

**Service advisor ("Reem", 30, chain branch)**
- "Walk me through yesterday from opening to closing. Where did the phone calls come from?"
- "When a customer asks for a car's history, where do you look?"
- "What do you write down that nobody else can see?"

**Technician ("Anas", 27, phone-only)**
- "Show me how you get a job today. Where does it come from and how do you know it is yours?"
- "When did you last get blamed for a missing part? What proof did you have?"
- "Do you take photos of the car? Where do they go?"

**External accountant ("Othman", serves 6 garages)**
- "How do you get data out of each garage today? How long does reconciliation take per garage?"
- "What has gone wrong with a ZATCA filing in the last year?"
- "Which software would you recommend to a garage, and why?"

### Findings expected from the pain-point catalogue (to confirm in interviews)
| Persona | Reported time cost | Reported money cost |
|---|---|---|
| Service advisor | 20+ hours a week on phone calls | Retention and no-shows |
| Technician | 10 to 15 hours a week on paperwork | Disputed work, missing parts blame |
| Accountant | 50+ hours a month of data entry | Audit risk |
| Parts manager | 15 hours a week on ordering | USD 60 to 80K freed capital opportunity |
| Independent owner | 15+ hours a week on administration | USD 75 to 150K a year recoverable cash flow |

### Synthesis example
Across the five owner interviews, ZATCA was raised unprompted by all five, parts shrinkage by four, and no-shows by three. The decision recorded: technician app first, because it removes paperwork for the persona with least tech comfort and produces the photos owners want for disputes.

## Ethics and PDPL
- Personal data collected is limited to name, role, and garage size; stored in the research repository with access limited to Product.
- Recordings deleted after synthesis unless the interviewee consented to retention.
- Incentives are modest and disclosed.

## Open items
- Confirm the incentive amount and the consent script wording with Legal `[to confirm]`.
- Decide whether interviews for fleet and insurance personas need a separate guide.
