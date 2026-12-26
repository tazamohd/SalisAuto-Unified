import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { Toggle } from '@/components/ui/Toggle'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isVersionConflict } from '@/data/repository'
import { actionFailureMessage, employeeCostBreakdown, saveEmployeeCostBreakdown } from './api'
import { Pay } from './bits'
import {
  COST_LINE_BASES,
  MAX_AMORTISATION_MONTHS,
  MAX_COST_LINES,
  STANDARD_COST_TEMPLATE,
  computeCostBreakdown,
  todayInRiyadh,
  type CostLineBasis,
  type CostLineInput,
  type EmployeeCostBreakdown as Breakdown,
  type EmployeeNationality,
} from './employee-cost'

/** One employee's cost breakdown — the HR "Cost Breakdown" sheet, per employee.
 *
 *  Opened from the employee's detail in the staff directory. The basic salary
 *  is the employee record's; the lines are allowances, the two Labour Law
 *  provisions (leave salary, end of service), costs spread over the months they
 *  cover (air ticket, medical, iqama, work permit, visa) and government fees
 *  (GOSI, Nitaqat, Ajeer). An overhead and a markup turn the monthly cost into
 *  the monthly billing rate.
 *
 *  The figures shown before a save are a provisional preview from the
 *  transcribed rule (`./employee-cost`); the server works every figure out
 *  again on save and the screen then shows what it returned. A role with
 *  `hr:v` but not `hr:e` reads the breakdown and cannot change it, and a pay
 *  figure the server nulled renders as the locked placeholder.
 */

const queryKey = (employeeId: string) => ['hr', 'employee-cost-breakdown', employeeId] as const

const BASIS_LABEL: Record<CostLineBasis, string> = {
  monthly: 'Fixed monthly amount',
  amortised: 'Actual cost spread over months',
  leave_provision: 'Leave salary provision',
  eos_provision: 'End-of-service provision',
  percent_of_wage: 'Percentage of wage',
}

/** An editable line: amounts held as the text HR typed, so "12.5" survives a
 *  keystroke; converted to halalas for the preview and the save. */
interface DraftLine {
  key: string
  code: CostLineInput['code']
  label: string
  labelAr: string | null
  category: CostLineInput['category']
  basis: CostLineBasis
  amount: string
  months: string
  ratePercent: string
  inWageBase: boolean
  active: boolean
}

let draftSeq = 0
const nextKey = () => `line-${++draftSeq}`

const sarText = (halalas: number) => (halalas / 100).toFixed(2)

/** What HR typed, in ASCII: Arabic-Indic (٠–٩) and Persian (۰–۹) digits as
 *  0–9, the Arabic decimal separator (٫) as a point, and thousands separators,
 *  spaces, "SAR", "ر.س" and "%" dropped. Kept to this screen; the shared
 *  `parseSar` reads other screens' text. */
function asciiNumber(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/\u066B/g, '.')
    .replace(/SAR|ر\.?س|%/gi, '')
    .replace(/[\u066C,\s]/g, '')
}

/** The number HR typed: null when the box is blank, NaN when it holds
 *  something that is not a plain non-negative number. A lone decimal point,
 *  the first key of ".5", reads as 0 rather than as a mistake. */
