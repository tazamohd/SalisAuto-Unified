import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { GateChecklist, type Gate } from '@/components/ui/GateChecklist'
import {
  LineDecisionTable,
  computeDecisionTotals,
  type DecisionLine,
  type LineDecisionPatch,
} from '@/components/ui/LineDecisionTable'
import { MoneySummary, summariseHalalas } from '@/components/ui/MoneySummary'
import { QC_ITEMS, QcChecklist, type QcAnswers, type QcResult } from '@/components/ui/QcChecklist'
import { arabic, renderWithProviders } from '../helpers/render'

/* Mockup fixtures (demo numbers; they live in this test only). Amounts in halalas. */
const sar = (n: number) => Math.round(n * 100)
const decisionLine = (over: Partial<DecisionLine> & Pick<DecisionLine, 'id'>): DecisionLine => ({
  type: 'part',
  description: `Line ${over.id}`,
  qty: 1,
  unitHalalas: 10000,
  totalHalalas: 10000,
  decision: 'pending',
  approvedHalalas: null,
  reason: null,
  photoCount: 0,
  ...over,
})

/** Fixture A, undecided. */
const fixtureA = (): DecisionLine[] => [
  decisionLine({ id: '1', description: 'Front bumper cover', descriptionAr: 'غطاء الصدام الأمامي', unitHalalas: sar(1850), totalHalalas: sar(1850) }),
  decisionLine({ id: '2', description: 'Headlamp assembly', unitHalalas: sar(1420), totalHalalas: sar(1420) }),
  decisionLine({ id: '3', description: 'Body labour', type: 'labour', qty: 4, unitHalalas: sar(150), totalHalalas: sar(600) }),
  decisionLine({ id: '4', description: 'Paint and blend', type: 'paint', unitHalalas: sar(900), totalHalalas: sar(900) }),
  decisionLine({ id: '5', description: 'Clips and brackets', unitHalalas: sar(380), totalHalalas: sar(380) }),
  decisionLine({ id: '6', description: 'Mechanical labour', type: 'labour', qty: 2.5, unitHalalas: sar(140), totalHalalas: sar(350) }),
]
/** Fixture A, decided: line 2 adjusted to 1,280.00, line 5 rejected, the rest approved. */
const fixtureADecided = (): DecisionLine[] =>
  fixtureA().map((l) => {
    if (l.id === '2') return { ...l, decision: 'adjusted' as const, approvedHalalas: sar(1280), reason: 'Insurer price list' }
    if (l.id === '5') return { ...l, decision: 'rejected' as const, reason: 'Not covered' }
    return { ...l, decision: 'approved' as const }
  })

/** A controlled wrapper, the way a screen owns the lines. */
function Controlled({ initial, onPatch }: { initial: DecisionLine[]; onPatch?: (id: string, p: LineDecisionPatch) => void }) {
  const [lines, setLines] = useState(initial)
  return (
    <LineDecisionTable
      lines={lines}
      onLineChange={(id, patch) => {
        onPatch?.(id, patch)
        setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)))
      }}
    />
  )
}

