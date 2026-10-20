# Federated Learning for Parts-Demand Forecasting

## Executive Summary

SLIS-GMS sells parts and forecasting capability to a heterogeneous customer base — independent garages, dealer networks, fleet operators — whose local demand data is the most valuable training signal in the industry and the most jealously guarded. Customer garages will not, and in many cases legally cannot, send their sales and inventory history to a central SLIS data lake. Federated learning is the architecture that allows SLIS to train a shared parts-demand forecasting model across hundreds of garages without centralising the underlying data. This document specifies the federated programme: the algorithm choice, the deployment architecture, the security and privacy guarantees, the practical realities of cross-garage heterogeneity, the commercial model that incentivises participation, and the governance that prevents federated training from quietly leaking customer data through model gradients.

## Table of Contents

1. Why Federated, Why Now
2. The Federated Algorithm Selection
3. Deployment Architecture
4. Heterogeneity, Non-IID, and Garage Reality
5. Privacy, Security, and Threat Model
6. Commercial Model and Incentives
7. Governance and Audit
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why Federated, Why Now

The classical SLIS-GMS data position is the dealer-management system: the platform sees every transaction across the SalisAuto-operated dealer footprint. That footprint produces ~12 million transaction lines per quarter, which is enough to train a competent forecasting model for the SalisAuto network itself but not enough to generalise across the independent-garage market that GMS targets commercially.

The independent garages have data that SLIS does not: they sell to a different customer mix, they stock different parts, they respond to different seasonal signals, and they operate in regions where SalisAuto has no presence. Aggregating their data centrally is the obvious move and the impossible move.

It is impossible because PDPL and competitive-confidentiality constraints prevent the data from leaving the garage. A garage owner cannot legally share customer-vehicle data without consent that the customer has no reason to give; a garage owner will not commercially share their own pricing and stock history because that history is competitive intelligence.

It is possible because federated learning lets SLIS train a model whose weights are aggregated from updates computed locally at each garage, with the underlying data never leaving the garage's premises. The aggregated model is the SLIS-GMS competitive moat. The garage gets a forecaster they could not have built alone; SLIS gets a forecaster trained on data they could not have collected centrally; the garage's data stays where it is.

## 2. The Federated Algorithm Selection

The federated-learning literature offers a dozen algorithms; the SLIS production stack uses two, each for a different purpose.

### 2.1 FedAvg for the Baseline Forecaster

FedAvg (McMahan et al. 2017) is the simplest and most robust federated algorithm. Each garage trains the global model locally for E epochs on its data; the local weight delta is uploaded; the server averages weighted by participation; the new global model is broadcast.

| Property | FedAvg behaviour |
|---|---|
| Communication rounds | 80–120 per training campaign |
| Local compute per round | 5–15 minutes per garage |
| Per-garage data minimum | 1,000 transactions/quarter |
| Convergence on non-IID | acceptable with proximal regularisation |
| Failure recovery | drops late garages from round, no model damage |

FedAvg is used for the baseline LSTM-based demand forecaster that all participating garages receive.

### 2.2 FedProx for Heterogeneity

When the garages are very heterogeneous (a small Riyadh body shop vs a large Eastern Province fleet servicer), FedAvg can diverge or converge to a model that serves nobody. FedProx (Li et al. 2020) adds a proximal term to the local loss that constrains how far the local model can move from the global model in any given round; this stabilises training across heterogeneous participants.

FedProx is the production algorithm for the regional-specialisation forecaster, which has separate model heads per region and uses FedProx to prevent the heads from over-fitting to whichever region has the most data.

### 2.3 Why Not FedSGD, FedOpt, or Personalised FL

FedSGD requires more communication rounds for the same quality and is rejected on bandwidth grounds — many independent garages have weak uplinks. FedOpt adds server-side adaptive optimisation and is on the experimental roadmap but not in production. Personalised federated learning (per-client model adaptation) is used as a post-training step rather than during the federation: each garage receives the global model and runs a 100-iteration local fine-tune on their data, producing a personalised final model that never leaves the garage.

## 3. Deployment Architecture

The deployment has three tiers.

### 3.1 The Garage-Edge Tier

Each participating garage runs an SLIS-supplied edge appliance: a small server (typical config: 16-core CPU, 64GB RAM, no GPU, dual NVMe). The appliance hosts a containerised SLIS Federated Agent that:

- Subscribes to the local DMS via an event-driven adapter
- Maintains an encrypted local data store for training inputs
- Receives the current global model from the SLIS orchestrator
- Computes local gradients in scheduled training windows (overnight)
- Applies differential privacy noise to gradients before upload
- Uploads gradients over TLS to the SLIS aggregation server

