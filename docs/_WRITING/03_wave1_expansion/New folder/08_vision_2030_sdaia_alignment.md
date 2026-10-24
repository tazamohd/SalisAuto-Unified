# Vision 2030 and SDAIA Alignment

## Executive Summary

SalisAuto's artificial intelligence portfolio is not deployed in a national vacuum. It runs in the Kingdom of Saudi Arabia at a moment when the country has staked considerable national ambition on artificial intelligence: the National Strategy for Data and AI (NSDAI) targets a 75 billion SAR contribution to GDP by 2030; the Saudi Data and AI Authority (SDAIA) has issued AI Ethics Principles applicable to all AI systems deployed in KSA; the Vision 2030 framework positions data and AI as one of the four cornerstones of the post-oil economy alongside tourism, entertainment, and quality of life; and the Personal Data Protection Law (PDPL) has been in force since September 2023. Each of these creates obligations and opportunities for SalisAuto. The obligation side is regulatory alignment: SDAIA's seven AI Ethics Principles map to operational practice across the AI portfolio, and PDPL governs every data flow that touches customer information. The opportunity side is positioning: SalisAuto is in a position to be a flagship Saudi-built AI-native automotive platform, contributing measurably to NSDAI's economic targets, supporting Saudi technical-workforce development through annotation and engineering employment, and adopting Saudi-developed AI models (Falcon) where they perform competitively with international alternatives. This document specifies how the AI portfolio supports each of these axes, what local data residency requires, how the Falcon Arabic-language model fits into the architecture, and what the public reporting cadence to SDAIA looks like.

## Table of Contents

1. The Vision 2030 / NSDAI Framing
2. SDAIA's Seven AI Ethics Principles — Mapping to SalisAuto Practice
3. PDPL Compliance for AI Systems
4. Local Data Residency — Operational Specification
5. Falcon and Arabic-Language Model Preferences
6. Saudi Workforce and Talent Development
7. Public Reporting to SDAIA
8. The Economic Contribution Calculation
9. Strategic Positioning — Flagship Vendor
10. Risks and Headwinds
11. Practical Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. The Vision 2030 / NSDAI Framing

Vision 2030 is the Kingdom of Saudi Arabia's transformation programme launched in 2016 by Crown Prince Mohammed bin Salman. It frames the country's diversification away from oil dependency around three thematic pillars: a vibrant society, a thriving economy, and an ambitious nation. Within the thriving-economy pillar, the National Strategy for Data and AI (NSDAI) was launched in 2020 with explicit measurable targets:

- 20 billion USD in foreign direct investment in data and AI by 2030.
- 75 billion SAR contribution to GDP by 2030.
- Position Saudi Arabia among the top 15 countries globally in AI by 2030.
- Train 20,000 data and AI specialists.

These targets create the macro environment SalisAuto operates in. Several practical implications:

**Capital availability.** Vision 2030 has produced substantial Saudi capital looking for AI-related deployment. SalisAuto's positioning as a Saudi-built AI-native platform aligns with this capital's mandate.

**Procurement preference.** Saudi government and government-affiliated entities (which include some of the largest fleet operators) have explicit procurement preferences for Saudi-built solutions, particularly in regulated technology categories. SalisAuto's Saudi-built status is operationally relevant in tendering.

**Regulatory direction.** SDAIA, established by Royal Decree in 2019, has emerged as the central body for AI policy in KSA. Its AI Ethics Principles (published 2023) are non-binding on private companies today but are widely understood as the direction of binding regulation. Adopting them voluntarily now is both a trust signal and a hedge against compulsory adoption later.

**Public narrative.** AI deployment in KSA carries narrative implications beyond commercial ones. A Saudi-built AI platform that demonstrably operates ethically and contributes to NSDAI goals is celebrated by the broader Vision 2030 narrative.

## 2. SDAIA's Seven AI Ethics Principles — Mapping to SalisAuto Practice

SDAIA's framework articulates seven principles. Each maps to operational practice already covered in earlier documents in this theme. The crosswalk:

| SDAIA Principle | SalisAuto Operational Implementation |
|---|---|
| **Fairness** | Per-model fairness testing methodology (Document 04). Quarterly fairness audits. Demographic parity targets. Remediation workflow with documented closure. |
| **Privacy** | "No PII in training data" policy. PDPL alignment (Section 3 below). Anonymisation pipeline before annotation. Audit log access controls. |
| **Transparency** | Annual AI Transparency Report (Document 05). Model cards per high-risk feature. Customer-facing disclosure when AI is in the loop. Per-feature accuracy metrics surfaced in the AI Hub. |
| **Accountability** | AI Ethics Committee with decision authority (Document 05). Per-feature named owner. Audit logs supporting decision reversal. Manual override mechanisms (Document 07). |
| **Reliability and Safety** | Confidence thresholds (Document 07). Fallback paths per feature. Monitoring dashboards. Incident response procedures. |
| **Social Benefit** | Saudi workforce employment in annotation and engineering (Section 6). Contribution to garage productivity and customer outcomes. Inclusion of small garages in the customer base. |
| **Humanity** | Human-in-the-loop on every consequential decision. Chatbot escalation paths. Service advisor as co-pilot (not autonomous). Fraud detection with manager approval gate. |

