import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import { useCollection, queryKeys } from '@/data/useCollection'
import {
  RepositoryError,
  videoEstimatesApi,
  type EstimateVideoRow,
  type VideoEstimateEntry,
  type VideoEstimatesOverview,
} from '@/data/repository'
import { EndpointLabel, OpsNote, sarFromHalalas, shortDateTime } from './ops-notes'

/** Video Estimates (BLK-013). Was a zero-stat page counting "sent", "viewed by
 *  customer" and "approved after viewing".
 *
 *  A walkthrough clip is now a real file on a real estimate: uploaded through
 *  the A1 media store (`POST /estimates/:id/videos`, multipart, MP4/MOV/WebM),
 *  and played back through the authenticated byte route — a plain `<video src>`
 *  cannot carry the bearer token, so the clip is fetched as a blob first
 *  (`useAuthenticatedMediaUrl`), the same way inspection evidence is.
 *
 *  **Staff-only, and said so.** No customer-portal screen presents an
 *  estimate's attachments, so the table denies the customer scope and no view
 *  is ever recorded: "viewed by customer" is named as not tracked rather than
 *  shown as zero. "Approved" is the estimate's own real status, not a claim
 *  that the video caused it. Duration is not recorded — the server does not
 *  parse video files. */

const OVERVIEW_KEY = ['video-estimates'] as const

