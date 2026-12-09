/** English sentences for the field messages no screen authored, so the Arabic
 *  catalog can translate them (live audit Sprint 3, M1).
 *
 *  Two producers write generated English straight into `form.errors`:
 *
 *  — zod's own default issue messages ("Too small: expected string to have
 *    >=6 characters", "Too big: expected string to have exactly 17
 *    characters"): produced with the limit inlined, so they can never be
 *    covered key-by-key in `ar-overrides` / `ar-supplement`;
 *  — the server's unique-violation envelope ("That sku is already in use.",
 *    `server/src/app.ts`'s 23505 handler), parameterised by the colliding
 *    column and attached to the field by `serverFieldError`.
 *
 *  Each recognised shape is rewritten onto a fixed template sentence — a
 *  literal in this file, so `ar-coverage.test.ts` / `i18n-supplement.test.ts`
 *  see its English in src — translated through `t`, and the number or field
 *  put back. In an English session `t` is the identity, so the recognised
 *  zod defaults read friendlier and the server sentences read unchanged.
 *  Anything unrecognised is authored copy and goes through `t` as `Field`
 *  always did, which is also why this never touches a message a schema wrote
 *  deliberately ("not a phone number", the Saudi-VAT line): those are catalog
 *  keys, not generated text.
 *
 *  The regexes mirror zod 4's English locale (`zod/v4/locales/en`): sizable
 *  origins (string/file/array/set/map) say "to have", plain comparisons say
 *  "to be". */

/** Limit-carrying zod defaults: the one capture is the number for `{n}`. */
const SIZED_RULES: ReadonlyArray<{ match: RegExp; key: string }> = [
  { match: /^Too small: expected \w+ to have >=(\d+) characters$/, key: 'Enter at least {n} characters.' },
  { match: /^Too big: expected \w+ to have <=(\d+) characters$/, key: 'Enter at most {n} characters.' },
  { match: /^Too (?:small|big): expected \w+ to have exactly (\d+) characters$/, key: 'Enter exactly {n} characters.' },
  { match: /^Too small: expected \w+ to have >=(\d+) (?:items|entries|bytes)$/, key: 'Select at least {n}.' },
  { match: /^Too big: expected \w+ to have <=(\d+) (?:items|entries|bytes)$/, key: 'Select at most {n}.' },
  { match: /^Too small: expected \w+ to be >=(-?[\d.]+)$/, key: 'Enter {n} or more.' },
  { match: /^Too big: expected \w+ to be <=(-?[\d.]+)$/, key: 'Enter {n} or less.' },
  { match: /^Too small: expected \w+ to be >(-?[\d.]+)$/, key: 'Enter more than {n}.' },
  { match: /^Too big: expected \w+ to be <(-?[\d.]+)$/, key: 'Enter less than {n}.' },
]

/** A field or form error, in the reader's language. The single render-side
 *  seam for `Field`'s message line and `FormErrorSummary`'s heading. */
export function fieldErrorText(message: string, t: (source: string) => string): string {
  for (const rule of SIZED_RULES) {
    const sized = rule.match.exec(message)
    if (sized) return t(rule.key).replace('{n}', sized[1])
  }

  // invalid_type — a required control left empty parses as undefined, which
  // is the most common way a zod default reaches a form at all.
  const type = /^Invalid input: expected ([\w.]+), received (\w+)$/.exec(message)
  if (type) {
    if (type[2] === 'undefined' || type[2] === 'null') return t('This field is required.')
    if (type[1] === 'number' || type[1] === 'int' || type[1] === 'bigint') return t('Enter a number.')
    return t('This value is not valid.')
  }

  if (message === 'Invalid email address') return t('Enter a valid email address.')
  if (message === 'Invalid input') return t('This value is not valid.')
  if (message.startsWith('Invalid string: must match pattern ')) {
    return t('This does not match the expected format.')
  }
  if (message.startsWith('Invalid option: expected one of ')) {
    return t('Choose one of the listed options.')
  }

  // The server's 23505 envelope: the colliding column rides in the sentence
  // ("That sku is already in use.", "That value is already in use."). The
  // column token is itself translated when the catalog knows it.
  const dup = /^That ([A-Za-z]+) is already in use\.$/.exec(message)
  if (dup) return t('That {field} is already in use.').replace('{field}', t(dup[1]))

  return t(message)
}
