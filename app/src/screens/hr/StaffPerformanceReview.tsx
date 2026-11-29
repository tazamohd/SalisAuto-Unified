import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobileFilterPills, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { isLive } from '@/data/repository'
import {
  MAX_PAGE_SIZE,
  RepositoryError,
  queryKeys,
  useCollection,
  useCreate,
  usePagedCollection,
  useUpdate,
  type RowOf,
} from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { ConnectApi, ProvenanceNote, StatusPill } from './bits'
import { acknowledgeReview, submitReview, useMyReviews, type MyReviewCriterion } from './performance-api'

/** Staff Performance Review (BLK-013, pack U).
 *
 *  Two audiences on one screen, gated differently on purpose:
 *
 *   - **Reviews** — the management view: `performanceReviews` and the
 *     `performanceCriteria` they are rated against. Shown only to a role
 *     holding `performance:v` (owner, HR, manager, test). A manager drafts
 *     and submits their own reviews; HR (`performance:a`) may submit anyone's.
 *   - **My reviews** — every staff member's own reviews, from
 *     `GET /performance-reviews/mine`, which the server authorises by identity
 *     (`employees.user_id`) rather than by module. A technician holds no
 *     `performance` grant and still reads and acknowledges their own reviews
 *     here, which is why the screen is gated on `dashboard` rather than
 *     `performance`. Only submitted and acknowledged reviews ever arrive: a
 *     draft about you is invisible to you under RLS, whatever your role.
 *
 *  What the server decides, and this screen only mirrors for usability:
 *  nobody reviews themselves (the employee linked to the signed-in login is
 *  left out of the picker, and the server refuses it regardless); a review is
 *  submitted only when every active criterion is rated (the Submit button waits
 *  for that, and the server re-checks); ratings are whole numbers from 1 to 5.
 *  The average is the server's, and reads "—" — never 0 — while nothing is
 *  rated.
 *
 *  With no API the screen shows `ConnectApi` naming `performanceReviews` —
 *  never a fabricated rating.
 */

type Review = RowOf<'performanceReviews'>
type Criterion = RowOf<'performanceCriteria'>
type Employee = RowOf<'employees'>
type StatusFilter = 'all' | Review['status']

const RATINGS = [1, 2, 3, 4, 5] as const

function average(value: number | null | undefined): string {
  return value == null ? '—' : value.toFixed(1)
}

export function StaffPerformanceReview() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()

  const header = isMobile ? (
    <MobilePageHeader
      icon="Award"
      title={t('Staff Performance Review')}
      subtitle={t('Reviews, ratings and goals')}
    />
  ) : (
    <PageHeader icon="Award" title="Staff Performance Review" subtitle={t('Reviews, ratings and goals')} />
  )

  if (!isLive) {
    return (
      <div className="flex max-w-[860px] animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ProvenanceNote />
        <ConnectApi
          icon="Award"
          title="No reviews to show"
          description="Reviews are read from the performanceReviews collection, which needs the API. No review is shown rather than a fabricated rating."
          collection="performanceReviews"
        />
      </div>
    )
  }

  return (
    <div
      className={
        'flex animate-fade-up flex-col motion-reduce:animate-none ' + (isMobile ? 'gap-4' : 'gap-6')
      }
    >
      {header}
      <ProvenanceNote />
      {can('performance', 'v') ? <ReviewsSection /> : null}
      <MyReviewsSection />
    </div>
  )
}

/** One criterion's 1–5 rating as a real radio group, so a screen reader hears
 *  the criterion and the choice rather than five unlabelled buttons. */
