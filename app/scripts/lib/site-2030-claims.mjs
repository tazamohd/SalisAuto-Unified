/** The published module count on the static 2030 site (`app/public/2030`).
 *
 *  Those pages are plain HTML and JS outside `src/`, so the claims gate never
 *  read them and the site kept a figure the registry had outgrown. Rather than
 *  list outgrown figures, this reads every number that stands on the word
 *  "modules" — in digits or spelled out, in either language — and compares it
 *  with the registry, so the next module added fails the build by itself. */

const EN_UNITS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }

/* Units as they appear before a feminine noun (وحدة), with common variants. */
const AR_UNITS = {
  إحدى: 1, احدى: 1, واحدة: 1, اثنتان: 2, اثنتين: 2, ثلاث: 3, أربع: 4, خمس: 5,
  ست: 6, سبع: 7, ثمان: 8, ثمانٍ: 8, ثماني: 8, تسع: 9,
}
const AR_TENS = { عشر: 20, ثلاث: 30, أربع: 40, خمس: 50, ست: 60, سبع: 70, ثمان: 80, تسع: 90 }

const toAscii = (digits) => digits.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))

const DIGITS = /([0-9]+|[٠-٩]+)\s+(?:permission\s+modules?|modules?|وحدة|وحدات)(?![\p{L}])/giu
const STAT = /<div class="k">(?:Modules|الوحدات)<\/div>\s*<div class="v">([0-9]+|[٠-٩]+)</gu
const EN_WORDS = new RegExp(
  `\\b(${Object.keys(EN_TENS).join('|')})(?:-(${EN_UNITS.slice(1).join('|')}))?\\s+(?:permission\\s+)?modules?\\b`,
  'gi',
)
const AR_WORDS = new RegExp(
  `(?:(${Object.keys(AR_UNITS).join('|')})\\s+و)?(${Object.keys(AR_TENS).join('|')})(?:ون|ين)\\s+(?:وحدة|وحدات)(?!\\p{L})`,
  'gu',
)

/** Every published module count in `text`, as `{ value, index, excerpt }`. */
export function moduleCounts(text) {
  const found = []
  const add = (match, value) => found.push({ value, index: match.index, excerpt: match[0] })
  for (const m of text.matchAll(DIGITS)) add(m, Number(toAscii(m[1])))
  for (const m of text.matchAll(STAT)) add(m, Number(toAscii(m[1])))
  for (const m of text.matchAll(EN_WORDS)) {
    add(m, EN_TENS[m[1].toLowerCase()] + (m[2] ? EN_UNITS.indexOf(m[2].toLowerCase()) : 0))
  }
  for (const m of text.matchAll(AR_WORDS)) add(m, AR_TENS[m[2]] + (m[1] ? AR_UNITS[m[1]] : 0))
  return found.sort((a, b) => a.index - b.index)
}