function Clip({ video }: { video: EstimateVideoRow }) {
  const { t, language } = usePreferences()
  const { src, error } = useAuthenticatedMediaUrl(video.url)
  return (
    <div className="flex flex-col gap-1.5">
      {src ? (
        <video src={src} controls preload="metadata" className="w-full rounded-lg bg-inset" aria-label={t('Walkthrough video')} />
      ) : (
        <div className="flex h-32 items-center justify-center rounded-lg bg-inset text-[12px] text-muted">
          {error ? t('The clip could not be loaded') : t('Loading clip…')}
        </div>
      )}
      <p className="m-0 text-[12px] text-muted">
        {video.caption || t('No caption')} · {shortDateTime(video.uploadedAt, language)} ·{' '}
        <span dir="ltr">{(video.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
      </p>
    </div>
  )
}

function Clips({ estimateId }: { estimateId: string }) {
  const { t } = usePreferences()
  const { data = [], isLoading, isError, error, refetch } = useCollection('estimateVideos', { filter: { estimateId } })
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />
  if (isLoading) return <Loading />
  if (data.length === 0) return <p className="m-0 text-[12.5px] text-muted">{t('No clips on this estimate')}</p>
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {data.map((video) => (
        <Clip key={video._id ?? video.url} video={video} />
      ))}
    </div>
  )
}

export function VideoEstimates() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const { can } = useSession()
  const canUpload = videoEstimatesApi !== null && can('estimates', 'e')

  const overview = useQuery<VideoEstimatesOverview>({
    queryKey: OVERVIEW_KEY,
    queryFn: () => videoEstimatesApi!.overview(),
    enabled: videoEstimatesApi !== null,
  })
  const { data: estimates = [] } = useCollection('estimates')

  const [estimateId, setEstimateId] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [uploading, setUploading] = useState(false)
  const [open, setOpen] = useState<string | null>(null)

  const upload = async () => {
    if (!videoEstimatesApi || !estimateId || !file) return
    setUploading(true)
    try {
      await videoEstimatesApi.upload(estimateId, file, caption.trim() || undefined)
      toast.show({ title: t('Video attached to the estimate') })
      setFile(null)
      setCaption('')
      setOpen(estimateId)
      void client.invalidateQueries({ queryKey: OVERVIEW_KEY })
      void client.invalidateQueries({ queryKey: queryKeys.all('estimateVideos') })
    } catch (cause) {
      toast.show({
        title: t('Could not upload the video'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setUploading(false)
    }
  }

  const statusCount = (status: string) => overview.data?.byStatus.find((s) => s.status === status)?.estimates ?? 0

  const columns: Column<VideoEstimateEntry>[] = [
    { header: 'Estimate', cell: (r) => r.code, code: true },
    { header: 'Customer', cell: (r) => r.customerName },
    { header: 'Vehicle', cell: (r) => r.vehicleLabel },
    { header: 'Total', cell: (r) => sarFromHalalas(r.totalHalalas), code: true },
    { header: 'Clips', cell: (r) => String(r.videos), className: 'text-end' },
    { header: 'Last upload', cell: (r) => shortDateTime(r.lastUploadAt, language) },
    { header: 'Status', cell: (r) => t(r.status) },
    {
      header: 'Watch',
      cell: (r) => (
        <Button size="sm" variant="subtle" onClick={() => setOpen(open === r.estimateId ? null : r.estimateId)}>
          <Icon name="Play" size={14} />
          {t(open === r.estimateId ? 'Hide' : 'Watch')}
        </Button>
      ),
    },
  ]

  let content
  if (videoEstimatesApi === null) {
    content = (
      <OpsNote title="Video estimates need the API" icon="Video">
        {t('Clips are stored and streamed by the server, which this build does not have:')}{' '}
        <EndpointLabel path="POST /estimates/:id/videos" />
      </OpsNote>
    )
  } else if (overview.isError) {
    content = (
      <Card className="p-6">
        <ErrorState description={overview.error?.message} onRetry={() => void overview.refetch()} />
      </Card>
    )
  } else if (overview.isLoading || !overview.data) {
    content = <Loading />
  } else {
    const data = overview.data
    const kpis = [
      { label: t('Video Clips'), value: String(data.videos), icon: 'Video' },
      { label: t('Estimates with Video'), value: String(data.estimatesWithVideo), icon: 'Hash' },
      { label: t('Approved'), value: String(statusCount('approved')), icon: 'CheckCircle' },
      { label: t('Awaiting Response'), value: String(statusCount('sent')), icon: 'Clock' },
    ]
    content = (
      <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {kpis.map((k) => (
            <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
          ))}
        </div>
        <OpsNote title="Staff-only, and views are not tracked">
          {t(
            'No customer-portal screen shows an estimate’s clips yet, so customers cannot open them here and no view is recorded. Approved and awaiting are the estimates’ own statuses, not a measure of the video’s effect.',
          )}
        </OpsNote>
        {canUpload ? (
          <Card className="flex flex-col gap-3 p-4">
            <p className="m-0 text-[13px] font-semibold text-heading">{t('Attach a walkthrough')}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Select value={estimateId} onChange={(e) => setEstimateId(e.target.value)} aria-label={t('Estimate')}>
                <option value="">{t('Choose an estimate')}</option>
                {estimates.map((e) => (
                  <option key={e._id ?? e.id} value={e._id ?? ''}>
                    {e.id} · {e.cust}
                  </option>
                ))}
              </Select>
              <Input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t('Caption (optional)')} aria-label={t('Caption')} maxLength={300} />
              <input
                type="file"
                accept="video/mp4,video/quicktime,video/webm"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                aria-label={t('Video file')}
                className="text-[13px] text-body"
              />
            </div>
            <div>
              <Button size="sm" disabled={!estimateId || !file || uploading} onClick={() => void upload()}>
                <Icon name="Upload" size={15} />
                {t('Upload video')}
              </Button>
            </div>
          </Card>
        ) : null}
        {data.estimates.length === 0 ? (
          <Card className="p-4">
            <EmptyState icon="Video" title={t('No video estimates yet')} description={t('Estimates appear here once a walkthrough is attached.')} />
          </Card>
        ) : (
          <DataTable
            caption="Estimates with a walkthrough"
            columns={columns}
            rows={data.estimates}
            rowKey={(r) => r.estimateId}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.code} code trailing={<span className="text-xs text-muted">{t(r.status)}</span>} />
                <MobileCardRow label={t('Customer')} value={r.customerName} />
                <MobileCardRow label={t('Clips')} value={String(r.videos)} />
                <Button size="sm" variant="subtle" onClick={() => setOpen(open === r.estimateId ? null : r.estimateId)}>
                  <Icon name="Play" size={14} />
                  {t(open === r.estimateId ? 'Hide' : 'Watch')}
                </Button>
              </>
            )}
          />
        )}
        {open ? (
          <Card className="p-4">
            <Clips estimateId={open} />
          </Card>
        ) : null}
      </>
    )
  }

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Video" title={t('Video Estimates')} subtitle={t('Technician walkthroughs on real estimates')} />
        {content}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Video" title={t('Video Estimates')} subtitle={t('Technician walkthroughs on real estimates')} />
      {content}
    </div>
  )
}
