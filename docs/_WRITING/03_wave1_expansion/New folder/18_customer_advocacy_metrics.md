# Customer Advocacy Metrics at SalisAuto and SLIS-GMS

## Executive Summary

A customer who buys is necessary; a customer who advocates is multiplicative. Advocacy — the willingness of a customer to publicly recommend, refer, review, reference, or defend us — is the highest-leverage outcome of the customer relationship, and it is also the outcome we most often fail to measure rigorously. This document specifies the advocacy metrics framework for SalisAuto and SLIS-GMS: NPS as the temperature gauge but not the only one, structured reference and case-study counts, review-platform velocity, social mentions and sentiment, referral conversion, and the composite Advocacy Index we use to track the population-level trajectory. We also describe what we will not measure, because advocacy theatre is worse than no advocacy data.

## Table of Contents

1. Why Advocacy, Not Just Satisfaction
2. The Metric Stack
3. The Advocacy Index Composite
4. Programme Operations
5. Anti-Patterns and Theatre
6. Reporting and Action
7. Practical Use Cases
8. Related Topics
9. Sources
10. Audiences

---

## 1. Why Advocacy, Not Just Satisfaction

A satisfied customer renews. An advocate brings in three more. The economics of customer acquisition through advocacy — referrals, reviews, references, social mentions — are typically the most efficient acquisition channel a B2B or B2C business has, but only when it is measured and managed deliberately. Most organisations either do not measure advocacy or measure it badly (NPS once a year with no closing of the loop).

The case for managing advocacy as a first-class outcome:

- Referred customers convert at higher rates and at lower CAC than any paid channel.
- Reviews on category-relevant platforms (Google, app stores, B2B review sites) are the single biggest swing factor in mid-funnel purchase consideration in our category.
- References shorten enterprise sales cycles materially — a single relevant reference call is often the difference between close and stall.
- Advocates absorb minor product friction and short-term issues that would otherwise drive churn; advocacy is a churn buffer.
- Public defenders mitigate crisis events (file 15 in theme 06); their existence is built before crisis, not during.

## 2. The Metric Stack

We track five layers. Each measures something different; each has its own owner and cadence.

### 2.1 NPS — The Temperature Gauge

NPS (Net Promoter Score) is collected after defined milestones (post-service, post-claim, quarterly for fleet customers, annually for enterprise). It is not a target we optimise to — NPS is too gameable for that — but it is a longitudinal signal we trust to flag direction changes.

We record:

- Transactional NPS — per touchpoint
- Relationship NPS — periodic, holistic
- Verbatim — the free-text response is the actually-useful artefact

### 2.2 References

A reference is a customer who has agreed to speak with prospective customers, to be quoted publicly, or to participate in a case study. We track:

- Active references count by segment
- Reference activations per quarter (used in a sales cycle)
- Reference reuse rate (we worry about over-leaning on the same few customers)
- Reference impact (won deals where the reference was cited)

File 04 in theme 06 specifies the customer reference programme; this document specifies how we measure it.

### 2.3 Reviews

Review platforms differ by segment. For Mass consumer, Google and app stores dominate. For Enterprise and Insurer, B2B review platforms and analyst reports matter more. We track:

- Volume — new reviews per period per platform
- Velocity — rate of accumulation
- Rating average and rating distribution
- Verified-purchaser share
- Response rate — we respond to every review
- Sentiment of free-text content

### 2.4 Social Mentions

Brand monitoring (file 07 in theme 06) provides social mention counts and sentiment. The advocacy-relevant cut is unprompted positive mentions — customers who praise us without us asking — broken down by platform, geography, and segment. We track:

- Unprompted positive mention volume
- Share of voice vs comparable competitors
- Sentiment distribution
- Reach (where measurable)
- Defender presence in negative threads — important and easy to miss

### 2.5 Referrals

Referrals are the most direct conversion of advocacy into acquisition. We track:

- Referrals initiated (a customer recommends us to someone)
- Referrals converted (the someone becomes a customer)
- Referral CAC vs other channels
- Referral LTV vs other channels (typically higher)
- Number of advocates who have referred at least one customer

## 3. The Advocacy Index Composite

A single Advocacy Index is a useful one-number summary for leadership; it is not a substitute for the underlying metrics, and we publish both.

### 3.1 Construction

The Advocacy Index is a weighted composite of the five layers above, normalised to a 0–100 scale and indexed against the baseline at the start of the financial year.

| Component | Weight | Rationale |
|---|---|---|
| Relationship NPS | 20% | Population-level trust signal |
| Reference programme activity | 25% | Highest direct sales impact |
| Reviews (rating × volume × velocity) | 20% | Mid-funnel purchase influence |
| Referrals (initiated × converted) | 25% | Highest acquisition economic value |
| Social advocacy (volume × sentiment) | 10% | Brand-level signal, more noisy |

The weights are reviewed annually; they reflect our judgement that direct economic-value components (references, referrals) should drive the composite, not the population-survey components.

### 3.2 Segment Cuts

The composite is calculated overall and per primary segment (file 16). Strategic Insurer advocacy looks different from Mass consumer advocacy and is tracked separately.