```
Garage-Edge Tier (per garage)
-----------------------------
[Garage DMS]
      |  CDC stream
      v
[Encrypted local store]
      |
      v
[Federated Agent]
      |  - receives global model
      |  - trains locally
      |  - DP-noised gradient
      v
[Outbound to SLIS aggregator over TLS]
```

The appliance is sealed, monitored remotely by SLIS, and replaced under hardware-as-a-service terms. No SLIS engineer reads the garage data; the data on the appliance is encrypted at rest with a key that the garage controls.

### 3.2 The SLIS Aggregation Tier

```
SLIS Aggregation Tier
---------------------
[Inbound gradient queue]
      |
      v
[Secure Aggregation Service]
   - verifies signatures
   - verifies DP-noise level
   - aggregates with weighted average
      |
      v
[Global model registry]
      |
      v
[Outbound to garage agents]
```

The Secure Aggregation Service implements a cryptographic protocol (Bonawitz et al. 2017) that guarantees no single garage's gradient is reconstructable by the SLIS server. The server sees only the aggregate of dozens of gradients per round.

### 3.3 The Orchestration Tier

The orchestrator schedules federated training campaigns, manages model versions, tracks per-garage participation, monitors convergence, and triggers personalisation rounds. A single training campaign typically runs for two weeks.

## 4. Heterogeneity, Non-IID, and Garage Reality

Federated learning works neatly in research papers and messily in practice. Three operational realities shape the SLIS approach.

### 4.1 Garage Heterogeneity

Garages vary on every dimension that matters: transaction volume (50 to 10,000 lines per week), parts portfolio (general-purpose to brand-specialised), customer base (retail to fleet), connectivity (200 Kbps uplink to gigabit fiber). A naive FedAvg run weighted by participation alone collapses to the largest garages' demand patterns.

