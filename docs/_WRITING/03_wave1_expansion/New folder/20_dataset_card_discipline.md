# Dataset Card Discipline at SalisAuto and SLIS-GMS

## Executive Summary

Models inherit the properties of their training data — the biases, the gaps, the consent posture, the legal status. A model card (file 19) without a dataset card is a half-document; a model trained on undocumented data is an audit finding waiting to happen. SalisAuto and SLIS-GMS commit to maintaining a dataset card for every dataset used to train, fine-tune, evaluate, or steer an AI system in production. This document specifies the dataset card template, the collection-to-publication workflow, the consent and licensing posture we require, the data-lineage and versioning practice, and the operational discipline that keeps cards honest. Dataset cards are owned by Data Engineering with co-ownership from the AI PM responsible for the model that uses the data.

## Table of Contents

1. Why Dataset Cards Exist
2. The Dataset Card Template
3. Collection, Consent and Licensing
4. Lineage, Versioning and Reproducibility
5. Subgroup Coverage and Bias Documentation
6. Synthetic and Augmented Data
7. Practical Use Cases
8. Related Topics
9. Sources
10. Audiences

---

## 1. Why Dataset Cards Exist

The case for dataset cards (Gebru et al., 2018, "Datasheets for Datasets") is essentially the same as the case for model cards (file 19), pushed one layer down the stack. A model card tells you what a model does; a dataset card tells you what made the model what it is. Without both, the most important questions about an AI system have no answer:

- Where did this data come from?
- Under what consent, what licence, what lawful basis?
- Who is in it, and who is missing?
- How was it labelled, by whom, with what guidance?
- Has it been audited for sensitive attributes, copyright contamination, PII leakage?
- Can we reproduce a training run from it?

