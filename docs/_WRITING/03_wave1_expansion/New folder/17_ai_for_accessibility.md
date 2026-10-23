# AI for Accessibility at SalisAuto and SLIS-GMS

## Executive Summary

Accessibility is not a feature — it is a quality property of every customer-facing surface SalisAuto and SLIS-GMS ship. Saudi Arabia has a meaningful population of users with vision impairment, hearing impairment, motor impairment, and dyslexia, and many of them are excluded today from digital car-care experiences that assume a sighted user with a pointing device. AI, applied properly, can close large parts of that gap: Arabic OCR for printed insurance documents, on-device speech-to-text and text-to-speech in Saudi dialect, sign-language video interpretation for support, generative alt-text, real-time captioning, and screen-reader-optimised conversational flows. This document specifies which AI accessibility capabilities we adopt, in what order, with what evaluation criteria, and how we measure the outcome.

## Table of Contents

1. The Accessibility Population and the KSA Context
2. Arabic OCR for Insurance and Service Documents
3. Speech-to-Text and Text-to-Speech in Saudi Dialect
4. Sign Language and Video Interpretation
5. Generative Alt-Text and Visual Description
6. Screen-Reader-Optimised Conversational Flows
7. Measurement, Governance and Procurement
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The Accessibility Population and the KSA Context

Saudi Arabia's Authority of People with Disability estimates that approximately 7% of the population lives with at least one significant disability, with vision and hearing impairments most prevalent. Demographic trends — an ageing customer base, post-accident motor impairment among our actual customers — mean the addressable population is larger than the headline figure. Vision 2030's commitments to digital accessibility, the Universal Accessibility Code, and the public-sector M-AT (Mowaamah) certification create both a moral obligation and a procurement-driven requirement: an increasing share of our B2G and enterprise customers will not sign a contract with a vendor whose digital surfaces are not accessible.

There are also business reasons that hold without any social or compliance argument. Accessible interfaces are typically faster, clearer, more keyboard-friendly, more localisation-ready, and more testable. Every investment we make in accessibility has compound returns in the broader product quality.

## 2. Arabic OCR for Insurance and Service Documents

The single highest-leverage accessibility intervention we can ship in 2026 is high-quality Arabic OCR for the printed documents customers bring us: insurance cards, registration documents (Istimara), service histories on faded paper, handwritten body shop estimates.

### 2.1 The Problem

A blind or low-vision customer who wants to file a claim or book a service today has to physically hand documents to a sighted person — staff or family — and rely on accurate verbal summarisation. The status quo is dignity-eroding and error-prone. A high-quality on-device OCR experience in the SalisAuto mobile app would let a customer photograph a document and have it read aloud in Saudi-dialect Arabic, with structured field extraction (policy number, expiry date, coverage class) for downstream automation.

### 2.2 The Capability We Need

| Property | Requirement |
|---|---|
| Languages | Arabic (incl. diacritics), Latin (mixed forms), Hindi-Arabic numerals |
| Scripts | Naskh, Ruq'ah, common handwritten forms |
| Document types | Insurance card, Istimara, plate, lab receipt, service order, handwritten estimate |
| Field extraction | Policy #, validity, coverage class, plate #, VIN, owner ID, dates, amounts |
| Latency | < 3 seconds on a mid-range Android device |
| Offline | Must function with no internet |
| Accuracy target | Field-level F1 ≥ 0.94 on internal eval set v3 |

### 2.3 Build vs Buy

We benchmarked Google ML Kit, Apple Vision, AWS Textract, ABBYY FineReader Mobile, Sakhr, Tesseract+fine-tune, and three open Arabic OCR models. None hit our field-extraction target on Istimara documents in a single shot. The chosen approach is a two-stage pipeline: ABBYY for text extraction (best Arabic word accuracy), our own fine-tuned layout model for field localisation, then an on-device small LLM (file 13) for structured field extraction. This pipeline reaches field-level F1 of 0.96 on the eval set, runs in 2.1 seconds median on a mid-range Android, and works fully offline after a one-time 480MB model download.