function RatingInput({
  label,
  value,
  disabled,
  large,
  onChange,
}: {
  label: string
  value: number | undefined
  disabled: boolean
  /** Phone sizing: 44px circles across the width, with the criterion above
   *  them. The 32px row reads well beside a label on a desktop and is below
   *  the touch floor on a phone, where this is the screen's one real input. */
  large?: boolean
  onChange: (next: number) => void
}) {
  const { t } = usePreferences()
  return (
    <div
      className={
        large ? 'flex flex-col gap-2' : 'flex flex-wrap items-center justify-between gap-2'
      }
    >
      <span className="text-sm text-heading">{label}</span>
      <div
        role="radiogroup"
        aria-label={`${t('Rating for')} ${label}`}
        className={large ? 'flex gap-2' : 'flex gap-1.5'}
        dir="ltr"
      >
        {RATINGS.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} ${t('out of 5')}`}
            disabled={disabled}
            onClick={() => onChange(n)}
            className={
              (large ? 'h-11 flex-1 rounded-full border font-action text-sm font-semibold transition-colors ' : 'h-8 w-8 rounded-full border font-action text-xs font-semibold transition-colors ') +
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue disabled:cursor-not-allowed ' +
              (value === n
                ? 'border-salis-blue bg-salis-blue text-white'
                : 'border-border bg-inset text-muted hover:border-salis-blue')
            }
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}

function ReviewsSection() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const { can, user } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const [status, setStatus] = useState<StatusFilter>('all')
  const [openId, setOpenId] = useState<string | null>(null)

  const mayCreate = can('performance', 'c')
  const mayEdit = can('performance', 'e')
  const mayOversee = can('performance', 'a')
  const mayConfigure = can('hr', 'c')
  const mayRetire = can('hr', 'e')

  const reviews = usePagedCollection('performanceReviews', {
    ...(status === 'all' ? {} : { filter: { status } }),
    sort: 'periodEnd:desc',
    pageSize: MAX_PAGE_SIZE,
  })
  const criteria = useCollection('performanceCriteria', {
    filter: { active: true },
    sort: 'sort:asc',
    pageSize: MAX_PAGE_SIZE,
  })
  const update = useUpdate('performanceReviews')

  const rows: readonly Review[] = reviews.data?.rows ?? []
  const activeCriteria: readonly Criterion[] = criteria.data ?? []
  const labelOf = (criterion: Criterion) => (rtl && criterion.labelAr ? criterion.labelAr : criterion.label)
  const open = rows.find((row) => rowId(row) === openId) ?? null

  const columns: Column<Review>[] = [
    { header: 'Employee', cell: (row) => <span className="font-medium text-heading">{row.employeeName}</span> },
    {
      header: 'Period',
      cell: (row) => (
        <span className="font-mono text-muted" dir="ltr">
          {row.periodStart} – {row.periodEnd}
        </span>
      ),
    },
    { header: 'Reviewer', cell: (row) => <span className="text-body">{row.reviewerName}</span> },
    { header: 'Average', cell: (row) => <span className="font-mono text-heading" dir="ltr">{average(row.averageRating)}</span> },
    { header: 'Status', cell: (row) => <StatusPill value={row.status} /> },
    {
      header: 'Actions',
      cell: (row) => (
        <Button size="sm" variant="subtle" onClick={() => setOpenId(rowId(row) ?? null)}>
          <Icon name="FileText" size={13} />
          {t('Open')}
        </Button>
      ),
    },
  ]

  const heading = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h2 className="font-display text-lg font-black text-heading">{t('Reviews')}</h2>
      {isMobile ? (
        <MobileFilterPills
          label="Filter reviews by status"
          active={status}
          onPick={(id) => setStatus(id as StatusFilter)}
          pills={[
            { id: 'all', label: 'All' },
            { id: 'draft', label: 'Draft' },
            { id: 'submitted', label: 'Submitted' },
            { id: 'acknowledged', label: 'Acknowledged' },
          ]}
        />
      ) : (
        <ChipGroup label={t('Filter reviews by status')}>
          <Chip label={t('All')} selected={status === 'all'} onToggle={() => setStatus('all')} />
          <Chip label={t('Draft')} selected={status === 'draft'} onToggle={() => setStatus('draft')} />
          <Chip label={t('Submitted')} selected={status === 'submitted'} onToggle={() => setStatus('submitted')} />
          <Chip label={t('Acknowledged')} selected={status === 'acknowledged'} onToggle={() => setStatus('acknowledged')} />
        </ChipGroup>
      )}
    </div>
  )

  const criteriaPanel = criteria.isError ? (
    <ErrorState description={criteria.error?.message} onRetry={() => void criteria.refetch()} />
  ) : criteria.isLoading ? (
    <Loading inline label="Loading criteria..." />
  ) : (
    <CriteriaPanel criteria={activeCriteria} mayConfigure={mayConfigure} mayRetire={mayRetire} labelOf={labelOf} />
  )

  const newReviewForm = mayCreate ? <NewReviewForm selfUserId={user?.id ?? null} onCreated={(id) => setOpenId(id)} /> : null

  const reviewList = reviews.isError ? (
    <ErrorState description={reviews.error?.message} onRetry={() => void reviews.refetch()} />
  ) : reviews.isLoading ? (
    <Loading label="Loading reviews..." />
  ) : (
      <DataTable
        caption="Performance reviews"
        columns={columns}
        rows={rows}
        rowKey={(row, index) => rowId(row) ?? `review-${index}`}
        empty={
          <EmptyState
            icon="Award"
            title={t('No reviews yet')}
            description={t(mayCreate ? 'Start one with New review above.' : 'Reviews appear here once a manager or HR writes one.')}
          />
        }
        mobileCard={(row) => (
          <>
            <MobileCardHeader title={row.employeeName} trailing={<StatusPill value={row.status} />} />
            <MobileCardRow label={t('Period')} value={`${row.periodStart} – ${row.periodEnd}`} />
            <MobileCardRow label={t('Reviewer')} value={row.reviewerName} />
            <MobileCardRow label={t('Average')} value={average(row.averageRating)} />
            <div className="pt-2">
              <Button
                size="md"
                variant="subtle"
                className="w-full"
                onClick={() => setOpenId(rowId(row) ?? null)}
              >
                {t('Open')}
              </Button>
            </div>
          </>
        )}
      />
  )

  const reviewEditor = open ? (
      <ReviewEditor
        key={rowId(open) ?? 'open'}
        review={open}
        criteria={activeCriteria}
        labelOf={labelOf}
        editable={mayEdit && open.status === 'draft'}
        maySubmit={mayEdit && open.status === 'draft' && (open.reviewerId === user?.id || mayOversee)}
        onClose={() => setOpenId(null)}
        onSave={async (patch) => {
          const id = rowId(open)
          if (!id) return
          try {
            await update.mutateAsync({ id, patch })
            toast.show({ title: t('Draft saved') })
          } catch (cause) {
            toast.show({
              title: t('Could not save review'),
              description: cause instanceof RepositoryError ? cause.message : String(cause),
              error: true,
            })
          }
        }}
        onSubmit={async () => {
          const id = rowId(open)
          if (!id) return
          try {
            await submitReview(id)
            toast.show({ title: t('Review submitted'), description: open.employeeName })
            await client.invalidateQueries({ queryKey: queryKeys.all('performanceReviews') })
          } catch (cause) {
            toast.show({
              title: t('Could not submit review'),
              description: cause instanceof RepositoryError ? cause.message : String(cause),
              error: true,
            })
          }
        }}
      />
  ) : null

  /* A manager reading reviews on a phone is between jobs, not at a desk: the
   * reviews themselves come first, the one they opened right under the list,
   * and the catalogue and the new-review form — both desk work — go last
   * instead of standing between the filter and the list. */
  if (isMobile) {
    return (
      <section className="flex flex-col gap-4" aria-label={t('Reviews')}>
        {heading}
        {reviewList}
        {reviewEditor}
        {criteriaPanel}
        {newReviewForm}
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-4" aria-label={t('Reviews')}>
      {heading}
      {criteriaPanel}
      {newReviewForm}
      {reviewList}
      {reviewEditor}
    </section>
  )
}

/** The catalogue a review is rated on. With none, a review cannot be submitted
 *  — so the empty state says whose job it is, and offers the form to the role
 *  that can do it. */
function CriteriaPanel({
  criteria,
  mayConfigure,
  mayRetire,
  labelOf,
}: {
  criteria: readonly Criterion[]
  mayConfigure: boolean
  mayRetire: boolean
  labelOf: (criterion: Criterion) => string
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const create = useCreate('performanceCriteria')
  const update = useUpdate('performanceCriteria')
  const [code, setCode] = useState('')
  const [label, setLabel] = useState('')
  const [labelAr, setLabelAr] = useState('')

  const add = async () => {
    try {
      await create.mutateAsync({
        input: {
          code: code.trim().toUpperCase(),
          label: label.trim(),
          ...(labelAr.trim() ? { labelAr: labelAr.trim() } : {}),
          sort: (criteria.length + 1) * 10,
        } as Partial<Criterion>,
      })
      setCode('')
      setLabel('')
      setLabelAr('')
      toast.show({ title: t('Criterion added') })
    } catch (cause) {
      toast.show({
        title: t('Could not add criterion'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }

  const retire = async (criterion: Criterion) => {
    const id = rowId(criterion)
    if (!id) return
    try {
      await update.mutateAsync({ id, patch: { active: false } })
      toast.show({ title: t('Criterion retired'), description: labelOf(criterion) })
    } catch (cause) {
      toast.show({
        title: t('Could not retire criterion'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h3 className="font-action text-sm font-semibold text-heading">{t('Review criteria')}</h3>
      {criteria.length === 0 ? (
        <EmptyState
          icon="ListChecks"
          title={t('No review criteria configured')}
          description={t('HR sets the criteria reviews are rated on.')}
        />
      ) : (
        <ul className="flex flex-wrap gap-2">
          {criteria.map((criterion) => (
            <li key={criterion.code} className="flex items-center gap-1.5 rounded-full border border-border bg-inset ps-3 pe-1.5 py-1 text-xs text-heading">
              {labelOf(criterion)}
              {mayRetire ? (
                <button
                  type="button"
                  className="rounded-full p-1 text-muted hover:text-salis-orange"
                  aria-label={`${t('Retire criterion')} ${labelOf(criterion)}`}
                  onClick={() => void retire(criterion)}
                >
                  <Icon name="X" size={12} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {mayConfigure ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Code')}
            <Input inputSize="sm" value={code} maxLength={24} placeholder="QUALITY" dir="ltr" onChange={(e) => setCode(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Label')}
            <Input inputSize="sm" value={label} maxLength={120} onChange={(e) => setLabel(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Arabic label')}
            <Input inputSize="sm" value={labelAr} maxLength={120} dir="rtl" onChange={(e) => setLabelAr(e.target.value)} />
          </label>
          <Button size="sm" variant="outline" disabled={!code.trim() || !label.trim() || create.isPending} onClick={() => void add()}>
            <Icon name="Plus" size={13} />
            {t('Add criterion')}
          </Button>
        </div>
      ) : null}
    </Card>
  )
}

/** Starts a draft. The employee linked to the signed-in login is left out of
 *  the list — a courtesy; the server refuses a self-review whatever is sent. */
function NewReviewForm({ selfUserId, onCreated }: { selfUserId: string | null; onCreated: (id: string) => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const employees = useCollection('employees', { pageSize: MAX_PAGE_SIZE })
  const create = useCreate('performanceReviews')
  const [employeeId, setEmployeeId] = useState('')
  const [periodStart, setPeriodStart] = useState('')
  const [periodEnd, setPeriodEnd] = useState('')

  const candidates = useMemo(
    () => (employees.data ?? []).filter((employee: Employee) => !selfUserId || employee.userId !== selfUserId),
    [employees.data, selfUserId],
  )
  const valid = Boolean(employeeId && periodStart && periodEnd && periodEnd >= periodStart)

  const start = async () => {
    try {
      const created = await create.mutateAsync({
        input: { employeeId, periodStart, periodEnd } as Partial<Review>,
      })
      toast.show({ title: t('Review started') })
      const id = rowId(created)
      if (id) onCreated(id)
      setEmployeeId('')
    } catch (cause) {
      toast.show({
        title: t('Could not start review'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h3 className="font-action text-sm font-semibold text-heading">{t('New review')}</h3>
      {employees.isError ? (
        <ErrorState description={employees.error?.message} onRetry={() => void employees.refetch()} />
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Employee')}
            <Select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>
              <option value="">{employees.isLoading ? t('Loading...') : t('Select an employee')}</option>
              {candidates.map((employee) => (
                <option key={rowId(employee) ?? employee.employeeNumber} value={rowId(employee) ?? ''}>
                  {employee.name}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Period start')}
            <Input type="date" inputSize="sm" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t('Period end')}
            <Input type="date" inputSize="sm" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
          </label>
          <Button size="sm" disabled={!valid || create.isPending} onClick={() => void start()}>
            <Icon name="Plus" size={13} />
            {t('New review')}
          </Button>
        </div>
      )}
    </Card>
  )
}

/** One review opened for reading or, while it is a draft, rating. */
function ReviewEditor({
  review,
  criteria,
  labelOf,
  editable,
  maySubmit,
  onClose,
  onSave,
  onSubmit,
}: {
  review: Review
  criteria: readonly Criterion[]
  labelOf: (criterion: Criterion) => string
  editable: boolean
  maySubmit: boolean
  onClose: () => void
  onSave: (patch: Partial<Review>) => Promise<void>
  onSubmit: () => Promise<void>
}) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [ratings, setRatings] = useState<Record<string, number>>(review.ratings ?? {})
  const [comments, setComments] = useState(review.comments ?? '')
  const [busy, setBusy] = useState(false)

  const dirty =
    JSON.stringify(ratings) !== JSON.stringify(review.ratings ?? {}) || comments !== (review.comments ?? '')
  const allRated = criteria.length > 0 && criteria.every((criterion) => typeof ratings[criterion.code] === 'number')

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-4 p-4" aria-label={`${t('Review of')} ${review.employeeName}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-black text-heading">{review.employeeName}</h3>
          <p className="text-xs text-muted">
            <span dir="ltr">{review.periodStart} – {review.periodEnd}</span> · {t('Reviewer')}: {review.reviewerName}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusPill value={review.status} />
          <Button size="sm" variant="ghost" aria-label={t('Close review')} onClick={onClose}>
            <Icon name="X" size={14} />
          </Button>
        </div>
      </div>

      {criteria.length === 0 ? (
        <p className="text-xs text-muted">{t('No review criteria configured')}</p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {criteria.map((criterion) => (
            <RatingInput
              key={criterion.code}
              label={labelOf(criterion)}
              value={ratings[criterion.code]}
              large={isMobile}
              disabled={!editable || busy}
              onChange={(n) => setRatings((current) => ({ ...current, [criterion.code]: n }))}
            />
          ))}
        </div>
      )}

      <label className="flex flex-col gap-1 text-xs text-muted">
        {t('Comments')}
        <Textarea rows={3} value={comments} maxLength={4000} disabled={!editable || busy} onChange={(e) => setComments(e.target.value)} />
      </label>

      {review.employeeComment ? (
        <p className="rounded border border-border bg-inset px-3 py-2 text-xs text-body">
          <span className="font-semibold">{t('Employee comment')}:</span> {review.employeeComment}
        </p>
      ) : null}

      {editable ? (
        <div
          className={
            isMobile
              ? 'flex flex-col gap-2'
              : 'flex flex-wrap items-center justify-end gap-2'
          }
        >
          {!allRated ? (
            <span className={isMobile ? 'text-xs text-muted' : 'me-auto text-xs text-muted'}>
              {t('Rate every criterion to submit.')}
            </span>
          ) : null}
          <Button
            size={isMobile ? 'lg' : 'sm'}
            variant="outline"
            className={isMobile ? 'w-full' : undefined}
            disabled={!dirty || busy}
            onClick={() => void run(() => onSave({ ratings, comments }))}
          >
            <Icon name="Save" size={isMobile ? 16 : 13} />
            {t('Save draft')}
          </Button>
          {maySubmit ? (
            <Button
              size={isMobile ? 'lg' : 'sm'}
              className={isMobile ? 'w-full' : undefined}
              disabled={!allRated || dirty || busy}
              onClick={() => void run(onSubmit)}
            >
              <Icon name="Send" size={isMobile ? 16 : 13} />
              {t('Submit review')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </Card>
  )
}

/** The signed-in person's own reviews — submitted and acknowledged only. */
function MyReviewsSection() {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const mine = useMyReviews()
  const [comment, setComment] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState<string | null>(null)

  const labelFor = (criteria: readonly MyReviewCriterion[], code: string) => {
    const found = criteria.find((c) => c.code === code)
    if (!found) return code
    return rtl && found.labelAr ? found.labelAr : found.label
  }

  const acknowledge = async (review: Review) => {
    const id = rowId(review)
    if (!id) return
    setBusyId(id)
    try {
      await acknowledgeReview(id, comment[id]?.trim() || undefined)
      toast.show({ title: t('Review acknowledged') })
      await client.invalidateQueries({ queryKey: queryKeys.all('performanceReviews') })
    } catch (cause) {
      toast.show({
        title: t('Could not acknowledge review'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="flex flex-col gap-3" aria-label={t('My reviews')}>
      <h2 className="font-display text-lg font-black text-heading">{t('My reviews')}</h2>
      {mine.isError ? (
        <ErrorState description={mine.error?.message} onRetry={() => void mine.refetch()} />
      ) : mine.isLoading ? (
        <Loading label="Loading your reviews..." />
      ) : (mine.data?.rows ?? []).length === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon="Award"
            title={t('No reviews have been shared with you yet')}
            description={t('A review appears here once your reviewer submits it.')}
          />
        </Card>
      ) : (
        (mine.data?.rows ?? []).map((review) => {
          const id = rowId(review) ?? `${review.periodStart}-${review.periodEnd}`
          return (
            <Card key={id} className="flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-action text-sm font-semibold text-heading" dir="ltr">
                    {review.periodStart} – {review.periodEnd}
                  </p>
                  <p className="text-xs text-muted">
                    {t('Reviewer')}: {review.reviewerName} · {t('Average')}: <span dir="ltr">{average(review.averageRating)}</span>
                  </p>
                </div>
                <StatusPill value={review.status} />
              </div>
              <dl className="grid gap-1.5 sm:grid-cols-2">
                {Object.entries(review.ratings ?? {}).map(([code, value]) => (
                  <div key={code} className="flex items-center justify-between gap-2 rounded bg-inset px-3 py-1.5 text-xs">
                    <dt className="text-body">{labelFor(mine.data?.criteria ?? [], code)}</dt>
                    <dd className="font-mono font-semibold text-heading" dir="ltr">{value} / 5</dd>
                  </div>
                ))}
              </dl>
              {review.comments ? <p className="text-sm text-body">{review.comments}</p> : null}
              {review.status === 'submitted' ? (
                <div className="flex flex-col gap-2">
                  <label className="flex flex-col gap-1 text-xs text-muted">
                    {t('Your comment (optional)')}
                    <Textarea
                      rows={2}
                      maxLength={2000}
                      value={comment[id] ?? ''}
                      onChange={(e) => setComment((current) => ({ ...current, [id]: e.target.value }))}
                    />
                  </label>
                  <div className="flex justify-end">
                    <Button size="sm" disabled={busyId === id} onClick={() => void acknowledge(review)}>
                      <Icon name="CheckCircle" size={13} />
                      {t('Acknowledge')}
                    </Button>
                  </div>
                </div>
              ) : review.employeeComment ? (
                <p className="text-xs text-muted">
                  {t('Your comment')}: {review.employeeComment}
                </p>
              ) : null}
            </Card>
          )
        })
      )}
    </section>
  )
}
