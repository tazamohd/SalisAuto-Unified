# Data Labeling and Annotation Pipeline

## Executive Summary

SalisAuto's custom machine-learning models — the Computer Vision QC network (91% accuracy), the Smart Damage Assessment detector, the Fraud Detection ensemble (96% accuracy), the Predictive Maintenance classifier (89% accuracy), the Job Assignment scorer (94% accuracy), and the Parts Recommendation engine (96% accuracy) — are only as good as the labels they are trained on. Annotation is therefore not a clerical task; it is a precision discipline with measurable accuracy implications. This document specifies the end-to-end annotation pipeline that produces SalisAuto's labelled datasets: how field technicians' photos enter the system, how they are queued for labelling, which tools annotators use (Label Studio for images and structured data, Roboflow for vision-specific work, an in-house tool for fraud-label workflows), how inter-annotator agreement is measured and enforced (Cohen's kappa ≥ 0.80 acceptance threshold), how label quality is audited (1% spot-check + quarterly statistical audit), how training-data versioning ties labels to specific datasets (DVC + S3 with KSA residency), and how annotator workforce is structured (in-house QA leads plus a vetted Saudi-based annotation team of approximately 12 part-time contractors). The discipline is what allows the team to claim that the 91% vision QC accuracy is grounded in honest labels rather than an artefact of annotation noise. Without it, model accuracy is meaningless; with it, model accuracy becomes a trustworthy operating metric.

## Table of Contents

1. Why Annotation Quality Determines Model Quality
2. The Annotation Surface — What Gets Labelled at SalisAuto
3. Annotation Pipeline Architecture
4. Tools: Label Studio, Roboflow, In-House
5. Annotator Workforce Model
6. Annotation Guidelines and Schema
7. Inter-Annotator Agreement and Acceptance Thresholds
8. Quality Assurance — Spot Checks and Statistical Audits
9. Training-Data Versioning and Lineage
10. Annotator Productivity and Cost
11. Edge Cases and Difficult-Case Workflow
12. Practical Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. Why Annotation Quality Determines Model Quality

There is a saying in ML practice: "garbage in, garbage out." The corollary is less appreciated: "noisy labels in, noisy labels out." A model trained on labels that are 90% correct cannot exceed 90% accuracy on the underlying task; it might appear to (because the test set has the same noise) but the real-world ceiling is bounded by the labels.

SalisAuto's models are reported at 89-96% accuracy. For those numbers to be honest, the underlying labels need to be substantially better than the model's accuracy. The team's working target is **label accuracy ≥ 97%** for every dataset used in training. Achieving 97% label accuracy requires:

- Clear annotation guidelines that minimise interpretation.
- Skilled annotators with domain familiarity.
- Multiple annotators per sample where possible, with disagreement resolution.
- Continuous auditing.
- Continuous guideline refinement based on observed disagreements.

This is non-trivial work. A naive approach (hire annotators, send them photos, accept whatever they label) routinely produces 85% label accuracy or worse, undermining model quality below what the architecture could otherwise achieve. The systematic approach documented here is what gets the team to 97%+.

There is a second reason annotation quality matters: **bias is born in labels** (Pathway 4 from Document 04). Annotators with different cultural contexts apply concepts like "moderate damage" or "acceptable wear" differently. If those differences correlate with protected groups (e.g., annotators tending to score luxury vehicle damage as more serious), the model inherits the bias. The annotator workforce model (Section 5) and the IAA discipline (Section 7) are how the team controls this.

## 2. The Annotation Surface — What Gets Labelled at SalisAuto

Five categories of annotation work feed the custom ML models:

**2.1 Vision QC Annotations.**
- Photos of tire treads with depth measurements.
- Photos of brake pads with wear severity.
- Photos of fluid levels with quantitative readings.
- Photos of corrosion with extent classifications.
- Volume: ~2,500 photos per month for retraining; ~10,000 photos per month for new-feature development.

**2.2 Smart Damage Assessment Annotations.**
- Multi-angle photos of vehicles with damage regions outlined.
- Per-region: panel ID, damage type, severity, repair recommendation.
- Volume: ~1,000 vehicles per month.

**2.3 Fraud Detection Annotations.**
- Transactions flagged for review by managers.
- Per-transaction: fraud type, severity, evidence, disposition (true positive / false positive).
- Volume: ~5,000 transactions per month across all garages.

