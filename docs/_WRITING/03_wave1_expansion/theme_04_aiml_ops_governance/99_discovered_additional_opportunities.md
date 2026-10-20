# Discovered Additional Opportunities — Theme 4 (AI/ML Operations & Governance)

## Executive Summary

While writing the ten preceding documents in Theme 4, a series of adjacent, downstream, or orthogonal topics surfaced that warrant their own future treatment. Some are operational gaps not yet covered by current documentation. Some are emerging capabilities or risks identified by reflecting on the existing portfolio. Some are cross-theme dependencies where AI Ops touches another discipline that deserves explicit framing. This document catalogues 22 such opportunities, organised into five clusters: deeper AI engineering topics, AI security and adversarial topics, regulatory and compliance extensions, AI-business intersection topics, and AI talent and culture topics. Each opportunity is sized briefly with a one-paragraph framing, a suggested audience, an estimated document length, and an indication of whether it is high, medium, or lower priority for the next round of expansion writing. The list is intended to feed the next planning cycle for theme expansions and to prevent the AI Ops practice from drifting into either narrow technical depth or shallow governance abstraction; the discoveries here keep the practice grounded across multiple dimensions.

## Table of Contents

1. Cluster A — Deeper AI Engineering
2. Cluster B — AI Security and Adversarial Topics
3. Cluster C — Regulatory and Compliance Extensions
4. Cluster D — AI-Business Intersection
5. Cluster E — AI Talent and Culture
6. Priority Ranking
7. Suggested Next Steps

---

## 1. Cluster A — Deeper AI Engineering

### A1. Embeddings Strategy and Vector Search Architecture
**Framing.** SalisAuto's parts recommendation (96% accuracy across 10M+ parts), semantic chatbot cache (Document 03), and damage-assessment similar-case retrieval all depend on embeddings and vector search. The choice of embedding model (OpenAI text-embedding-3-large vs Cohere multilingual vs in-house fine-tuned vs Falcon-Embeddings), the choice of vector store (Pinecone, Weaviate, pgvector, or self-hosted Faiss), the indexing strategy (HNSW vs IVF), the dimensionality reduction approach, and the multilingual handling all warrant a dedicated treatment.
**Audience.** ML Engineers, Data Engineers, CTO.
**Length.** ~4,500 words.
**Priority.** High.

### A2. Retrieval-Augmented Generation (RAG) for the Staff Assistant
**Framing.** The Staff Assistant could be substantially improved with RAG over SalisAuto's internal knowledge base (repair procedures, technical bulletins, prior service histories). Architecture decisions: chunking strategy, retrieval ranking, freshness handling, citation surfacing, hybrid keyword+vector search.
**Audience.** ML Engineers, Product, Customer Success.
**Length.** ~4,500 words.
**Priority.** High.

### A3. Fine-Tuning Strategy for Domain-Specific LLMs
**Framing.** Document 09 references Falcon as a Saudi-aligned base model. A dedicated treatment of fine-tuning approach: LoRA vs full fine-tune, instruction-tuning vs continued pretraining, evaluation suite construction, regulatory documentation of fine-tuned model provenance, cost and infrastructure for fine-tuning.
**Audience.** ML Engineers, AI/ML Specialists, Head of AI.
**Length.** ~5,000 words.
**Priority.** Medium-High.

### A4. Time-Series Forecasting Architecture
**Framing.** The Neural Network Prediction feature (revenue, demand, churn) deserves its own technical treatment beyond what fits in the model retraining strategy. Specific topics: classical statistical baselines (ARIMA, ETS), modern deep methods (TCN, N-BEATS, Temporal Fusion Transformer), ensembling, uncertainty quantification, handling of regime change.
**Audience.** ML Engineers, Data Scientists, Finance.
**Length.** ~5,500 words.
**Priority.** Medium.

### A5. The QUBO Encoding for Quantum-Inspired Optimisation
**Framing.** The Quantum Optimisation feature (35% route efficiency, 42% scheduling utilisation) is described at a high level in the master documents but the actual QUBO formulation, the choice of solver (D-Wave vs simulated annealing vs Quantum-Approximate Optimisation Algorithms), the production decision logic, and the validation against classical optimisers all warrant deeper documentation.
**Audience.** ML Engineers, Operations Research specialists, Product.
**Length.** ~4,500 words.
**Priority.** Medium.

## 2. Cluster B — AI Security and Adversarial Topics

