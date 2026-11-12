import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import type { InsurerReviewStatus } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { OfflineBanner } from '@/components/ui/OfflineBanner'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState, Loading } from '@/components/ui/States'
import { can } from '@/data/rbac'
import { insurerWorkshopApi, type InsurerReviewListItem, type InsurerUnsentCase } from '@/data/repository'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { claimActionFailureMessage } from './api'
import { ConnectApi } from './bits'
import {
  ReviewBlock,
  ReviewStatusChip,
  insurerKeys,
  isForbidden,
  useInsurerName,
} from './InsurerReviewPanel'

/** Insurer reviews (`Insurer-Reviews`, `/insurer-reviews`).
 *
 *  The workshop's list of every file it has handed to an insurer and where each
 *  one stands, plus the cases sitting at the insurer-review stage that have not
 *  gone anywhere yet (and, for those, whether the policyholder's consent to
 *  share is the thing holding them back). It reads
 *  `GET /insurer-reviews` — the workshop's own tenant, module `insurance` — and
 *  opens one file's full picture (line verdicts, surveyor visit, settlement,
 *  timeline) from `GET /repair-cases/:id/insurer-reviews`. Sending a case is
 *  done on the case itself, where the estimate and the consent are in view. */

type Filter = 'all' | 'waiting' | 'decided'

const WAITING: readonly InsurerReviewStatus[] = ['new', 'needs_info', 'survey']

export function InsurerReviews() {
  const { t } = usePreferences()
  const { role } = useSession()
  const insurerName = useInsurerName()
  const [filter, setFilter] = useState<Filter>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const mayView = can('insurance', 'v', role)
  const list = useQuery({
    queryKey: insurerKeys.list,
    queryFn: () => insurerWorkshopApi!.list(),
    enabled: Boolean(insurerWorkshopApi) && mayView,
    retry: false,
  })

  const reviews = useMemo(() => {
    const all = list.data?.reviews ?? []
    if (filter === 'all') return all
    return all.filter((r) => (filter === 'waiting' ? WAITING.includes(r.status) : !WAITING.includes(r.status)))
  }, [list.data, filter])
  const unsent = list.data?.unsent ?? []
  const opened = (list.data?.reviews ?? []).find((r) => r.repairCaseId === openId)

  const header = (
    <PageHeader
      title="Insurer reviews"
      titleEn="Insurer reviews"
      subtitle={t('Estimates you sent to insurers and what they decided')}
    />
  )

  if (!insurerWorkshopApi) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        {header}
        <ConnectApi
          icon="ShieldAlert"
          title="No insurer reviews to show"
          description="Insurer reviews live on the server: the insurer’s verdicts, survey visits and settlements cannot be faked. Connect a live API to see them."
          collection="repairCases"
        />
      </div>
    )
  }

  if (!mayView) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        {header}
        <Card className="p-6">
          <p className="m-0 text-sm text-muted">{t('Your role cannot view insurer reviews.')}</p>
        </Card>
      </div>
    )
  }

  const columns: Column<InsurerReviewListItem>[] = [
    { header: 'Case', kind: 'id', cell: (r) => r.caseNumber },
    { header: 'Claim ref.', code: true, cell: (r) => r.claimRef },
    { header: 'Vehicle', cell: (r) => <span dir="ltr">{r.vehicleLabel}</span> },
    { header: 'Insurer', cell: (r) => insurerName(r) },
    { header: 'Status', cell: (r) => <ReviewStatusChip status={r.status} /> },
    { header: 'Estimate', kind: 'money', cell: (r) => r.estimateHalalas },
    {
      header: 'Approved',
      kind: 'money',
      cell: (r) => (r.approvedHalalas === null ? <span className="text-muted">—</span> : r.approvedHalalas),
    },
  ]

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {header}
      <OfflineBanner />

      <ChipGroup label={t('Filter by decision')}>
        {(
          [
            ['all', 'All'],
            ['waiting', 'Awaiting the insurer'],
            ['decided', 'Decided'],
          ] as const
        ).map(([key, label]) => (
          <Chip key={key} label={t(label)} selected={filter === key} onToggle={() => setFilter(key)} />
        ))}
      </ChipGroup>

      {list.isLoading ? <Loading label="Loading insurer reviews..." /> : null}
      {list.isError ? (
        isForbidden(list.error) ? (
          <Card className="p-6">
            <p className="m-0 text-sm text-muted">{t('Your role cannot view insurer reviews.')}</p>
          </Card>
        ) : (
          <Card className="p-6">
            <ErrorState
              description={claimActionFailureMessage(list.error, t('The insurer reviews could not be loaded.'))}
              onRetry={() => void list.refetch()}
            />
          </Card>
        )
      ) : null}

      {list.data ? (
        <DataTable
          caption="Insurer reviews"
          columns={columns}
          rows={reviews}
          rowKey={(r) => r.reviewId}
          minWidth={860}
          onRowClick={(r) => setOpenId(r.repairCaseId)}
          emptyState={{
            title: filter === 'decided' ? 'No decisions yet' : 'Nothing sent to an insurer yet',
            description:
              filter === 'decided'
                ? 'Insurer decisions appear here once an insurer approves or rejects a file.'
                : 'Send a repair case from its insurer-review stage and it appears here.',
          }}
          mobileCard={(r) => (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold text-heading" dir="ltr">
                  {r.caseNumber}
                </span>
                <ReviewStatusChip status={r.status} />
              </div>
              <span className="text-sm text-heading">{insurerName(r)}</span>
              <span dir="ltr" className="text-xs text-muted">
                {r.vehicleLabel}
              </span>
              <div className="flex items-baseline justify-between gap-2 text-xs text-muted">
                <span>{t('Estimate')}</span>
                <Money halalas={r.estimateHalalas} className="text-sm text-heading" />
              </div>
              <div className="flex items-baseline justify-between gap-2 text-xs text-muted">
                <span>{t('Approved')}</span>
                {r.approvedHalalas === null ? <span>—</span> : <Money halalas={r.approvedHalalas} className="text-sm font-semibold text-heading" />}
              </div>
            </div>
          )}
        />
      ) : null}

      {list.data && unsent.length > 0 ? <UnsentCases cases={unsent} /> : null}

      {opened ? <ReviewDetailModal item={opened} onClose={() => setOpenId(null)} /> : null}
    </div>
  )
}

