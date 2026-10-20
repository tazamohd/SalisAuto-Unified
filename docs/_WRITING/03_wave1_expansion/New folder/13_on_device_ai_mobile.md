# On-Device AI for SalisAuto Mobile Applications

## Executive Summary

SalisAuto operates two mobile applications that increasingly carry AI workloads: the Technician app (used by service-bay staff for diagnostics, parts lookup, and visual damage assessment) and the Customer app (used for booking, status tracking, and conversational support). The default assumption — that all AI runs in the cloud — is wrong for both. On-device inference reduces latency by 5–20x, eliminates PII transmission for sensitive use cases, and continues to function when connectivity drops, which is common in basement service bays and the rural Saudi road network. This document specifies the on-device AI architecture: which models run on-device, which stay in the cloud, the Apple Core ML and Google ML Kit toolchains, battery and thermal management, the OTA model-update strategy, and the governance that prevents stale models from shipping in customers' pockets.

## Table of Contents

1. The Edge-vs-Cloud Decision
2. The On-Device Model Portfolio
3. Apple Toolchain (Core ML, ANE, MLX)
4. Google Toolchain (ML Kit, LiteRT, NNAPI)
5. Battery, Thermal, and Memory Budgets
6. OTA Model Updates and Rollback
7. Privacy and PDPL Posture
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The Edge-vs-Cloud Decision

The choice to run a model on-device or in the cloud is not aesthetic. It is decided by a five-factor matrix that the AI PM and mobile lead score together for each candidate feature.

| Factor | On-device favours | Cloud favours |
|---|---|---|
| Latency budget | < 200ms | > 500ms acceptable |
| Connectivity assumption | offline-required | always-online |
| Model size | < 100MB | > 500MB |
| Privacy sensitivity | high (PII, biometric) | low |
| Update cadence | < monthly | > weekly |

A feature that scores on-device on three or more factors is built on-device by default; a feature that scores cloud on three or more factors stays in the cloud. Mixed-score features get a hybrid design with on-device first-pass and cloud fallback.

### 1.1 The Hybrid Pattern

For features that need both low latency and model freshness, SalisAuto uses a hybrid pattern. A compact on-device model produces a first-pass answer in under 200ms; if its confidence is above a calibrated threshold, the answer is returned immediately. If confidence is below the threshold and connectivity is available, the request is escalated to the cloud model. If connectivity is unavailable, the on-device answer is returned with a confidence indicator visible to the user.

```
Hybrid inference flow
---------------------
   user input
       |
       v
   on-device model (50ms)
       |
   confidence ?
    /        \
high          low
 |             |
 v             v
return     online?
           /    \
         yes    no
          |      |
          v      v
       cloud   return with
       model   "best effort"
       (300ms)  badge
          |
          v
       return
```

This pattern is used in the Technician app's parts-lookup feature, the Customer app's intent classifier, and the damage-photo classifier.

## 2. The On-Device Model Portfolio

The portfolio is kept small. Every on-device model imposes a permanent maintenance cost; the bar to add one is high.

| Model | App | Size | Latency | Refresh |
|---|---|---|---|---|
| Intent classifier (Arabic + English) | Customer | 18 MB | 35 ms | Quarterly |
| Damage-photo classifier (12 classes) | Technician | 42 MB | 90 ms | Monthly |
| Parts-lookup embedding model | Technician | 28 MB | 25 ms | Quarterly |
| VIN OCR | Technician | 6 MB | 45 ms | Annually |
| Speech-to-text (Arabic, on-device) | Customer | 75 MB | streaming | Quarterly |
| Booking-intent ranker | Customer | 11 MB | 20 ms | Quarterly |

Total on-device footprint: 180 MB Customer, 76 MB Technician. The footprint is reviewed each release; any net addition must be approved by the mobile architecture review.

### 2.1 Why These Six

The intent classifier runs on every customer message so latency is the binding constraint; cloud inference would add network round-trip costs to a 30-message session, hurting perceived responsiveness.

The damage-photo classifier runs in service bays where cellular signal is often nonexistent — basement workshops in older Riyadh dealerships have measured signal at less than -110 dBm — and the classifier must work regardless.

The parts-lookup embedding model produces vector representations for offline-cached part catalogues; the vector index is on-device for the technician's most frequently used parts subset (approximately 8,000 SKUs cached locally out of the 250,000-SKU catalogue).

VIN OCR is intrinsically a visual-recognition task; cloud round-trip for an image is expensive and slow, and the model is small enough that the trade-off is obvious.

Arabic speech-to-text is privacy-sensitive (recorded voice), and the off-device alternative would require continuous audio streaming to the cloud, which both consumes bandwidth and creates a PDPL-exposed pipeline.

