import { useState } from 'react'
import { z } from 'zod'
import { StatRow } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { RepositoryError, useCollection, useCreate, usePagedCollection, useUpdate } from '@/data/useCollection'
import type { PerformanceReviewRow, PerformanceReviewStatus } from '@/data/workshop-ops-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { SourceNote } from '@/screens/portals/purchase/insights'
import { DecisionNote, NumberSettingForm, useOrgDecision } from '../compliance/shared'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import { Code, OpsPage, Pill, When, useRefreshOps, type Tone } from './shared'

/** Staff Performance Review (BLK-013 wave 2, pack AC, feature-map 138). Was an
 *  honest gap: no review was recorded anywhere.
 *
 *  Reviews are now records — `performanceReviews` (`/hr/performance-reviews`)
 *  — written by HR: one employee, one period, strengths, what to improve,
 *  goals. A review is a draft until submitted, and acknowledged once the
 *  employee has seen it (HR records the acknowledgement and the employee's
 *  comment on their behalf; D-103 asks whether employees should do it
 *  themselves). Submitted and acknowledged times are the server's.
 *
 *  A rating needs the organization's scale, decision D-102. Until it is set a
 *  review carries no rating at all — never one on an assumed 1–5 — and the
 *  screen says so; whoever holds `hr:e` can set it here. The headline counts
 *  are the server's totals per status. */

const STATUS: Record<PerformanceReviewStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  submitted: { label: 'Submitted', tone: 'orange' },
  acknowledged: { label: 'Acknowledged', tone: 'blue' },
}

export function StaffPerformanceReview() {
  const { t } = usePreferences()
  const { can } = useSession()
  const reviews = useCollection('performanceReviews', { pageSize: 200, sort: 'createdAt:desc' })
  const all = usePagedCollection('performanceReviews', { pageSize: 1 })
  const drafts = usePagedCollection('performanceReviews', { filter: { status: 'draft' }, pageSize: 1 })
  const submitted = usePagedCollection('performanceReviews', { filter: { status: 'submitted' }, pageSize: 1 })
  const acknowledged = usePagedCollection('performanceReviews', { filter: { status: 'acknowledged' }, pageSize: 1 })
  const scale = useOrgDecision('hr.performanceRatingMax')
  const ratingMax = scale.row?.configured && typeof scale.row.value === 'number' ? scale.row.value : null
  const mayCreate = can('hr', 'c')
  const mayEdit = can('hr', 'e')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<PerformanceReviewRow | null>(null)
  const [acknowledging, setAcknowledging] = useState<PerformanceReviewRow | null>(null)

  const columns: Column<PerformanceReviewRow>[] = [
    { header: 'Review', cell: (r) => r.code, code: true },
    { header: 'Employee', cell: (r) => r.employeeName },
    {
      header: 'Period',
      cell: (r) => (
        <span dir="ltr">
          {r.periodStart} → {r.periodEnd}
        </span>
      ),
    },
    {
      header: 'Rating',
      cell: (r) =>
        r.rating !== null && r.ratingMax !== null ? (
          <span dir="ltr">
            {r.rating} / {r.ratingMax}
          </span>
        ) : (
          <span className="text-muted">{t('Not rated')}</span>
        ),
    },
    { header: 'Reviewer', cell: (r) => r.reviewerName ?? <span className="text-muted">—</span> },
    { header: 'Status', cell: (r) => <Pill tone={STATUS[r.status].tone}>{t(STATUS[r.status].label)}</Pill> },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: PerformanceReviewRow) => <ReviewActions row={r} onEdit={() => setEditing(r)} onAcknowledge={() => setAcknowledging(r)} />,
          },
        ]
      : []),
  ]

  const action = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('New Review')}
    </Button>
  ) : null

  return (
    <OpsPage icon="Award" title="Staff Performance Review" subtitle="Reviews, ratings and goals" action={action}>
      {creating ? <ReviewFormModal open onClose={() => setCreating(false)} ratingMax={ratingMax} /> : null}
      {editing ? <ReviewFormModal open onClose={() => setEditing(null)} ratingMax={ratingMax} existingRecord={editing} /> : null}
      {acknowledging ? <AcknowledgeModal open onClose={() => setAcknowledging(null)} review={acknowledging} /> : null}
      {reviews.isError ? (
        <Card className="p-6">
          <ErrorState description={reviews.error?.message} onRetry={() => void reviews.refetch()} />
        </Card>
      ) : (
        <>
          <StatRow
            stats={[
              { label: 'Reviews', value: all.data?.page.total ?? '—', caption: 'On record', highlight: true },
              { label: 'Drafts', value: drafts.data?.page.total ?? '—', caption: 'Being written' },
              { label: 'Awaiting Acknowledgement', value: submitted.data?.page.total ?? '—', caption: 'Submitted', tone: 'warning' },
              { label: 'Acknowledged', value: acknowledged.data?.page.total ?? '—', caption: 'Complete', tone: 'info' },
            ]}
          />
          {scale.row && !scale.row.configured ? (
            <DecisionNote decision={scale.row.decision}>
              {t('The rating scale has not been decided, so reviews are written without a rating rather than on an assumed scale.')}
            </DecisionNote>
          ) : null}
          {scale.row && mayEdit ? (
            <NumberSettingForm
              settingKey="hr.performanceRatingMax"
              label="Top of the rating scale"
              current={ratingMax}
              min={2}
              max={100}
              refresh={[['org-decisions']]}
            />
          ) : null}
          <SourceNote>
            {t('A review is edited only while it is a draft. Submitting and acknowledging are recorded with the time they happened.')}
          </SourceNote>
          <DataTable
            caption="Performance reviews"
            columns={columns}
            rows={reviews.data ?? []}
            loading={reviews.isLoading}
            rowKey={(r, i) => rowId(r) ?? `${r.code}-${i}`}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.employeeName} trailing={<Pill tone={STATUS[r.status].tone}>{t(STATUS[r.status].label)}</Pill>} />
                <MobileCardRow label={t('Review')}>
                  <Code>{r.code}</Code>
                </MobileCardRow>
                <MobileCardRow label={t('Period')}>
                  <span dir="ltr">
                    {r.periodStart} → {r.periodEnd}
                  </span>
                </MobileCardRow>
                <MobileCardRow label={t('Submitted')}>
                  <When value={r.submittedAt} />
                </MobileCardRow>
              </>
            )}
            empty={<EmptyState icon="Award" title={t('No performance reviews yet')} />}
          />
        </>
      )}
    </OpsPage>
  )
}