## 3. Speech-to-Text and Text-to-Speech in Saudi Dialect

Standard Arabic ASR models are trained primarily on Modern Standard Arabic and Egyptian dialect content. They fail on Saudi-dialect customer speech in the field; this is a well-documented benchmark gap (see file 09). For accessibility specifically — a blind customer interacting with a voice-only assistant, or a deaf customer relying on caption fidelity — generic-ASR failure rates are unacceptable.

### 3.1 ASR (Speech-to-Text)

The accessibility-grade ASR target is word error rate (WER) below 8% on Saudi dialect spontaneous speech, including Najdi, Hijazi, and Eastern variants. Generic Whisper-large currently sits around 18–24% WER on this content. Our fine-tuned ASR (built on a Saudi-dialect corpus we license from KAUST partners and augment with our own contact-centre recordings under explicit consent) reaches 7.4% WER. The deployment is hybrid: a 90MB streaming on-device model for low-latency dictation, a server model for high-accuracy transcription.

### 3.2 TTS (Text-to-Speech)

The TTS target is naturalness on a five-point MOS scale of ≥ 4.2 in Saudi dialect, with phoneme-accurate pronunciation of vehicle terminology (model names, parts terms, OEM names). We license a Saudi-dialect TTS voice (Reema) from a regional vendor with a commercial-use contract that explicitly excludes voice cloning. The accessibility-mode TTS reads at user-configurable rates from 0.7x to 2.5x, with the assistant's brand voice (file 12 in theme 06) for general content and a flatter, more legible voice for document reading.

## 4. Sign Language and Video Interpretation

Saudi Sign Language (SSL) is distinct from American Sign Language; it is the primary language for many deaf customers and the accessible mode of choice for support interactions. There are two AI-enabled investments here.

### 4.1 SSL Recognition (Video → Text)

The state of the art on SSL recognition is meaningfully behind ASL — public datasets are smaller and the body of research is younger. We do not pretend we will ship a production-grade general SSL recogniser in 2026. What we do ship: a constrained SSL recogniser for a defined vocabulary of ~250 high-frequency car-care interactions ("battery replacement", "tow truck please", "my policy number is..."), accurate enough to bootstrap a triage conversation before handing off to a human SSL interpreter via video relay.

### 4.2 Avatar SSL Generation (Text → Video)

For outbound communication (booking confirmations, service status updates), we generate a 3D-avatar signer using a vendor avatar service constrained to SSL gloss. The avatar is named and brand-aligned (file 13 in theme 06 covers avatar identity). Adoption metric: percentage of deaf-flagged customers who watch the avatar message vs request text-only.

### 4.3 Human-in-the-Loop Relay

The AI surfaces never replace human SSL interpreters for high-stakes interactions (claims, complaints, legal). The AI handles bootstrap and routine status; humans handle complexity. Bilim Sign and the Saudi Disability Authority's interpreter pool are our human relay partners.

## 5. Generative Alt-Text and Visual Description

### 5.1 The Problem

Every car-listing page on SalisAuto.com has 8–14 photos. The current alt-text on most of them reads "vehicle image 3 of 12" — useless to a screen-reader user. Manually authoring per-photo alt-text at the scale we publish is infeasible (12,000+ listings updated monthly).

### 5.2 The Solution

A vision-language model generates structured alt-text for every uploaded photo at upload time. The structure: orientation (exterior front, exterior side, interior front, interior rear, engine bay, odometer), notable visible damage or wear, visible options (sunroof, alloy wheels, infotainment), colour, and condition impression. The model is prompted to produce Arabic and English versions and a structured field set the screen-reader can navigate.

We do not generate alt-text for damage photos in claims contexts without human review — false alt-text in an insurance document is a liability event. For marketing surfaces (listings, blog images, social) the model output is used directly with a quality sampler.

## 6. Screen-Reader-Optimised Conversational Flows

