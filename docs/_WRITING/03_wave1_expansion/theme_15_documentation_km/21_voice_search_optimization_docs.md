# Voice-Search Optimization for Documentation

## Executive Summary

By 2026 an estimated 38% of SalisAuto customer queries in KSA reach the brand through voice assistants — primarily Google Assistant (in Arabic and English), Alexa-powered car infotainment, and Apple Siri shortcuts. Documentation written for keyword search misses voice queries entirely. This document defines the SLIS-GMS approach to voice-search optimization (VSO): conversational question framing, FAQ schema markup, ArabicASR-friendly transliteration handling, brand-name pronunciation guides, and the "30-word answer" rule. Sites and docs updated to VSO standard show 4.2x increase in featured snippet capture and 27% lift in voice-driven first-time-visitor bookings.

## Table of Contents

1. Voice Search vs Keyword Search
2. Question-Framed Headings
3. Structured Data — FAQ and HowTo Schema
4. Arabic Voice Search Nuances
5. The 30-Word Answer Rule
6. Measurement & Iteration
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Voice Search vs Keyword Search

Keyword query: "AC repair Riyadh price." Voice query: "How much does it cost to fix my car AC in Riyadh?" Voice queries are longer (8-12 words vs 3-4), question-formed, and conversationally phrased. Voice assistants typically read ONE answer — the featured snippet. So winning voice means winning position zero.

Implications for documentation:

- Headings should mirror full questions, not nouns
- First paragraph after the heading should answer in 30-50 words
- Avoid jargon; use spoken-language vocabulary
- Include location and price modifiers in answers
- Use natural conjunctions ("and", "but", "so") that read aloud well

## 2. Question-Framed Headings

Compare:

| Keyword Style | Voice Style |
|---------------|-------------|
| "AC Repair Pricing" | "How much does AC repair cost?" |
| "EV Charging Hours" | "When can I charge my EV at SalisAuto?" |
| "Warranty Claims Process" | "How do I file a warranty claim?" |
| "Booking Availability" | "Can I book a service appointment for tomorrow?" |

All SLIS-GMS customer-facing docs are rewritten using question-framed headings. Internal technical docs may keep noun headings.

## 3. Structured Data — FAQ and HowTo Schema

```
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [{
    "@type": "Question",
    "name": "How long does an oil change take at SalisAuto?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "An oil change at SalisAuto takes about 25-40 minutes
               depending on vehicle and oil grade. Most customers book
               online and wait in the lounge."
    }
  }, ... ]
}
</script>
```

HowTo schema marks step-by-step content (e.g., "How to book your first service") so assistants can read sequenced answers. SalisAuto sitemap pings Google daily; structured data validates via Rich Results Test before publish.

## 4. Arabic Voice Search Nuances

Arabic ASR has notable error patterns: clipped definite articles, transliteration of brand names, dialect mismatch (MSA training data vs Saudi spoken dialect). VSO discipline:

- Provide both MSA and Saudi-dialect FAQ variants where intent diverges
- Document brand pronunciation: "SalisAuto" -> "ساليس أوتو" with diacritics
- Avoid English loan-words where Arabic equivalent reads naturally
- Use right-to-left correct numerals (Arabic-Indic) selectively — modern queries use Western numerals
- Test queries against Google Search Console "Arabic" filter monthly

## 5. The 30-Word Answer Rule

Featured snippets typically pull a 29-40 word block. SLIS-GMS standard: write a clean 30-word answer in the first paragraph after each question heading, then expand below.

```
H2: How do I book an AC service at SalisAuto?

(30-word answer)
You can book an AC service at SalisAuto online at salisauto.sa/book,
through our app, or by calling 920000000. Most branches offer
same-day appointments in summer; weekday afternoons usually have
shortest waits.

(Then expand below: branches, pricing, what to expect, etc.)
```

Editorial reviewers check word count and answer completeness before merging documentation PRs.

## 6. Measurement & Iteration

| Metric | Source | Cadence |
|--------|--------|---------|
| Featured snippet count | SEMrush / Ahrefs | Weekly |
| Voice query share | Google Search Console (paragraph queries) | Monthly |
| Booking attribution | Last-touch + voice | Monthly |
| Question coverage rate | Internal FAQ matrix | Quarterly |
| Answer freshness | Doc last-modified < 12 months | Quarterly |

Documentation team meets monthly with SEO and Customer Support to align new questions surfacing in tickets with FAQ coverage.

## Use Cases

**UC-1 — Summer AC Surge Voice FAQ.** Pre-summer launch of 24 question-framed FAQ pages on AC repair. Featured snippet captures rose from 4 to 31 in 8 weeks. Attributed +1,800 bookings in the 90-day window.

**UC-2 — Arabic Dialect Test.** A/B test of MSA vs Saudi-dialect FAQ variants on "EV charging" topic. Saudi-dialect variant captured 38% more voice traffic. Standard updated to favour dialect for high-volume topics.

**UC-3 — Booking Bot Integration.** Voice assistant intents wired into the booking bot; "Hey Google, book me an oil change at SalisAuto" works end-to-end. 2025 saw 4,200 successful voice bookings.

## Related Topics

- `theme_15_documentation_km/14_seo_content_strategy.md`
- `theme_15_documentation_km/22_internal_search_optimization.md`
- `theme_05_customer_lifecycle/booking_journey.md`

## Sources

- Google Search Central — Voice Search Best Practices
- Schema.org FAQPage and HowTo specifications
- Internal SalisAuto Arabic Style Guide v2.4
- Brightlocal Voice Search Studies 2024
- SLIS-GMS Documentation Standard SLIS-GMS-DOC-021

## Audiences

Documentation Lead, SEO Lead, Customer Support Lead, Arabic Localization Editor, Web Engineering, Marketing.
