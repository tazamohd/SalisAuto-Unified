# AI Ethics Committee — Charter

## Executive Summary

This document constitutes the formal Charter of the SalisAuto AI Ethics Committee, the governance body responsible for independent oversight of the company's artificial intelligence portfolio. The Committee comprises seven voting members drawn from engineering, product, legal, customer-experience, and external advisory communities, plus a non-voting Secretary. It meets monthly on a fixed cadence with provision for ad-hoc convening on material AI incidents. The Committee holds the decision authority to (a) approve or block deployment of any new high-risk AI feature, (b) require remediation of any AI system showing fairness violations, (c) mandate publication of disclosure to customers or regulators, and (d) recommend pause or shutdown of any AI capability whose ongoing operation it judges incompatible with the company's stated principles. The Committee reports quarterly to the Board and publishes an Annual AI Transparency Report to the public. This Charter codifies composition, term lengths, voting procedures, decision authorities, escalation paths, conflict-of-interest policies, confidentiality obligations, recusal rules, public-reporting commitments, and the mechanism by which the Charter itself can be amended. Together these mechanics constitute SalisAuto's commitment that AI governance is not delegated to the engineering team alone — it is a distinct, accountable, independent function with the standing and authority to act.

## Table of Contents

1. Purpose and Scope
2. Guiding Principles
3. Composition and Term
4. Roles and Responsibilities of Members
5. Meeting Cadence and Procedures
6. Decision Authorities
7. Escalation and Emergency Convening
8. Public Reporting Commitments
9. Conflict of Interest, Recusal, and Confidentiality
10. Resources, Independence, and Budget
11. Charter Amendment Procedure
12. Practical Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. Purpose and Scope

The AI Ethics Committee (hereinafter "the Committee") exists to provide independent, accountable, multi-stakeholder oversight of SalisAuto's artificial intelligence systems and the operational practices that produce them. The Committee's purpose is to ensure that the company's stated principles — fairness, privacy, transparency, accountability, reliability, social benefit, and humanity, mirroring the SDAIA AI Ethics framework — are realised in practice across the AI surface, not merely declared.

The Committee's scope encompasses every AI system in operation at SalisAuto, including but not limited to:

- The thirteen production AI features documented in `07_ai_and_automation.md`, namely: Customer AI Chatbot, AI Service Advisor, Staff AI Chatbot Assistant, Voice Commands, Smart Damage Assessment, ML Fraud Detection, Neural Network Prediction, Smart Job Assignment, Predictive Maintenance, Smart Parts Recommendation, Computer Vision QC, Sentiment Analysis, and Quantum-Inspired Optimisation.
- Any new AI feature in design, prototyping, staging, or production phase.
- Any third-party AI vendor whose models or services SalisAuto integrates (currently OpenAI, with planned additions documented in Document 09).
- The data pipelines, prompt management, model registries, and audit-log infrastructure that support the AI portfolio.
- The bias-detection, fairness-testing, and remediation practices documented in Document 04.

The Committee's scope explicitly excludes:

- Non-AI software products and decisions (governed by other engineering and product processes).
- Personnel matters, including hiring, performance management, and compensation (governed by HR and legal processes), except where those matters arise from AI-system decisions affecting personnel (e.g., the smart job assignment system, where fairness implications fall under the Committee).
- Routine engineering and product decisions that do not implicate principles in Section 2 (the Committee does not function as a product review board for routine work).

## 2. Guiding Principles

The Committee evaluates AI systems and decisions against seven principles. These are derived from SDAIA's AI Ethics framework and represent SalisAuto's voluntary public commitment.

**Fairness.** AI systems should not produce disparate outcomes across legally protected or socially salient groups beyond what is justifiable by legitimate features and accuracy considerations. Operationalised through fairness metrics (demographic parity, equal opportunity, predictive parity) per Document 04.

**Privacy.** AI systems should respect user privacy by design, with personally identifiable information excluded from training data and minimised in inference. Operationalised through the "no PII in training" stance and KSA PDPL alignment.

**Transparency.** AI systems should be intelligible to those affected by them, with model purposes, capabilities, limitations, and decision factors made knowable through model cards, documentation, audit logs, and the Annual Transparency Report.

**Accountability.** AI systems should have identifiable human accountability, with each system carrying a named owner, an escalation path, and audit trails that allow decisions to be questioned and reversed.

**Reliability and Safety.** AI systems should perform within stated bounds, with monitored accuracy, defined fallback behaviour, and incident response procedures. Operationalised through monitoring dashboards and Document 07.

