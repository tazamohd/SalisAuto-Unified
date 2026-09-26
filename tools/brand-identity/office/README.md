# Editable Office templates

`deck.js` writes the company-profile deck in EN and AR (`pptxgenjs`), with five brand slide
masters: Title, Content, Content (mist), Section and Closing. They appear as layouts in
PowerPoint. The Arabic deck is right-to-left throughout.

`docs.js` writes A4 Word templates (`docx`): letterheads EN/AR, quotation, bilingual
tax-invoice layout, and a report with Heading 1/2 styles.

Both read images from `img/`. Build that folder first: `python3 prep_images.py`
(it needs `../logo/sheets.py` to have run once, for the pattern backgrounds).

```bash
npm install pptxgenjs docx
python3 prep_images.py
node deck.js && node docs.js      # -> out/
```

Fonts: titles use Montserrat (EN) and Noto Sans Arabic (AR), both free from Google Fonts,
so install them on machines that edit the files. Body text is Arial, which ships with
Office and covers Arabic, so layouts hold even without the brand fonts.