This mapping is not aspirational. It is a status statement: each principle has named documents, named practices, named owners, and measurable evidence. The Annual Transparency Report (Document 05) is structured to demonstrate compliance with each principle in turn.

**SDAIA engagement strategy.** SalisAuto's strategy is proactive engagement rather than reactive compliance:
- Voluntary disclosures of model documentation when relevant SDAIA frameworks evolve.
- Participation in SDAIA-organised consultations on AI policy.
- Invitation of SDAIA representatives to observe Ethics Committee meetings as appropriate.
- Offering SalisAuto's practice as a reference case for SDAIA's industry guidance.

The benefit of proactive engagement: when binding regulation eventually arrives, SalisAuto is positioned as a participant in shaping it rather than a target of it.

## 3. PDPL Compliance for AI Systems

The Personal Data Protection Law (PDPL) is KSA's general privacy law, enforced from September 2023 with full compliance expected by September 2024. PDPL governs every data flow that touches personal data of natural persons in KSA. The AI portfolio intersects PDPL in several places.

**Lawful basis for processing.** AI systems process personal data only on documented lawful bases:
- **Consent** — customers explicitly consent to AI-assisted services through the terms presented at sign-up; consent is revocable.
- **Contract performance** — service-delivery AI features (booking, status, recommendations) are necessary for the service the customer requested.
- **Legitimate interests** — fraud detection processing has a documented legitimate-interests assessment balancing fraud prevention against customer privacy.

**Data minimisation.** AI features process only data needed for the function. The chatbot needs the customer's vehicle history, not their address. The service advisor needs the complaint and OBD codes, not their payment history. The fraud detection needs transaction features, not the customer's identity (it uses hashed IDs).

**No PII in training data.** The "no PII in training" stance documented in `product_features/ai_automation_and_workflows.md` is the operational answer to PDPL's purpose-limitation principle: data collected for service delivery is not repurposed for model training without consent and anonymisation.

**Cross-border transfer.** PDPL constrains cross-border transfer of personal data. The relevant operational implications:
- OpenAI processing occurs outside KSA (US/EU regions). SalisAuto's relationship with OpenAI is governed by data-processing addenda; the OpenAI inputs do not include direct PII (names, IDs, contact info) — those are stripped in pre-processing. Vehicle-make / model / mileage / OBD codes are not PDPL-protected personal data on their own.
- Whisper processing of voice involves no direct PII either; voice features are scoped to staff-shop-floor commands rather than customer voice.
- Custom ML models run on infrastructure within KSA (AWS me-central-1) so customer-related processing stays in-country.
- Annotation tooling runs in KSA per Document 06.

**Data subject rights.** PDPL grants individuals rights to access, rectify, erase, and object to AI-driven decisions. The audit log infrastructure (Document 04) supports access requests. The data-deletion pipeline supports erasure. The Ethics Committee handles objections to AI-driven decisions.

**Data Protection Officer.** SalisAuto maintains a Data Protection Officer role with specific responsibility for the AI-data intersection.

The full PDPL implementation is documented in `theme_01_saudi_regulatory/04_pdpl_implementation.md`. This document covers only the AI-specific aspects.

## 4. Local Data Residency — Operational Specification

Data residency is one of the most operationally consequential aspects of KSA's regulatory and customer-trust landscape. Saudi customers — and especially government-adjacent customers — increasingly expect their data to reside in KSA.

**SalisAuto's residency architecture:**

| Data Class | Storage Location | Processing Location |
|---|---|---|
| Customer PII (names, IDs, contact, payment) | KSA — AWS me-central-1 | KSA |
| Vehicle data (VIN, make/model/mileage/OBD) | KSA — AWS me-central-1 | KSA + (outside KSA when sent to OpenAI for chat/advisor; payload stripped of PII) |
| Service history | KSA — AWS me-central-1 | KSA |
| Photos (damage, QC) | KSA — AWS me-central-1 (S3) | KSA + (outside KSA when sent to GPT-4o Vision; ephemeral) |
| Training datasets | KSA — DVC + S3 | KSA |
| Model artefacts | KSA — S3 | KSA (custom models) + (OpenAI for hosted models) |
| Audit logs | KSA — Postgres | KSA |
| Annotation work-in-progress | KSA — Label Studio + Roboflow (KSA region) | KSA |