### B1. Adversarial Robustness Testing for Vision Models
**Framing.** The Vision QC and Damage Assessment models could be vulnerable to adversarial inputs — photos with subtle perturbations that change classification, or photos staged to mislead the model. A treatment covering adversarial example generation (FGSM, PGD), robustness evaluation, certified robustness approaches, and red-team protocols.
**Audience.** ML Engineers, Security Engineers, AI Ethics Reviewer.
**Length.** ~4,000 words.
**Priority.** Medium.

### B2. Model Stealing and IP Protection
**Framing.** SalisAuto's custom ML models (fraud, vision QC, parts recommender, etc.) are commercial IP. They can be approximately extracted via query attacks. Defences: rate limiting, watermarking, output perturbation, contractual protections. Also the inverse: how SalisAuto avoids potential IP issues from training on third-party data.
**Audience.** Security Engineers, CLO, Head of AI.
**Length.** ~4,000 words.
**Priority.** Medium.

### B3. Membership Inference and Training Data Leakage
**Framing.** Even with "no PII in training," membership inference attacks can reveal whether a particular sample was in the training set, which has privacy implications. Mitigations: differential privacy, output limitation, audit. PDPL implications.
**Audience.** Security Engineers, Data Protection Officer, ML Engineers.
**Length.** ~3,500 words.
**Priority.** Medium-Low.

### B4. AI Red-Team Program
**Framing.** A formal program for adversarially testing the AI surface. Internal red team + external bug bounty. Scope, methodology, disclosure, remediation tracking. Builds on the prompt-injection defence layer in Document 02.
**Audience.** Security Engineers, AI/ML Specialists, CISO.
**Length.** ~4,000 words.
**Priority.** High.

## 3. Cluster C — Regulatory and Compliance Extensions

### C1. AI in the EU AI Act Context
**Framing.** As SalisAuto considers any EU exposure (cross-border data of European tourists, future expansion), the EU AI Act becomes relevant. Mapping SalisAuto's high-risk features to EU AI Act categories; conformity assessment readiness; obligations for general-purpose AI systems.
**Audience.** CLO, Head of AI, Executive Strategy.
**Length.** ~4,500 words.
**Priority.** Medium (rises if EU expansion considered).

### C2. AI Insurance and Liability Allocation
**Framing.** When an AI decision causes harm — a missed fraud, an inflated service recommendation, an incorrect damage assessment — who is liable? Insurance market emerging for AI-specific liability; contractual allocation between SalisAuto, customer, and end-customer; precedent law.
**Audience.** CLO, CFO, Customer Success.
**Length.** ~4,000 words.
**Priority.** Medium.

### C3. AI Auditability Standards (ISO/IEC 42001)
**Framing.** ISO/IEC 42001 is the emerging AI management system standard. Path to certification, gap analysis against current practice, certification value for enterprise sales.
**Audience.** Head of AI, CISO, Audit/Compliance.
**Length.** ~4,500 words.
**Priority.** Medium.

### C4. Cross-Border AI Service Agreements
**Framing.** Contractual structures with international model providers (OpenAI, Anthropic, Mistral) covering data residency, audit rights, liability, termination, change control. Sample clause library.
**Audience.** CLO, Procurement, CTO.
**Length.** ~3,500 words.
**Priority.** Medium.

## 4. Cluster D — AI-Business Intersection

### D1. AI Pricing Strategy
**Framing.** How SalisAuto monetises AI features. Bundled vs unbundled, premium tier for AI-heavy features, usage-based pricing, free-tier strategy. Competitive benchmarking; price elasticity testing.
**Audience.** CFO, Head of Product, Sales.
**Length.** ~4,000 words.
**Priority.** High.

### D2. AI Capability Communication to Customers
**Framing.** How to explain AI features to non-technical garage owners. Marketing positioning, training material, in-product messaging, honest claims (avoiding "AI-washing"). Builds on the transparency disclosures.
**Audience.** Marketing, Customer Success, Product.
**Length.** ~3,500 words.
**Priority.** Medium-High.

### D3. AI Feature Sunset Strategy
**Framing.** What happens when an AI feature underperforms or becomes obsolete. Communication to customers, data preservation, graceful retirement, migration paths. Mirrors the deprecation policy in engineering but with AI-specific considerations.
**Audience.** Product, Customer Success, Head of AI.
**Length.** ~3,000 words.
**Priority.** Low.