## 4. Programme Operations

Measuring advocacy creates the need to influence it. Three programme tracks.

### 4.1 The Identification Track

The CDP (file 19) joins NPS responses, review activity, social mentions, and referral activity with customer records. A customer who scores promoter NPS and writes a positive review and refers a friend is an identified advocate. We maintain a tagged Advocate cohort in the CDP.

### 4.2 The Activation Track

Advocates are activated by being asked. Most advocates never review or refer us unless prompted; the asks are designed to be respectful (segment-appropriate, frequency-capped, opt-out-able). The activation playbook:

| Advocacy moment | Ask | Channel |
|---|---|---|
| Post-positive-service | Google review | App push, in-context |
| Post-claim positive | App store review | App push |
| Post-renewal | Reference programme invitation | Personal, from CSM/AM |
| After quoted in case study | Refer-a-friend with shared reward | Personal, from CSM/AM |
| Unprompted social praise | Thank-you + amplify | Social team |

### 4.3 The Recognition Track

File 17 in theme 06 describes the champions network — public recognition of named advocates. The metric here is participation, not vanity: how many advocates are visibly involved in the brand.

## 5. Anti-Patterns and Theatre

The risk in advocacy metrics is the risk in any metric: hitting the number becomes the goal. Several patterns we explicitly avoid.

### 5.1 NPS Gaming

Sending NPS at moments of artificially-high satisfaction (immediately after we have just done someone a favour) and not at neutral or negative moments inflates the number without improving the substance. We standardise the trigger moments and we sample, not select.

### 5.2 Reference Burn-Out

Asking the same five reference customers to do every reference call exhausts them, eventually losing them. We cap reference uses per customer per period and we invest in the bench.

### 5.3 Pay-for-Review

We do not pay for reviews. Review-platform policy forbids it; the trust posture forbids it; the long-run economics forbid it. We may discount, gift, or recognise advocates, but never in direct exchange for a specific review.

### 5.4 Referral Reward Bribery

A referral programme that pays so much that referees recommend us to people they should not is a worse outcome than no referral programme. We size rewards to be appreciation, not commission.

### 5.5 Sentiment Vanity

A high overall positive-sentiment number that washes out structural complaints (e.g., persistent issues in one geography) is worse than a balanced view. The dashboards expose the geographic and segment cuts; the headline number is not allowed to hide them.

## 6. Reporting and Action

Monthly to the executive: the Advocacy Index, the five-component scores, and the top three actionable items the cross-functional Advocacy Committee (Marketing, CS, Product) has decided. Quarterly to the board: the Advocacy Index trajectory and segment cuts.

The committee reviews underperforming segments and decides. A segment whose Advocacy Index is below the population by more than 10 points gets a named owner and a 90-day plan.

Programme spending — including the customer reference programme (file 04 in theme 06), the referral incentives, the social-amplification budget — is allocated as a function of the impact data, not as a function of historical budget.

## 7. Practical Use Cases

**Use Case 1: A Pricing Change Stress-Tests the Index**

A pricing change (file 17) goes live in Q2. The committee watches the Advocacy Index components for early signals: NPS dips 4 points across affected segments in the first month but reference activity and referrals hold. The dip recovers over the next two months as customer success closes the loop on specific complaints. The Advocacy Index ends Q3 at -2 points vs Q1, within tolerance, and the change is judged a net positive against the revenue gain.

**Use Case 2: An Insurer Reference Bench is Built**

Going into FY26, only two named Insurer references exist; one is exhausted from over-use and one is in a contract renegotiation that limits availability. The Advocacy committee makes Insurer reference bench-building a quarterly priority. By Q3 we have eight active Insurer references across geographies. A strategic deal in Q4 cites two of the new references; it closes at full price on a 70-day cycle, faster than any comparable deal in the prior year.

**Use Case 3: A Social Defender Emerges**

A negative thread on an industry forum criticises our claims-processing speed. Within an hour, a customer (who has been in the Advocate cohort) posts a measured, factual defence describing his own positive recent experience. The advocacy team thanks him privately (not publicly — public thanks would compromise his credibility), adds him to the reference bench invitation list, and uses the moment in the next leadership readout to make the case for the value of the Advocate cohort.

## 8. Related Topics

- File 11: Customer health score (advocacy is a health signal)
- File 14: Strategic account management (the most advocate-rich segment)
- File 15: Voice of customer (provides verbatim inputs)
- File 19: Customer data platform (joins advocacy data)
- Theme 06 file 04: Customer reference programme (operating arm)
- Theme 06 file 07: Brand tracking research (provides social signals)
- Theme 06 file 17: Champions network brand (recognition arm)

## 9. Sources

- Reichheld, "The Ultimate Question 2.0" (NPS doctrine)
- HBR, "The Economics of Loyalty" series
- B2B reference programme literature
- Internal advocacy committee minutes, FY24, FY25
- CDP analysis of referral cohort economics, FY25 cohort

## 10. Audiences

- **Primary**: Marketing, Customer Success, Strategy
- **Secondary**: Sales, Product, Finance
- **Tertiary**: Executive (monthly), Board (quarterly)
