# Arabic and Right-to-Left Style Guide

| | |
|---|---|
| **Audience** | Translators, writers, designers, engineers writing user-visible strings |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_localization_strategy.md`, `03_translation_operations.md`, `../../a/05_UIUX/04_accessibility_rtl_and_localization.md` |

## Summary

Arabic is the primary locale, not a translation target. This guide covers voice and register, terminology, right-to-left layout, numerals and dates, and the specific mistakes that make a product read as foreign.

## Voice and register

The audience is a working garage: owners, advisors, technicians, and accountants. Write as a competent colleague would speak, not as a government circular would read.

| Do | Do not |
|---|---|
| Use the register a professional would use with a peer | Use heavy classical formality that reads as bureaucratic |
| Use the term the workshop floor actually uses | Use a formal equivalent nobody says aloud |
| Keep sentences short and direct | Build long subordinate constructions |
| Use the imperative for instructions | Hedge with elaborate politeness formulas |
| Address the reader directly | Use impersonal passive constructions throughout |

The most common failure is over-formality. A technician reading an instruction in stiff classical Arabic will parse it more slowly than the same instruction in the register they actually use.

## Terminology

Three categories, handled differently:

| Category | Rule | Example |
|---|---|---|
| Regulatory terms | Use the official term exactly. Never translate creatively | The tax authority's own terminology for invoicing |
| Trade terms | Use what the workshop says, even where a more formal term exists | The floor word for a job card, not a literal rendering |
| Product terms | Consistent throughout, defined once in the glossary, never varied for style | One word for "estimate", used everywhere |

Maintain a term base. The same concept translated three ways across three screens is the clearest sign of an unmanaged translation process, and users notice it faster than they notice a mistranslation.

Some borrowed technical terms are used in Arabic as-is by the trade. Forcing a translation where the loanword is standard makes the product harder to read, not more authentic.

## Layout

Right to left is a mirroring of the interface, not a change of text alignment.

| Element | Behaviour |
|---|---|
| Reading order | Right to left; the primary action sits where the eye lands first |
| Navigation | Mirrored |
| Progress and sequence | Mirrored, so a step indicator advances right to left |
| Icons with direction | Mirrored: back and forward arrows, indent, next and previous |
| Icons without direction | Not mirrored: a clock, a magnifier, a logo, a play control |
| Tables | Column order mirrored; numeric columns keep their alignment logic |
| Charts | Axis direction considered rather than assumed |
| Mixed content | Latin strings, plate numbers, and identifiers inside Arabic text need correct bidirectional handling |

Bidirectional text is where most implementations break. A vehicle identification number or a plate inside an Arabic sentence must render in the right order and stay selectable. Test this specifically; it will not surface in a screenshot review.

## Numerals, dates, and money

| Item | Convention |
|---|---|
| Numerals | Follow the platform's configured convention consistently. Do not mix Arabic-Indic and Western digits on one screen |
| Dates | Hijri alongside Gregorian where the interface shows both. Never assume one |
| Working hours | Support seasonal variants, including Ramadan |
| Currency | Saudi Riyal, with the amount and symbol placed per convention |
| Phone numbers | International format, preserved left to right within Arabic text |

## Strings that break translation

Engineers create most translation problems at the moment they write the string.

| Problem | Why it breaks | Instead |
|---|---|---|
| Concatenating sentence fragments | Word order differs; the assembled sentence becomes nonsense | Use a full templated string with named placeholders |
| Embedding a number without a plural rule | Arabic has more plural forms than English | Use the plural mechanism, not string arithmetic |
| Reusing one string in two contexts | The same English word needs two Arabic words | Separate keys, even where the source text is identical |
| Text baked into an image | Cannot be translated at all | Text in text |
| Assuming string length | Arabic often runs longer or shorter than English | Layouts that flex |
| No context on the key | The translator guesses | A description with every key |

## The tells of a badly localised product

Users identify a foreign product in seconds, usually from these:

- English left in place on secondary screens, error messages, and empty states.
- An interface translated but an invoice or a report still in English.
- Icons mirrored that should not be, or not mirrored that should be.
- A plate number rendering backwards inside a sentence.
- Two different words for the same thing on adjacent screens.
- Over-formal register that nobody speaks.
- Dates in Gregorian only.

## Review before release

Every Arabic release is reviewed by a native speaker who knows the trade, on a real device, in the actual interface rather than in a spreadsheet of strings. A translation reviewed only as a list of strings will pass while the screen it lands on is broken.

## Open items

- Confirm the platform's configured numeral convention and whether it is user-selectable `[to confirm]`.
- Confirm the term base location and its owner `[to confirm]`.