function ReviewActions({
  row,
  onEdit,
  onAcknowledge,
}: {
  row: PerformanceReviewRow
  onEdit: () => void
  onAcknowledge: () => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const update = useUpdate('performanceReviews')
  const refresh = useRefreshOps()
  const [busy, setBusy] = useState(false)
  const move = async (to: PerformanceReviewStatus, title: string) => {
    const id = rowId(row)
    if (!id) return
    setBusy(true)
    try {
      await update.mutateAsync({ id, patch: { status: to } as never })
      await refresh()
      toast.show({ title: t(title), description: row.employeeName })
    } catch (cause) {
      toast.show({
        title: t('Could not update the status'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-wrap gap-2">
      {row.status === 'draft' ? (
        <>
          <Button size="sm" variant="subtle" onClick={onEdit} aria-label={`${t('Edit')}: ${row.code}`}>
            <Icon name="Pencil" size={13} />
            {t('Edit')}
          </Button>
          <Button size="sm" variant="subtle" disabled={busy} onClick={() => void move('submitted', 'Review submitted')} aria-label={`${t('Submit')}: ${row.code}`}>
            {t('Submit')}
          </Button>
        </>
      ) : null}
      {row.status === 'submitted' ? (
        <>
          <Button size="sm" variant="subtle" disabled={busy} onClick={onAcknowledge} aria-label={`${t('Record Acknowledgement')}: ${row.code}`}>
            {t('Record Acknowledgement')}
          </Button>
          <Button size="sm" variant="subtle" disabled={busy} onClick={() => void move('draft', 'Review reopened')} aria-label={`${t('Reopen')}: ${row.code}`}>
            {t('Reopen')}
          </Button>
        </>
      ) : null}
    </div>
  )
}

const reviewForm = z
  .object({
    employeeId: z.string(),
    periodStart: z.string(),
    periodEnd: z.string(),
    rating: z.string(),
    strengths: z.string(),
    improvements: z.string(),
    goals: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!v.employeeId) ctx.addIssue({ code: 'custom', path: ['employeeId'], message: 'Choose the employee' })
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.periodStart)) ctx.addIssue({ code: 'custom', path: ['periodStart'], message: 'Use YYYY-MM-DD' })
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.periodEnd)) ctx.addIssue({ code: 'custom', path: ['periodEnd'], message: 'Use YYYY-MM-DD' })
    if (v.periodStart && v.periodEnd && v.periodEnd < v.periodStart) {
      ctx.addIssue({ code: 'custom', path: ['periodEnd'], message: 'The period must end on or after it starts' })
    }
    if (v.rating.trim() && !/^\d{1,3}$/.test(v.rating.trim())) ctx.addIssue({ code: 'custom', path: ['rating'], message: 'Enter a whole number' })
  })