describe('LineDecisionTable with the insurance mockup (fixture A)', () => {
  it('foots requested 5,500.00 and approved 4,980.00 from the lines, with VAT apart in MoneySummary', () => {
    expect(computeDecisionTotals(fixtureA())).toEqual({ requestedHalalas: 550_000, approvedHalalas: 0, pendingCount: 6 })
    expect(computeDecisionTotals(fixtureADecided())).toEqual({ requestedHalalas: 550_000, approvedHalalas: 498_000, pendingCount: 0 })

    renderWithProviders(<LineDecisionTable lines={fixtureADecided()} readOnly />)
    const foot = within(screen.getAllByRole('rowgroup').at(-1) as HTMLElement)
    expect(foot.getByText('5,500.00 SAR')).toBeTruthy()
    expect(foot.getByText('4,980.00 SAR')).toBeTruthy()
    expect(screen.getByText('2.5')).toBeTruthy() // the decimal quantity is shown as is
  })

  it('MoneySummary shows requested 5,500.00 / 825.00 / 6,325.00, approved 4,980.00 / 747.00 / 5,727.00, parts 1,605.00 / 240.75 / 1,845.75', () => {
    expect(summariseHalalas([185000, 142000, 60000, 90000, 38000, 35000])).toMatchObject({ subtotalHalalas: 550_000, taxHalalas: 82_500, totalHalalas: 632_500 })
    expect(summariseHalalas([185000, 128000, 60000, 90000, 35000])).toMatchObject({ subtotalHalalas: 498_000, taxHalalas: 74_700, totalHalalas: 572_700 })
    expect(summariseHalalas([100000, 50000, 10500])).toMatchObject({ subtotalHalalas: 160_500, taxHalalas: 24_075, totalHalalas: 184_575 })

    renderWithProviders(<MoneySummary lines={[185000, 128000, 60000, 90000, 35000]} />)
    for (const text of ['4,980.00 SAR', '747.00 SAR', '5,727.00 SAR']) {
      const el = screen.getByText(text)
      expect(el.getAttribute('dir')).toBe('ltr')
      expect(el.className).toContain('font-mono')
    }
  })

  it('MoneySummary rounds a half halala up once: 0.30 SAR carries 0.05 SAR VAT', () => {
    expect(summariseHalalas([10, 10, 10])).toMatchObject({ subtotalHalalas: 30, taxHalalas: 5, totalHalalas: 35 })
    renderWithProviders(<MoneySummary lines={[10, 10, 10]} />)
    expect(screen.getByText('0.05 SAR')).toBeTruthy()
    expect(screen.getByText('0.35 SAR')).toBeTruthy()
  })

  it('clamps an adjusted amount above the request to the request (the screen never shows more than was asked)', () => {
    const totals = computeDecisionTotals([decisionLine({ id: 'x', totalHalalas: 10000, decision: 'adjusted', approvedHalalas: 25000, reason: 'r' })])
    expect(totals.approvedHalalas).toBe(10000)
  })
})

describe('LineDecisionTable keyboard operation', () => {
  it('reaches every decision control by Tab, in row order, each at least 44px (h-11)', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Controlled initial={fixtureA().slice(0, 3)} />)
    const selects = screen.getAllByRole('combobox')
    expect(selects).toHaveLength(3)
    for (const s of selects) expect(s.className).toContain('h-11')
    await user.tab()
    expect(document.activeElement).toBe(selects[0])
    await user.tab()
    expect(document.activeElement).toBe(selects[1])
    await user.tab()
    expect(document.activeElement).toBe(selects[2])
  })

  it('decides a line from the keyboard: adjust shows the amount field, the amount and reason are typed, approved total follows', async () => {
    const user = userEvent.setup()
    const patches: [string, LineDecisionPatch][] = []
    renderWithProviders(<Controlled initial={fixtureA().slice(0, 2)} onPatch={(id, p) => patches.push([id, p])} />)

    const decision = screen.getByLabelText('Decision · Headlamp assembly') as HTMLSelectElement
    decision.focus()
    await user.selectOptions(decision, 'adjusted')
    expect(patches.at(-1)).toEqual(['2', { decision: 'adjusted', approvedHalalas: sar(1420) }])

    // an adjusted amount equal to the request is flagged, never accepted silently
    expect(screen.getByText('Must be lower than the requested amount')).toBeTruthy()
    const amount = screen.getByLabelText('Approved amount (SAR) · Headlamp assembly') as HTMLInputElement
    expect(amount.getAttribute('dir')).toBe('ltr')
    expect(amount.className).toContain('h-11')
    await user.clear(amount)
    await user.type(amount, '1280.00')
    expect(patches.at(-1)).toEqual(['2', { approvedHalalas: 128_000 }])
    expect(screen.queryByText('Must be lower than the requested amount')).toBeNull()

    // the reason is required until written
    expect(screen.getByText('A reason is required')).toBeTruthy()
    const reason = screen.getByLabelText('Reason · Headlamp assembly')
    expect(reason.getAttribute('aria-invalid')).toBe('true')
    await user.type(reason, 'Insurer price list')
    expect(screen.queryByText('A reason is required')).toBeNull()

    // approve the other line with the keyboard: the footer approved total is computed
    await user.selectOptions(screen.getByLabelText('Decision · Front bumper cover'), 'approved')
    const foot = within(screen.getAllByRole('rowgroup').at(-1) as HTMLElement)
    expect(foot.getByText('3,130.00 SAR')).toBeTruthy() // 1,850.00 + 1,280.00
  })

  it('rejecting without a reason is flagged and clearing "pending" updates the pending count', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Controlled initial={fixtureA().slice(0, 2)} />)
    expect(screen.getByText(/Lines still pending/)).toBeTruthy()
    await user.selectOptions(screen.getByLabelText('Decision · Front bumper cover'), 'rejected')
    expect(screen.getByText('A reason is required')).toBeTruthy()
    await user.selectOptions(screen.getByLabelText('Decision · Headlamp assembly'), 'approved')
    await user.type(screen.getByLabelText('Reason · Front bumper cover'), 'Not covered')
    expect(screen.queryByText(/Lines still pending/)).toBeNull()
  })

  it('read-only shows chips and no controls', () => {
    renderWithProviders(<LineDecisionTable lines={fixtureADecided()} readOnly />)
    expect(screen.queryAllByRole('combobox')).toHaveLength(0)
    expect(screen.queryAllByRole('textbox')).toHaveLength(0)
    expect(screen.getAllByText('Approved').length).toBeGreaterThan(0)
  })

  it('without onLineChange the table is read-only even when not asked to be', () => {
    renderWithProviders(<LineDecisionTable lines={fixtureA()} />)
    expect(screen.queryAllByRole('combobox')).toHaveLength(0)
  })

  it('has a caption for assistive technology and column headers in scope', () => {
    renderWithProviders(<LineDecisionTable lines={fixtureA()} readOnly />)
    expect(screen.getByText('Estimate lines and payer decisions').className).toContain('sr-only')
    expect(screen.getAllByRole('columnheader')).toHaveLength(7)
  })
})