**Social Benefit.** AI systems should produce value that flows broadly — to customers, to technicians, to the wider Saudi automotive economy, to the Vision 2030 national agenda — not narrowly to the company.

**Humanity.** AI systems should augment human capability and judgement, not replace it for consequential decisions. A human is always in the loop on consequential customer-facing outcomes; this principle is enforced through the chatbot's escalation paths, the service advisor's co-pilot framing, the fraud detection's manager-review tier, and the manual-override mechanisms documented across the AI Hub.

These principles bind the Committee's deliberations. Where principles appear to conflict (for example, transparency about model internals vs protection of customer privacy in audit logs), the Committee's role is to deliberate the trade-off and document its reasoning.

## 3. Composition and Term

The Committee comprises **seven voting members** plus a non-voting Secretary, for a total of eight participants.

**Voting members:**

1. **Chair (External Independent).** A senior individual with experience in AI ethics, technology governance, or a closely related domain, drawn from outside SalisAuto. The Chair is appointed by the Board for a renewable two-year term. The external Chair is the linchpin of the Committee's independence: an internal Chair could not credibly judge company decisions against company principles.

2. **Head of AI (Internal).** The senior AI / ML executive at SalisAuto, ex officio. Brings deep knowledge of the AI surface, capabilities, and limitations.

3. **Chief Legal Officer or designee (Internal).** Brings legal expertise on PDPL, SDAIA framework, contract law for AI-vendor agreements, and emerging AI regulation. Ensures regulatory alignment.

4. **Head of Customer Experience or senior CX representative (Internal).** Brings the customer perspective, including any customer complaints about AI decisions. Acts as a proxy voice for customers in deliberations.

5. **Senior Engineering Representative (Internal).** A senior engineer (typically the Head of Engineering or a peer technical leader) who can assess engineering implications of decisions and ensure that Committee directions are technically actionable.

6. **External Customer Representative.** A practising garage owner or operator from outside the SalisAuto customer base, appointed for a one-year renewable term. Brings ground-truth understanding of the operational context AI systems impact, free of customer-relationship bias.

7. **External Civil Society Representative.** A senior individual from a Saudi civil-society organisation, academic institution, or consumer-advocacy body, appointed for a two-year renewable term. Provides perspective from beyond the commercial domain.

**Non-voting Secretary.** The Secretary is a SalisAuto staff member (typically the AI Ethics Reviewer role from the AI Operations team) who:
- Drafts and circulates the meeting agenda one week before each meeting.
- Records minutes including the substance of debate and the disposition of each motion.
- Maintains the Committee's records and registry of decisions.
- Coordinates between the Committee and operating teams on actions arising.

**Term lengths and rotation:**

- Chair: two years, renewable once.
- External Customer Representative: one year, renewable once.
- External Civil Society Representative: two years, renewable once.
- Internal members: ex officio (continuous, tied to the role).
- Rotation is staggered so that no more than two voting members rotate in any 12-month period; institutional knowledge is preserved.

**Quorum.** Five of seven voting members constitute a quorum, of whom at least two must be external (Chair plus at least one of the external Customer Representative or Civil Society Representative).

## 4. Roles and Responsibilities of Members

**The Chair's responsibilities.**

- Sets the agenda in consultation with the Secretary and the Head of AI.
- Facilitates deliberation in meetings, ensuring all members are heard.
- Casts the deciding vote in case of tie.
- Represents the Committee in communications with the Board.
- Signs off the Annual Transparency Report on behalf of the Committee.

**The Head of AI's responsibilities.**

- Presents the AI portfolio status to the Committee at each meeting.
- Brings forward any new AI feature seeking deployment approval.
- Reports any fairness violations, ethics incidents, or material risks.
- Acts on Committee directives within agreed timeframes.

**The CLO's responsibilities.**

- Brings forward any regulatory development that affects the AI portfolio (PDPL updates, SDAIA guidance, GCC regulations, GDPR shifts for cross-border data).
- Advises the Committee on legal implications of proposed decisions.
- Coordinates with external counsel where Committee decisions implicate liability.

**The Customer Experience Lead's responsibilities.**

- Brings any AI-related customer complaint to the Committee within one meeting cycle of receipt.
- Reports customer-satisfaction trends related to AI features.
- Advocates for customer perspective when the Committee weighs trade-offs.

**The Senior Engineer's responsibilities.**

- Assesses engineering feasibility and timeline implications of Committee directives.
- Ensures that Committee decisions translate into actionable engineering work.
- Reports back to the Committee on implementation status.

**The External Customer Representative's responsibilities.**

- Brings the perspective of an unaffiliated garage operator.
- Tests AI features as a "secret shopper" between meetings; reports observations.
- Advocates for usability and trust considerations.

