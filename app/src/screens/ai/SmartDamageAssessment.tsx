import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { aiApi, type DamageAssessment, type DamageObservation, type DamageZone } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { AiApiGap, DeterministicNote, ExplainPanel, aiErrorMessage } from './AiShared'

/** Smart Damage Assessment (batch 8, AI3) — an advisory draft, never an
 *  estimate.
 *
 *  The registry used to park this screen behind a computer-vision model the
 *  deployment does not have. The useful part needs none: the inspector
 *  records what they see — zone, type, severity — and the server maps it
 *  through a fixed repair-operations table to a draft of operations, labour
 *  minutes and matching catalog parts. Nothing is classified from a photo and
 *  no model decides anything; the only AI step is the optional "Explain this".
 *
 *  The result is stored as `advisory` and cannot become an estimate by
 *  itself: turning it into one is a person creating an estimate on the
 *  estimate screen, which prices every line itself. Part prices shown here
 *  are catalog prices copied as-is; the draft is never totalled, so it cannot
 *  be read as a quote. */

const ZONES: DamageZone[] = [
  'front_bumper',
  'rear_bumper',
  'hood',
  'trunk',
  'roof',
  'front_left_fender',
  'front_right_fender',
  'rear_left_quarter',
  'rear_right_quarter',
  'left_front_door',
  'right_front_door',
  'left_rear_door',
  'right_rear_door',
  'windshield',
  'headlight',
  'taillight',
  'side_mirror',
]

const ZONE_LABEL: Record<DamageZone, string> = {
  front_bumper: 'Front bumper',
  rear_bumper: 'Rear bumper',
  hood: 'Hood',
  trunk: 'Trunk lid',
  roof: 'Roof',
  front_left_fender: 'Front left fender',
  front_right_fender: 'Front right fender',
  rear_left_quarter: 'Rear left quarter panel',
  rear_right_quarter: 'Rear right quarter panel',
  left_front_door: 'Left front door',
  right_front_door: 'Right front door',
  left_rear_door: 'Left rear door',
  right_rear_door: 'Right rear door',
  windshield: 'Windshield',
  headlight: 'Headlight',
  taillight: 'Taillight',
  side_mirror: 'Side mirror',
}

const TYPE_LABEL: Record<DamageObservation['type'], string> = {
  scratch: 'Scratch',
  dent: 'Dent',
  crack: 'Crack',
  broken: 'Broken',
  paint: 'Paint damage',
}

const SEVERITY_LABEL: Record<DamageObservation['severity'], string> = {
  minor: 'Minor',
  moderate: 'Moderate',
  severe: 'Severe',
}

const OPERATION_LABEL = { refinish: 'Refinish', repair: 'Repair', replace: 'Replace' } as const

