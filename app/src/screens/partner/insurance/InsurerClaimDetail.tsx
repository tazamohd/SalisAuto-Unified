import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas } from '@/components/ui/Money'
import type { InsClaimDetail } from '@/data/repository/rows-insurer-portal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrPanel, CrStatRow } from '@/screens/control-room/parts'
import { useInsClaimDetail } from './data'
import { InsDecisionDrawer } from './InsDecisionDrawer'
import { InsGate, InsHeader, InsRows } from './parts'
import { fill, useInsText } from './text-insurer'

const money = (halalas: number) => formatHalalas(halalas, { bare: true })

/** «CLM-26-55120» — one claim (INSClaim.Web): the estimate line by line with
 *  what the insurer accepted, reduced or declined, the workshop's photos and
 *  the Najm report, the settlement arithmetic, the policy and the workshop.
 *  The orange action opens the decision drawer. */
export function InsurerClaimDetail() {
  const { t } = usePreferences()
  const detail = useInsClaimDetail()
  return (
    <InsGate query={detail} header={<InsHeader title={t('Claim')} />}>
      {(data) => <DetailBody data={data} />}
    </InsGate>
  )
}

function DetailBody({ data }: { data: InsClaimDetail }) {
  const { t } = usePreferences()
  const text = useInsText()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const workshop = text.name(data.workshop)
  const subtitle = [text.name(data.customer), text.name(data.vehicle), data.plate, workshop].join(' · ')
  const { summary } = data

  const decision = data.decisionSent ? (
    <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold text-blue-ink">
      <Icon name="Check" size={16} />
      {t('Decision sent')}
    </span>
  ) : (
    <Button variant="primary" onClick={() => setDrawerOpen(true)}>
      {t('The decision')}
    </Button>
  )

  return (
    <>
      <InsHeader title={data.code} subtitle={subtitle} action={decision} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Estimate lines')}>
            <InsRows board="detail" rows={data.lines} outcomes={data.outcomes} />
          </CrPanel>

          <CrPanel title={t('Photos and the Najm report')}>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2">
              {data.photos.map((key) => (
                <span
                  key={key}
                  role="img"
                  aria-label={text.photo(key)}
                  className="flex h-24 items-end rounded-md bg-chip p-2 text-xs text-muted"
                >
                  {text.photo(key)}
                </span>
              ))}
            </div>
            <span className="text-[13px] text-body">
              {fill(t('Najm {ref} · 24 October · customer not at fault 0% · comprehensive policy valid until 2027'), {
                ref: data.najmRef,
              })}
            </span>
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Summary')}>
            <CrStatRow label={t('Amount requested')} value={money(summary.requestedHalalas)} mono />
            <CrStatRow label={t('Amount approved')} value={money(summary.approvedHalalas)} mono />
            <CrStatRow label={t('Tax amount')} value={money(summary.taxHalalas)} mono />
            <CrStatRow label={t('Deductible amount')} value={`−${money(summary.deductibleHalalas)}`} mono />
            <CrStatRow label={t('We pay the workshop')} value={money(summary.payWorkshopHalalas)} mono />
          </CrPanel>

          <CrPanel title={t('Policy')}>
            <CrStatRow label={t('Type')} value={t('Comprehensive')} />
            <CrStatRow label={t('Validity')} value={t('Until 14 March 2027')} />
            <CrStatRow label={t('Previous claims')} value={data.policy.previousClaims} mono />
            <CrStatRow label={t('Parts policy')} value={t('Original up to 5 years')} />
          </CrPanel>

          <CrPanel title={t('Workshop')}>
            <p className="m-0 text-sm leading-[1.7] text-body">
              {fill(t('{name} · network rating 4.6 · average repair time 3.2 days · no claim has been rejected for it this year.'), {
                name: workshop,
              })}
            </p>
          </CrPanel>
        </div>
      </div>

      <InsDecisionDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} detail={data} />
    </>
  )
}