**The External Civil Society Representative's responsibilities.**

- Brings the perspective of public-interest considerations not necessarily aligned with commercial interest.
- Raises emerging public concerns about AI in automotive or adjacent sectors.
- Reviews the Annual Transparency Report for completeness from a public-interest standpoint before publication.

**The Secretary's responsibilities.**

- Listed above (Section 3).

All members are expected to (a) prepare for each meeting by reviewing materials circulated in advance, (b) attend in person or by reliable video, (c) declare conflicts of interest at the start of any agenda item they implicate, and (d) maintain confidentiality of Committee deliberations until publication.

## 5. Meeting Cadence and Procedures

**Regular meetings: monthly.** The Committee meets on the second Wednesday of each month at 14:00 KSA local time. Meetings are scheduled twelve months in advance to maximise attendance.

**Ad-hoc meetings.** The Chair may convene an ad-hoc meeting on five business days' notice. The Head of AI may request an ad-hoc meeting; the Chair approves or declines within one business day. In emergencies (Section 7), notice can be shortened to 24 hours.

**Meeting duration.** Regular meetings are two hours scheduled, with an additional 30 minutes reserved if needed. Ad-hoc meetings are one hour unless complex.

**Standing agenda for regular meetings:**

1. Approval of prior meeting's minutes (5 minutes).
2. AI portfolio status: per-feature accuracy, incidents, retraining cycles (15 minutes).
3. Fairness audit reports: any thresholds exceeded; remediation status (20 minutes).
4. New feature deployment requests: presentations and decision (30 minutes).
5. Customer complaints related to AI: review and disposition (15 minutes).
6. Regulatory updates: PDPL, SDAIA, cross-border (10 minutes).
7. Standing items: budget, charter amendments, member rotation (10 minutes).
8. Closed-session deliberation if needed (15 minutes).

The Secretary circulates the detailed agenda one week before each meeting along with all materials. Members are expected to flag agenda additions by 48 hours before the meeting.

**Voting procedures.**

- Motions are voted by show of hands or, at the Chair's discretion, by secret ballot.
- A simple majority of present voting members carries a motion, except for the categories below.
- A two-thirds super-majority is required for: charter amendments; pausing or shutting down a production AI feature; mandating a public disclosure that the company would not voluntarily make.
- The Chair has a deciding vote in case of tie.

**Minutes.** The Secretary's minutes record:
- Attendees and absentees.
- Conflicts of interest declared.
- Substance of debate (not verbatim).
- All motions and their disposition.
- Action items with named owners and due dates.

Minutes are circulated within five business days after the meeting and approved at the following meeting. Approved minutes form the Committee's permanent record and are accessible to all members and (under approved redaction) to regulators.

## 6. Decision Authorities

The Committee holds the following decision authorities, each with the noted scope and binding effect:

**Authority 1: Approval or block of new high-risk AI feature deployment.**