**The OpenAI exception.** OpenAI does not currently offer KSA-region processing. SalisAuto's mitigations:
- PII strip-before-call: no name, ID, phone, email, or address is sent to OpenAI. Only vehicle and service data, and message content authored by the user (which may contain anything but typically does not contain PII).
- OpenAI Enterprise commitment: no use of customer data for training; ephemeral processing only; auditable.
- Customer disclosure: customers using the chatbot are informed that the AI uses OpenAI as a processing service.

The roadmap (Document 09) targets reducing OpenAI exposure by integrating Falcon for Arabic chatbot work (Section 5 below). Once Falcon is in production, the residency story improves further.

**Customer-facing residency documentation.** SalisAuto provides a public data-residency statement at `salisauto.com/legal/data-residency` describing exactly where each class of data is stored and processed. Enterprise customers receive a tailored version with audit rights.

## 5. Falcon and Arabic-Language Model Preferences

The Falcon family of large language models was developed by the Technology Innovation Institute (TII) in Abu Dhabi and is open-source. Falcon-Arabic variants (and competitor open Arabic LLMs such as Jais from Inception and ALLaM from SDAIA itself) are credible alternatives to GPT-4o for Arabic-language tasks.

**Why SalisAuto evaluates these models:**

**Performance.** Saudi-developed and broader regional Arabic LLMs are competitive with GPT-4o on Arabic-specific tasks, including dialect understanding, cultural appropriateness, and code-switching. Benchmark evidence (the AraBench, ALCUE, and Saudi-specific evaluation suites) supports this.

**Data residency.** Self-hosted Falcon/Jais/ALLaM models run on SalisAuto's KSA infrastructure. Arabic chatbot processing does not need to leave KSA borders.

**Cost.** A self-hosted open model has different cost structure: capex/opex for GPU inference rather than per-token charges. At scale, this can be cheaper for high-volume workloads.

**Vendor diversification.** Adding a non-OpenAI provider reduces single-vendor exposure (Document 03).

**Vision 2030 alignment.** Adopting a Saudi/GCC-developed AI model is a tangible alignment signal beyond the narrative.

**The integration plan (full detail in Document 09):**

| Phase | Quarter | Action |
|---|---|---|
| Evaluation | Q3 2026 | Benchmark Falcon-Arabic-7B and ALLaM-13B on the chatbot eval suite. Compare to GPT-4o. |
| Pilot | Q4 2026 | Deploy chosen model behind a feature flag for Arabic-only chat traffic at 5%. |
| Production | Q1 2027 | Ramp Arabic chatbot to majority Falcon/ALLaM serving with GPT-4o fallback. |
| Expansion | Q2 2027 | Evaluate for service-advisor Arabic generation. |

**Constraints.** Open Arabic LLMs are not yet at GPT-4o parity for all tasks (notably complex reasoning, multi-turn tool calling, and damage-assessment vision narration). SalisAuto's posture is **Arabic-first** rather than **Arabic-only**: open models serve Arabic where they perform; GPT-4o serves English and complex Arabic where it outperforms.

## 6. Saudi Workforce and Talent Development

NSDAI's target of 20,000 trained AI/data specialists is a national workforce-development goal. SalisAuto's contribution at scale is modest in absolute terms but meaningful in structural terms.

**Direct employment in AI-relevant roles:**

| Role | Current Headcount | 2027 Plan |
|---|---|---|
| ML Engineers | 2 | 4 |
| AI/ML Specialists (prompts, LLM ops) | 1 | 3 |
| AI Ethics Reviewer | 1 (part-time) | 1 (full-time) |
| Annotation Team Lead | 1 | 2 |
| Senior Annotators / QA Leads | 2 | 4 |
| Tier 1 Annotators | 12 (part-time) | 25 (part-time) |
| Data Engineers (AI-adjacent) | 1 | 3 |
| **Total AI-relevant headcount** | **~20 (FTE-equivalent ~12)** | **~42 (FTE-equivalent ~24)** |

Of these, the target Saudi national composition is ≥ 70% by 2027 (currently ~65%). The annotation tier is particularly well-suited to Saudi workforce development; the partnership with Saudi technical schools (Document 06) is a deliberate pipeline.

**Education and training partnerships:**
- Two Saudi technical schools provide annotation interns each year.
- A standing agreement with a King Saud University ML graduate programme provides ML-engineering interns.
- An internal "AI Academy" curriculum trains junior engineers in MLOps practices over a six-month rotation.

