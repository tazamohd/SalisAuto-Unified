/** Canonical forms for the identity fields the registry refuses duplicates on
 *  (audit H4/B1): a customer's phone, a vehicle's plate, a part's SKU.
 *
 *  The canonical form is **stored** (`phone_normalized`, `plate_normalized`,
 *  `sku_normalized`, `drizzle/0170`) and unique per tenant, so `0500000001`
 *  and `+966 50 000 0001` are one phone and `AUDIT 0001` / `audit 0001` one
 *  plate. The raw value the user typed is kept untouched in the original
 *  column — the canonical column is derived, never shown back.
 *
 *  `drizzle/0170`'s backfill re-implements these two functions in SQL. A
 *  change here without the matching change there splits the rule in two, so
 *  `identity-uniqueness.test.ts` pins the pairs the audit named against the
 *  migrated database.
 */
import { normalizeMsisdn } from './integrations/messaging'

/** The phone in E.164 (`+9665XXXXXXXX`), or null for a value that does not
 *  read as a number. Built on `normalizeMsisdn`, the Saudi-first reading the
 *  messaging ledger has always used (`05…` and `5…` are Saudi; an explicit
 *  country code is kept), so a customer's stored identity and the number a
 *  reminder is sent to cannot disagree about what the phone *is*. */
export function normalizePhoneE164(raw: string): string | null {
  const digits = normalizeMsisdn(raw)
  return digits ? `+${digits}` : null
}

/** A plate or SKU's canonical form: trimmed, inner whitespace collapsed to one
 *  space, upper-cased. Null for an empty value, so an absent code never equals
 *  another absent code. Arabic letters have no case and pass through. */
export function normalizeIdentityCode(raw: string): string | null {
  const collapsed = raw.replace(/\s+/g, ' ').trim().toUpperCase()
  return collapsed === '' ? null : collapsed
}