describe('LineDecisionTable in Arabic', () => {
  it('is RTL, leads with the Arabic name, translates the decisions and keeps money LTR', () => {
    renderWithProviders(<LineDecisionTable lines={fixtureADecided()} readOnly />, { language: 'ar' })
    expect(document.documentElement.dir).toBe('rtl')
    const ar = screen.getByText('غطاء الصدام الأمامي')
    expect(ar.getAttribute('lang')).toBe('ar')
    expect(screen.getByText('Front bumper cover').getAttribute('lang')).toBe('en')
    expect(screen.getAllByText(arabic('Approved')).length).toBeGreaterThan(0)
    expect(screen.getByText(arabic('Rejected'))).toBeTruthy()
    expect(screen.getByText(arabic('Adjusted'))).toBeTruthy()
    const approved = screen.getAllByText('4,980.00 SAR')[0]!
    expect(approved.getAttribute('dir')).toBe('ltr')
  })

  it('names its controls in Arabic', () => {
    renderWithProviders(<Controlled initial={fixtureA().slice(0, 1)} />, { language: 'ar' })
    expect(screen.getByLabelText(`${arabic('Decision')} · Front bumper cover`)).toBeTruthy()
  })
})

/* ───────────────────────────── QcChecklist ─── */

const allPass = (except?: string): QcAnswers =>
  Object.fromEntries(QC_ITEMS.filter((i) => i.key !== except).map((i) => [i.key, { result: 'pass', reason: '' }])) as QcAnswers

