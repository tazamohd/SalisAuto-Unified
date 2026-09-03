/**
 * PCI payload scrubber.
 *
 * The service-layer counterpart to migration 0003_external_payload_pci_guard.
 * Every webhook payload destined for `wallet_external_movements.rail_payload`
 * MUST be passed through `scrubRailPayload()` before INSERT.
 *
 * The DB trigger is a backstop — a Luhn-passing PAN that slips past this
 * scrubber would still be rejected at the database. But surfacing
 * `PciViolationError` at the service layer is faster, attributable, and
 * gives us a clear forensic audit trail per Plan SEC-S2.
 *
 * What we strip:
 *   - Any string-shaped value at any depth in the JSON whose digit-only
 *     content is 13-19 chars AND passes the Luhn (mod-10) check  →  redact
 *   - Keys with names matching CARD_FIELD_BLOCKLIST  →  redact regardless
 *   - Strings containing inline patterns like "4111-1111-1111-1111"
 *     embedded in larger text  →  redact via regex sweep
 *
 * What we DO NOT strip:
 *   - Card brand / last4 (e.g. "visa", "4242") — these are not PCI by
 *     themselves and rails routinely return them for receipt rendering.
 *   - Timestamps, IDs, amounts — only fields that look like PAN/CVV/expiry.
 *
 * Redaction is in-place via deep clone, leaving "[REDACTED]" sentinel values
 * so the absence of the field is visible to operators.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const REDACTED = "[REDACTED]";

/**
 * Field names that always get redacted regardless of content. Case-insensitive
 * exact match on the key. The list is conservative — adding a brand-new
 * name here is cheap; missing one is a PCI incident.
 */
const CARD_FIELD_BLOCKLIST = new Set<string>([
  // PAN variants
  "pan",
  "card_number",
  "cardnumber",
  "cc_number",
  "ccnumber",
  "creditcard",
  "credit_card",
  "number",
  "primary_account_number",
  // CVV variants
  "cvv",
  "cvv2",
  "cvc",
  "cvc2",
  "csc",
  "security_code",
  "card_code",
  // Expiry / track / pin
  "exp",
  "expiry",
  "expiration",
  "exp_month",
  "exp_year",
  "expiration_month",
  "expiration_year",
  "track",
  "track1",
  "track2",
  "pin",
  "pin_block",
]);

/**
 * Match candidate digit runs in a longer string. 13-35 chars of digits +
 * single spaces/hyphens; we then strip separators and Luhn-check.
 */
const DIGIT_RUN_REGEX = /[0-9][0-9 -]{11,35}[0-9]/g;

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Scrub a webhook payload. Returns a NEW object — never mutates the input.
 *
 * Pure function. Safe to call multiple times; idempotent.
 *
 * @example
 *   const safe = scrubRailPayload(rawWebhook);
 *   await db.insert(walletExternalMovements).values({ ..., railPayload: safe });
 */
export function scrubRailPayload(
  input: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (input === null || input === undefined) {
    return null;
  }
  return scrubValue(input, []) as Record<string, unknown>;
}

/**
 * For testing / forensics: returns true iff the input would have been
 * mutated by `scrubRailPayload`. Does not redact.
 */
export function payloadContainsCardData(
  input: Record<string, unknown> | null | undefined,
): boolean {
  if (input === null || input === undefined) {
    return false;
  }
  return detectCardData(input, []);
}

/**
 * Exposed for unit testing. True if the digit string is a Luhn-valid
 * 13-19-digit PAN candidate.
 */
export function looksLikePan(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19) {
    return false;
  }
  if (!/^[0-9]+$/.test(digits)) {
    return false;
  }
  return luhnCheck(digits);
}

// ─────────────────────────────────────────────────────────────────────────────
// Internals
// ─────────────────────────────────────────────────────────────────────────────

function scrubValue(value: unknown, keyPath: readonly string[]): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item, idx) => scrubValue(item, [...keyPath, String(idx)]));
  }

  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (CARD_FIELD_BLOCKLIST.has(k.toLowerCase())) {
        out[k] = REDACTED;
        continue;
      }
      out[k] = scrubValue(v, [...keyPath, k]);
    }
    return out;
  }

  if (typeof value === "string") {
    return scrubString(value);
  }

  if (typeof value === "number") {
    // Numbers don't usually get encoded as raw PAN, but check anyway —
    // some rails return BIN as int and we don't want a false-confidence hole.
    const digits = Math.trunc(value).toString();
    if (looksLikePan(digits)) {
      return REDACTED;
    }
    return value;
  }

  return value;
}

function scrubString(input: string): string {
  // First: whole-string check. If the entire string IS a PAN, redact wholly.
  const stripped = input.replace(/[^0-9]/g, "");
  if (input.length <= 25 && looksLikePan(stripped)) {
    return REDACTED;
  }

  // Then: sweep for embedded PANs (e.g. inside a larger memo or HTML).
  let mutated = input;
  let didReplace = false;
  for (const match of input.matchAll(DIGIT_RUN_REGEX)) {
    const candidate = match[0];
    const candidateDigits = candidate.replace(/[^0-9]/g, "");
    if (looksLikePan(candidateDigits)) {
      mutated = mutated.split(candidate).join(REDACTED);
      didReplace = true;
    }
  }
  return didReplace ? mutated : input;
}

function detectCardData(value: unknown, keyPath: readonly string[]): boolean {
  if (value === null || value === undefined) {
    return false;
  }

  if (Array.isArray(value)) {
    return value.some((item, idx) => detectCardData(item, [...keyPath, String(idx)]));
  }

  if (typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (CARD_FIELD_BLOCKLIST.has(k.toLowerCase())) {
        return true;
      }
      if (detectCardData(v, [...keyPath, k])) {
        return true;
      }
    }
    return false;
  }

  if (typeof value === "string") {
    const stripped = value.replace(/[^0-9]/g, "");
    if (value.length <= 25 && looksLikePan(stripped)) {
      return true;
    }
    for (const match of value.matchAll(DIGIT_RUN_REGEX)) {
      const candidate = match[0].replace(/[^0-9]/g, "");
      if (looksLikePan(candidate)) {
        return true;
      }
    }
    return false;
  }

  if (typeof value === "number") {
    return looksLikePan(Math.trunc(value).toString());
  }

  return false;
}

/**
 * Luhn (mod-10) check. Walk right-to-left; double every second digit and
 * collapse >9 by subtracting 9. Returns true if sum mod 10 == 0.
 */
function luhnCheck(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    const digitFromRight = digits.length - 1 - i;
    let d = digits.charCodeAt(digitFromRight) - 48;
    if (d < 0 || d > 9) {
      return false;
    }
    if (i % 2 === 1) {
      d = d * 2;
      if (d > 9) {
        d = d - 9;
      }
    }
    sum += d;
  }
  return sum % 10 === 0;
}
