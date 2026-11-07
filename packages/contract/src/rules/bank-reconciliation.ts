/** How a reconciliation suggestion is ranked — Phase 3 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  A pure function over three signals, because those are the only three a bank
 *  statement actually carries: **how much**, **when**, and **what the bank
 *  wrote in the reference field**. Everything else an accountant uses to match
 *  a line — the customer's name, the branch, the fact that this is the fourth
 *  Tuesday transfer from the same fleet account — is not on the statement.
 *
 *  **Why a score and not a rule.** Odoo's reconciliation models let a
 *  bookkeeper build rules ("if the label contains FEE then post to 6400"), and
 *  the plan explicitly drops that. What is left is an ordering: show the
 *  accountant the candidate most likely to be right, with the reasons visible,
 *  and let them accept it or pick another. So this returns a score **and the
 *  reasons that made it**, and the screen prints the reasons. A number with no
 *  reasons would be a verdict nobody could check.
 *
 *  **Nothing auto-accepts, at any score.** 100 means the amount, the day and
 *  the reference all agree, which a workshop taking four identical payments on
 *  one day produces four times over for one statement line. Only the person
 *  reading the statement knows which. `BANK_MATCH_MIN_SCORE` is the floor
 *  below which a candidate is not worth showing at all, not a threshold above
 *  which something happens by itself.
 *
 *  **The weights, and why these.** The amount dominates (up to 60 of 100)
 *  because it is the one signal a bank cannot paraphrase: SAR 1,840 is SAR
 *  1,840. The date is next (up to 25) because settlement lags by days and the
 *  lag is the normal case, not the exception — a card batch posts two days
 *  later, a transfer over a weekend three. The reference is last (up to 15)
 *  despite being the strongest evidence *when it is there*, because most of
 *  the time it is not: Saudi bank narration is frequently the counterparty's
 *  name and nothing a book entry carries. A signal that is usually absent
 *  cannot be weighted as though it were usually present.
 *
 *  Every figure is an integer number of halalas and every date is
 *  `YYYY-MM-DD`. Nothing here divides, so nothing rounds.
 */

/** Below this the candidate is not shown. An exact amount alone clears it
 *  (60); a near amount needs the date or the reference to agree as well. A
 *  candidate that only happens to be from the same week is noise. */
export const BANK_MATCH_MIN_SCORE = 40

/** How far an amount may be out and still count as near: SAR 1.00. A bank fee
 *  deducted from a transfer, or a rounding a counterparty applied, lands
 *  inside this; a different payment does not. */
export const BANK_MATCH_AMOUNT_TOLERANCE_HALALAS = 100

/** How far a date may be out and still score at all. A card settlement batch
 *  or a weekend transfer lands inside a week; beyond that the agreement is
 *  coincidence. */
export const BANK_MATCH_DATE_WINDOW_DAYS = 7

/** Why a candidate scored what it did. One per signal that contributed, in
 *  weight order, so a screen prints them as given. */
export const BANK_MATCH_REASONS = [
  'amount_exact',
  'amount_near',
  'same_day',
  'within_three_days',
  'within_seven_days',
  'reference_exact',
  'reference_partial',
] as const
export type BankMatchReason = (typeof BANK_MATCH_REASONS)[number]

export interface BankMatchSignals {
  /** The statement line's amount, a positive magnitude in halalas. */
  lineAmountHalalas: number
  /** The statement line's date, `YYYY-MM-DD`. */
  lineDate: string
  /** What the bank wrote, or null when the line carries no reference. */
  lineReference: string | null
  /** The book entry's amount, a positive magnitude in halalas. */
  candidateAmountHalalas: number
  /** The book entry's own date, `YYYY-MM-DD`. */
  candidateDate: string
  /** The book entry's reference, or null. */
  candidateReference: string | null
}

export interface BankMatchScore {
  /** 0–100. */
  score: number
  confidence: 'high' | 'medium' | 'low'
  reasons: BankMatchReason[]
  /** True when the score clears `BANK_MATCH_MIN_SCORE` and the candidate is
   *  worth putting in front of a person. */
  suggestable: boolean
  /** How far apart the two amounts are, in halalas — shown beside a near
   *  match so the person can see what they are accepting. */
  amountDeltaHalalas: number
  /** Whole days between the two dates, always zero or more. */
  dayGap: number
}

const DAY_MS = 86_400_000