function ReviewFormModal({
  open,
  onClose,
  ratingMax,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  ratingMax: number | null
  existingRecord?: PerformanceReviewRow
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshOps()
  const create = useCreate('performanceReviews')
  const update = useUpdate('performanceReviews')
  const employees = useCollection('employees', { pageSize: 200, sort: 'name:asc' })
  const options = (employees.data ?? []).map((e) => ({ value: rowId(e) ?? '', label: e.name }))
  const editing = Boolean(existingRecord)

  const form = useZodForm({
    schema: reviewForm,
    initial: {
      employeeId: existingRecord?.employeeId ?? '',
      periodStart: existingRecord?.periodStart ?? '',
      periodEnd: existingRecord?.periodEnd ?? '',
      rating: existingRecord?.rating == null ? '' : String(existingRecord.rating),
      strengths: existingRecord?.strengths ?? '',
      improvements: existingRecord?.improvements ?? '',
      goals: existingRecord?.goals ?? '',
    },
    async onSubmit(values) {
      const body: Record<string, unknown> = {
        periodStart: values.periodStart,
        periodEnd: values.periodEnd,
        strengths: values.strengths.trim(),
        improvements: values.improvements.trim(),
        goals: values.goals.trim(),
      }
      if (ratingMax !== null) {
        if (values.rating.trim()) body.rating = Number(values.rating.trim())
        else if (editing) body.rating = null
      }
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<PerformanceReviewRow>(body) })
        } else {
          await create.mutateAsync({ input: asPatch<PerformanceReviewRow>({ ...body, employeeId: values.employeeId, status: 'draft' }) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      await refresh()
      toast.show({ title: t(editing ? 'Review updated' : 'Review drafted') })
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'Award'}
      title={t(editing ? 'Edit Review' : 'New Review')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Save Draft')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="employeeId" label="Employee" kind="select" required options={options} disabled={editing} />
        <Field name="periodStart" label="Period Start" kind="date" required />
        <Field name="periodEnd" label="Period End" kind="date" required />
        {ratingMax !== null ? (
          <Field name="rating" label="Rating" hint={`${t('From 1 to')} ${ratingMax}`} />
        ) : (
          <p className="m-0 text-[12.5px] text-muted">{t('No rating: the rating scale has not been configured (D-102).')}</p>
        )}
        <Field name="strengths" label="Strengths" kind="textarea" />
        <Field name="improvements" label="To Improve" kind="textarea" />
        <Field name="goals" label="Goals" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t(editing ? 'Save Changes' : 'Save Draft')}
        </button>
      </Form>
    </Modal>
  )
}

const acknowledgeForm = z.object({ employeeComment: z.string().max(4000, 'Keep the comment under 4000 characters') })

function AcknowledgeModal({ open, onClose, review }: { open: boolean; onClose: () => void; review: PerformanceReviewRow }) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshOps()
  const update = useUpdate('performanceReviews')
  const form = useZodForm({
    schema: acknowledgeForm,
    initial: { employeeComment: '' },
    async onSubmit(values) {
      const id = rowId(review)
      if (!id) return
      const patch: Record<string, unknown> = { status: 'acknowledged' }
      if (values.employeeComment.trim()) patch.employeeComment = values.employeeComment.trim()
      try {
        await update.mutateAsync({ id, patch: asPatch<PerformanceReviewRow>(patch) })
      } catch (cause) {
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      await refresh()
      toast.show({ title: t('Acknowledgement recorded'), description: review.employeeName })
      onClose()
    },
  })
  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="crud"
      icon="Award"
      title={t('Record Acknowledgement')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={onClose} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Record Acknowledgement')}
          </Button>
        </>
      }
    >
      <Form form={form}>
        <FormErrorSummary />
        <p className="m-0 text-[13px] text-muted">
          {t('Record that the employee has seen this review. Once acknowledged it cannot be changed.')}
        </p>
        <Field name="employeeComment" label="Employee’s Comment" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Record Acknowledgement')}
        </button>
      </Form>
    </Modal>
  )
}
