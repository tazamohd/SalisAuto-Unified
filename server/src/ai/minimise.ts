/** Data minimisation for anything that leaves the process towards a model.
 *
 *  `docs/AI_GOVERNANCE.md` §3.2: contact details, national identifiers,
 *  addresses and payment references are personal data, and sending them to a
 *  sub-processor is a decision, not an implementation detail. The assistant
 *  does not need any of them to answer a workshop question, so they are
 *  removed before a tool result is shown to the model — by key, recursively,
 *  whatever endpoint the result came from. A VIN is a vehicle identifier the
 *  governance document names explicitly; the plate stays, because it is the
 *  handle a person uses to ask about a car.
 *
 *  Allow-listing would be stricter, but every collection presents a different
 *  shape and an allow-list would silently drop the fields the assistant needs;
 *  a deny-list keyed on the names the contract actually uses is the version
 *  that stays correct as collections are added, and `tests/ai-minimise.test.ts`
 *  pins the names.
 */

const PERSONAL_KEY =
  /^(phone|phones|mobile|whatsapp|email|emails|nationalid|iqama|idnumber|passport|address|addressar|street|district|postalcode|iban|bankaccount|accountnumber|cardnumber|dob|dateofbirth|birthdate|vin|password|passwordhash|token|otp)$/i

const PERSONAL_SUFFIX = /(phone|email|iban|nationalid|address)$/i

export function isPersonalKey(key: string): boolean {
  return PERSONAL_KEY.test(key) || PERSONAL_SUFFIX.test(key)
}

/** A deep copy of `value` with every personal key removed and long strings
 *  clipped. Depth-bounded: tool results are API responses, but a model must
 *  never be handed an unbounded structure. */
export function minimise(value: unknown, depth = 0): unknown {
  if (depth > 8) return '[truncated]'
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => minimise(item, depth + 1))
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      if (isPersonalKey(key)) continue
      out[key] = minimise(inner, depth + 1)
    }
    return out
  }
  if (typeof value === 'string' && value.length > 2000) return `${value.slice(0, 2000)}…`
  return value
}
