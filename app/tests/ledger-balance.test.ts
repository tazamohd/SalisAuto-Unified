/** The form's balance check, against the rule the server actually runs.
 *
 *  `app/src/screens/accounting/ledger-api.ts` carries a transcription of
 *  `checkJournalBalanced` from `packages/contract/src/rules/money.ts`, because
 *  the contract package is not one of the app's dependencies. A second
 *  implementation of the rule that decides whether a posting is accepted is
 *  only safe while something proves the two agree, and this is that something:
 *  the contract module is imported directly — the same file the posting
 *  gateway calls — and the two are driven over the same cases.
 *
 *  **If this file is deleted, `checkBalanced` must be deleted with it** and the
 *  form left to the server's refusal.
 */
import { describe, expect, it } from 'vitest'
import {
  ACCOUNT_CODE_MESSAGE,
  ACCOUNT_CODE_RE,
  checkBalanced,
  halalasOf,
  ledgerFailureMessage,
  totalsOf,
  type DraftLine,
} from '@/screens/accounting/ledger-api'
import { RepositoryError } from '@/data/repository'
import { checkJournalBalanced } from '../../packages/contract/src/rules/money'
import { accountCode } from '../../packages/contract/src/entities/account'

/** Cases at the edges the rule actually turns on: too few lines, equal, off by
 *  one halala, off by a lot, zero on both sides, and a many-line entry that
 *  balances only in total. */
const CASES: { name: string; lines: { debitHalalas: number; creditHalalas: number }[] }[] = [
  { name: 'no lines', lines: [] },
  { name: 'one line', lines: [{ debitHalalas: 100, creditHalalas: 0 }] },
  {
    name: 'two lines, equal',
    lines: [
      { debitHalalas: 100, creditHalalas: 0 },
      { debitHalalas: 0, creditHalalas: 100 },
    ],
  },
  {
    name: 'off by one halala',
    lines: [
      { debitHalalas: 100, creditHalalas: 0 },
      { debitHalalas: 0, creditHalalas: 99 },
    ],
  },
  {
    name: 'both sides zero',
    lines: [
      { debitHalalas: 0, creditHalalas: 0 },
      { debitHalalas: 0, creditHalalas: 0 },
    ],
  },
  {
    name: 'four lines balancing only in total',
    lines: [
      { debitHalalas: 300_00, creditHalalas: 0 },
      { debitHalalas: 45_00, creditHalalas: 0 },
      { debitHalalas: 0, creditHalalas: 145_00 },
      { debitHalalas: 0, creditHalalas: 200_00 },
    ],
  },
]

describe('the transcribed balance rule', () => {
  for (const testCase of CASES) {
    it(`agrees with the contract on ${testCase.name}`, () => {
      expect(checkBalanced(testCase.lines)).toBe(
        checkJournalBalanced(testCase.lines)?.message ?? null,
      )
    })
  }
})

describe('parsing an amount as typed', () => {
  it('reads a blank side as zero and accepts the format it displays back', () => {
    expect(halalasOf('')).toBe(0)
    expect(halalasOf('1500.50')).toBe(150_050)
    expect(halalasOf('1,500.50')).toBe(150_050)
    expect(halalasOf(' 12 ')).toBe(1200)
  })

  it('refuses anything that is not an amount, rather than reading it as zero', () => {
    /* A line that silently posts nothing is the one mistake the user would not
     * see, so each of these is a refusal and not a zero. */
    expect(halalasOf('abc')).toBeNull()
    expect(halalasOf('1.234')).toBeNull()
    expect(halalasOf('-5')).toBeNull()
    expect(halalasOf('1.2.3')).toBeNull()
  })
})

describe('the running total under the form', () => {
  const line = (over: Partial<DraftLine> = {}): DraftLine => ({
    accountCode: '',
    debit: '',
    credit: '',
    narration: '',
    ...over,
  })

  it('ignores a blank row, so an empty third line does not unbalance two that agree', () => {
    const totals = totalsOf([
      line({ accountCode: '6000', debit: '100' }),
      line({ accountCode: '2000', credit: '100' }),
      line(),
    ])
    expect(totals).toMatchObject({
      debitHalalas: 100_00,
      creditHalalas: 100_00,
      differenceHalalas: 0,
      failure: null,
    })
  })

  it('names the imbalance, and the malformed amount, rather than enabling the post', () => {
    expect(
      totalsOf([
        line({ accountCode: '6000', debit: '100' }),
        line({ accountCode: '2000', credit: '90' }),
      ]).failure,
    ).toBe('Journal entry debits must equal credits.')

    expect(
      totalsOf([
        line({ accountCode: '6000', debit: 'abc' }),
        line({ accountCode: '2000', credit: '90' }),
      ]).failure,
    ).toBe('An amount must be a number, with at most two decimal places.')
  })

  it('names a line that carries an amount but no account, which the submission would drop', () => {
    /* Only lines naming an account are sent, so this row would vanish and the
     * server would refuse the entry as unbalanced — a refusal about the wrong
     * thing. */
    expect(
      totalsOf([
        line({ debit: '100' }),
        line({ accountCode: '2000', credit: '100' }),
      ]).failure,
    ).toBe('Each line with an amount names an account.')
  })

  it('refuses an account code the chart could not hold, in the contract\'s own words', () => {
    expect(
      totalsOf([
        line({ accountCode: '6000 01', debit: '100' }),
        line({ accountCode: '2000', credit: '100' }),
      ]).failure,
    ).toBe(ACCOUNT_CODE_MESSAGE)
  })

  it('refuses a single line, which is what the server would say too', () => {
    expect(totalsOf([line({ accountCode: '6000', debit: '100' })]).failure).toBe(
      'A journal entry needs at least two lines.',
    )
  })
})

