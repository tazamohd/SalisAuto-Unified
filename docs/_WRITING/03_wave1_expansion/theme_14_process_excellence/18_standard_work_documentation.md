# Standard Work Documentation: SOP Design and Visual Standards

## Executive Summary

Standard work is the current best-known way to perform a task safely, at quality, in time. It is the baseline from which kaizen happens — if there is no standard, improvement is impossible to measure. For SalisAuto, standard work covers customer-greeting at reception, RTO write-up by advisors, technical procedures in the bay, parts picking, QA inspection, vehicle hand-back and many others. This document specifies the SalisAuto standard-work system: the SOP design template, visual-standard format (one-page, photographs, bilingual), versioning, training and certification, audit, and the operational discipline that prevents SOPs from becoming "documents in a drawer".

## Table of Contents

1. The Case for Standard Work
2. SOP Design: Template and Format
3. Visual Standards: One-Page, Bilingual
4. Versioning, Approval and Distribution
5. Training, Certification and Audit
6. Continuous Improvement Cycle
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. The Case for Standard Work

A workshop without standard work has 12 technicians doing the same job 12 different ways. Quality is high-variance, training takes longer, customer experience is unpredictable, and improvement is impossible — there is nothing to compare against. Toyota's foundational insight: **there can be no improvement without a standard**.

Standard work is not bureaucratic. The best SOPs are short, visual, written by the people who do the work, frequently improved, easy to access. Bureaucratic SOPs are written once by someone who doesn't do the work, never updated, and stored where no one reads them.

The SalisAuto principles:

1. **Written by practitioners, reviewed by experts.** The bay technician drafts the technical SOP; the master technician reviews.
2. **One page when possible.** If a process can't fit on one page, it should usually be split.
3. **Visual first, words second.** Photographs and diagrams carry more meaning than paragraphs.
4. **Bilingual.** Arabic and English side by side, or selectable.
5. **Living.** Each SOP shows its last review date; old SOPs are flagged.
6. **Owned.** Each SOP has a named author and a named reviewer.

## 2. SOP Design: Template and Format

The standard SalisAuto SOP template:

```
+--------------------------------------------------+
| Title (English)                                  |
| Title (Arabic)                                   |
| SOP-ID    Version 2.3    Updated 2026-03-12      |
| Owner: M. Al-Otaibi      Reviewer: K. Aslan      |
+--------------------------------------------------+
| PURPOSE (1-2 sentences)                          |
| SCOPE (what's in / out)                          |
| PREREQUISITES (skills, tools, parts, PPE)        |
+--------------------------------------------------+
| STEP 1: Action                  | Photo/Diagram  |
| STEP 2: Action                  | Photo/Diagram  |
| STEP 3: Action                  | Photo/Diagram  |
| ...                             | ...            |
+--------------------------------------------------+
| QUALITY CHECKS (verification)                    |
| COMMON DEFECTS & PREVENTION                      |
| SAFETY NOTES                                     |
+--------------------------------------------------+
| RELATED SOPs                                     |
| REFERENCES (OEM, regulatory)                     |
+--------------------------------------------------+
```

### Step grammar

Each step uses a controlled grammar:

- Verb in imperative (Action): "Apply", "Verify", "Torque", "Open".
- Object (the thing): "the brake-bleed nipple", "the M10 bolt".
- Specification (where applicable): "to 25 Nm ± 2".
- Tool / part referenced by SLIS-GMS part-ID or tool-ID.

Example:

> Step 5. Torque the wheel-hub bolts to 110 Nm in star sequence (tool-T-104).

### What goes on the photo

Photographs are taken in the SalisAuto inspection-bay lighting (see `theme_13_hardware_infrastructure/18_workshop_lighting_design.md`) for consistent color and visibility. Annotations are red circles, yellow arrows, and brief callout text. Never branded uniforms in the frame (privacy and consistency).

## 3. Visual Standards: One-Page, Bilingual

Beyond procedural SOPs, **visual standards** show the desired end-state — a "this is what good looks like" reference. Common examples:

- "Customer reception desk — closing-time state."
- "Bay tool board — at start of shift."
- "Loaner vehicle — handed back state."
- "Parts cage — bin labeling."

Visual standard format:

```
+--------------------------------+
|  GOOD                          |
|  [Photograph of desired state] |
+--------------------------------+
|  NOT GOOD                      |
|  [Photograph with annotations] |
+--------------------------------+
|  Why it matters                |
|  Reference SOP                 |
+--------------------------------+
```

The "not good" photograph is essential. Showing only "good" leaves ambiguity; showing the contrast removes it.

### Bilingual layout

The Arabic title appears at top right; English at top left. Step text is laid out side-by-side. Hyphenation and line-breaks are carefully managed to keep equivalent steps on the same line height.

```
   استبدال زيت المحرك                  Engine Oil Replacement

   1. ارفع السيارة                    1. Raise the vehicle
   2. أزل المسمار                      2. Remove the drain bolt
   ...                                 ...
```