### D4. AI-Driven Sales Enablement
**Framing.** Selling AI capability to enterprise customers (fleet operators, dealer groups, insurance partners). Diligence pack contents, demo flows, customer success metrics, expansion-revenue moments tied to AI feature adoption.
**Audience.** Sales, Customer Success, Product Marketing.
**Length.** ~4,000 words.
**Priority.** Medium-High.

### D5. Customer-Specific Model Customisation
**Framing.** Enterprise customers may request fine-tuned models on their specific data. Operational model: how to offer this without losing model-quality control, contract structure, data isolation, training cost recovery.
**Audience.** Product, Sales, Head of AI, CLO.
**Length.** ~4,500 words.
**Priority.** Medium.

## 5. Cluster E — AI Talent and Culture

### E1. AI Engineering Career Ladder
**Framing.** Levels for ML Engineers, AI/ML Specialists, Annotation Leads, AI Ethics Reviewers. Skill expectations per level, promotion criteria, compensation philosophy.
**Audience.** HR, Head of AI, Engineering Leadership.
**Length.** ~3,500 words.
**Priority.** Medium.

### E2. AI Engineering Hiring Playbook
**Framing.** Sourcing, screening, interviewing, evaluating, and onboarding AI engineers in the KSA market. Specific to a talent-constrained environment; technical-school partnerships; remote vs in-person; competing against international employers.
**Audience.** HR, Head of AI, Engineering Leadership.
**Length.** ~4,000 words.
**Priority.** Medium-High.

### E3. Cross-Functional AI Literacy Program
**Framing.** Training non-engineers (sales, customer success, finance, executives) on what AI can and can't do, how to talk about it accurately, how to spot failure modes. Curriculum, cadence, certification.
**Audience.** HR, Head of AI, all functional leaders.
**Length.** ~3,500 words.
**Priority.** Medium.

### E4. AI Engineering Productivity Tooling
**Framing.** Internal tools for AI engineers: experiment tracking, GPU job scheduling, prompt playgrounds, eval suites. Build-vs-buy and integration into the broader engineering workflow.
**Audience.** ML Engineers, Engineering Productivity.
**Length.** ~3,500 words.
**Priority.** Low-Medium.

### E5. AI Engineering on Ramp for New Hires
**Framing.** First-30-day playbook for a new ML engineer or AI/ML specialist. Codebase tour, runbook familiarisation, shadow rotations, first-deploy milestones.
**Audience.** HR, Head of AI, new hires.
**Length.** ~3,000 words.
**Priority.** Medium.

## 6. Priority Ranking

Aggregating across clusters, the recommended order for the next expansion-writing cycle:

**Tier 1 (write next):**
- A1 — Embeddings Strategy and Vector Search Architecture
- A2 — Retrieval-Augmented Generation for Staff Assistant
- B4 — AI Red-Team Program
- D1 — AI Pricing Strategy

**Tier 2 (write after Tier 1):**
- A3 — Fine-Tuning Strategy
- D2 — AI Capability Communication to Customers
- D4 — AI-Driven Sales Enablement
- E2 — AI Engineering Hiring Playbook

**Tier 3 (write opportunistically):**
- A4, A5, B1, B2, C2, C3, C4, D5, E1, E3, E5

**Tier 4 (defer unless trigger):**
- B3 (rises if a membership-inference vulnerability is reported)
- C1 (rises if EU expansion accelerates)
- D3 (low until a sunset event is imminent)
- E4 (low until productivity becomes a bottleneck)

## 7. Suggested Next Steps

1. **Review with Head of AI.** Confirm the priority ranking against the current pain points and strategic priorities. Some Tier 2 items may rise to Tier 1 based on input.
2. **Cross-theme dedup.** Some items (e.g., AI Pricing Strategy, AI Hiring Playbook) overlap with Themes 5 (Customer Lifecycle), 9 (HR & Talent), and 17 (Founder & Executive). Confirm primary home and cross-link.
3. **Author assignment.** Each Tier 1 document needs a primary author (ideally the operational owner) and a reviewer.
4. **Slot into the expansion roadmap.** The Tier 1 documents are candidates for the next expansion-writing batch.
5. **Calendar quarterly refresh.** Re-review this discovered-opportunities list quarterly; new items will emerge as the AI portfolio evolves.

The list above represents 22 additional documents totalling approximately 88,000 words of potential expansion content. Not all need to be written; the prioritisation is what makes the list useful. The discipline of capturing them now — rather than rediscovering them later — is what keeps the documentation effort coherent across many writing cycles.