/** A reference as it compares: upper case, letters and digits only.
 *
 *  Banks write the same reference as `TRF-2026/0041`, `TRF 2026 0041` and
 *  `trf20260041` on three different statements of the same account. Comparing
 *  the raw strings would read those as three different references, which is
 *  how a correct match gets scored as a coincidence. */
export function normaliseBankReference(value: string | null | undefined): string {
  if (value === null || value === undefined) return ''
  return value.replace(/[^0-9A-Za-z]/g, '').toUpperCase()
}

/** Whole days between two `YYYY-MM-DD` dates, or null when either is not one.
 *
 *  Read as UTC midnights, so no daylight-saving shift anywhere can make a
 *  same-day match read as one day apart — the same reasoning as `dueDateFor`
 *  in `entities/receivables.ts`. */
export function bankDayGap(a: string, b: string): number | null {
  const left = Date.parse(`${a}T00:00:00Z`)
  const right = Date.parse(`${b}T00:00:00Z`)
  if (Number.isNaN(left) || Number.isNaN(right)) return null
  return Math.abs(Math.round((left - right) / DAY_MS))
}

/** Ranks one candidate against one statement line.
 *
 *  Deterministic and total: every input produces a score, including inputs
 *  that agree on nothing (score 0, `suggestable` false). An unparseable date
 *  scores no date points rather than throwing — the date came out of a
 *  database column, and a report that refused to rank would be less useful
 *  than one that ranked on the amount alone and said so by omitting the
 *  reason. */
export function scoreBankMatch(signals: BankMatchSignals): BankMatchScore {
  const reasons: BankMatchReason[] = []
  let score = 0

  /* ── the amount: up to 60 ─────────────────────────────────────────────── */
  const amountDeltaHalalas = Math.abs(signals.lineAmountHalalas - signals.candidateAmountHalalas)
  if (amountDeltaHalalas === 0) {
    score += 60
    reasons.push('amount_exact')
  } else if (amountDeltaHalalas <= BANK_MATCH_AMOUNT_TOLERANCE_HALALAS) {
    score += 30
    reasons.push('amount_near')
  }

  /* ── the date: up to 25 ───────────────────────────────────────────────── */
  const gap = bankDayGap(signals.lineDate, signals.candidateDate)
  const dayGap = gap ?? Number.POSITIVE_INFINITY
  if (gap !== null) {
    if (gap === 0) {
      score += 25
      reasons.push('same_day')
    } else if (gap <= 3) {
      score += 15
      reasons.push('within_three_days')
    } else if (gap <= BANK_MATCH_DATE_WINDOW_DAYS) {
      score += 8
      reasons.push('within_seven_days')
    }
  }

  /* ── the reference: up to 15 ──────────────────────────────────────────── */
  const line = normaliseBankReference(signals.lineReference)
  const candidate = normaliseBankReference(signals.candidateReference)
  if (line !== '' && candidate !== '') {
    if (line === candidate) {
      score += 15
      reasons.push('reference_exact')
    } else if (
      /* One containing the other, and long enough that the containment is not
       * two short numbers coinciding. Four characters is the floor: `0041`
       * inside `TRF20260041` is a real reference, `41` inside anything is not
       * evidence of anything. */
      Math.min(line.length, candidate.length) >= 4 &&
      (line.includes(candidate) || candidate.includes(line))
    ) {
      score += 10
      reasons.push('reference_partial')
    }
  }

  return {
    score,
    confidence: score >= 85 ? 'high' : score >= 60 ? 'medium' : 'low',
    reasons,
    suggestable: score >= BANK_MATCH_MIN_SCORE,
    amountDeltaHalalas,
    dayGap: Number.isFinite(dayGap) ? dayGap : -1,
  }
}

/** Orders scored candidates best first, deterministically.
 *
 *  Score, then the closer amount, then the closer date, then the id — the last
 *  so that two candidates agreeing on everything come back in the same order
 *  every time the queue is loaded. A list that reshuffled between two reads of
 *  one statement would make the accountant distrust all of it. */
export function compareBankMatches<T extends { score: number; amountDeltaHalalas: number; dayGap: number; id: string }>(
  a: T,
  b: T,
): number {
  if (a.score !== b.score) return b.score - a.score
  if (a.amountDeltaHalalas !== b.amountDeltaHalalas) return a.amountDeltaHalalas - b.amountDeltaHalalas
  if (a.dayGap !== b.dayGap) return a.dayGap - b.dayGap
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}