The booking-intent ranker decides whether a user's message is asking to book, asking to reschedule, asking about pricing, or expressing dissatisfaction; it runs on every customer message and feeds the chatbot pipeline.

## 3. Apple Toolchain

SalisAuto ships the Technician app on iPad Pro M2 hardware standardised across service bays, and the Customer app on iOS for the consumer side.

### 3.1 Core ML and the Apple Neural Engine

All on-device models are converted to Core ML format and target the Apple Neural Engine (ANE) where possible. The ANE on the M2 and A17 Pro chips delivers 15–35 TOPS at sub-watt power draw — orders of magnitude better than the equivalent GPU or CPU path. Core ML 7's stateful inference API is used for the streaming speech-to-text model, allowing latent state to persist across inference calls without explicit serialisation.

```
Apple stack (Technician iPad M2)
--------------------------------
Layer                  Component
-----                  ---------
Model format           .mlpackage (Core ML 7)
Compiler               coremlc with --compute-units all
Runtime                Core ML Tools
Hardware target        ANE (preferred), GPU (fallback)
Memory model           Unified memory; zero-copy from camera
Quantisation           int8 for vision, float16 for NLU
```

### 3.2 MLX for Research

For research prototypes and on-device LLM experimentation, the team uses Apple's MLX framework. A 3B-parameter Arabic LLM has been prototyped on M2 hardware with int4 quantisation, hitting 28 tokens-per-second inference. This is research-grade today but is the path SalisAuto expects to take to put a small Arabic LLM on the Technician app within 18 months.

### 3.3 Privacy Manifests and App Tracking

Apple's privacy manifest is configured to declare every model's data usage. The damage-photo classifier reads from the camera; the privacy manifest declares NSCameraUsageDescription with the specific purpose "Diagnose vehicle damage on-device. Images are not transmitted." This declaration is reviewed by the legal team each release and is the source-of-truth for App Store privacy nutrition labels.

## 4. Google Toolchain

The Customer app ships on both iOS and Android; the Android side uses Google's on-device stack.

### 4.1 LiteRT (ex-TFLite) and ML Kit

The on-device portfolio is exported to LiteRT (the rebranded TensorFlow Lite, current naming as of late 2025). For high-level capabilities like text classification and translation, ML Kit's prebuilt APIs are used where they meet the quality bar; for custom models, LiteRT with delegation to NNAPI, Hexagon, or the device GPU is the default path.

### 4.2 The Pixel and Samsung Reality

Saudi Android device share is dominated by Samsung at the customer end and a mix at the technician end. The on-device performance varies dramatically: a Samsung Galaxy S24 Ultra runs the damage classifier in 75ms; a mid-range Galaxy A55 takes 280ms. The mobile team measures all six models across the top-12 Android devices in the Saudi market quarterly; models that exceed the latency budget on a top-12 device are either retrained smaller or replaced with a cloud-fallback path.

```
Android stack
-------------
Layer                  Component
-----                  ---------
Model format           .tflite (LiteRT)
Compiler               TFLite converter, post-training int8
Runtime                LiteRT 1.0
Hardware delegation    NNAPI > GPU delegate > CPU fallback
On Pixel: TPU          via NNAPI; 3x speedup on supported ops
On Samsung: NPU        via Samsung NN API; 2.5x speedup
```

### 4.3 ML Kit Pre-Built Use

For VIN OCR specifically, the team evaluated ML Kit's text recognition v2 and found it adequate for the task without a custom model. ML Kit's text recognition is used; the custom VIN model is reserved for fallback when ML Kit's confidence is below threshold (typically when the VIN sticker is damaged or angled).

## 5. Battery, Thermal, and Memory Budgets

On-device AI without budget discipline kills batteries and creates thermal throttling that makes the entire app feel slow.

### 5.1 The Budgets

| Resource | Customer app daily | Technician app per shift (10h) |
|---|---|---|
| Inference time | 90 seconds | 25 minutes |
| Energy | 2.5% of battery | 8% of battery |
| Peak memory | 220 MB | 480 MB |
| Sustained NPU usage | 45 seconds at peak | 7 minutes at peak |

The budgets are enforced through instrumentation. The Mobile SDK reports inference time, energy proxy (frame stutters), and peak memory back to the analytics pipeline; features that exceed budget on a measurable percentage of sessions are flagged for optimisation.

### 5.2 Thermal Management

iOS reports thermal state through `ProcessInfo.thermalState`. When the device reaches `.serious` or `.critical`, on-device inference is suspended and requests are routed to the cloud (or rejected if offline). On Android, the equivalent signals are `PowerManager.getThermalHeadroom()` and the thermal status broadcast; the same suspension logic applies.

For the Technician app, the iPad is typically in a dock with a fan during heavy diagnostics; thermal throttling is rare. For the Customer app, throttling is more common — a customer using the app in a hot car in Riyadh in August will hit thermal limits — and the suspension logic prevents the app from becoming the visible scapegoat for the device being warm.