function Draft({ assessment, onDiscard, busy }: { assessment: DamageAssessment; onDiscard: () => void; busy: boolean }) {
  const { t, language } = usePreferences()
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge background="var(--tint-orange)" color="var(--salis-orange)">{t('Advisory draft — not an estimate')}</Badge>
          {assessment.status === 'discarded' ? (
            <Badge background="var(--tint-neutral)" color="var(--text-muted)">{t('Discarded')}</Badge>
          ) : null}
          <span className="text-[11px] text-muted">{formatDate(assessment.createdAt, language, DATE_TIME)}</span>
        </div>
        {assessment.status === 'advisory' ? (
          <Button variant="ghost" size="sm" onClick={onDiscard} disabled={busy}>
            <Icon name="Trash2" size={14} />
            {t('Discard')}
          </Button>
        ) : null}
      </div>
      <DeterministicNote />
      <ul className="flex flex-col divide-y divide-border">
        {assessment.draft.lines.map((line, index) => (
          <li key={`${line.zone}-${index}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]">
            <span className="text-body">
              <span className="font-medium text-heading">{t(OPERATION_LABEL[line.operation])}</span>{' '}
              {language === 'ar' ? line.descriptionAr : line.description}
            </span>
            <span className="flex items-center gap-3 text-[12px] text-muted">
              {line.kind === 'labour' ? (
                <span>
                  {line.labourMinutes} {t('min')}
                </span>
              ) : line.partSku ? (
                <span dir="ltr" translate="no" className="font-mono">{line.partSku}</span>
              ) : (
                <span>{t('Part to be sourced')}</span>
              )}
              {line.unitPriceHalalas !== null ? <Money sar={line.unitPriceHalalas / 100} /> : null}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[12px] text-muted">
        {t('Total labour')}: {assessment.labourMinutes} {t('min')}. {t('To quote the customer, create an estimate yourself on the estimate screen.')}
      </p>
    </Card>
  )
}

export function SmartDamageAssessment() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const queryClient = useQueryClient()
  const jobs = useCollection('jobs', { pageSize: 100, sort: 'createdAt:desc' })

  const [jobId, setJobId] = useState('')
  const [observations, setObservations] = useState<DamageObservation[]>([])
  const [zone, setZone] = useState<DamageZone>('front_bumper')
  const [type, setType] = useState<DamageObservation['type']>('dent')
  const [severity, setSeverity] = useState<DamageObservation['severity']>('minor')

  const list = useQuery({
    queryKey: ['ai', 'damage', jobId],
    queryFn: () => aiApi!.damageAssessments(jobId || undefined),
    enabled: aiApi !== null,
  })
  const create = useMutation({
    mutationFn: () => aiApi!.createDamageAssessment({ jobCardId: jobId || undefined, observations }),
    onSuccess: () => {
      setObservations([])
      void queryClient.invalidateQueries({ queryKey: ['ai', 'damage'] })
      toast.show({ title: t('Advisory draft created') })
    },
  })
  const discard = useMutation({
    mutationFn: (id: string) => aiApi!.discardDamageAssessment(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['ai', 'damage'] }),
    onError: (error) => toast.show({ title: aiErrorMessage(error, t) }),
  })

  const latest = list.data?.data[0]

  const body = !aiApi ? (
    <AiApiGap icon="ScanEye" />
  ) : (
    <>
      <Alert variant="info">
        {t('Record what you see on the vehicle. The draft comes from a fixed repair-operations table — no photo is analysed and no AI decides the operations.')}
      </Alert>
      <Card className="flex flex-col gap-3 p-5">
        <label className="flex flex-col gap-1 text-[12px] text-muted">
          {t('Job card (optional)')}
          <Select value={jobId} onChange={(e) => setJobId(e.target.value)} aria-label={t('Job card (optional)')}>
            <option value="">{t('No job card')}</option>
            {(jobs.data ?? []).map((job) =>
              job._id ? (
                <option key={job._id} value={job._id}>
                  {job.id} · {job.cust} · {job.veh}
                </option>
              ) : null,
            )}
          </Select>
          {jobs.isLoading ? <Loading inline label="Loading job cards..." /> : null}
        </label>
        <div className={isMobile ? 'flex flex-col gap-2' : 'grid grid-cols-4 gap-3'}>
          <Select value={zone} onChange={(e) => setZone(e.target.value as DamageZone)} aria-label={t('Area')}>
            {ZONES.map((z) => (
              <option key={z} value={z}>{t(ZONE_LABEL[z])}</option>
            ))}
          </Select>
          <Select value={type} onChange={(e) => setType(e.target.value as DamageObservation['type'])} aria-label={t('Damage')}>
            {(Object.keys(TYPE_LABEL) as DamageObservation['type'][]).map((k) => (
              <option key={k} value={k}>{t(TYPE_LABEL[k])}</option>
            ))}
          </Select>
          <Select value={severity} onChange={(e) => setSeverity(e.target.value as DamageObservation['severity'])} aria-label={t('Severity')}>
            {(Object.keys(SEVERITY_LABEL) as DamageObservation['severity'][]).map((k) => (
              <option key={k} value={k}>{t(SEVERITY_LABEL[k])}</option>
            ))}
          </Select>
          <Button
            variant="outline"
            onClick={() => setObservations((current) => [...current, { zone, type, severity }].slice(0, 40))}
          >
            <Icon name="Plus" size={15} />
            {t('Add observation')}
          </Button>
        </div>
        {observations.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {observations.map((o, index) => (
              <li key={`${o.zone}-${index}`}>
                <button
                  type="button"
                  onClick={() => setObservations((current) => current.filter((_, i) => i !== index))}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-inset px-3 py-1 text-[12px] text-body focus-visible:ring-2 focus-visible:ring-salis-blue"
                  aria-label={t('Remove observation')}
                >
                  {t(ZONE_LABEL[o.zone])} · {t(TYPE_LABEL[o.type])} · {t(SEVERITY_LABEL[o.severity])}
                  <Icon name="CircleX" size={12} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12px] text-muted">{t('No observations added yet.')}</p>
        )}
        {create.isError ? <Alert variant="warning">{aiErrorMessage(create.error, t)}</Alert> : null}
        <div>
          <Button onClick={() => create.mutate()} disabled={observations.length === 0 || create.isPending}>
            <Icon name="ClipboardList" size={15} />
            {t('Create advisory draft')}
          </Button>
        </div>
      </Card>
      {list.isError ? <Alert variant="warning">{aiErrorMessage(list.error, t)}</Alert> : null}
      {/* Until the drafts arrive, or when the read failed, the list is unknown —
        * not empty — so the empty state waits for an answer. */}
      {list.isLoading ? (
        <Loading label="Loading damage drafts..." />
      ) : list.isError ? null : (list.data?.data ?? []).length === 0 ? (
        <Card className="p-4">
          <EmptyState icon="ScanEye" title={t('No damage drafts yet')} description={t('Drafts you create are listed here.')} />
        </Card>
      ) : (
        (list.data?.data ?? []).map((assessment) => (
          <Draft key={assessment.id} assessment={assessment} busy={discard.isPending} onDiscard={() => discard.mutate(assessment.id)} />
        ))
      )}
      {latest ? <ExplainPanel kind="damage" subjectRef={latest.id} result={latest.draft} /> : null}
    </>
  )

  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {isMobile ? (
        <MobilePageHeader icon="ScanEye" title={t('Smart Damage Assessment')} subtitle={t('Advisory repair drafts from recorded damage')} />
      ) : (
        <PageHeader icon="ScanEye" title={t('Smart Damage Assessment')} subtitle={t('Advisory repair drafts from recorded damage')} />
      )}
      {body}
    </div>
  )
}
