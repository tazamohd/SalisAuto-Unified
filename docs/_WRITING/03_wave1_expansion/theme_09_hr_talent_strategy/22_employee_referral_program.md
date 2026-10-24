# Employee Referral Program: Bonus Design and Quality vs Quantity

## Executive Summary

The SalisAuto/SLIS-GMS Employee Referral Program (ERP) is the highest-ROI sourcing channel when designed well and the most expensive when designed poorly. Industry data consistently shows referred hires have 30-45% lower first-year attrition, ramp 20-30% faster, and produce higher engagement scores. This document defines the ERP architecture, bonus structure (paid in tranches to align with retention), eligibility rules, anti-bias safeguards, gaming detection, and quality-vs-quantity guardrails. The goal is not maximum referral volume - it is referral conversion. A program that pays $5K for every resume produces noise; a program that pays $10K for a 90-day-tenured hire produces signal.

## Table of Contents

1. Program Principles
2. Bonus Structure and Tranche Payout
3. Eligibility and Restrictions
4. Quality vs Quantity Safeguards
5. Anti-Bias and DEI Considerations
6. Gaming Detection and Program Integrity
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Program Principles

Five principles guide ERP design:

1. **Pay for outcomes, not introductions.** Bonus tied to hire and tenure, not resume submission.
2. **Tranche payouts align retention.** Payout split across hire date, 90-day, and 12-month tenure.
3. **Premium for hard-to-fill roles.** Higher bonus for senior, specialized, or strategic roles.
4. **Anti-bias by default.** Referrals enter the same standardized screening as cold applicants.
5. **Transparent and simple.** Employees understand the rules in 5 minutes.

A complex program creates friction. A simple program with clear payout signals high trust and high engagement.

## 2. Bonus Structure and Tranche Payout

Bonus is tiered by role level and split across three milestones to align with retention.

| Role Level | Total Bonus (USD) | At Hire | At 90 Days | At 12 Months |
|---|---|---|---|---|
| Junior IC / Support | $1,500 | $500 | $500 | $500 |
| Mid IC | $3,500 | $1,000 | $1,250 | $1,250 |
| Senior IC | $5,500 | $1,500 | $2,000 | $2,000 |
| Staff IC / Manager | $8,500 | $2,500 | $3,000 | $3,000 |
| Senior Manager / Director | $12,000 | $3,500 | $4,000 | $4,500 |
| Strategic role multiplier | 1.5x | applied to all tranches |
| Diverse hire multiplier | 1.25x | applied to all tranches (see DEI section) |

Strategic roles include critical engineering, country-manager roles, and roles open >90 days. The strategic multiplier is set by recruiting leadership quarterly.

```
PAYOUT TIMELINE (Senior IC example, $5,500 total)
Hire date    | $1,500 paid in next payroll
90 days      | $2,000 paid in next payroll
12 months    | $2,000 paid in next payroll
Total over 12 months = $5,500
```

Tranche payouts protect against the "hire and ghost" pattern where a referred candidate stays 60 days. The referrer still gets the at-hire bonus but loses the later tranches if the hire departs.

## 3. Eligibility and Restrictions

Eligibility rules:

- All full-time employees may refer, regardless of tenure.
- Hiring managers may NOT receive bonus for hires into their own team (avoids conflict of interest).
- Recruiting team members may NOT receive bonus (their job is recruiting).
- C-suite (CEO/CFO/CRO/CTO/CHRO) opt out as a default to avoid signaling effects.
- Referrals must be submitted via the ATS referral link BEFORE the candidate applies otherwise.
- Family relationships must be disclosed; spouse/sibling/parent referrals are reviewed by People Ops before processing.

Restrictions:
- Re-referrals of candidates already in the ATS (last 12 months) do not qualify.
- Boomerangs (rehired former employees) refer-bonus 50% (since relationship pre-existed).
- Contractor-to-employee conversions of contractors known to referrer do not qualify.

## 4. Quality vs Quantity Safeguards

To prevent referral-spam (where employees submit dozens of low-quality resumes hoping one sticks):

