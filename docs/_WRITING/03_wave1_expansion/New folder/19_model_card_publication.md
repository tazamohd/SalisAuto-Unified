# Model Card Publication Discipline at SalisAuto and SLIS-GMS

## Executive Summary

Model cards are the public contract between an AI system and the people who use, regulate, audit, or are affected by it. SalisAuto and SLIS-GMS commit to publishing a model card for every customer-facing AI feature and every internal high-stakes model, and to keeping those cards accurate, versioned, and discoverable. This document specifies the model card template we use, the publication workflow, the tiering between internal and public cards, the role of model cards in PDPL compliance and in our external transparency posture, and the operational discipline that keeps cards from becoming stale or aspirational. Model cards are owned by AI PMs and audited quarterly.

## Table of Contents

1. Why Model Cards Exist and Who Reads Them
2. The Model Card Template
3. The Publication Workflow
4. Internal vs Public Cards
5. Versioning, Currency and Audit
6. The Public Transparency Posture
7. Practical Use Cases
8. Related Topics
9. Sources
10. Audiences

---

## 1. Why Model Cards Exist and Who Reads Them

The model card concept (Mitchell et al., 2019) emerged from a recognition that ML models were shipping without documentation of intended use, training data, evaluation results, or known limitations — making them impossible to use responsibly. Six years and a regulatory shift later, model cards are becoming expected practice for any AI deployment with material consequence; in some jurisdictions and customer contexts they are de facto required.

SalisAuto and SLIS-GMS read model cards for a concrete reason: we have AI features that affect customers' insurance claims, parts pricing, service recommendations, and credit underwriting. A customer, a regulator, a B2B partner, or a journalist who wants to know what is going on inside one of those features deserves a document that answers the question honestly. The audiences are layered:

| Audience | What they want to know |
|---|---|
| Customer | What does it do to my data, my claim, my price? |
| Regulator (SDAIA, ZATCA, SAMA) | Is it compliant, what is the risk profile, who is accountable? |
| Partner / Insurer / OEM | How accurate, how often retrained, what are limits? |
| Journalist / Researcher | Is it transparent, is it fair, is it honest? |
| Internal: AI PM, eng, security, audit | Operating spec, eval status, known issues, ownership |

The internal audience is the largest in pure read volume; the external audience is smaller but disproportionately consequential.

## 2. The Model Card Template

We use a single template across all cards, adapted from the Mitchell et al. baseline with additions for PDPL, agentic AI, and Arabic/Saudi context. The template is enforced — a model card that does not have every section answered (even with "N/A — reason") fails publication review.

### 2.1 Section Inventory

| # | Section | Purpose |
|---|---|---|
| 1 | Model basics | Name, version, owner, date |
| 2 | Intended use | What it is for; what it is not for |
| 3 | Out-of-scope use | Explicit non-uses |
| 4 | Inputs and outputs | Schema, formats, units |
| 5 | Architecture | High-level, vendor / self-hosted, base model |
| 6 | Training data summary | Pointer to dataset card |
| 7 | Evaluation summary | Headline metrics, eval harness pointer |
| 8 | Fairness analysis | Subgroup performance, known disparities |
| 9 | Limitations | What it gets wrong, where it fails |
| 10 | Ethical considerations | Potential harms, mitigations |
| 11 | Privacy and PDPL posture | Data flows, retention, lawful basis |
| 12 | Security posture | Threat model, red-team summary |
| 13 | Monitoring | What we watch in production |
| 14 | Governance and ownership | AI PM, eng owner, exec sponsor |
| 15 | Change history | Version log |
| 16 | Contact | How to report issues |

### 2.2 Section Detail: Intended Use

The intended use section is written by the AI PM in plain language and signed off by the responsible exec. It includes the population the model is meant to serve, the contexts of use, and the decision authority granted to the model. The asymmetry rule (file 11) is operationalised here: if the cost of a wrong "yes" is meaningfully different from the cost of a wrong "no," the intended use section says so.

### 2.3 Section Detail: Out-of-Scope Use

This section is written deliberately defensively. It enumerates the uses the system is not designed for and that we would discourage. A typical entry: "This damage triage model is not intended for use in disputed claims; in disputed claims the model output is one of several inputs and is never the final decision."

### 2.4 Section Detail: Fairness Analysis

Where the model serves a Saudi customer population, we report performance disaggregated by:

- Dialect (Najdi / Hijazi / Eastern / Southern / Northern)
- Language of interaction (Arabic / English / mixed)
- Saudization-relevant employer-category cohorts (where the model is HR-relevant)
- Accessibility-mode users (screen-reader, voice-only, SSL)
- Geography (urban / rural / cross-border)

Disparities above defined thresholds trigger a remediation plan in the card itself.

### 2.5 Section Detail: PDPL Posture

This section is co-authored with the DPO. It states the lawful basis, the data categories processed, retention, cross-border transfers, subject-rights handling, and the DPIA reference number.

## 3. The Publication Workflow

```
┌─────────────────────────────────────────────────────────┐
│ AI PM drafts model card (per template, in card repo)   │
│   ↓                                                     │
│ Engineering review (architecture, eval, monitoring)    │
│   ↓                                                     │
│ DPO review (PDPL posture)                              │
│   ↓                                                     │
│ Security review (threat model, red-team summary)       │
│   ↓                                                     │
│ Brand / Comms review (language, public-facing only)    │
│   ↓                                                     │
│ Exec sponsor sign-off                                  │
│   ↓                                                     │
│ Publication: internal index always; public site if    │
│   tier is public                                       │
└─────────────────────────────────────────────────────────┘
```