/** The account-code rule, against the contract's own `accountCode` — the one
 *  in `entities/account.ts`, which is the rule the chart itself enforces, so a
 *  journal line can always name an account the chart can hold.
 *
 *  An earlier draft of this form kept `^\\d{3,8}$` while the contract accepted
 *  subledger and letter-bearing codes, so the server accepted codes the form
 *  refused. The cases below are the ones that distinguish the candidate rules,
 *  not a restatement of the regex. */
describe('the account code the form accepts is the code the contract accepts', () => {
  const CODES = [
    '1100',           // the ordinary case
    '1100.01',        // a subledger code — refused by the old form rule
    '4000-A',         // a letter suffix — refused by the old form rule
    'IMM-0A1B2C3D',   // the shape real fixtures already hold
    '_1100',          // an underscore, which the chart's own rule allows
    '11',
    '1',              // one character: the chart accepts it, so a line must
    '',               // empty
    '.1100',          // a leading dot: allowed, because the chart allows it
    '-1100',
    '1100 01',        // a space is not allowed
    '1100/01',        // nor a slash
    'a'.repeat(24),   // the long bound
    'a'.repeat(25),   // one past it
  ]

  for (const code of CODES) {
    it(`agrees on ${JSON.stringify(code)}`, () => {
      expect(ACCOUNT_CODE_RE.test(code)).toBe(accountCode.safeParse(code).success)
    })
  }

  it('carries the contract\'s own wording, so the two refusals read alike', () => {
    const refusal = accountCode.safeParse('1100 01')
    expect(refusal.success).toBe(false)
    if (!refusal.success) expect(refusal.error.issues[0].message).toBe(ACCOUNT_CODE_MESSAGE)
  })
})


/** The failure sentences the client owns.
 *
 *  Two of the four answers `ledgerFailureMessage` can give are written in this
 *  repository rather than quoted from the server — a dead session and an
 *  unreachable one — and they are rendered raw into the period panel and the
 *  posting form. An Arabic session must not be shown English for them, which
 *  is the whole reason the function takes `t`, so what is pinned here is that
 *  both of them go through it. `check-i18n` then guarantees the catalog has
 *  Arabic for whatever they say.
 */
describe('ledgerFailureMessage', () => {
  /** A translator that reports what it was asked for, so the test can tell a
   *  translated sentence from a literal that merely looks right. */
  const seen: string[] = []
  const t = (source: string) => {
    seen.push(source)
    return `[ar] ${source}`
  }

  it('translates the two sentences it owns', () => {
    seen.length = 0
    const dead = ledgerFailureMessage(
      new RepositoryError('unauthenticated', 'HTTP 401'),
      'fallback',
      t,
    )
    const offline = ledgerFailureMessage(new RepositoryError('network', 'fetch failed'), 'fallback', t)
    expect(dead).toBe('[ar] Your session has ended. Sign in and try again.')
    expect(offline).toBe('[ar] The server could not be reached. Nothing was posted.')
    expect(seen).toHaveLength(2)
  })

  it('leaves the server\'s own wording alone, and falls back when there is none', () => {
    seen.length = 0
    /* The API localizes its own refusals, so re-translating one would look it
     * up in the catalog and miss. */
    expect(
      ledgerFailureMessage(
        new RepositoryError('rule_violated', '2019-07 is closed, so nothing more can be posted into it.'),
        'fallback',
        t,
      ),
    ).toBe('2019-07 is closed, so nothing more can be posted into it.')
    expect(ledgerFailureMessage(new RepositoryError('conflict', ''), 'fallback', t)).toBe('fallback')
    expect(ledgerFailureMessage({ not: 'an error' }, 'fallback', t)).toBe('fallback')
    expect(seen).toHaveLength(0)
  })
})