**2.4 Predictive Maintenance Labels.**
- Vehicle telemetry sequences with paired actual failure events.
- Labels: failure type, time-to-failure, severity.
- Volume: ~1,500 sequences per month (mostly retrospective from service history).

**2.5 Parts Recommendation Acceptance Labels.**
- Recommendations made by the model with the human technician's accept/reject/modify decision.
- Implicit labels (technician accepts → positive signal), explicit labels for negative cases.
- Volume: ~50,000 recommendations per month across all garages.

The five categories have very different annotation challenges. Vision work is heavy in cognitive load per item; fraud is heavy in domain expertise required; parts is high-volume implicit labelling. The pipeline accommodates each.

## 3. Annotation Pipeline Architecture

The end-to-end pipeline has eight stages:

```
1. SOURCE         → Source data flows into the annotation queue
2. TRIAGE         → Items routed to the right annotation workstream
3. ASSIGN         → Items assigned to annotators based on skill/availability
4. ANNOTATE       → Annotator labels per the schema
5. REVIEW         → QA lead reviews; multi-annotator reconciliation
6. APPROVE        → Approved labels written to the training-data store
7. VERSION        → Labels tied to a versioned dataset in DVC
8. AUDIT          → Sample audited periodically for quality
```

**Stage 1 — Source.** Source data flows from:
- Field technician photo uploads via mobile app.
- The QC station camera setup at each garage.
- Manager fraud-review queue.
- Automated extraction from service history tables.
- Parts-order completion events.

Each source has a different intake mechanism but all feed into a single ingestion service that timestamps, anonymises, and queues items.

**Stage 2 — Triage.** A triage step routes items based on:
- Type of annotation needed.
- Difficulty (some photos go to specialist annotators).
- Urgency (recent items prioritised over historical backlog).
- Coverage gaps (items from underrepresented categories prioritised).

Triage is partly automated (rule-based on metadata) and partly manual (QA lead reviews edge cases).

**Stage 3 — Assign.** A queue manager assigns items to annotators. Considerations:
- Each annotator has a skill profile (vision/fraud/etc.).
- Workload balance.
- Specific photos in the IAA pool go to multiple annotators.

**Stage 4 — Annotate.** The annotator labels per the schema (Section 6) using the appropriate tool (Section 4).

**Stage 5 — Review.** Three review paths depending on item type:
- **Single-annotator items (most volume):** QA lead spot-checks 1% of work.
- **Multi-annotator items (IAA pool, ~5% of work):** Two annotators independently label; if they agree, the label is accepted; if they disagree, a third (QA lead) adjudicates.
- **Specialist items (edge cases):** Reviewed by domain expert (a senior technician for ambiguous damage cases, a fraud-investigations expert for borderline fraud cases).

**Stage 6 — Approve.** Approved labels are written to the training-data store with full provenance: which annotator(s), which time, which tool version, which schema version, what the disagreement (if any) was.

**Stage 7 — Version.** Labels are committed to a DVC repository that ties them to a dataset version. A model trained on dataset version 4.3.7 can be traced to the exact label set used.

**Stage 8 — Audit.** Quality audits run continuously (Section 8).

## 4. Tools: Label Studio, Roboflow, In-House

The team uses three tools, each chosen for a specific role:

**Label Studio (open source).** Used for:
- Structured-data annotation (fraud transactions, maintenance labels).
- Multi-modal annotation (photos + text fields for damage assessment).
- Quick prototyping of new annotation schemas.

Why Label Studio: open-source license (no per-seat cost), self-hostable in KSA region for data residency, flexible schema definition, decent UX, large user community.

**Roboflow (commercial).** Used for:
- Vision-specific work (bounding boxes, segmentation masks, polygon annotation).
- Vision dataset versioning.
- Quick augmentation pipelines.

Why Roboflow: best-in-class UX for vision annotation, built-in IAA support, dataset health metrics. Cost: ~$500/month at current scale; cost grows with team size and data volume.

**In-house annotation tool for fraud workflows.** Built internally because:
- Fraud annotation requires deep integration with SalisAuto's transaction system (annotators need to see the full transaction context, customer history, etc.).
- Privacy constraints make off-the-shelf tools unsuitable.
- The annotation schema evolves frequently as fraud patterns shift.

The in-house tool is a Next.js + Postgres application that pulls transactions from the production database (read-only), presents them to annotators with full context, and writes labels back to a dedicated label database.

**Data residency.** All three tools run within KSA-region infrastructure. Photos and structured data never leave KSA borders during annotation. This is a PDPL compliance requirement and a customer trust signal.