The SLIS aggregation weights participants by a quality score, not by data volume. The quality score combines: data-recency (recent data weighted higher), data-diversity (gini coefficient over SKUs), gradient-stability (rolling variance of the local gradient), and historical-prediction-skill (the local model's recent backtest accuracy). High-quality, mid-size garages get equal weight to large garages.

### 4.2 Non-IID Data

The demand distribution at a Mecca dealership is structurally different from the distribution at a Tabuk independent garage: different climates, different fleets, different driving patterns. FedAvg's averaging assumes the participants' data are independently and identically distributed, which is false here.

SLIS mitigates non-IID through three mechanisms. First, the regional-head architecture means region-specific patterns are learned in region-specific heads rather than averaged across regions. Second, FedProx's proximal regularisation prevents any one round from being captured by the highest-data participant. Third, the personalisation fine-tune in each garage corrects for residual non-IID effects.

### 4.3 The Straggler Problem

A federated round that waits for the slowest garage will never converge in finite time; a round that excludes slow garages systematically biases the model against their data. SLIS uses a synchronous-with-deadline pattern: each round opens a 6-hour participation window, garages that submit within the window are aggregated, and garages that miss the window catch up on the next round. The aggregation weighting compensates for unequal participation across rounds via a participation-weighted prior.

## 5. Privacy, Security, and Threat Model

### 5.1 The Threat Model

The threat model is explicit:

| Threat | Mitigation |
|---|---|
| Curious SLIS engineer reading garage data | Secure aggregation; engineer never sees individual gradients |
| Curious peer garage inferring competitor data | Differential privacy on gradients; aggregate-only release |
| Model-inversion attack reconstructing customer records | DP-SGD at the local training stage; gradient clipping |
| Membership-inference attack | Trained against the production pipeline quarterly |
| Compromised edge appliance | Hardware tamper-resistance; key rotation; remote attestation |
| Malicious garage poisoning the model | Krum-based outlier detection on uploaded gradients |

### 5.2 Differential Privacy Budget

The federated forecaster runs at ε = 4.0 per training campaign per garage, with δ = 1e-6. The budget is fixed in advance and consumed; once exhausted, the garage cannot participate in further campaigns in that quarter without explicit re-consent.

### 5.3 Secure Aggregation

The Bonawitz protocol uses additive masking and threshold cryptography. Each garage adds a mask to its gradient before upload; the masks are constructed so that they cancel when at least t participants' gradients are summed. The SLIS server can compute the sum but not recover any individual gradient. The threshold t is set at 30; campaigns require at least 30 participating garages, which the current footprint comfortably exceeds.

```
Privacy stack
-------------
Layer                 Mechanism             Guarantee
-----                 ---------             ---------
Local data            on-garage only        Never leaves premises
Local training        DP-SGD                ε,δ-DP per round
Gradient transport    TLS 1.3 + signature   Transport confidentiality
Server aggregation    secure-aggregation    Server sees only sum
Model release         post-aggregate DP     Aggregate is also private
```

## 6. Commercial Model and Incentives

Federated learning works only if garages choose to participate. The commercial model has to make participation more attractive than non-participation.

### 6.1 The Three-Tier Offer

| Tier | Garage gets | Garage gives |
|---|---|---|
| Observer | Forecasts from the global model, no personalisation | Nothing (paid subscription) |
| Participant | Forecasts plus personalised fine-tune | Federated training rounds, no data |
| Co-developer | Above plus voting rights on model roadmap | Above plus quarterly model-quality review |

The Participant tier has materially better forecasts than the Observer tier; the published gap is approximately 12% MAPE improvement on the participant-tier model. This is the carrot that drives commercial adoption.

### 6.2 The Trust Posture

The SLIS contract for federated participation explicitly states:

- Garage data never leaves the garage.
- SLIS never sees individual gradients; only aggregates of 30+.
- The garage can withdraw at any time; their contribution to past models is not retroactively removed (this is technically infeasible), but no future contributions are made.
- SLIS publishes the privacy budget consumed per garage per campaign in a quarterly transparency report.

The trust posture is more important than any single technical feature. A garage that does not trust SLIS will not participate; a garage that trusts SLIS will, and the network effect compounds.

## 7. Governance and Audit

The federated programme is governed by a Federated Steering Committee with representation from SLIS, three Participant-tier garages, and the SDAIA Data Protection Officer.

The Committee meets quarterly and reviews: the transparency report (privacy budget consumed, campaigns run, models released), the participation report (which garages participated, with what weighting), the quality report (eval scores per region and per segment), and the security report (any anomalies in the aggregation, gradient outliers detected and rejected).

The federated programme is audited annually by an independent firm against the published threat model. The audit report is shared with all Participant-tier garages and is the foundation of the trust-posture commitment.

## 8. Practical Use Cases

### 8.1 Use Case: A Riyadh Independent Garage Joins

A 14-bay independent garage in north Riyadh signs the Participant agreement in February. The SLIS field team installs the edge appliance over two days; the local DMS adapter is configured; the appliance starts collecting encrypted local training data. In the first federated campaign (March–April), the garage participates in 38 of 80 rounds. After personalisation, their forecaster runs at 19% MAPE on their parts inventory, against the 31% MAPE they had been getting from their previous heuristic system. Over the year, their stock-out rate drops 22% and their overstock cost drops 17%. They renew at the Participant tier and join the Co-developer tier in year two.

### 8.2 Use Case: A Cross-Regional Demand Signal Surfaces

A federated campaign in autumn 2026 surfaces a demand spike in brake pads across multiple regions, two weeks ahead of the official Saudi General Directorate of Traffic enforcement campaign on vehicle inspection. The aggregate signal — visible to SLIS only at the aggregate level — feeds into the SalisAuto procurement plan, allowing the inventory team to pre-position 28% more brake pad stock ahead of the enforcement. No single garage's data was visible; only the aggregated trend.

### 8.3 Use Case: An Adversarial Garage Is Detected

In a campaign during 2026, a Participant-tier garage's uploaded gradients begin showing statistically anomalous values — likely a malfunctioning edge appliance after a power surge. The Krum outlier detector flags the gradients; the aggregation excludes them from the round. The SLIS field team is dispatched to inspect the appliance; the hardware fault is identified and corrected within 48 hours. The garage's contribution resumes the next campaign. The model was protected from poisoning without any manual intervention required from the SLIS data scientists.

## 9. Related Topics

- Synthetic Data Generation (Document 12) — the complementary privacy approach
- On-Device AI Mobile (Document 13) — shares the edge-compute discipline
- Model Monitoring (Document 06) — federated models surface unique drift signals
- Embeddings Architecture (Document 01) — federated embeddings are the natural extension
- AI Pricing Strategy (Document 04) — federation cost vs centralised compute

## 10. Sources

- McMahan et al., "Communication-Efficient Learning of Deep Networks from Decentralized Data" (FedAvg, AISTATS 2017)
- Li et al., "Federated Optimization in Heterogeneous Networks" (FedProx, MLSys 2020)
- Bonawitz et al., "Practical Secure Aggregation for Privacy-Preserving Machine Learning" (CCS 2017)
- Kairouz et al., "Advances and Open Problems in Federated Learning" (Foundations and Trends, 2021)
- Internal SLIS-GMS Federated Charter, January 2026

## 11. Audiences

- SLIS-GMS Product leadership — commercial model owner
- ML Engineering — federated infrastructure operators
- Garage IT contacts — edge appliance and DMS-adapter interface
- Data Protection Officer — privacy and compliance reviewer
- Federated Steering Committee — governance body