## 4. Versioning, Approval and Distribution

### Versioning

SOPs live in SLIS-GMS Documents module with full version history. Every change has:

- A version number (semver: major.minor.patch).
- An author and reviewer.
- A change reason and change summary.
- A diff against the previous version.

Major version bump = process changed (re-train all). Minor = clarification or improved photo (notify all). Patch = typo (no re-training).

### Approval

The approval chain is shorter than most enterprises and faster than most authors expect:

- Workshop SOPs: author + master tech + workshop manager.
- Cross-network SOPs: author + functional director + central ops.
- Safety-critical SOPs: + safety officer + (where applicable) compliance.

Target SLA: minor changes approved in 48h. Bureaucracy that takes weeks kills the kaizen loop.

### Distribution

- Searchable in SLIS-GMS portal.
- QR codes on bay walls link to the active SOPs for that bay's typical work.
- New versions push to bay tablets.
- Mobile app version available for field-service technicians.

### Localisation

SalisAuto is bilingual KSA-first. Future expansion (UAE, Egypt) will localise — separate documents track localisation per `theme_15_documentation_km/20_glossary_expansion_management.md`.

## 5. Training, Certification and Audit

### Training

New technicians work through a structured curriculum:

- Week 1: shadow + read all Bronze SOPs.
- Week 2: supervised execution; sign-off on Bronze certifications.
- Month 2-3: Silver SOPs.
- Month 6+: Gold and specialisations.

Each certification is tracked in SLIS-GMS HR module; expirations alert proactively.

### Audit

- **Self-audit:** technician self-checks against the SOP for the first 10 RTOs after training.
- **Peer audit:** monthly, a peer follows the SOP during a real job, scores adherence.
- **Internal audit:** quarterly, quality team random-samples 5 jobs/site/quarter.
- **External audit:** annually, by certified third party for safety-critical procedures.

Adherence score per SOP is tracked. Low adherence is rarely "lazy technicians" — usually it indicates a bad SOP (unclear, impractical, missing tools).

```
   Adherence score < 80%   -> SOP review (often: rewrite needed)
   Adherence score 80-95%  -> normal monitoring
   Adherence score > 95%   -> SOP is well embedded; revisit annually
```

### Andon link

A pulled andon related to a process question is implicit feedback on the SOP — every red andon "process category" should be reviewed against the SOP.

## 6. Continuous Improvement Cycle

Standard work is not static. The cadence:

### Weekly

- Workshop manager + master tech review last week's andon Pareto.
- SOPs implicated by 2+ signals get a "kaizen tag".
- Author proposes a change; approved fast.

### Monthly

- Each shop runs a kaizen session — 60 minutes, 4-6 people.
- One SOP improvement is committed.
- A short before/after note goes into the SOP version history.

### Quarterly

- Network-wide review of "most-improved" SOPs.
- Best practices propagate.
- Process council closes "kaizen tags" that haven't been resolved.

### Annually

- Every SOP reviewed regardless of activity.
- Stale SOPs retired (and the corresponding work either standardised differently or formally discontinued).

```
   Standard Work
       |
   (Andon, Audit, Customer feedback)
       |
   Hypothesis -> Trial in one bay -> Measure
       |
   Update Standard Work -> Train all
       |
   (loop)
```

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Brake-fluid SOP revision.** Tech-4 pulls andon: the SOP's photograph of the bleeder fitting is on a 2018 model; the 2024 model is different. Master tech updates the SOP with the new photo, bumps minor version, retrains shift in 10 minutes at next huddle. Future technicians no longer guess.

**Use case 2 — Customer hand-back consistency.** Reception staff at different workshops were handing keys back with different scripts. The "customer hand-back" visual standard (one page, bilingual, photo of desired state) was published. NPS for hand-back step rose 6 points within 2 quarters; advisor onboarding time dropped from 3 weeks to 1.

**Use case 3 — Safety procedure adherence.** Internal audit found 70% adherence to the HV-isolation SOP. Investigation: the lock-out cabinet was 12m from the bay — too far. Cabinet relocated to 2m. Adherence rose to 98%. The right move was not "punish the technicians"; it was "fix the standard so it can be followed".

### Related topics

- `16_andon_visual_management.md` — Andon as feedback into SOPs.
- `17_kpi_dashboard_design.md` — SOP adherence as a Tier-2 metric.
- `19_lean_office_administrative_processes.md` — Standard work for admin.
- `theme_15_documentation_km/16_docs_branding_marketing.md` — Internal SOPs vs public docs.

### Sources

- Liker, *The Toyota Way*.
- Mike Rother, *Toyota Kata*.
- Spear, *The High-Velocity Edge*.
- Imai, *Kaizen* and *Gemba Kaizen*.
- SalisAuto Workshop Operating System v3.0.

### Audiences

- Workshop managers and supervisors
- Master technicians (SOP authors)
- Quality and training teams
- Compliance officers
- SLIS-GMS Documents engineers
