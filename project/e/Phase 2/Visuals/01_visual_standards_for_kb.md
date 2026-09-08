# Visual Standards for the KB

| | |
|---|---|
| **Audience** | Writers, designer owning the asset stores, reviewers, translators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_screenshot_and_diagram_workflow.md`, `../Templates/01_article_template.md`, `../../Phase 4/Best Practices/01_writing_best_practices.md` |

## Summary

Images in the knowledge base exist to remove ambiguity, not to decorate. This standard says when an image earns its place, how screenshots are cropped, annotated, and themed, how diagrams are drawn, and what accessibility and brand rules apply. It follows the theme 15 style guide (one screenshot per significant UI moment, cropped, PNG, kebab-case names, alt text always) and the product's Design System v14.0.0, which is dark-first with a WCAG 2.1 AA target.

## When to use an image

| Use an image when | Do not use an image when |
|---|---|
| The action is ambiguous from text alone (which of two similar buttons) | The text already names the exact UI label |
| The reader must recognise a state (invoice status badge, ZATCA clearance result) | The image would only show a form the reader is already looking at |
| A flow spans more than one screen and a diagram shortens it | A decorative hero or logo is wanted |
| A table or chart in the product is the subject (income statement, AR aging) | Data in the image would be sample data that misleads |

Rule of thumb: one screenshot per significant UI moment, and never two screenshots in a row without text between them.

## Screenshot rules

| Rule | Standard |
|---|---|
| Crop | To the relevant region; full-window only when layout is the point |
| Annotation | Arrows or boxes only when the action is ambiguous; annotation colour is action orange `#F97316`; no free-hand |
| Theme | Dark mode is the default capture because the product is dark-first; provide a light variant when the article's audience is likely on light mode `[to confirm]` |
| Language | English capture for the English article; Arabic RTL capture for the Arabic article; never a translated overlay on an English capture |
| Data | Demo garage data only (the seeded demo tenants); never a real customer, plate, VIN, phone number, or invoice |
| Chrome | No browser tabs, bookmarks, or OS taskbar |
| Scale | Capture at 100% zoom on a 1440-wide viewport for desktop; device frame for technician mobile and customer PWA |
| Format | PNG, optimised (for example with `oxipng`); JPEG only for photographs |
| Size | Under 300 KB per image; under 1,600 px wide |
| Currency and dates | SAR amounts; Gregorian date with Hijri where the screen shows both |

## Diagram rules

| Kind | Tool | Notes |
|---|---|---|
| Simple sequence, three to six boxes | ASCII inside a code block | Renders everywhere, translates easily |
| Flow charts, sequence diagrams, entity relationships | Mermaid in a fenced block | Text-based, versioned with the article, bilingual by editing labels |
| Architecture with a hand-drawn feel | Excalidraw exported as SVG | Keep the source file in `visuals/` |
| Complex system diagrams | D2 or PlantUML, exported SVG | Only for internal or explanation pages |

Diagram content rules: label every arrow; one diagram per concept; no more than 12 nodes; brand palette only; portal and role names exactly as the product uses them; the existing `System_Architecture_Diagram.png` in `visuals/` is the reference for the architecture view until an SVG replaces it.

## Accessibility

1. Every image has alt text that states what the reader should notice, not "screenshot".
2. Colour is never the only carrier of meaning in annotations; pair with a number or label.
3. Contrast of annotation over image meets WCAG 2.1 AA (4.5:1 for text).
4. Diagrams provide a text equivalent in the surrounding paragraph or a caption.
5. Videos, when used, are under three minutes, captioned in Arabic and English, and never the only way to learn a task.

## Brand palette

| Use | Colour |
|---|---|
| Primary gradient (diagram headers, emphasis) | `#0A5ED7` to `#0BB3FF` |
| Deep navy (diagram backgrounds in dark theme, text on light) | `#0B1F3B` |
| Action orange (annotations, warnings, calls to action only) | `#F97316` |
| Neutral greys for boxes and lines | From the design system tokens `[to confirm]` exact values |

Orange is reserved for annotation and warnings; it is not a decorative accent.

## Bilingual and RTL

- Arabic screenshots are captured from the Arabic UI with RTL layout; mirroring an English capture is not acceptable.
- Diagrams in Arabic articles have Arabic labels; Mermaid supports this, so prefer Mermaid over raster diagrams for anything that will be paired.
- Callout numbering runs right to left in Arabic captures.

## Portal-specific notes

| Portal | Capture guidance |
|---|---|
| Main dashboard | Desktop, dark theme, sidebar visible when the menu path matters |
| Technician portal (desktop and mobile) | Mobile captures in a device frame; show GPS clock-in and photo documentation states |
| Customer portal and customer mobile PWA | Light theme allowed if the portal defaults to light `[to confirm]`; show the tracking link and Pay Now state as they are today |
| Vendor, purchase agent, parts network, kiosk | Desktop; label the portal in the caption because chrome differs |

## Review checklist

- [ ] Image is necessary (see table above).
- [ ] Cropped, annotated only where needed, orange annotation.
- [ ] Demo data only; no personal data.
- [ ] Correct language and theme for the article.
- [ ] PNG under 300 KB; kebab-case name; alt text present.
- [ ] Registered in the asset register (see `02_screenshot_and_diagram_workflow.md`).

## Open items

- `[to confirm]` Default capture theme (dark proposed) and whether light variants are required.
- `[to confirm]` Exact neutral grey tokens from Design System v14.0.0.
- `[to confirm]` Customer portal default theme.