For SalisAuto and SLIS-GMS specifically, the questions cluster around PDPL (lawful basis on every personal-data point), regional fairness (Saudi-dialect and accessibility-mode coverage), commercial-licence cleanliness (when we train on third-party content), and reproducibility (when we need to retrain or to defend a model's output).

## 2. The Dataset Card Template

Like the model card template (file 19), the dataset card template is a fixed schema enforced by tooling. Sections are mandatory; "N/A — reason" is acceptable but blank is not.

### 2.1 Section Inventory

| # | Section | Purpose |
|---|---|---|
| 1 | Dataset basics | Name, version, owner, date, size |
| 2 | Purpose | What the dataset is for |
| 3 | Sources | Where the data came from, by row |
| 4 | Collection method | How it was gathered |
| 5 | Lawful basis & consent | Per source, per record category |
| 6 | Licensing | Source licences and our use rights |
| 7 | Pre-processing | Cleaning, deduplication, normalisation |
| 8 | Labelling | Who labelled, how, inter-annotator agreement |
| 9 | Schema | Fields, types, units |
| 10 | Coverage analysis | Subgroup representation, gaps |
| 11 | Sensitive content | PII / PHI / financial / sensitive-attribute audit |
| 12 | Known issues | Errors, biases, gaps, recommended caveats |
| 13 | Distribution rights | Internal-only / partner-shareable / public |
| 14 | Lineage | Provenance graph and replay manifest |
| 15 | Versioning | History and diffs |
| 16 | Contact | How to report issues |

### 2.2 Section Detail: Sources

The sources section enumerates every distinct source that contributed rows. For each source: a row-count range, the legal mechanism (consent / contract / licence / public-domain / synthetic), a contact for clarification, and a flag for any restrictions on downstream use.

### 2.3 Section Detail: Lawful Basis & Consent

This section is co-authored with the DPO. It states the lawful basis for processing personal data in the dataset, broken down by record category. Where consent was the basis, it states the consent text shown to the data subject and the date range it was collected. Where the basis is "legitimate interest" or "contract," it points to the assessment that supports that basis.

The asymmetry rule applies: the dataset card should make it harder to misuse the data than to use it correctly. If a portion of the dataset cannot be used to train a public-facing model under PDPL, the card says so, in bold, near the top.

### 2.4 Section Detail: Coverage Analysis

For datasets that are used to train models serving Saudi customers, the coverage analysis breaks the dataset down across at least:

- Dialect distribution (Najdi / Hijazi / Eastern / Southern / Northern + dialect-not-detected)
- Language distribution (Arabic / English / mixed / other)
- Age distribution (where age is collected)
- Gender distribution (where collected)
- Geography distribution
- Accessibility-mode distribution where the dataset relates to accessibility features
- Customer-tier distribution

Gaps are flagged with a recommendation: either correct in subsequent collection, augment synthetically with documented method, or restrict the model's intended use.

### 2.5 Section Detail: Labelling

The labelling section names the annotator pool, the annotation guidelines version, the inter-annotator agreement metric (Cohen's kappa / Krippendorff's alpha), and the QA sampling regime. Where labels are LLM-generated, this section states which model, which prompt version, and what human-in-the-loop sampling was applied.

## 3. Collection, Consent and Licensing

### 3.1 Customer-Generated Data

Most of our highest-value training data is generated by our customers' interactions with our products: support chats, damage photos, service histories, parts queries. The default consent posture is that customers consent at sign-up to the use of their interaction data for product improvement; this consent is granular (they can opt out of training-data use specifically) and revocable.

When consent is revoked, the relevant rows are removed from all future dataset versions; we do not retroactively re-train every model on consent change, but we document the consent revocation rate per dataset and review whenever it crosses a threshold.

### 3.2 Third-Party Licensed Data

For datasets we license (e.g., the KAUST Saudi Speech corpus, OEM parts catalogues, industry incident datasets) the dataset card records the licence terms, the renewal date, the scope of permitted use, and any attribution we owe.

### 3.3 Scraped or Public Data

We do not train on scraped data without explicit legal review. Where we use publicly-available datasets (e.g., Common Crawl derivatives for general Arabic LLM pre-training), the card records the legal review reference and the scope of use.

### 3.4 Synthetic Data

Synthetic data (file 12) gets its own treatment in §6 of this document and in the card schema.

## 4. Lineage, Versioning and Reproducibility

```
Source datasets (with dataset cards)
   ↓
Pre-processing pipeline (versioned, in code)
   ↓
Working dataset (with dataset card, references sources)
   ↓
Splits: train / dev / test (cards reference parent)
   ↓
Trained model (model card references training dataset card)
```

### 4.1 Storage

Datasets are stored in a versioned data lake with content-addressed storage. A dataset version is identified by a content hash that survives any incidental renaming or re-pathing. The dataset card embeds this hash in the version section.

### 4.2 Reproducibility

For a "reproducible" dataset version, the card includes a manifest sufficient to reconstruct the dataset bit-for-bit from sources: source identifiers, content hashes, pipeline version, parameters, random seeds. Not every dataset is reproducible — some sources are streaming, some have been deleted under data-subject rights. Where reproducibility is impossible, the card states it explicitly.

### 4.3 Diff

Between two versions of a dataset, the card describes the diff: rows added, rows removed (and why), labels changed, schema changes, pre-processing changes. The diff is human-readable, not just a hash change.

## 5. Subgroup Coverage and Bias Documentation

The coverage analysis is the section that does the most work in practice. It is structured as a table per relevant dimension, with the empirical distribution and, where available, a benchmark for what the distribution "should" look like.

| Dialect | Records | Share | KSA pop benchmark | Gap |
|---|---|---|---|---|
| Najdi | 412,300 | 38% | 30% | +8 |
| Hijazi | 264,100 | 24% | 25% | -1 |
| Eastern | 184,200 | 17% | 15% | +2 |
| Southern | 75,600 | 7% | 12% | -5 |
| Northern | 41,200 | 4% | 8% | -4 |
| Not detected | 109,800 | 10% | — | — |

A gap row triggers a documented response in the card: either a plan to close the gap with future collection, an augmentation strategy, or an explicit intended-use restriction.

### 5.1 Sensitive Attribute Audit

Where the dataset contains sensitive attributes (or attributes that can be inferred), the card documents:

- What sensitive attributes are present (or inferrable)
- Whether we use them as features (typically no)
- Whether we test for disparate outcomes across them (typically yes)
- The results of the disparate-outcomes test

### 5.2 Copyright and PII Contamination

For text datasets, a periodic scan for verbatim copyright-protected text and verbatim PII is run. Findings (e.g., "the dataset contains 240 records that overlap with copyrighted Aramco technical literature") are documented; mitigations are documented; the resulting clean version becomes the next dataset version.

## 6. Synthetic and Augmented Data

Synthetic data (file 12 in this theme) is documented with an enhanced section set, because the provenance question is subtler.

### 6.1 What the Synthetic-Data Card Must Disclose

- Generator: which model and version produced the synthetic data
- Seed data: what real data steered the generation (with its own dataset card reference)
- Generation parameters: temperature, prompt template, sampling decisions
- Validation: how the synthetic data was validated against quality criteria
- Contamination check: how we ensure the synthetic data does not leak the seed
- Intended use restrictions: where the synthetic data may and may not be used

### 6.2 Mixing Real and Synthetic

When a dataset combines real and synthetic rows, the share is documented and the rows are flagged with an `is_synthetic` field. Models trained on mixed data have the synthetic share recorded in their model card; downstream evaluation has the option to filter.

## 7. Practical Use Cases

**Use Case 1: A Subject Access Request**

A customer files a PDPL subject access request: what training data of mine has been used by SalisAuto's AI? The data engineering team queries the dataset lineage graph using the customer ID; the response includes every dataset version in which the customer's data was a row, with the dates and the consent basis. This is achievable because the cards exist and lineage is enforced.

**Use Case 2: A Disparate-Outcomes Finding**

The damage triage model is reported by a partner insurer to perform less well for a subset of vehicles. The AI PM consults the dataset card and discovers an under-representation of that subset by ~7 percentage points. The remediation is documented: targeted data collection over six weeks, then retrain, then re-eval. The card is updated through the work; the model card cross-references.

**Use Case 3: A Vendor Audit**

A B2B customer auditor asks how we train our staff assistant and what data is involved. We provide the dataset cards (under NDA where appropriate). The audit concludes that consent, lawful basis, retention, and bias documentation are all in good order, and the customer's procurement clears.

## 8. Related Topics

- File 11: AI product management discipline (AI PM co-owns cards)
- File 12: Synthetic data generation (special case of dataset card)
- File 18: AI for compliance auto-checks (audits dataset cards)
- File 19: Model card publication (model cards point to dataset cards)
- File 05: Evaluation harness (eval sets are datasets, get cards)
- File 09: Arabic LLM benchmarking (benchmark sets get cards)

## 9. Sources

- Gebru, T. et al., "Datasheets for Datasets," 2018
- Bender & Friedman, "Data Statements for NLP," 2018
- HuggingFace Dataset Cards documentation
- PDPL implementing regulations, particularly subject-rights articles
- NIST AI RMF, Manage and Govern functions
- Internal AI Governance charter v3.1; Data Lineage spec v2.4

## 10. Audiences

- **Primary**: Data Engineering, AI PMs, DPO
- **Secondary**: AI Governance committee, Internal Audit, Legal
- **Tertiary**: External partners under NDA, regulators, customer-facing teams answering data questions
