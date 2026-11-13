/** Which Latin text is *correct* on an Arabic page.
 *
 *  Two checks ask whether English is left in the Arabic UI — `check-i18n`
 *  statically, `audit-arabic` in a real browser — and both have to agree on
 *  what does not count: a brand, a person's name, a plate, an amount, an email.
 *  One module answers it, so the two gates cannot drift into different
 *  definitions of "fully Arabic". The named terms live in
 *  `scripts/arabic-audit-allow.json`, each group with its reason. */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const allow = JSON.parse(readFileSync(resolve(here, '../arabic-audit-allow.json'), 'utf8'))

/** Every allowlisted term; keys starting with `$` are the reasons. */
export const ALLOWED = new Set(
  Object.entries(allow)
    .filter(([key]) => !key.startsWith('$'))
    .flatMap(([, terms]) => terms)
)

/** Shapes that are data by construction, never UI copy. */
export const DATA_SHAPES = [
  /^[+A-Z0-9][A-Z0-9 ._/#:+-]*$/, // codes, plates, SKUs, acronyms, masks: INV-2026-0142, RUH 4821, 1010XXXXXX
  /^\(?-?[\d,.]+K?\s?SAR(\/hr)?\)?$/, // an amount in the app's suffix form ("1,840.00 SAR"), kept Latin in Arabic too
  /^SAR\s?[\d,.-]+$/, // the design fixtures' older prefix form ("SAR 1,840")
  /^\(SAR\)$/, // a column-unit suffix
  /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/, // email
  /^[\w-]+(\.[\w-]+)+$/, // a bare domain: company.com
  /^(https?:\/\/|www\.)\S+$/, // url
  /^[\w.-]+\.(pdf|jpe?g|png|xlsx?|csv|docx?|zip)$/i, // filename
  /^[+-]?[\d.,]+\s?%?\s?(km|kg|kWh|kW|MW|MB|KB|GB|L|ml|mm|PSI|psi|RH|rpm|V|A|°C)$/, // a reading in an SI or trade unit, kept Latin like "km"
]

const exemptPart = (text) => {
  const bare = text.replace(/^#\d+\s+/, '') // a rank: "#1 Yousef Al-Otaibi"
  return ALLOWED.has(bare) || DATA_SHAPES.some((re) => re.test(bare))
}

/** True when `text` may stay Latin on an Arabic page. A line joined with " · "
 *  — "A3F8B2C1 · Ahmed Al-Rashid" — is exempt only when every part is; one
 *  English word in it still counts. */
export function isExempt(text) {
  const parts = text
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean)
  return parts.length > 0 && parts.every(exemptPart)
}
