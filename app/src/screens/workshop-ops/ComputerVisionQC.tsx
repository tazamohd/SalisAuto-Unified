import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AbsentNote, JobSelect, KpiGrid, Labeled, OpsPage, Section, ServerTotalsNote, useOpsAction, when } from './OpsKit'
import { PhotoGrid } from './PhotoGrid'
import { liveOnly, opsApi, type QcDecision } from './ops-api'
import { useQcResults } from './useWorkshopOps'

/** Computer Vision QC (BLK-013 wave 2 · pack AC). Was BLOCKED: it was designed
 *  around a model scoring a repaired car's photos, and no such model exists in
 *  this deployment.
 *
 *  What the workshop does record about quality is real, and is what this shows:
 *  the QC gate decisions (a `qc → delivery` transition is a pass, `qc → repair`
 *  a return for rework), read from the append-only audit trail by
 *  `GET /workshop/qc/results`, and the QC photos taken of the work, stored in
 *  the media store and fetched through their authenticated route.
 *
 *  Automated scoring is named as not configured, not shown as a score. Asking
 *  for one reaches the server, which refuses with the settings it lacks; on a
 *  development mock it answers with no score and says it is a mock. */
export function ComputerVisionQC() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const results = useQcResults()
  const photos = useCollection('workshopPhotos', { filter: { purpose: 'qc' } })
  const action = useOpsAction(['workshopPhotos'])
  const mayUpload = can('jobcards', 'e') || can('jobcards', 'a')

  const [uploading, setUploading] = useState(false)
  const [draft, setDraft] = useState<{ jobId: string; caption: string; file: File | null }>({ jobId: '', caption: '', file: null })

  const data = results.data
  const firstTime =
    data && data.jobsDecided > 0 ? `${Math.round((data.passedFirstTime / data.jobsDecided) * 100)}%` : '—'
  const kpis = data
    ? [
        { label: t('QC Decisions'), value: String(data.decisions), icon: 'ShieldCheck' },
        { label: t('Passed'), value: String(data.passes), icon: 'CheckCircle' },
        { label: t('Returned for Rework'), value: String(data.returns), icon: 'RotateCcw', attention: data.returns > 0 },
        { label: t('Passed First Time'), value: firstTime, icon: 'Target' },
      ]
    : []

  const upload = async () => {
    await action.run(async () => {
      if (!opsApi || !draft.file) throw liveOnly()
      return opsApi.uploadQcPhoto(draft.jobId, draft.file, draft.caption.trim() || undefined)
    }, 'QC photo saved')
    setUploading(false)
    setDraft({ jobId: '', caption: '', file: null })
  }

  const score = (photoId: string) =>
    void action.run(async () => {
      if (!opsApi) throw liveOnly()
      return opsApi.visionScore(photoId)
    }, 'Mock scorer answered: no photo was analysed')

  const outcomeBadge = (row: QcDecision) =>
    row.outcome === 'passed' ? (
      <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Passed')}</Badge>
    ) : (
      <Badge background="var(--tint-orange)" color="var(--salis-orange)">{t('Returned')}</Badge>
    )

  const columns: Column<QcDecision>[] = [
    { header: 'Job Card', cell: (row) => row.jobCode, code: true },
    { header: 'Vehicle', cell: (row) => row.vehicle },
    { header: 'Outcome', cell: outcomeBadge },
    { header: 'Inspector', cell: (row) => row.actorName ?? <span className="text-muted">{t('Unknown')}</span> },
    { header: 'Note', cell: (row) => row.reason ?? '—' },
    { header: 'Photos', cell: (row) => String(row.photos), className: 'text-end' },
    { header: 'When', cell: (row) => when(row.at, language) },
  ]

  const vision = data?.vision
  const photoRows = photos.data ?? []

  return (
    <OpsPage
      icon="ScanEye"
      title={t('Computer Vision QC')}
      subtitle={t('Quality-gate decisions and QC photos of completed work')}
      action={
        mayUpload ? (
          <Button size="sm" onClick={() => setUploading(true)} disabled={!opsApi}>
            <Icon name="Camera" size={14} />
            {t('Add QC Photo')}
          </Button>
        ) : null
      }
    >
      <Card className="flex items-start gap-3 border-salis-orange/40 p-4">
        <span className="flex flex-shrink-0 rounded bg-salis-orange/[.12] p-2 text-salis-orange">
          <Icon name="ScanEye" size={18} />
        </span>
        <div className="min-w-0 text-[13px]">
          <p className="m-0 font-semibold text-heading">{t('Automated vision scoring is not configured')}</p>
          <p className="m-0 mt-0.5 text-muted">
            {t('No computer-vision model is deployed, so no photo is scored and no defect score is shown. The QC decision is the inspector’s.')}
          </p>
          {vision ? (
            <p className="m-0 mt-1 text-muted">
              {vision.transport === 'mock' ? t('Development mock transport: answers carry no score.') : t('Missing settings:')}{' '}
              <span dir="ltr" translate="no" className="font-mono text-[11px] text-body">{vision.requires.join(', ')}</span>
            </p>
          ) : null}
        </div>
      </Card>

      {opsApi === null ? <ServerTotalsNote endpoint="workshop/qc/results" /> : null}
      <KpiGrid kpis={kpis} />
      {data ? (
        <AbsentNote>
          {t('Decisions are read from the audit trail: a move from QC to delivery is a pass, a move back to repair is a return.')}{' '}
          {`${t('Awaiting QC now')}: ${data.awaitingQc}`}
        </AbsentNote>
      ) : null}

      <Section title={t('Recent QC Decisions')}>
        {results.isError ? (
          <ErrorState description={results.error?.message} onRetry={() => void results.refetch()} />
        ) : (
          <DataTable
            caption="Recent QC decisions"
            columns={columns}
            rows={data?.recent ?? []}
            loading={results.isLoading}
            rowKey={(row) => row.id}
            empty={
              <EmptyState
                icon="ShieldCheck"
                title={t('No QC decisions yet')}
                description={t('A decision appears here when a job leaves the QC stage.')}
              />
            }
            mobileCard={(row) => (
              <>
                <MobileCardHeader title={row.jobCode} code trailing={outcomeBadge(row)} />
                <MobileCardRow label={t('Vehicle')} value={row.vehicle} />
                <MobileCardRow label={t('Inspector')} value={row.actorName ?? t('Unknown')} />
                <MobileCardRow label={t('When')} value={when(row.at, language)} />
              </>
            )}
          />
        )}
      </Section>

      <Section title={t('QC Photos')}>
        {photos.isError ? (
          <ErrorState description={photos.error?.message} onRetry={() => void photos.refetch()} />
        ) : photoRows.length === 0 ? (
          <EmptyState icon="Camera" title={t('No QC photos yet')} description={t('Photos of finished work appear here once they are taken.')} />
        ) : (
          <PhotoGrid
            photos={photoRows}
            footer={(photo) =>
              mayUpload && photo._id ? (
                <Button size="sm" variant="ghost" onClick={() => score(photo._id as string)} disabled={!opsApi || action.busy}>
                  <Icon name="ScanEye" size={13} />
                  {t('Request Vision Score')}
                </Button>
              ) : null
            }
          />
        )}
      </Section>

      <Modal
        open={uploading}
        onClose={() => setUploading(false)}
        title="Add QC Photo"
        icon="Camera"
        footer={
          <Button onClick={() => void upload()} disabled={action.busy || !draft.jobId || !draft.file}>
            {t('Upload')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Labeled label={t('Job Card')}>
            <JobSelect value={draft.jobId} onChange={(jobId) => setDraft({ ...draft, jobId })} />
          </Labeled>
          <Labeled label={t('Photo')}>
            <Input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setDraft({ ...draft, file: e.target.files?.[0] ?? null })}
              aria-label={t('Photo')}
            />
          </Labeled>
          <Labeled label={t('Caption')}>
            <Input value={draft.caption} onChange={(e) => setDraft({ ...draft, caption: e.target.value })} aria-label={t('Caption')} />
          </Labeled>
        </div>
      </Modal>
    </OpsPage>
  )
}
