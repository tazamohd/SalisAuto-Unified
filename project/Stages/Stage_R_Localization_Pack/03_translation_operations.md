# Translation Operations

| | |
|---|---|
| **Audience** | Engineering, product, localisation owner, translators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_localization_strategy.md`, `02_arabic_rtl_style_guide.md`, `../../d/16_Globalization_Localization_Strategy/` |

## Summary

The pipeline from a new string to a shipped translation across seven languages, who does what, how quality is checked, and how the backlog is prevented from growing. Seven languages means every new user-visible string carries a multiplier, which is why the process has to be routine rather than heroic.

## The pipeline

1. **A string is written** in the source language with a key, a description of its context, and any placeholders named rather than positional.
2. **It enters the translation set** automatically as part of the build rather than by someone remembering.
3. **It is translated**, Arabic first because Arabic is the primary locale and the other languages benefit from the decisions made there.
4. **It is reviewed** by a native speaker with trade knowledge.
5. **It is checked in context**, on a real screen, not in a spreadsheet.
6. **It ships** with the feature, not after it.

The sixth point is the one that decides whether a backlog forms. A feature that ships with English placeholders "to be translated later" creates a debt that is never scheduled.

## Roles

| Role | Responsibility |
|---|---|
| Engineer | Writes translatable strings with context; never concatenates; never hard-codes |
| Product | Decides which surfaces need which languages |
| Localisation owner | Owns the term base, the pipeline, and the backlog |
| Translator | Produces the translation within the style guide |
| Reviewer | Native speaker with trade knowledge; reviews in context |
| Quality | Confirms layout, bidirectional rendering, and formats on a real device |

The reviewer is the role most often skipped and the one that matters most. A translator without trade knowledge produces correct language that a workshop does not use.

## Tooling requirements

| Requirement | Why |
|---|---|
| Keys extracted automatically from the build | Manual extraction always drifts |
| Context and description carried with every key | Otherwise the translator guesses |
| Term base enforced | Prevents three words for one concept |
| Translation memory | Reduces cost and improves consistency across seven languages |
| Screenshots or in-context preview | The only reliable way to catch layout problems |
| Missing-string report per language | The backlog made visible |

## Quality checks

| Check | What it catches |
|---|---|
| Completeness by language and surface | English left in place |
| Term base compliance | Inconsistent terminology |
| Placeholder integrity | A lost or reordered placeholder, which breaks at runtime |
| Plural handling | Arabic plural forms mishandled |
| Layout in right to left | Mirroring errors, overflow, truncation |
| Bidirectional rendering | Plates, identification numbers, and phone numbers inside Arabic text |
| Format checks | Dates, numerals, currency |
| Device review | Problems invisible in a browser at desktop width |

## Preventing a backlog

| Practice | Effect |
|---|---|
| Ship translations with the feature | The backlog never forms |
| Block release on missing primary-locale strings | Arabic is not optional |
| Report missing strings per language on every build | Makes drift visible immediately |
| Batch secondary languages | Weekly rather than per change, to control cost |
| Review the backlog weekly | An unreviewed backlog only grows |
| Retire unused strings | The set should shrink as well as grow |

A useful rule: the primary locale blocks release; secondary locales run on a defined cadence with a maximum acceptable lag. Treating all seven identically makes every release slow; treating none of them as blocking makes the product half-translated.

## Cost

Seven languages multiply every string. Controls that work:

- Fewer, better strings. Reviewing user-visible text for necessity reduces cost more than negotiating rates.
- Translation memory, which makes repeated phrasing nearly free.
- Batching secondary languages.
- Not translating what does not need translating: internal administration screens used only by our own staff.
- Deciding surface by surface, so a workforce language covers the technician surface without covering the accounting module.

## When a language is added

1. Confirm the ongoing cost is accepted, not just the initial translation.
2. Identify the native reviewer with trade knowledge before starting.
3. Decide which surfaces are in scope.
4. Translate, review, and check in context.
5. Add it to the missing-string report and the release cadence.
6. Set a review point after three months to confirm it is being used.

A language nobody uses is a permanent cost. Reviewing that decision is legitimate.

## Open items

- Confirm the translation tooling in use and whether in-context preview is available `[to confirm]`.
- Confirm the current lag between primary and secondary locale coverage `[to confirm]`.
- Confirm which surfaces each of the seven languages covers `[to confirm]`.