**Public reporting on workforce.** The Annual Transparency Report includes a workforce composition section covering Saudi national percentage, gender balance, and educational pathway.

**Knowledge contribution to the ecosystem.** Where appropriate, SalisAuto contributes back to the Saudi AI ecosystem through:
- Open-source releases of selected internal tools.
- Whitepapers on Saudi-specific Arabic dialect handling in LLMs.
- Speaker representation at LEAP and SDAIA-organised events.
- Mentorship and consulting hours offered to Saudi AI startups.

## 7. Public Reporting to SDAIA

SDAIA does not currently require routine reporting from all AI operators. The framework is still developing. SalisAuto's posture is to assume formal reporting will arrive and to begin reporting voluntarily now, in a format that anticipates likely future requirements.

**Voluntary reports already in flight or planned:**

| Report | Cadence | Status |
|---|---|---|
| Annual AI Transparency Report (public) | Annually | First publication Q4 2026 |
| SDAIA Industry Reference Case Submission | On request | Submitted Q1 2026 |
| AI Incident Notification (when applicable) | Per incident, within 5 business days | Procedure documented |
| Workforce Development Report | Annually | Included in transparency report |
| Economic Contribution Report | Annually | Calculation in Section 8 |

**Reporting infrastructure.** A reporting portal at `compliance.salisauto.internal/sdaia` aggregates the standing reports and their submission status. The CLO and Head of AI jointly own the reporting calendar.

**Direct-engagement protocol.** When SDAIA requests information (formal or informal):
1. Request received by CLO or Head of AI.
2. Acknowledgement within 1 business day.
3. Scoping conversation within 3 business days to confirm what is being requested.
4. Response within agreed timeframe (typically 5-15 business days depending on scope).
5. Internal record of every interaction maintained.

This protocol is exercised at least once per year via tabletop (Theme 12).

## 8. The Economic Contribution Calculation

NSDAI's 75-billion-SAR target invites the question: what is SalisAuto's measurable contribution? The calculation framework:

**Direct contribution:**

- Revenue from KSA operations × value-added share.
- AI-feature attributable productivity gain for customer garages.

A simplified worked example at the 200-garage scale (end-2026):

- Annual revenue: 5.4 million SAR.
- Estimated value-added share (revenue minus imported software/services): ~70%, so ~3.8 million SAR.
- Customer productivity uplift from AI features: estimated 8-12% in service-throughput terms; assuming each garage avoids ~150K SAR/year in operational waste, 200 garages × 150K = 30 million SAR in customer productivity gains.

Combined: ~34 million SAR/year direct + indirect at 200-garage scale.

**At 1,000-garage scale (2028 projection):**

- Annual revenue: ~27 million SAR.
- Customer productivity gains: ~150 million SAR.

Combined: ~177 million SAR/year, or roughly 0.24% of the NSDAI 75-billion-SAR target. Small in percentage terms; meaningful as a vertical-specific reference case.

**Indirect contribution:**
- Saudi workforce employment (Section 6).
- Open-source contributions.
- Reference-case status that helps other Saudi AI ventures with their narrative.
- Capital efficiency (each SAR of NSDAI investment in SalisAuto compounds via the productivity gains).

These figures appear in the Annual Transparency Report and in capital-raising materials.

## 9. Strategic Positioning — Flagship Vendor

The Vision 2030 framework creates a strategic opportunity to position SalisAuto as a flagship Saudi AI vendor in the automotive vertical. The components:

**Saudi-built credential.** SalisAuto is incorporated in KSA, employs a majority-Saudi team, operates data in-country, builds AI on KSA infrastructure, and contributes to KSA's AI ecosystem.

**Vision 2030-aligned narrative.** Marketing and communications materials connect SalisAuto's capabilities to specific Vision 2030 themes (diversification, technology, employment).

**SDAIA reference status.** Active engagement with SDAIA positioning SalisAuto as a reference example of ethical AI deployment.

**Government and government-affiliated procurement.** Saudi public-sector fleets and government-owned garages represent a meaningful enterprise segment. SalisAuto's positioning is to win these accounts on capability, regulatory alignment, and Saudi-built status combined.

**International credibility.** When SalisAuto eventually expands to other GCC markets (Theme 8), the KSA-flagship status confers credibility on the regulatory-alignment story in those markets too.

**Risks of over-positioning.** A flagship narrative cuts both ways. If the company underperforms on the principles it markets, the narrative becomes a liability. The governance disciplines documented across this theme are partly insurance against that risk.

## 10. Risks and Headwinds

