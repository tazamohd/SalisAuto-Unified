# Localization Strategy

| | |
|---|---|
| **Audience** | Product, regional leads, marketing, engineering |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_arabic_rtl_style_guide.md`, `03_translation_operations.md`, `../../d/16_Globalization_Localization_Strategy/` |

## Summary

Localisation is not translation. Translation converts strings; localisation makes a product feel as though it was built where it is being used. SALIS AUTO was built Arabic-first for Saudi Arabia, which means the harder half of the work was done at the start rather than retrofitted.

## The four layers

| Layer | What it covers | Cost of getting it wrong |
|---|---|---|
| Language | Strings, and their tone and register | The product reads as foreign |
| Layout and format | Text direction, numerals, dates, currency, addresses, phone formats | The product looks broken |
| Regulation | Tax, invoicing, employment, data protection | The product is unusable, or illegal |
| Culture and practice | Calendars, working hours, seasonal patterns, how business is actually done | The product is technically correct and practically wrong |

The fourth layer is what separates a localised product from a translated one. A garage system that does not understand Ramadan working hours, Hijri dates, or the seasonal pattern of air-conditioning work is not localised for this market however good its Arabic is.

## Current position

| Aspect | State |
|---|---|
| Interface languages | Seven: English, Arabic, French, Spanish, German, Chinese, Hindi |
| Primary locale | Arabic, right to left |
| Translation coverage | Over 2,000 keys, covering the interface |
| Regulatory localisation | Saudi Arabia: e-invoicing, tax, employment, data protection |
| Calendar | Hijri alongside Gregorian |
| Currency | Saudi Riyal, with multi-currency support for wider deployment |

Arabic is not a translation target. It is the primary locale, and English is the secondary one. That ordering shapes every decision in the other two documents in this pack.

## Why more than two languages

The Kingdom's workshop workforce is multilingual. The seven languages reflect the people who actually work in a garage, not a market expansion plan. A technician who reads the job card in the language they think in makes fewer mistakes, and the mistake a technician makes is expensive.

## Deciding to add a language

| Question | Threshold |
|---|---|
| Who needs it, and for which surface? | A workforce language may need only the technician surface, not the accounting module |
| How many users? | Enough to justify the ongoing maintenance, not just the initial translation |
| Which surfaces? | Full interface, or the operational subset a worker touches |
| Who reviews it? | A native speaker who knows the trade. Without one, do not start |
| What is the ongoing cost? | Every new string must now be translated seven or eight times, forever |

The last question is the one most often skipped. Adding a language is not a project; it is a permanent increase in the cost of every future feature.

## Deciding to enter a market

A new country is a much larger commitment than a new language, because it adds the regulatory layer.

| Requirement | Must be resolved before first sale |
|---|---|
| Invoicing and tax regime | The equivalent of e-invoicing must be understood and buildable |
| Data protection regime | Including any data residency requirement |
| Employment law | If the product handles payroll there |
| Payment rails | Local methods supported |
| Language | Which may be a dialect rather than a new language |
| Entity and tax presence | Whether a legal presence is required |
| Support | Hours and language coverage |
| First customers | At least two design partners identified |

The sequence used is Kingdom cities first, then Gulf markets, then the wider region. Regulatory work precedes sales in every case, because selling into a market whose invoicing requirement we cannot meet produces refunds and reputational damage.

## What travels and what does not

**Travels well:** the workshop workflow itself. A job card, an estimate, an approval, and an invoice are the same shape in every market. So is the operational pain.

**Does not travel:** the compliance layer, the payment methods, the calendar and working-hours assumptions, the customer communication norms, and the vocabulary of the trade.

This split is the reason expansion is feasible at all: the expensive part, the workflow, is already built, and the per-market work is a known list.

## Anti-patterns

- Treating Arabic as a translation of the English rather than the primary locale.
- Adding a language without a native reviewer who knows the trade.
- Localising the interface but not the invoice, which is the document the customer actually keeps.
- Entering a market on sales enthusiasm before the regulatory work is done.
- Assuming Gulf markets are one market. They share a language and differ in regulation.

## Open items

- Confirm which of the seven languages have full coverage and which are partial `[to confirm]`.
- Confirm the next target market and whether its regulatory work has begun `[to confirm]`.