function UnsentCases({ cases }: { cases: readonly InsurerUnsentCase[] }) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-0 border-b border-solid border-border p-3.5">
        <h2 className="m-0 text-sm font-semibold text-heading">{t('Ready to send, not yet sent')}</h2>
        <Button variant="outline" size="sm" onClick={() => navigate('/insurance-claims')}>
          <Icon name="ShieldCheck" size={14} />
          {t('Open repair authorization')}
        </Button>
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {cases.map((c, index) => (
          <li
            key={c.repairCaseId}
            className={'flex flex-wrap items-center gap-3 p-3.5 ' + (index ? 'border-0 border-t border-solid border-border' : '')}
          >
            <span className="font-mono text-[13px] font-bold text-heading" dir="ltr">
              {c.caseNumber}
            </span>
            <span className="text-[13px] text-body" dir="ltr">
              {c.vehicleLabel}
            </span>
            <span className="text-xs text-muted">{c.holderName}</span>
            <span className="ms-auto flex items-center gap-1 text-[12px] text-body">
              <Icon
                name={c.consentRecorded ? 'Check' : 'AlertTriangle'}
                size={14}
                className={c.consentRecorded ? 'text-salis-blue' : 'text-salis-orange-ink'}
              />
              {c.consentRecorded
                ? t('Consent recorded; ready to send')
                : t('Waiting for the policyholder’s consent to share')}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function ReviewDetailModal({ item, onClose }: { item: InsurerReviewListItem; onClose: () => void }) {
  const { t, language } = usePreferences()
  const insurerName = useInsurerName()
  const detail = useQuery({
    queryKey: insurerKeys.caseReviews(item.repairCaseId),
    queryFn: () => insurerWorkshopApi!.reviews(item.repairCaseId),
    retry: false,
  })
  const review = detail.data?.reviews.find((r) => r.id === item.reviewId)
  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      icon="ShieldCheck"
      title={`${item.caseNumber} · ${insurerName(item)}`}
      meta={<ReviewStatusChip status={item.status} />}
      dismissible
    >
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[12px] text-muted">
          {t('Sent')} {formatDate(item.submittedAt, language, DATE_TIME)}
        </p>
        {detail.isLoading ? <Loading label="Loading the insurer's review..." rows={2} /> : null}
        {detail.isError ? (
          <ErrorState
            description={claimActionFailureMessage(detail.error, t('The insurer review could not be loaded.'))}
            onRetry={() => void detail.refetch()}
          />
        ) : null}
        {review ? <ReviewBlock review={review} /> : null}
      </div>
    </Modal>
  )
}
