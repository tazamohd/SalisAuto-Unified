# Phase 2 / Templates — Index

This folder holds the templates every SALIS AUTO knowledge base article is written from. Each template fixes the section order, the front matter, and the writing rules for one article type, so that articles are consistent whether they are written by a technical writer, a support agent, or a product manager. Readers: anyone writing or reviewing a KB article.

| File | What it covers |
|---|---|
| `01_article_template.md` | The base template (front matter, summary, body, related, open items) and its tutorial, reference, and explanation variants |
| `02_how_to_and_runbook_templates.md` | The how-to template used for the 66 seed how-to articles and the internal runbook template for operations |
| `03_faq_and_release_note_templates.md` | FAQ entry template, troubleshooting table template, and customer-facing and internal release-note templates |

## Using a template

1. Copy the template block into a new file named per the naming rules.
2. Fill the front matter first; the pipeline rejects missing mandatory tags.
3. Write the body; delete any section that is genuinely empty rather than leaving a placeholder.
4. Run the reviewer checklist at the end of the template.

See also: `../Structure/` (where the article lives and what tags it carries), `../Visuals/` (images in articles), `../../Phase 4/Best Practices/01_writing_best_practices.md` (voice and tone).