- **Per-employee monthly cap:** 5 active referrals per month. Beyond cap, additional referrals enter the system but are flagged for recruiting prioritization decisions.
- **Quality score:** Each referrer's historical conversion rate (referral -> phone screen -> onsite -> offer -> hire) is visible in their referral dashboard. Below 5% phone-screen pass rate triggers a coaching note from recruiting.
- **Personal note required:** A referral must include a 2-3 sentence written endorsement. "Met them at university" is fine; empty endorsement is a flag.
- **Recruiter feedback loop:** Recruiters give written feedback on every referral so referrers improve.

```
REFERRER DASHBOARD
+----------------------------+
| Active referrals: 3/5      |
| Phone-screen pass: 67%     |
| Onsite pass: 40%           |
| Offer rate: 25%            |
| Hires (lifetime): 4        |
| Bonuses earned: $14,000    |
+----------------------------+
```

## 5. Anti-Bias and DEI Considerations

Referral programs amplify existing network composition. SalisAuto safeguards:

- **Standardized screening.** Referred and cold candidates enter the same structured interview process.
- **Blind resume review.** Names and pronouns removed before initial screen.
- **Diverse hire multiplier.** 1.25x bonus for hires from underrepresented groups (per local definitions and legal compliance by country).
- **Referrer composition tracking.** People Ops tracks who is referring and who is being hired; concentration triggers outreach to expand referrer base.
- **Network-expansion campaigns.** Quarterly campaigns inviting employees from underrepresented backgrounds to refer from their networks, sometimes with elevated bonuses.

Local legal compliance varies; UAE, Lebanon, Kazakhstan, Pakistan each have different protected-category frameworks. The DEI multiplier is implemented only where legally permissible.

## 6. Gaming Detection and Program Integrity

Patterns indicating gaming or abuse:

- Same referrer rapidly producing many referrals across unrelated roles.
- Candidate "discovered" by referrer but already in talent CRM from another source.
- Candidate referred days before tenure milestone (90-day or 12-month) to maximize tranche payouts before exit.
- Coordinated referrals across teams to game cap.

The recruiting platform runs monthly integrity reports flagging anomalies. People Ops investigates flagged cases; confirmed abuse forfeits bonus and is a documented performance issue.

Equally important: the program's integrity is the company's integrity. If the policy is followed inconsistently (one referrer paid, another not for similar circumstances), trust collapses. Written rules + consistent application matter more than perfect rules.

## Use Cases

**UC-1: Senior engineering hire in Almaty.** Existing AIFC engineer refers a former colleague for Senior IC role. Candidate completes structured interview, hired month 2. Referrer paid $1,500 at hire, $2,000 at day 90 (candidate still onboard and rated highly), $2,000 at month 12 = $5,500 total. Candidate becomes top-quartile performer.

**UC-2: Quality flag triggers coaching.** An employee submits 18 referrals in 3 months; phone-screen pass rate is 6%. Recruiting flags for coaching conversation - employee was casting wide net hoping for hits. Coaching focuses on quality endorsement; subsequent quarter shows 4 thoughtful referrals, 75% pass rate, 2 hires.

**UC-3: Diverse-hire multiplier in Pakistan.** Lahore-based employee refers a senior woman engineer for staff IC role. Standard bonus $8,500 + 1.25x diverse multiplier = $10,625 total. Hire onboards smoothly; diverse hiring rate in Pakistan office moves from 18% to 27% over 12 months partly due to expanded referral network.

## Related Topics

- Document 21: Remote-First Culture Design
- Document 23: Manager-of-Manager Development
- Document 24: Performance Calibration Process
- Document 25: Compensation Band Governance

## Sources

- LinkedIn Talent Solutions Referral Benchmark 2025
- SHRM referral program research
- SalisAuto People Ops Quarterly Review Q4 2025
- ATS analytics 2024-2025
- Internal hiring data and retention analysis

## Audiences

CHRO, Head of Talent Acquisition, Recruiting Managers, People Ops, All Managers, Finance (bonus accruals), DEI Council.