describe('QcChecklist keyboard operation', () => {
  it('passes all six from the keyboard (Tab + Space), shows 6/6 and only then the release button, operable by Enter', async () => {
    const user = userEvent.setup()
    const onRelease = vi.fn()
    const onResult = vi.fn<(r: QcResult) => void>()
    renderWithProviders(<QcChecklist onRelease={onRelease} onResult={onResult} />)

    expect(screen.getByText('0/6')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Release for delivery' })).toBeNull()

    for (let n = 0; n < QC_ITEMS.length; n++) {
      // Tab lands on the first radio of the next group (pass); Space chooses it
      await user.tab()
      expect(document.activeElement?.getAttribute('type')).toBe('radio')
      expect((document.activeElement as HTMLInputElement).value).toBe('pass')
      await user.keyboard(' ')
      expect(screen.getByText(`${n + 1}/6`)).toBeTruthy()
      if (n < QC_ITEMS.length - 1) {
        expect(screen.queryByRole('button', { name: 'Release for delivery' })).toBeNull()
        expect(onResult.mock.lastCall![0].canRelease).toBe(false)
      }
    }
    expect(onResult.mock.lastCall![0]).toMatchObject({ passed: 6, canRelease: true })
    const release = screen.getByRole('button', { name: 'Release for delivery' })
    expect(release.className).toContain('h-11')
    await user.tab()
    expect(document.activeElement).toBe(release)
    await user.keyboard('{Enter}')
    expect(onRelease).toHaveBeenCalledTimes(1)
  })

  it.each(QC_ITEMS.map((i) => [i.key, i.label]))('failing only "%s" blocks release, needs a reason, and offers nothing to press', async (key) => {
    const user = userEvent.setup()
    const onRelease = vi.fn()
    renderWithProviders(<QcChecklist defaultValue={allPass(key)} onRelease={onRelease} />)
    const radios = screen.getAllByRole('radio').filter((r) => (r as HTMLInputElement).name === `qc-${key}`)
    expect(radios.map((r) => (r as HTMLInputElement).value)).toEqual(['pass', 'fail'])
    radios[1]!.focus()
    await user.keyboard(' ')
    expect(screen.getByText('5/6')).toBeTruthy()
    expect(screen.getByText('A reason is required')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Release for delivery' })).toBeNull()
    expect(screen.getByText('All six checks must pass before the car can be released.')).toBeTruthy()
    const reason = screen.getByRole('textbox')
    expect(reason.getAttribute('aria-invalid')).toBe('true')
    await user.type(reason, 'Needs rework')
    expect(screen.queryByText('A reason is required')).toBeNull()
    // a written reason does not make a failed item a pass
    expect(screen.getByText('5/6')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Release for delivery' })).toBeNull()
    expect(onRelease).not.toHaveBeenCalled()
  })

  it('switching a failed item back to pass restores 6/6 and the release button', async () => {
    const user = userEvent.setup()
    renderWithProviders(<QcChecklist defaultValue={allPass()} onRelease={() => {}} />)
    const noLeaks = screen.getAllByRole('radio').filter((r) => (r as HTMLInputElement).name === 'qc-no_leaks')
    await user.click(noLeaks[1]!)
    expect(screen.queryByRole('button', { name: 'Release for delivery' })).toBeNull()
    await user.click(noLeaks[0]!)
    expect(screen.getByText('6/6')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Release for delivery' })).toBeTruthy()
  })

  it('unanswered items count as not passed', () => {
    renderWithProviders(<QcChecklist defaultValue={allPass('road_test')} onRelease={() => {}} />)
    expect(screen.getByText('5/6')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Release for delivery' })).toBeNull()
  })

  it('read-only disables every radio and renders no release button, even at 6/6', () => {
    renderWithProviders(<QcChecklist defaultValue={allPass()} onRelease={() => {}} readOnly />)
    expect(screen.getByText('6/6')).toBeTruthy()
    for (const r of screen.getAllByRole('radio')) expect((r as HTMLInputElement).disabled).toBe(true)
    expect(screen.queryByRole('button', { name: 'Release for delivery' })).toBeNull()
  })

  it('at 6/6 with no onRelease handler there is still nothing to press', () => {
    renderWithProviders(<QcChecklist defaultValue={allPass()} />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows a labelled radiogroup per item and a labelled region', () => {
    renderWithProviders(<QcChecklist />)
    expect(screen.getByRole('region', { name: 'Quality check' })).toBeTruthy()
    expect(screen.getAllByRole('radiogroup')).toHaveLength(6)
  })
})

describe('QcChecklist in Arabic', () => {
  it('is RTL, keeps 5/6 LTR, translates the lock message and shows no release below 6/6', () => {
    renderWithProviders(<QcChecklist defaultValue={allPass('no_leaks')} onRelease={() => {}} />, { language: 'ar' })
    expect(document.documentElement.dir).toBe('rtl')
    const score = screen.getByText('5/6')
    expect(score.getAttribute('dir')).toBe('ltr')
    expect(screen.getByText(arabic('All six checks must pass before the car can be released.'))).toBeTruthy()
    expect(screen.getByRole('region', { name: arabic('Quality check') })).toBeTruthy()
    expect(screen.queryByRole('button', { name: arabic('Release for delivery') })).toBeNull()
  })

  it('shows the Arabic release button at 6/6', () => {
    renderWithProviders(<QcChecklist defaultValue={allPass()} onRelease={() => {}} />, { language: 'ar' })
    expect(screen.getByRole('button', { name: arabic('Release for delivery') })).toBeTruthy()
  })
})

/* ───────────────────────────── GateChecklist ─── */

describe('GateChecklist', () => {
  const gates = (over: Partial<Record<string, Partial<Gate>>> = {}): Gate[] => [
    { key: 'lines_decided', label: 'Estimate lines decided', ok: true, blockingReason: null, ...over.lines_decided },
    { key: 'qc_passed', label: 'Quality check passed 6/6', ok: true, blockingReason: null, ...over.qc_passed },
    { key: 'parts_issued', label: 'Parts issued', ok: true, blockingReason: null, ...over.parts_issued },
  ]

  it('is blocked when one gate is shut: says so in text, shows the reason, and renders no action', () => {
    renderWithProviders(
      <GateChecklist gates={gates({ qc_passed: { ok: false, blockingReason: 'Round 1 did not pass 6/6.' } })}>
        <button type="button">Release the car</button>
      </GateChecklist>,
    )
    const status = screen.getByRole('status')
    expect(status.textContent).toContain('Blocked')
    expect(status.textContent).toContain('1/3')
    expect(screen.getByText('Round 1 did not pass 6/6.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Release the car' })).toBeNull()
    // not by colour alone: each row has a text state for assistive technology
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(within(items[1]!).getByText('Blocked')).toBeTruthy()
    expect(within(items[0]!).getByText('Clear')).toBeTruthy()
  })

  it.each(['lines_decided', 'qc_passed', 'parts_issued'])('each gate blocks alone: %s', (key) => {
    renderWithProviders(
      <GateChecklist gates={gates({ [key]: { ok: false, blockingReason: `${key} is shut` } })}>
        <button type="button">Release the car</button>
      </GateChecklist>,
    )
    expect(screen.getByRole('status').textContent).toContain('1/3')
    expect(screen.getByText(`${key} is shut`)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Release the car' })).toBeNull()
  })

  it('counts every shut gate', () => {
    renderWithProviders(
      <GateChecklist
        gates={gates({
          lines_decided: { ok: false, blockingReason: '2 lines wait' },
          qc_passed: { ok: false, blockingReason: 'No round' },
          parts_issued: { ok: false, blockingReason: '1 part not issued' },
        })}
      />,
    )
    expect(screen.getByRole('status').textContent).toContain('3/3')
    expect(screen.getByText('2 lines wait')).toBeTruthy()
    expect(screen.getByText('No round')).toBeTruthy()
    expect(screen.getByText('1 part not issued')).toBeTruthy()
  })

  it('shows the action only when every gate is clear', () => {
    const onGo = vi.fn()
    renderWithProviders(
      <GateChecklist gates={gates()}>
        <button type="button" onClick={onGo}>Release the car</button>
      </GateChecklist>,
    )
    expect(screen.getByRole('status').textContent).toContain('All gates clear')
    fireEvent.click(screen.getByRole('button', { name: 'Release the car' }))
    expect(onGo).toHaveBeenCalledTimes(1)
  })

  it('does not show a reason for a clear gate even if one is passed', () => {
    renderWithProviders(<GateChecklist gates={gates({ lines_decided: { ok: true, blockingReason: 'stale reason' } })} />)
    expect(screen.queryByText('stale reason')).toBeNull()
  })

  it('a shut gate with no reason still reads as blocked', () => {
    renderWithProviders(<GateChecklist gates={gates({ parts_issued: { ok: false, blockingReason: null } })}><button type="button">Go</button></GateChecklist>)
    expect(screen.getByRole('status').textContent).toContain('Blocked')
    expect(screen.queryByRole('button', { name: 'Go' })).toBeNull()
  })

  it('falls back to the key, in LTR mono, when a gate has no label', () => {
    renderWithProviders(<GateChecklist gates={[{ key: 'insurer_authorisation', ok: false, blockingReason: 'Awaiting the insurer' }]} />)
    const key = screen.getByText('insurer_authorisation')
    expect(key.getAttribute('dir')).toBe('ltr')
    expect(key.className).toContain('font-mono')
  })

  it('renders blocked in Arabic: RTL, translated heading, region and status', () => {
    renderWithProviders(
      <GateChecklist gates={gates({ qc_passed: { ok: false, blockingReason: 'لم تجتز الجولة 6/6' } })}>
        <button type="button">Go</button>
      </GateChecklist>,
      { language: 'ar' },
    )
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByRole('region', { name: arabic('Stage gates') })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain(arabic('Blocked'))
    expect(screen.getByText('لم تجتز الجولة 6/6')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Go' })).toBeNull()
  })
})