## 6. OTA Model Updates and Rollback

On-device models age. The model that shipped in April will not have learned the seasonal patterns that emerge in October. SalisAuto's OTA model-update system decouples model updates from app updates.

### 6.1 The OTA Architecture

```
Model registry (cloud)
   |
   v
Signed model bundles, versioned
   |
   v
Device downloads on Wi-Fi + charging
   |
   v
Atomic swap on app launch
   |
   v
Telemetry: success / failure / rollback signal
```

Models are signed; the device verifies the signature before activating a new model. A failed activation triggers an automatic rollback to the previous model. The model registry caps the rollout speed — 5% on day one, 25% by day three, 100% by day seven — to limit blast radius on a bad update.

### 6.2 Rollback Triggers

Any of the following triggers an automatic rollback for affected devices:

- Inference latency p95 > 2x the published budget for 50+ events on 5+ devices
- App-crash rate increase > 20% over the prior 7-day baseline for users on the new model
- Eval-set score in shadow mode drops more than 3% absolute compared to prior version
- Manual rollback signal from the AI on-call engineer

## 7. Privacy and PDPL Posture

On-device AI is the strongest privacy posture available. Data that never leaves the device cannot be exfiltrated, regulated, subpoenaed, or accidentally logged in the wrong place.

### 7.1 The PDPL Mapping

- The damage-photo classifier never transmits the image; the only thing leaving the device is a classification label and a confidence score. This converts the photo from personal data into non-personal aggregate.
- The speech-to-text model never transmits the audio; only the transcribed text is uploaded, and only when the user has affirmatively initiated a conversation.
- The intent classifier and booking-intent ranker never transmit the message content for classification; only the conversation, once sent, leaves the device.

### 7.2 The Audit Trail

For each on-device model, the audit record includes: model version, training data lineage, validation eval results, the privacy-manifest declaration shipped with the app version, and the on-device telemetry retention policy. The audit is reviewed annually with the SDAIA-appointed DPO.

## 8. Practical Use Cases

### 8.1 Use Case: Damage Photo in a Basement Workshop

A technician at the Riyadh North dealership takes a photo of a damaged bumper in a basement bay with no cellular signal. The on-device damage classifier identifies the damage class as "deformation, severe, rear" with 0.87 confidence in 90ms; the parts-lookup embedding model finds the three closest matching replacement parts in the locally cached catalogue; the technician reviews and confirms. Total flow time: under 4 seconds, with no network connection at any point. Without on-device AI this workflow would either fail (no signal) or require the technician to walk out of the bay to the office to get signal.

### 8.2 Use Case: Customer App on a Hot Car Dashboard

A customer in Jeddah opens the Customer app to check the status of their service appointment. The phone has been in a hot car and reports thermal state `.serious`. The intent classifier suspension logic activates; the app routes the intent classification to the cloud (the phone has 4G signal) and returns the status. The customer never experiences the app being sluggish or the phone being warmer; the trade-off is invisible. Without thermal management the on-device inference would push the phone to `.critical`, the OS would throttle the app, and the customer would notice that the SalisAuto app was the thing making their phone warm.

### 8.3 Use Case: Privacy-Sensitive Voice Booking

A customer prefers to book a service appointment by voice. The on-device speech-to-text streams the audio to the on-device model, producing a live transcript in Arabic. The transcript is fed to the on-device intent classifier; only the structured intent (book a service, Toyota Camry 2020, this Thursday afternoon) is transmitted to the cloud booking system. The raw audio never leaves the device. This is the design that makes PDPL compliance trivial for voice; the alternative (cloud streaming) would require ε-budget tracking, consent flows, recording retention policy, and SDAIA notification, all of which are obviated by the on-device design.

## 9. Related Topics

- AI Pricing Strategy (Document 04) — cost trade-off between on-device and cloud
- Hallucination Detection (Document 07) — on-device confidence calibration
- AI Human Handoff UX (Document 10) — confidence drives the handoff
- Synthetic Data Generation (Document 12) — on-device classifier training data
- Federated Learning for Parts Demand (Document 14) — federated-learning shares the on-device discipline

## 10. Sources

- Apple Core ML 7 documentation and WWDC 2024 sessions
- Google LiteRT and ML Kit documentation, late 2025
- Apple MLX framework and on-device LLM research notes
- SDAIA PDPL Implementing Regulations, 2023 Update
- Internal SalisAuto Mobile Architecture review, March 2026

## 11. Audiences

- Mobile engineering — implementation owners
- AI Product Managers — feature-portfolio decisions
- Group CTO — architecture-strategy reference
- Data Protection Officer — PDPL posture validation
- App Store / Play Store compliance reviewer