## 5. Annotator Workforce Model

The workforce is structured in three tiers:

**Tier 1 — Annotator (~12 part-time contractors).**
Saudi-based, vetted, with light vehicle-mechanical knowledge or training. Recruited through partnerships with technical schools in Riyadh and Eastern Province. Work part-time, typically 15-20 hours per week. Paid hourly (rate competitive for the local market, including a quality bonus tied to spot-check pass rate).

Annotators specialise:
- Vision-focused annotators (mostly tire/brake/fluid photos).
- Damage-assessment annotators (multi-angle vehicle damage).
- Fraud annotators (different vetting, deeper financial-ops familiarity).

**Tier 2 — Senior Annotator / QA Lead (2 full-time).**
Reviews Tier 1 work; adjudicates IAA disagreements; maintains the annotation guidelines; runs onboarding for new Tier 1 contractors; reports quality metrics to the Annotation Team Lead.

**Tier 3 — Annotation Team Lead (1 full-time).**
Reports to the Head of AI. Owns the annotation budget, the workforce plan, the tool selection, the guideline evolution, the audit cadence. Represents annotation in cross-functional reviews.

The roadmap (Document 09) calls for Tier 1 expansion to ~25 contractors by end-2027 to handle scale, and a second Tier 3 hire (Annotation Team Lead specifically for vision) to allow focus.

**Why in-house rather than fully outsourced.** Three reasons:
- Data residency (third-party outsourced annotation often involves data crossing borders).
- Quality control (in-house team can be trained, evaluated, retained).
- Domain expertise (automotive annotation benefits from people who have seen cars in person).

Some bulk annotation (e.g., very routine vision tasks) may be outsourced to a trusted vendor in the future under strict data-residency contractual terms, but the core remains in-house.

## 6. Annotation Guidelines and Schema

Each annotation task has a written guideline. The guideline is a living document, versioned, and referenced by every annotator on every job.

**Sample guideline excerpt — Brake Pad Wear:**

```
TASK: Annotate brake pad wear from photos.

WEAR SEVERITY LEVELS:
  - NEW (≥ 9mm): Pad shows no visible wear pattern. Often visually 
    identical across surface.
  - LIGHT (6-9mm): Pad shows some wear but well above replacement.
  - MODERATE (3-6mm): Pad is partly worn. Inspect again at next service.
  - HEAVY (1.5-3mm): Pad is approaching replacement threshold.
  - REPLACEMENT REQUIRED (< 1.5mm): Pad is at or past manufacturer 
    minimum. Replace.

REQUIRED FIELDS:
  - severity (one of: NEW | LIGHT | MODERATE | HEAVY | REPLACEMENT)
  - estimated_mm (numeric, rounded to nearest 0.5mm)
  - confidence (LOW | MEDIUM | HIGH)
  - photo_quality (USABLE | MARGINAL | UNUSABLE)

EDGE CASES:
  - Uneven wear across pad surface: report most-worn region.
  - Photo too blurry: mark as UNUSABLE.
  - Pad covered in dust/grime: mark photo_quality MARGINAL.
  - Composite vs ceramic pads have different colour signatures — 
    use the labelled examples in section 4 for reference.
```

**Schema versioning.** Guidelines and schemas have semver versions. A change to the guideline (adding a category, refining thresholds) bumps the minor version. Labels carry the schema version they were created under, so retraining knows which schema-version-batch each label came from.

**Schema evolution discipline.** New categories cannot be retroactively applied to old labels without explicit relabeling. This prevents subtle dataset drift.

**Bilingual guidelines.** All guidelines exist in Arabic and English. The Arabic versions are not direct translations — they use the technical vocabulary Saudi technicians actually use. A Saudi linguist reviews every new guideline before release.

## 7. Inter-Annotator Agreement and Acceptance Thresholds

Inter-annotator agreement (IAA) measures the consistency between annotators on the same items. Cohen's kappa is the standard metric:

```
              p_o - p_e
   κ  =  ────────────────
              1 - p_e

  p_o = observed agreement rate
  p_e = expected agreement under random labeling
```

Kappa interpretation (standard):
- κ < 0.40: poor agreement (unreliable labels)
- 0.40-0.60: moderate (suspect)
- 0.60-0.75: substantial
- 0.75-0.85: very good
- 0.85+: excellent

**SalisAuto's targets:**