The publication tooling is a static-site generator over a Markdown card repo, with a CI pipeline that enforces template completeness, link checks, and version bump. Publication happens within 24 hours of all signoffs.

## 4. Internal vs Public Cards

Not every card is public. We tier deliberately.

| Tier | Audience | Examples |
|---|---|---|
| Public | All customers and the open web | Customer chatbot, AI-suggested pricing on listings, damage triage outputs visible to customer |
| B2B partner | Named partners under NDA | Insurer-facing damage cost prediction, OEM-facing demand model |
| Internal | Employees, auditors, regulators | Internal staff assistant, fraud signals, internal coding assistant |
| Restricted | Named individuals | Security-sensitive models, trade-secret-sensitive models |

The same template is used at every tier; the difference is the publication surface and the level of detail in sections like "architecture" (which may be redacted on public cards to protect trade secrets) and "security posture" (which is summarised on public cards to avoid disclosing attack surface).

The default is public. A decision to keep a card non-public requires a documented reason and an exec sign-off.

## 5. Versioning, Currency and Audit

A model card represents a system at a point in time. The system changes. The card must reflect those changes.

### 5.1 Version Triggers

A new card version is required on any of:

- Base-model change (e.g., upgrading from one foundation model to another)
- Training-data change (new data, removed data, re-labelled data)
- Material prompt or system-prompt change
- Threshold or routing change that affects user-visible behaviour
- Eval suite material change
- New failure mode discovered
- Annual review (mandatory even if nothing else changed)

### 5.2 The Currency Audit

Every quarter, the AI Governance committee audits a random sample of 10% of in-production model cards against the live system. Any divergence between card and reality is an audit finding. The compliance metric we report to the board is "percentage of in-production AI features with current model cards" — and we hold it above 95%.

### 5.3 Deprecation

When a model is retired, the card moves to a "retired" archive, with a notice on the prior URL pointing to the successor (if any) and a brief explanation of why the model was retired. URLs do not 404. Retired cards are kept indefinitely for audit.

## 6. The Public Transparency Posture

Publishing model cards externally is a choice and a commitment. The choice is to default to public; the commitment is to be honest in the public cards.

### 6.1 The Honesty Test

The internal test we apply to every public card: would we be comfortable if a journalist quoted any sentence in this card verbatim, without context, on the front page? If not, rewrite. We prefer plain admissions of limitation to weasel words about "ongoing improvement."

### 6.2 The Public Card Index

salisauto.com/ai/transparency hosts the public card index. The index is organised by user-facing feature, not by model architecture (customers care about what the feature does, not what model is underneath). Each card has a permalink with version in the URL.

### 6.3 Feedback Loop

Every public card has a contact link. Feedback received via that link is routed to the AI PM and to the AI Governance committee, with response SLAs. Where feedback is substantive — a credible critique of an eval, a missed failure mode — it is acknowledged in the card's change history.

### 6.4 Comparison to Peers

Public model card practice in the KSA market is uneven. By committing to public cards across customer-facing features, we move ahead of the comparable practice in the region. This is intentional positioning: transparency is a B2B and B2G differentiator and a regulatory accelerant.

## 7. Practical Use Cases

**Use Case 1: An Insurer Partner Onboarding**

A new insurer is evaluating SLIS-GMS's damage triage capability for embedded use. Their procurement and compliance teams ask for documentation. We hand them the model card pack for the damage triage features and the auto-check pipelines. The procurement cycle that used to require a six-week RFI exchange completes in two weeks because the questions are pre-answered.

**Use Case 2: A Customer Complaint About a Pricing Recommendation**

A customer disputes the AI-suggested price for their listed vehicle. The model card for the pricing model is linked from the listing UI. The customer reads it, understands the inputs, sees the known limitations (e.g., "limited training data for low-volume rare trims"), and either accepts the explanation or files a structured appeal. The complaint resolution time drops; the satisfaction with the resolution rises even when the price does not change.

**Use Case 3: A SDAIA Inquiry**

SDAIA opens a routine inquiry on our use of AI in customer interactions. We provide them with the public model card index and the internal cards for restricted-tier systems under NDA. The inquiry concludes in weeks rather than months because the documentary basis is already in place.

## 8. Related Topics

- File 11: AI product management discipline (the AI PM owns the card)
- File 20: Dataset card discipline (training data documented separately)
- File 18: AI for compliance auto-checks (audits cards)
- File 03: AI red team program (security posture sections)
- File 06: Model monitoring observability (monitoring sections)

## 9. Sources

- Mitchell, M. et al., "Model Cards for Model Reporting," FAT*, 2019
- Google Model Card Toolkit
- Hugging Face Model Card guidelines
- NIST AI Risk Management Framework
- SDAIA AI Ethics Principles
- Internal AI Governance charter v3.1

## 10. Audiences

- **Primary**: AI PMs, AI Governance committee, DPO, exec sponsors
- **Secondary**: Engineering, Security, Brand / Comms
- **Tertiary**: External: customers, regulators, partners, journalists, researchers