Any AI feature classified as high-risk (per Document 04's classification, currently Fraud Detection, Smart Job Assignment, and Service Advisor) must obtain Committee approval before being deployed to production. The Committee assesses:
- Alignment with the seven principles.
- Fairness testing results.
- Audit log readiness.
- Customer-disclosure plan.
- Rollback plan.

A two-thirds approval is required for high-risk features. Lower-risk features may proceed under engineering and product approval but must be reported to the Committee at the following meeting.

**Authority 2: Mandate remediation.**

When a fairness audit shows a threshold breach, the Committee may mandate a remediation plan with timeline. The plan is brought back to the Committee for status review at subsequent meetings until the breach is resolved. The Committee may extend, accelerate, or escalate the remediation.

**Authority 3: Require disclosure.**

The Committee may require:
- Public disclosure of an incident, fairness finding, or material AI behaviour.
- Notification to specific customers or regulators about an issue affecting them.
- Update to model cards or other customer-facing documentation.

Disclosure requirements take effect within the timeframe the Committee specifies, subject to legal review by the CLO.

**Authority 4: Recommend pause or shutdown.**

In the most serious cases, the Committee may recommend that an AI feature be paused or shut down. This is a two-thirds super-majority decision. The recommendation goes to the CEO; the CEO must respond within five business days, either acting on the recommendation or providing written rationale for not doing so. If the CEO declines and the Committee maintains its recommendation, the matter escalates to the Board.

**Authority 5: Charter amendment recommendation.**

The Committee may recommend amendments to this Charter. Approval procedure documented in Section 11.

**Boundaries.** The Committee does not:
- Set product roadmap (it can comment on roadmap, but the roadmap is owned by Product).
- Set compensation or perform personnel reviews.
- Make individual deployment decisions for low-risk AI features.
- Replace engineering or product approval processes — it adds an additional ethics gate for high-risk features.

## 7. Escalation and Emergency Convening

For events requiring action between regular meetings:

**Material AI incident.** Defined as any of:
- A high-severity fairness violation discovered.
- A high-severity bias incident reported by a customer or regulator.
- A material breach of customer data via an AI system.
- An AI system failure affecting more than 10% of customers for more than 30 minutes.
- A public-facing AI controversy (e.g., social media incident).

In such events:
- The Head of AI notifies the Chair within 4 hours.
- The Chair convenes an ad-hoc meeting within 24-48 hours.
- The Committee deliberates and may exercise any of the authorities in Section 6.
- The Secretary records the deliberation per standard minutes process.
- A summary is shared with the Board within five business days.

**Escalation from operating teams.** Engineering or product teams may escalate a question to the Committee at any time via the Secretary. Escalations are placed on the next meeting agenda; urgent escalations may trigger an ad-hoc meeting at the Chair's discretion.

**Whistleblower channel.** Any SalisAuto employee may raise an AI-ethics concern directly to the Committee Chair, bypassing internal management chains. The whistleblower's identity is protected. The Committee assesses and responds within one meeting cycle. Retaliation against whistleblowers is grounds for termination.

## 8. Public Reporting Commitments

The Committee operates under explicit transparency commitments to the public, customers, and regulators.

**Annual AI Transparency Report.** Published annually within 90 days of fiscal year end. Contents:

1. Executive summary of the year's AI portfolio.
2. Per-feature description and intended use.
3. Per-feature accuracy and reliability metrics.
4. Per-feature fairness metrics with comparisons across protected groups.
5. Number of customer complaints related to AI, with categories and dispositions.
6. Material incidents and the Committee's response.
7. Remediations completed and outstanding.
8. Regulatory communications (where disclosure is appropriate).
9. Committee composition, meeting count, key decisions of the year.
10. The roadmap for the coming year's AI governance work.

The Report is signed by the Chair on behalf of the Committee. It is published at a stable public URL (`salisauto.com/ai-transparency`) and PDF-archived for permanent reference. Prior years' reports remain accessible.

**Quarterly Board reporting.** A written brief to the Board after each quarter summarising:
- Committee meeting count and attendance.
- Decisions taken and their disposition.
- Fairness metrics trends.
- Open issues.

**Ad-hoc disclosures.** When the Committee mandates disclosure of a specific incident or finding, the disclosure is timed and worded per the Committee's direction, with legal review.

**Customer-facing model cards.** Each high-risk AI feature carries a publicly accessible model card describing purpose, training data sources, intended use, limitations, accuracy and fairness metrics, and contact for questions or appeals.

## 9. Conflict of Interest, Recusal, and Confidentiality

**Conflict of interest.** A member has a conflict of interest if they have a direct or indirect personal, financial, or professional interest in the disposition of a matter before the Committee. Examples:
- An external member who consults for a SalisAuto AI vendor.
- An internal member whose career incentive is tied to a specific deployment.
- A member with a personal relationship to a person affected by a Committee decision.

Members are required to declare conflicts at the start of any agenda item they implicate. A member with a declared conflict is recused from voting on that item and, at the Chair's discretion, from participating in deliberation.

**Recusal procedure.** The Chair's decision on a recusal is final. If the Chair is conflicted, the most-senior external member presides on that item.

**Confidentiality.** All Committee deliberations, materials, and pre-publication drafts are confidential. Members are bound to confidentiality during and after their term. The duty of confidentiality does not prevent:
- Whistleblowing by a Committee member to a regulator regarding serious illegality.
- Public statements consistent with information already published in Transparency Reports.
- Cooperation with lawful regulatory or legal proceedings.

**Disclosures of confidential information.** Unapproved disclosures of confidential Committee material are grounds for removal from the Committee by the Board (for external members) or by the CEO (for internal members), without prejudice to other available remedies.

## 10. Resources, Independence, and Budget

**Independence.** The Committee's authority and effectiveness depend on its independence from operational pressure. Independence is maintained through:
- The external Chair's term security (removable only by Board majority).
- A dedicated annual budget separately approved by the Board.
- Access to all information and personnel needed for the Committee's work.
- Compensation for external members at market rates so they are not financially dependent on continued service.

**Budget.** The Committee has an annual operating budget approved by the Board. Typical line items:
- External member compensation.
- Independent expert consultation.
- Independent legal review.
- Pre-publication review of the Annual Transparency Report.
- Secretary's time and tools.

The CFO certifies annually that the budget has been honoured.

**Resources on demand.** The Committee may request:
- Access to any AI system documentation.
- Live demonstration of any AI feature.
- Engineering time to investigate a specific question (with reasonable timeline).
- External expert consultation at the Committee's expense from the budget.

Refusals to provide requested resources are reportable to the Board.

## 11. Charter Amendment Procedure

This Charter may be amended through the following procedure:

1. A draft amendment is proposed by any member of the Committee or by the CEO.
2. The proposal is circulated to all members at least 14 days before deliberation.
3. The proposal is deliberated at a regular or ad-hoc Committee meeting.
4. The proposal is approved by a two-thirds super-majority of the Committee.
5. The proposal is reviewed by the CLO for legal alignment.
6. The proposal is forwarded to the Board.
7. The Board approves or returns the proposal with comments.
8. Once Board-approved, the amendment takes effect and is noted in the next Annual Transparency Report.

**This Charter is current as of its effective date and was approved by the Board on [DATE TBD at chartering].** Subsequent amendments are appended with effective dates.

## 12. Practical Use Cases

### Use Case 1 — Deployment approval for a new high-risk feature
The engineering team builds a new AI feature that recommends financing options for vehicle service. Because financing decisions affect customer financial outcomes, it is classified high-risk. The Head of AI brings it to the Committee with fairness audit results, audit log readiness, customer disclosure plan, and rollback plan. The Committee debates, requests a minor change to the disclosure language, votes 6-1 in favour, approves with the modification. The feature ships two weeks later.

### Use Case 2 — Customer complaint escalates to Committee review
A customer complains publicly on social media that the AI Service Advisor's recommendations differ for their fleet vs equivalent vehicles owned by other fleets. The Customer Experience Lead brings the complaint to the Committee. The Committee directs the AI Ethics Reviewer to run a targeted fairness audit; the audit finds a marginal differential. The Committee mandates remediation within 60 days, mandates a written response to the customer, and mandates inclusion of the case in the next Transparency Report.

### Use Case 3 — Emergency convening after AI incident
A prompt-injection attack causes the chatbot to give incorrect pricing for a 4-hour window. The Head of AI notifies the Chair within 2 hours. The Chair convenes an ad-hoc meeting within 36 hours. The Committee reviews the incident timeline, the remediation, the customer-impact assessment, and the prevention plan. It mandates a public disclosure (a brief acknowledging the incident on the Transparency page), credits to affected customers, and an updated injection-defence layer. The Board is briefed five business days later.

### Use Case 4 — Annual Transparency Report drafting cycle
Starting 60 days before fiscal year end, the Secretary begins drafting the Report from the year's Committee records. Drafts are reviewed by each member. The External Civil Society Representative reviews the public-interest framing; the CLO reviews legal sensitivities; the Chair finalises. The Report is published on schedule and used in subsequent customer pitches.

### Use Case 5 — Charter amendment for an AI capability not anticipated at chartering
A new AI capability — synthetic-media generation for marketing — is being explored. The current Charter does not explicitly cover synthetic media. The Committee proposes a Charter amendment to extend scope; the Board approves; the amendment is added to the next Transparency Report. The Committee then evaluates the proposed feature under the expanded Charter.

## 13. Related Topics

- Document 00 (Theme Overview) — strategic rationale for the Committee's existence.
- Document 04 (AI Bias Detection & Fairness) — the operational layer the Committee oversees.
- Document 08 (Vision 2030 + SDAIA Alignment) — regulatory framework the Committee aligns to.
- Document 09 (AI Roadmap) — the forward agenda the Committee will encounter.
- Theme 17 (Founder & Executive) — Board-level governance the Committee reports into.

## 14. Sources

- SDAIA AI Ethics Principles (2023).
- KSA PDPL (2023).
- Anthropic Responsible Scaling Policy (public reference framework).
- IEEE Ethically Aligned Design (public framework).
- The "Model Cards for Model Reporting" framework (Mitchell et al., 2019).
- Internal: SalisAuto AI Operations folder, `_TOPIC_EXPANSION_FULL/theme_04_aiml_ops_governance/`.

## 15. Audiences

- AI Ethics Committee members — primary readers; this is their operating document.
- Board of Directors — for governance oversight.
- CEO and executive team — for understanding Committee authority.
- AI Operations team — for understanding the governance layer above them.
- Regulators (SDAIA, PDPL inspectors) — for evidence of governance maturity.
- Customers and enterprise prospects during AI-governance diligence.
- The public via the Annual Transparency Report.
