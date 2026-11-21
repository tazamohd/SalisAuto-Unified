import { useState } from 'react'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import type { FltApprovals } from '@/data/repository/rows-fleet-partner'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrFilterCards, CrPanel, CrStatRow } from '@/screens/control-room/parts'
import { useFltApprovals } from './data'
import { FltBoundary, FltLines, useFltRun, type FltLine } from './parts'
import { fill, useFltText } from './text-fleet'

type ApprovalFilter = 'pending' | 'done'

/** «الموافقات» — the workshops' estimates over the approval limit, each
 *  signed off in place (FLTApprovals.Web). Beside it, who may approve how
 *  much, and the note that every approval carries the approver's name. */
export function FleetPartnerApprovals() {
  const { t } = usePreferences()
  const approvals = useFltApprovals()
  return (
    <FltBoundary query={approvals} header={<PageHeader title={t('Approvals')} titleEn="Approvals" />}>
      {(data) => <ApprovalsBody data={data} />}
    </FltBoundary>
  )
}

function ApprovalsBody({ data }: { data: FltApprovals }) {
  const { t } = usePreferences()
  const text = useFltText()
  const { busy, run } = useFltRun()
  const [filter, setFilter] = useState<ApprovalFilter>('pending')

  const cards = [
    { key: 'pending' as const, label: t('Awaiting you'), value: data.counts.pending, attention: true },
    { key: 'done' as const, label: t('Approved this month'), value: data.counts.approvedThisMonth },
  ]

  const lines: FltLine[] = data.rows
    .filter((a) => a.bucket === filter)
    .map((a) => {
      const v = data.vehicles.find((x) => x.id === a.vehicleId)
      const workshop = data.workshops.find((w) => w.id === a.workshopId)
      return {
        id: a.id,
        title: [v ? `${text.model(v.model)} ${v.plate}` : null, workshop ? text.workshopShort(workshop) : null].filter(Boolean).join(' · '),
        subtitle: text.approvalCaption(a.caption),
        chip: { label: text.chip(a.chip), tone: a.tone },
        value: formatHalalas(a.amountHalalas, { bare: true }),
        action: a.action && a.outcome ? { label: text.action(a.action), outcome: text.outcome(a.outcome) } : undefined,
        done: Boolean(data.outcomes[a.id]),
      }
    })

  return (
    <>
      <PageHeader
        title={t('Approvals')}
        titleEn="Approvals"
        subtitle={t('Workshop estimates over the approval limit · approve or reject each item')}
      />

      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Approvals')}>
            <FltLines lines={lines} onRun={(line) => void run(line)} busy={busy} />
          </CrPanel>
        </div>
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Approval limits')}>
            <CrStatRow label={t('Automatic')} value={fill(t('Up to {amount}'), { amount: formatHalalas(data.limits.autoHalalas, { bare: true }) })} />
            <CrStatRow label={t('Fleet manager')} value={fill(t('Up to {amount}'), { amount: formatHalalas(data.limits.managerHalalas, { bare: true }) })} />
            <CrStatRow label={t('Finance manager')} value={fill(t('Above {amount}'), { amount: formatHalalas(data.limits.managerHalalas, { bare: true }) })} />
          </CrPanel>
          <CrPanel title={t('Signature')}>
            <p className="m-0 text-sm leading-relaxed text-body">
              {t("Every approval is signed electronically in your name and appears on the workshop's monthly statement.")}
            </p>
          </CrPanel>
        </div>
      </div>
    </>
  )
}