function numberOf(text: string): number | null {
  const plain = asciiNumber(text)
  if (!plain) return null
  if (plain === '.') return 0
  return /^(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : Number.NaN
}

const isBad = (value: number | null) => value !== null && !Number.isFinite(value)

/** Halalas for the preview and the save: blank or unreadable is 0 (the
 *  problem line says so and blocks the save), and anything past the exact
 *  range is held at its edge so the preview never breaks. */
function halalasOf(text: string): number {
  const value = numberOf(text)
  if (value === null || !Number.isFinite(value)) return 0
  return Math.min(Number.MAX_SAFE_INTEGER, Math.round(value * 100))
}

/** Basis points (100 = 1%) from a percentage, for the preview and the save.
 *  Blank or unreadable is 0 and anything past the exact range is held at its
 *  edge, so the preview's arithmetic never throws; `textProblem` reports
 *  unreadable text and the problem line an out-of-range percentage, and both
 *  block the save. */
function basisPointsOf(text: string): number {
  const value = numberOf(text)
  if (value === null || !Number.isFinite(value)) return 0
  return Math.min(Number.MAX_SAFE_INTEGER, Math.round(value * 100))
}

const wholeOf = (text: string) => {
  const value = numberOf(text)
  return value !== null && Number.isFinite(value) ? Math.trunc(value) : 0
}

/** The first box that holds something other than a number, in words HR can
 *  act on, or null. */
function textProblem(texts: readonly string[]): string | null {
  for (const text of texts) {
    const value = numberOf(text)
    if (isBad(value)) return 'Enter amounts, days and percentages as numbers only.'
    if (value !== null && value * 100 > Number.MAX_SAFE_INTEGER) return 'One of the amounts is too large.'
  }
  return null
}

function draftOf(line: Omit<CostLineInput, 'amountHalalas'> & { amountHalalas: number | null }): DraftLine {
  return {
    key: nextKey(),
    code: line.code,
    label: line.label,
    labelAr: line.labelAr ?? null,
    category: line.category,
    basis: line.basis,
    amount:
      line.amountHalalas !== null && (line.basis === 'monthly' || line.basis === 'amortised')
        ? sarText(line.amountHalalas)
        : '',
    months: line.periodMonths ? String(line.periodMonths) : '',
    ratePercent: line.rateBasisPoints != null ? (line.rateBasisPoints / 100).toString() : '',
    inWageBase: line.inWageBase ?? false,
    active: line.active ?? true,
  }
}

function inputOf(line: DraftLine, index: number): CostLineInput {
  const fixed = line.basis === 'monthly' || line.basis === 'amortised'
  return {
    code: line.code,
    label: line.label.trim(),
    labelAr: line.labelAr?.trim() ? line.labelAr.trim() : null,
    category: line.category,
    basis: line.basis,
    amountHalalas: fixed ? halalasOf(line.amount) : 0,
    periodMonths: line.basis === 'amortised' ? wholeOf(line.months) : null,
    rateBasisPoints: line.basis === 'percent_of_wage' ? basisPointsOf(line.ratePercent) : null,
    inWageBase: line.basis === 'monthly' ? line.inWageBase : false,
    active: line.active,
    sort: (index + 1) * 10,
  }
}

/** The first thing wrong with a line, in words HR can act on, or null. */
function lineProblem(line: CostLineInput): string | null {
  if (!line.label) return 'Every line needs a name.'
  if (line.basis === 'amortised') {
    const months = line.periodMonths ?? 0
    if (months < 1 || months > MAX_AMORTISATION_MONTHS) return 'Spread a cost over 1 to 60 months.'
  }
  if (line.basis === 'percent_of_wage') {
    const rate = line.rateBasisPoints ?? -1
    if (!Number.isFinite(rate) || rate < 0 || rate > 10_000) return 'A percentage must be between 0 and 100.'
  }
  return null
}

export function EmployeeCostBreakdown({ employeeId, onClose }: { employeeId: string; onClose: () => void }) {
  const { t } = usePreferences()
  const breakdown = useQuery<Breakdown>({
    queryKey: queryKey(employeeId),
    queryFn: () => employeeCostBreakdown(employeeId),
    /* Read afresh each time the dialog opens, so a breakdown someone else has
     * saved since is not edited from an old version; and not again while it
     * is open, because a new version remounts the editor and drops the draft. */
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  })

  return breakdown.isLoading ? (
    <Modal open onClose={onClose} variant="data" icon="Calculator" title={t('Cost breakdown')}>
      <Loading label="Loading the cost breakdown..." />
    </Modal>
  ) : breakdown.isError || !breakdown.data ? (
    <Modal open onClose={onClose} variant="data" icon="Calculator" title={t('Cost breakdown')}>
      <ErrorState description={breakdown.error?.message} onRetry={() => void breakdown.refetch()} />
    </Modal>
  ) : (
    <Editor key={breakdown.data.version} saved={breakdown.data} onClose={onClose} />
  )
}

function Editor({ saved, onClose }: { saved: Breakdown; onClose: () => void }) {
  const { t, rtl } = usePreferences()
  /* The session's check, so a tenant's own grant of hr:e opens the editor as
   * the server would accept the save. */
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const payHidden = saved.basicSalaryHalalas === null
  /* A role that is not given pay cannot change a breakdown either. */
  const canEdit = can('hr', 'e') && !payHidden

  const [nationality, setNationality] = useState<EmployeeNationality>(saved.profile.nationality)
  const [leaveDays, setLeaveDays] = useState(saved.profile.annualLeaveDays ? String(saved.profile.annualLeaveDays) : '')
  const [overhead, setOverhead] = useState(saved.profile.overheadHalalas === null ? '' : sarText(saved.profile.overheadHalalas))
  const [markupPercent, setMarkupPercent] = useState((saved.profile.markupBasisPoints / 100).toString())
  const [lines, setLines] = useState<DraftLine[]>(() => saved.lines.map(draftOf))
  const [busy, setBusy] = useState(false)
  /* The version the next save is made against: the loaded one, or the newer
   * one read after another save got in first. */
  const [baseVersion, setBaseVersion] = useState(saved.version)

  const inputs = useMemo(() => lines.map(inputOf), [lines])
  const leaveDaysValue = leaveDays.trim() ? wholeOf(leaveDays) : null
  const overheadHalalas = halalasOf(overhead)
  const markupRequested = basisPointsOf(markupPercent)
  /* Held to the allowed range for the preview; the problem line reports a
   * markup past it and blocks the save. */
  const markupBasisPoints = Math.min(100_000, Math.max(0, markupRequested))

  /* The provisional preview. Without the salary (hidden for this role) there
   * is nothing honest to preview, so the saved figures — themselves null —
   * stand. */
  const preview = useMemo(
    () =>
      payHidden
        ? null
        : computeCostBreakdown(
            { nationality, annualLeaveDays: leaveDaysValue, overheadHalalas, markupBasisPoints },
            inputs,
            { basicSalaryHalalas: saved.basicSalaryHalalas ?? 0, hireDate: saved.hireDate, asOf: todayInRiyadh() },
          ),
    [payHidden, nationality, leaveDaysValue, overheadHalalas, markupBasisPoints, inputs, saved],
  )

  const problem =
    textProblem([
      leaveDays,
      overhead,
      markupPercent,
      ...lines.flatMap((line) => [
        line.basis === 'monthly' || line.basis === 'amortised' ? line.amount : '',
        line.basis === 'amortised' ? line.months : '',
        line.basis === 'percent_of_wage' ? line.ratePercent : '',
      ]),
    ]) ??
    (leaveDaysValue !== null && (leaveDaysValue < 21 || leaveDaysValue > 60)
      ? 'Leave days must be between 21 and 60, or left blank for the Labour Law default.'
      : null) ??
    (markupRequested > 100_000 ? 'The markup can be at most 1000%.' : null) ??
    inputs.map(lineProblem).find((found) => found !== null) ??
    null

  const update = (key: string, patch: Partial<DraftLine>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  const remove = (key: string) => setLines((current) => current.filter((line) => line.key !== key))
  const addLine = () =>
    setLines((current) => [
      ...current,
      draftOf({ code: 'CUSTOM', label: '', category: 'other', basis: 'monthly', amountHalalas: 0 }),
    ])
  const useTemplate = () => setLines(STANDARD_COST_TEMPLATE.map(draftOf))

  async function save() {
    if (problem) return
    setBusy(true)
    try {
      const result = await saveEmployeeCostBreakdown(saved.employeeId, {
        version: baseVersion,
        profile: {
          nationality,
          annualLeaveDays: leaveDaysValue,
          overheadHalalas,
          markupBasisPoints,
          notes: saved.profile.notes,
        },
        lines: inputs,
      })
      client.setQueryData(queryKey(saved.employeeId), result)
      toast.show({ title: t('Cost breakdown saved'), description: saved.employeeName })
    } catch (cause) {
      if (isVersionConflict(cause)) {
        /* Someone else saved first. Keep HR's draft on screen, read the
         * version that is there now, and let the next save go against it —
         * replacing theirs only when HR chooses to save again. */
        try {
          const latest = await employeeCostBreakdown(saved.employeeId)
          setBaseVersion(latest.version)
          toast.show({
            title: t('Someone else saved this breakdown while you were editing'),
            description: t('Your changes are still here. Save again to replace theirs, or close to keep theirs.'),
            error: true,
          })
          return
        } catch {
          /* The fresh read failed too; fall through to the plain failure. */
        }
      }
      toast.show({
        title: t('Could not save the cost breakdown'),
        description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const shown = preview
  const lineMonthly = (index: number) => (shown ? (shown.lines[index]?.monthlyHalalas ?? 0) : null)
  const labelOf = (line: DraftLine) => (rtl && line.labelAr ? line.labelAr : line.label)

  return (
    <Modal
      open
      onClose={onClose}
      variant="data"
      icon="Calculator"
      title={t('Cost breakdown')}
      subject={rtl && saved.employeeNameAr ? saved.employeeNameAr : saved.employeeName}
      dismissible={!busy}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t(canEdit ? 'Cancel' : 'Close')}
          </Button>
          {canEdit ? (
            <Button size="lg" onClick={() => void save()} disabled={busy || problem !== null}>
              {t(busy ? 'Saving...' : 'Save breakdown')}
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col gap-1 text-[13px]">
        <Fact label="Basic salary">
          <Pay halalas={saved.basicSalaryHalalas} />
        </Fact>
        <Fact label="Completed years of service">
          <span dir="ltr">{saved.hireDate ? String(shown?.serviceYears ?? saved.serviceYears) : t('No hire date')}</span>
        </Fact>
        <Fact label="Leave days a year">
          <span dir="ltr">{String(shown?.leaveDaysPerYear ?? saved.leaveDaysPerYear)}</span>
        </Fact>
      </div>

      <fieldset className="m-0 grid grid-cols-1 gap-3 border-0 p-0 sm:grid-cols-2" disabled={!canEdit || busy}>
        <legend className="sr-only">{t('Cost profile')}</legend>
        <Field id="cost-nationality" label="Nationality">
          <Select
            id="cost-nationality"
            value={nationality}
            onChange={(e) => setNationality(e.target.value === 'saudi' ? 'saudi' : 'non_saudi')}
            aria-label={t('Nationality')}
            className="h-11 w-full bg-inset px-3.5 font-action text-sm"
          >
            <option value="non_saudi">{t('Non-Saudi')}</option>
            <option value="saudi">{t('Saudi')}</option>
          </Select>
        </Field>
        <Field id="cost-leave-days" label="Leave days (blank = Labour Law)">
          <Input
            id="cost-leave-days"
            inputSize="md"
            inputMode="numeric"
            dir="ltr"
            value={leaveDays}
            onChange={(e) => setLeaveDays(e.target.value)}
          />
        </Field>
        {payHidden ? (
          <Fact label="Monthly overhead (SAR)">
            <Pay halalas={null} />
          </Fact>
        ) : (
          <Field id="cost-overhead" label="Monthly overhead (SAR)">
            <Input
              id="cost-overhead"
              inputSize="md"
              inputMode="decimal"
              dir="ltr"
              value={overhead}
              onChange={(e) => setOverhead(e.target.value)}
            />
          </Field>
        )}
        <Field id="cost-markup" label="Markup (%)">
          <Input
            id="cost-markup"
            inputSize="md"
            inputMode="decimal"
            dir="ltr"
            value={markupPercent}
            onChange={(e) => setMarkupPercent(e.target.value)}
          />
        </Field>
      </fieldset>

      <section className="flex flex-col gap-2" aria-label={t('Cost lines')}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="m-0 text-sm font-bold text-heading">{t('Cost lines')}</h3>
          {canEdit ? (
            <div className="flex flex-wrap gap-2">
              {lines.length === 0 ? (
                <Button variant="subtle" size="sm" onClick={useTemplate} disabled={busy}>
                  {t('Use the standard lines')}
                </Button>
              ) : null}
              <Button variant="subtle" size="sm" onClick={addLine} disabled={busy || lines.length >= MAX_COST_LINES}>
                <Icon name="Plus" size={14} />
                {t('Add line')}
              </Button>
            </div>
          ) : null}
        </div>

        {lines.length === 0 ? (
          <p className="m-0 text-[13px] text-muted">
            {t('No cost lines yet. The monthly cost is the basic salary alone.')}
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
            {lines.map((line, index) => (
              <li key={line.key} className="flex flex-col gap-2 py-2.5">
                <div className="flex items-center justify-between gap-3">
                  {line.code === 'CUSTOM' && canEdit ? (
                    <Input
                      inputSize="sm"
                      value={line.label}
                      disabled={busy}
                      onChange={(e) => update(line.key, { label: e.target.value })}
                      placeholder={t('Line name')}
                      aria-label={t('Line name')}
                      className="min-w-0 flex-1"
                    />
                  ) : (
                    <span className={'min-w-0 font-semibold ' + (line.active ? 'text-heading' : 'text-muted')}>
                      {labelOf(line)}
                    </span>
                  )}
                  <span className="flex-shrink-0 font-semibold text-heading">
                    <Pay halalas={lineMonthly(index)} />
                  </span>
                </div>
                {canEdit ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={line.basis}
                      disabled={busy}
                      onChange={(e) => update(line.key, { basis: e.target.value as CostLineBasis })}
                      aria-label={t('How this cost is worked out')}
                      className="h-9 bg-inset px-2.5 font-action text-[13px]"
                    >
                      {COST_LINE_BASES.map((basis) => (
                        <option key={basis} value={basis}>
                          {t(BASIS_LABEL[basis])}
                        </option>
                      ))}
                    </Select>
                    {line.basis === 'monthly' || line.basis === 'amortised' ? (
                      <Input
                        inputSize="sm"
                        inputMode="decimal"
                        dir="ltr"
                        value={line.amount}
                        disabled={busy}
                        onChange={(e) => update(line.key, { amount: e.target.value })}
                        aria-label={t(line.basis === 'amortised' ? 'Actual cost (SAR)' : 'Monthly amount (SAR)')}
                        className="w-28"
                      />
                    ) : null}
                    {line.basis === 'amortised' ? (
                      <Input
                        inputSize="sm"
                        inputMode="numeric"
                        dir="ltr"
                        value={line.months}
                        disabled={busy}
                        onChange={(e) => update(line.key, { months: e.target.value })}
                        aria-label={t('Months the cost covers')}
                        className="w-20"
                      />
                    ) : null}
                    {line.basis === 'percent_of_wage' ? (
                      <Input
                        inputSize="sm"
                        inputMode="decimal"
                        dir="ltr"
                        value={line.ratePercent}
                        disabled={busy}
                        onChange={(e) => update(line.key, { ratePercent: e.target.value })}
                        aria-label={t('Percentage of wage')}
                        className="w-20"
                      />
                    ) : null}
                    {line.basis === 'monthly' ? (
                      <Toggle
                        on={line.inWageBase}
                        onToggle={() => update(line.key, { inWageBase: !line.inWageBase })}
                        label={t('Counts toward the wage for provisions')}
                        disabled={busy}
                      />
                    ) : null}
                    <Toggle
                      on={line.active}
                      onToggle={() => update(line.key, { active: !line.active })}
                      label={t('Include this line')}
                      disabled={busy}
                    />
                    <Button
                      variant="subtle"
                      size="sm"
                      onClick={() => remove(line.key)}
                      disabled={busy}
                      aria-label={t('Remove line')}
                    >
                      <Icon name="Trash2" size={14} />
                    </Button>
                  </div>
                ) : (
                  <span className="text-[12px] text-muted">{t(BASIS_LABEL[line.basis])}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-col gap-1 rounded-lg bg-inset p-3 text-[13px]">
        <Fact label="Total monthly cost">
          <Pay halalas={shown ? shown.totalMonthlyCostHalalas : saved.totalMonthlyCostHalalas} className="font-bold" />
        </Fact>
        <Fact label="Overhead">
          <Pay halalas={shown ? shown.overheadHalalas : saved.overheadHalalas} />
        </Fact>
        <Fact label="Markup">
          <Pay halalas={shown ? shown.markupHalalas : saved.markupHalalas} />
        </Fact>
        <Fact label="Total monthly billing">
          <Pay
            halalas={shown ? shown.totalMonthlyBillingHalalas : saved.totalMonthlyBillingHalalas}
            className="font-bold text-salis-blue"
          />
        </Fact>
        <Fact label="Yearly cost">
          <Pay halalas={shown ? shown.annualCostHalalas : saved.annualCostHalalas} />
        </Fact>
      </div>

      {problem && canEdit ? (
        <p role="alert" className="m-0 text-[13px] font-semibold text-salis-orange-ink">
          {t(problem)}
        </p>
      ) : null}
    </Modal>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-center justify-between gap-4 py-0.5">
      <span className="text-muted">{t(label)}</span>
      <span className="min-w-0 text-end text-heading">{children}</span>
    </div>
  )
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {t(label)}
      </label>
      {children}
    </div>
  )
}