| Annotation Task | IAA Target | Action if Below |
|---|---|---|
| Vision QC severity | κ ≥ 0.80 | Re-train annotators; refine guideline |
| Damage type classification | κ ≥ 0.80 | Same |
| Damage severity | κ ≥ 0.75 | Same (more inherently subjective) |
| Fraud type | κ ≥ 0.85 | Same |
| Predictive maintenance label | κ ≥ 0.90 | Same (mostly objective) |

**IAA measurement process.** ~5% of items are sent to two independent annotators. The two label sets are compared monthly. If overall κ falls below target for a task:
1. The Annotation Team Lead reviews the disagreements.
2. Common disagreements are categorised.
3. The guideline is updated to address common confusion.
4. Annotators are re-briefed.
5. κ is re-measured.

A persistent below-target κ on a task is a sign the task is fundamentally ambiguous; the schema may need to be restructured (e.g., merging two categories that annotators cannot reliably distinguish).

**IAA for protected groups.** IAA is computed not just overall but **per-protected-group axis**. If annotators agree 88% on damage to economy vehicles but only 76% on damage to luxury vehicles, that is a sign of group-conditioned inconsistency — a Pathway 4 bias risk. The remediation is the same: guideline update, re-training, re-measurement.

## 8. Quality Assurance — Spot Checks and Statistical Audits

Two layers of QA:

**Continuous spot checks.** 1% of every annotator's work is reviewed by a QA lead within 7 days of submission. Each annotator carries a rolling 30-day spot-check pass rate. Below 95% triggers a coaching conversation; below 90% triggers re-training or removal.

**Quarterly statistical audit.** Once per quarter, a stratified random sample of 300-500 labels (across recent dataset versions) is re-labelled by a senior annotator + senior technician pair. Their consensus is treated as ground truth; the gap between production labels and ground truth is the **label error rate**. Target: ≤ 3% (i.e., label accuracy ≥ 97%).

If the quarterly audit shows label error rate > 5%, that dataset version is marked "label-quality at risk" in the registry. Models trained on that dataset are flagged for accuracy re-verification. In the worst case, the dataset is rejected and labels are redone.

**Audit findings feed guideline evolution.** Every quarterly audit produces a "common errors" report. The Annotation Team Lead reviews; the guideline is updated; annotators are briefed.

## 9. Training-Data Versioning and Lineage

The training data layer uses DVC (Data Version Control) atop S3. Why DVC: open source, git-native (commit history mirrors code), supports large binary files (photos), works with Python ML pipelines.

Each dataset version carries metadata:

```
dataset_id              (e.g., "vision_qc_brake_pads")
version                 (semver: 4.3.7)
source_query            (where the data came from)
n_samples               (e.g., 50,000)
n_classes               (e.g., 5 severity levels)
class_distribution      (e.g., {NEW: 0.20, LIGHT: 0.30, ...})
schema_version          (e.g., 2.1)
guidelines_version      (e.g., 3.2)
annotator_set           (which annotators contributed)
iaa_summary             (Cohen's kappa overall and per-class)
audit_summary           (most recent quarterly audit results)
anonymisation_version   (privacy policy applied)
created_at              (UTC)
parent_dataset          (the prior version this was incremented from)
diff_summary            (what changed vs parent)
```

A model's `training_dataset_id` field in the model registry (Document 01) points to a specific dataset version. Full lineage from production prediction back to training data back to individual annotators is queryable. This is the level of provenance auditors and regulators expect for high-risk AI.

**Dataset retention.** All dataset versions are retained for the model registry retention period (7 years per PDPL guidance) so that any deployed model can be reconstructed.

## 10. Annotator Productivity and Cost

Operational metrics tracked per annotator and per task:

**Throughput:** items labelled per hour. Varies wildly by task — fluid-level checks run ~80/hour, complex damage assessments ~12/hour.

**Quality:** spot-check pass rate, IAA contribution.

**Cost per labelled item:** payroll cost ÷ items produced. Used for budget forecasting.

**Cost per labelled item by task (current):**

| Task | Items / Hour | Avg Cost / Item |
|---|---|---|
| Tire tread depth | 60 | $0.12 |
| Brake pad wear | 50 | $0.14 |
| Fluid level check | 80 | $0.09 |
| Corrosion assessment | 25 | $0.28 |
| Damage assessment (multi-angle) | 12 | $0.58 |
| Fraud annotation | 15 | $0.47 |
| Predictive maintenance label | 30 | $0.23 |