The staff assistant, the customer chatbot, and the parts ordering assistant are all conversational. Conversational interfaces are not automatically screen-reader friendly. Done badly they are worse than forms — the user has no map of the conversation, cannot scan, and gets verbose synthetic prose where they wanted a button.

### 6.1 Design Principles

- Every response has an explicit action menu, navigable as a list, in addition to free prose.
- Long responses are summarised in the first sentence; the screen-reader user can decide whether to keep listening.
- Tables are emitted with semantic markup, not as preformatted text.
- Confirmation steps are explicit; never trust the assistant to "just do" a destructive action based on an ambiguous utterance.
- Voice mode and screen-reader mode are different. Voice mode is for sighted users dictating; screen-reader mode is for blind users navigating output. The mode is detectable from accessibility APIs and the assistant adapts.

### 6.2 Eval Set

Our accessibility eval set runs 240 conversational scenarios under three configurations: sighted user, NVDA screen reader, VoiceOver on iOS. Failure modes (e.g., "the user has no way to know what options exist") are caught before release.

## 7. Measurement, Governance and Procurement

### 7.1 Metrics We Track

- Mowaamah-certification readiness on each digital surface (quarterly self-audit)
- Time-to-task for accessibility-mode users vs default-mode users (target: within 20% parity)
- NPS / CSAT among self-identified accessibility-mode users
- Accessibility-bug inflow and resolution time
- Coverage of WCAG 2.2 AA across all customer-facing surfaces

### 7.2 Governance

Accessibility owners are named in each product team. The Accessibility Working Group meets monthly. Major releases require an accessibility sign-off (binary: did the eval set pass, yes or no).

### 7.3 Procurement

We do not buy or build any new customer-facing surface in 2026 onward without a documented accessibility plan. This applies to vendor purchases (CRMs, marketing automation, e-commerce platforms) as much as to internal builds.

## 8. Practical Use Cases

**Use Case 1: A Blind Customer Files an Insurance Claim**

A blind customer is in a minor collision. She opens the SalisAuto app in screen-reader mode, taps "file a claim," is guided by voice to photograph the damage with audio framing cues, photographs her insurance card and Istimara (which the OCR pipeline reads aloud back to her in Saudi-dialect Arabic for confirmation), and submits the claim. End-to-end time: 7 minutes. End-to-end time before this capability: a phone call to her husband followed by a 45-minute joint session with him reading documents.

**Use Case 2: A Deaf Customer Books a Service**

A deaf customer wants to book a 60,000-km service. He opens the app, selects SSL mode, and signs his request in front of the camera. The constrained SSL recogniser identifies the request, the assistant proposes three time slots, and the avatar signer confirms. A human SSL interpreter is offered for any escalation. He never has to call or wait for a typed exchange.

**Use Case 3: A Low-Vision Customer Reads a Service Order**

A low-vision customer receives a service order PDF. He opens it in the SalisAuto app, which detects the PDF and offers to read it. The OCR + TTS pipeline reads the document aloud at his preferred 1.3x rate, with structured fields announced first (vehicle, mileage, line items, total) and freeform text after.

## 9. Related Topics

- File 09: Arabic LLM benchmarking (shared eval infrastructure)
- File 13: On-device AI mobile (the deployment substrate for OCR and ASR)
- File 06 in theme 06: Awards submission (Mowaamah, regional accessibility awards)
- File 03 in theme 06: Website brand standards (accessibility is a brand promise)
- File 17 in theme 06: Champions network (deaf and blind customer champions)

## 10. Sources

- KSA Authority of People with Disability statistics
- Mowaamah certification handbook
- WCAG 2.2 AA and 2.2 AAA criteria
- KAUST Arabic Speech Corpus licensing terms
- Bilim Sign interpreter network briefing
- Internal user research with 12 customers with disabilities, March–May 2026

## 11. Audiences

- **Primary**: Product teams, accessibility owners, AI PMs
- **Secondary**: Customer Operations, Marketing, Compliance
- **Tertiary**: Executive sponsors, procurement, external partners