**Regulatory evolution risk.** SDAIA may issue binding requirements that differ from current voluntary frameworks. SalisAuto's proactive posture is partial mitigation; participation in consultation processes provides early-warning signal.

**Geopolitical risk on hosted models.** US-based OpenAI is the primary LLM provider. A geopolitical event could constrain access (export controls, sanctions). The vendor-diversification roadmap (Anthropic + Falcon + Mistral) is the mitigation.

**Falcon/ALLaM model availability risk.** Open Arabic models may evolve in directions that do not suit production deployment (licence changes, lack of maintenance, performance regression). Mitigation: continuously benchmark; maintain GPT-4o as fallback.

**KSA-region infrastructure cost.** AWS me-central-1 has different price points than larger regions. Some workloads may need to mix regions; data residency rules constrain where the mixing can occur.

**Talent competition.** AI talent in KSA is in high demand. Compensation pressure rises year-over-year. Mitigation: in-house pipeline through technical-school partnerships; competitive equity participation; visible AI-ethics culture as recruitment differentiator.

**Customer reluctance.** Some customers may be slow to adopt AI features either out of habit or AI-specific concern. Mitigation: opt-out preserved as a first-class capability; AI features positioned as accelerants not replacements; conservative defaults.

## 11. Practical Use Cases

### Use Case 1 — SDAIA outreach for reference case
SDAIA's industry-engagement team contacts SalisAuto seeking case material for an industry guidance paper on ethical AI in non-government sectors. SalisAuto's Head of AI presents the AI governance framework (the documents in this theme) at a SDAIA workshop; selected practices are referenced in the SDAIA paper. SalisAuto's positioning as a thoughtful Saudi AI operator is publicly reinforced.

### Use Case 2 — Government fleet RFP
A government-owned fleet operator issues an RFP for an automotive workshop management platform with explicit ethical AI requirements. SalisAuto's response leverages the Annual Transparency Report, model cards, fairness audit results, audit log capabilities, and Falcon-Arabic integration roadmap. The bid is shortlisted; final-round selection cites AI-governance maturity as a differentiator.

### Use Case 3 — Falcon-Arabic pilot deployment
Q1 2027: 5% of Arabic chatbot traffic routes to a self-hosted Falcon-7B instance. Quality metrics are tracked side-by-side with GPT-4o. After 60 days, Falcon's resolution accuracy is 84% (vs GPT-4o's 87% on Arabic); latency is similar; cost is 38% lower per call. The Ethics Committee reviews the slight accuracy delta against the residency and cost benefits; approves expansion to 30%.

### Use Case 4 — Annual Workforce Report demonstrates progress
The Annual Transparency Report includes a workforce section showing Saudi national headcount up from 65% to 71% over the year, with three Saudi technical-school interns converted to full-time roles. The report is referenced in a SDAIA workforce-development summit; SalisAuto representatives are invited to share the talent-pipeline playbook.

### Use Case 5 — PDPL audit visit
A PDPL inspector visits to audit AI-data handling. Documentation provided: the data-flow diagram, the residency architecture, the consent records, the no-PII-in-training policy, the audit log access controls, the data-subject rights workflow. The inspector confirms compliance with no findings.

## 12. Related Topics

- Document 04 (AI Bias Detection & Fairness) — SDAIA Fairness Principle operationalisation.
- Document 05 (AI Ethics Committee Charter) — the governance body anchoring SDAIA Accountability Principle.
- Document 09 (AI Roadmap) — Falcon/ALLaM integration timeline.
- Theme 1 (Saudi Regulatory) — broader PDPL and SDAIA detail.
- Theme 8 (Multi-Country GCC Expansion) — extending KSA-built model into UAE and other markets.
- Theme 17 (Founder & Executive) — Vision 2030 narrative for executive communications.

## 13. Sources

- Vision 2030 official publication (Saudi government).
- National Strategy for Data and AI (NSDAI, 2020).
- SDAIA AI Ethics Principles (2023).
- KSA PDPL (2023).
- Technology Innovation Institute documentation on Falcon (public).
- SDAIA ALLaM model documentation (public).
- Inception (G42) Jais model documentation (public).
- AWS me-central-1 region documentation.

## 14. Audiences

- CEO and executive team — strategic positioning.
- Head of AI — operational alignment.
- CLO and Data Protection Officer — regulatory compliance.
- Sales and Business Development — government and enterprise positioning.
- Investors — Vision 2030 narrative and ecosystem positioning.
- SDAIA and regulators — direct disclosure audience.
- Saudi technical schools, universities, AI ecosystem — partnership audience.
- The Annual Transparency Report's public readership.