Annual annotation budget at current scale: ~$120K (roughly 50% payroll, 50% tool licences + infrastructure). At 200-garage scale this is projected at ~$280K. The Annotation Team Lead's job is to keep this scaling sub-linear via guideline refinement, tooling improvement, and selective auto-pre-labelling (where the existing model produces a confident prediction, the annotator's role is to verify rather than create from scratch, saving ~40% time).

## 11. Edge Cases and Difficult-Case Workflow

Some items resist confident labelling. The workflow:

**Auto-flagging.** If an annotator marks confidence as LOW, or marks photo_quality as MARGINAL/UNUSABLE, the item is flagged automatically.

**Specialist review.** Flagged items go to a senior annotator + (optionally) a senior technician or fraud investigator for adjudication.

**Add-to-guideline.** Frequently-flagged patterns become entries in the guideline's "edge cases" section. Over time the guideline grows to cover the long tail.

**Add-to-adversarial-set.** Particularly tricky labelled cases are added to the adversarial set in the model registry (Document 01). These become permanent test cases that any new model version must pass.

This treatment of edge cases is what differentiates a mature annotation pipeline from a "label the easy stuff and ignore the hard stuff" pipeline. The hard cases are where models actually fail in production; treating them as first-class citizens in annotation is the only honest path to high real-world accuracy.

## 12. Practical Use Cases

### Use Case 1 — A new vehicle make enters the fleet
A regional reseller signs up garages that primarily service a Chinese EV brand new to the catalogue. The vision QC model accuracy on this brand's brake pads is 73% — well below the 91% baseline. The Annotation Team Lead spins up a focused labelling sprint: 800 photos of the new brand's brake pads labelled in two weeks, with a senior technician advising on the brand's specific wear patterns. The model is retrained; accuracy on the new brand reaches 89% within a month.

### Use Case 2 — IAA drift on corrosion detection
Q3 audit shows κ on corrosion-extent classification dropped from 0.82 to 0.74 quarter-over-quarter. The Team Lead reviews; finds two new annotators interpret "extensive corrosion" differently from senior annotators. The guideline is updated with three new reference photos; both annotators re-trained; quarter-end κ recovers to 0.83.

### Use Case 3 — Fraud annotator coaching
A fraud annotator's spot-check pass rate falls to 87% over a 30-day window. The QA lead reviews; finds the annotator is systematically conservative (under-labelling true fraud as false-positive). Coaching session walks through the recent fraud-pattern updates; pass rate recovers within 10 days.

### Use Case 4 — Auditor requests data-provenance trail
A SDAIA auditor requests evidence for how the vision QC training data was assembled. The Annotation Team Lead provides: the DVC dataset version, the source-data SQL, the annotation schema version, the guidelines version, the annotator set with anonymised IDs, the IAA report, the quarterly audit results. The auditor accepts the trail as exemplary.

### Use Case 5 — Saudi technical school partnership
The Annotation Team Lead partners with two Saudi technical schools to offer paid internships for advanced students. The students serve as Tier 1 annotators while completing their training; the school benefits from real industry experience; SalisAuto benefits from a pipeline of skilled annotators familiar with the domain. Over a year the partnership produces three full-time-conversion hires onto the AI Operations team.

## 13. Related Topics

- Document 01 (Model Retraining Strategy) — annotation feeds the retraining pipeline.
- Document 04 (AI Bias Detection & Fairness) — Pathway 4 (label bias) is controlled here.
- Document 05 (AI Ethics Committee Charter) — Committee reviews annotation practice as part of governance.
- Theme 9 (HR & Talent Strategy) — annotator workforce planning links to HR.
- Theme 1 (Saudi Regulatory) — PDPL implications for annotator data handling.

## 14. Sources

- Cohen, J. (1960), "A coefficient of agreement for nominal scales" — Educational and Psychological Measurement.
- Landis & Koch (1977), "The Measurement of Observer Agreement for Categorical Data" — Biometrics. (Standard κ interpretation table.)
- Label Studio public documentation.
- Roboflow public documentation.
- DVC public documentation.
- Internal: SalisAuto annotation playbook (annotation-playbook v3.2).

## 15. Audiences

- Annotation Team Lead — primary operational owner.
- Senior Annotators / QA Leads — daily reference.
- Tier 1 annotators — for understanding their role in the broader system.
- ML Engineers — for understanding data provenance.
- Head of AI — for governance and budget oversight.
- HR — for annotator workforce planning.
- AI Ethics Committee — for reviewing label-quality and IAA evidence.
- Regulators (SDAIA) — for data-provenance audits.
