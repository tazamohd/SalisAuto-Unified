import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { PhotoCaptureButton } from '@/components/ui/CameraCapture'
import { useToast } from '@/components/ui/Toast'
import { isLive } from '@/data/repository'
import { queryKeys, useCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { transitionFailureMessage } from './api'
import { createInspectionFinding, uploadInspectionMedia } from './inspection-api'
import { InspectionEvidence } from './InspectionEvidence'

type Finding = RowOf<'inspectionFindings'>
type MediaRow = RowOf<'inspectionMedia'>

/** The check-in walkaround is recorded as one inspection finding, so its photos
 *  go through the only route that accepts a file's bytes —
 *  `POST /inspection-findings/:id/media` — rather than a second upload path.
 *  It also means the photos appear on the customer's health-check report
 *  beside the rest of the inspection: the condition the car arrived in is the
 *  first thing a later damage dispute asks about. */
export const WALKAROUND = {
  category: 'Walkaround',
  categoryAr: 'الفحص الخارجي',
  item: 'Exterior condition at check-in',
  itemAr: 'الحالة الخارجية عند الاستلام',
} as const

/** Photos of the vehicle's exterior at check-in.
 *
 *  Before the first photo there is no finding to attach to, so the first
 *  capture creates it (severity `ok` — a walkaround is a record, not a fault)
 *  and uploads into it. From then on this is the same evidence strip the
 *  inspection uses, including marking a scratch or dent on a photo. */
export function WalkaroundPhotos({ jobRef, disabled }: { jobRef: string; disabled?: boolean }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [uploading, setUploading] = useState(false)

  const findings = (useCollection('inspectionFindings', { filter: { jobCardId: jobRef } }).data ??
    []) as readonly Finding[]
  const media = (useCollection('inspectionMedia', { filter: { jobCardId: jobRef } }).data ??
    []) as readonly MediaRow[]
  const finding = findings.find((f) => f.category === WALKAROUND.category && f.item === WALKAROUND.item)

  async function firstPhoto(file: File) {
    setUploading(true)
    try {
      const created = await createInspectionFinding(jobRef, { ...WALKAROUND, severity: 'ok' })
      if (!created._id) throw new Error(t('Something went wrong. Nothing was saved.'))
      await uploadInspectionMedia(created._id, file, 'before')
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.all('inspectionFindings') }),
        client.invalidateQueries({ queryKey: queryKeys.all('inspectionMedia') }),
      ])
    } catch (cause) {
      toast.show({
        title: t('Upload failed'),
        description: transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setUploading(false)
    }
  }

  const blocked = disabled || !isLive || !jobRef

  return (
    <div className="flex flex-col gap-1.5" data-testid="walkaround-photos">
      {finding?._id ? (
        <InspectionEvidence
          findingId={finding._id}
          media={media.filter((m) => m.findingId === finding._id)}
          disabled={disabled}
        />
      ) : (
        <PhotoCaptureButton
          label="Photograph the vehicle"
          onFile={firstPhoto}
          busy={uploading}
          disabled={blocked}
          title={isLive ? t('Photograph the vehicle') : t("Photos need the workshop's server, which this build is not connected to.")}
          className="h-[120px] w-full flex-col bg-inset"
        >
          <span className="text-xs">{t('Photograph the vehicle')}</span>
        </PhotoCaptureButton>
      )}
      <span className="text-xs text-muted">
        {isLive
          ? t('Photos are saved to this job card. Tap a photo to mark damage on it.')
          : t("Photos are saved to the job card on the workshop's server, which this build is not connected to.")}
      </span>
    </div>
  )
}
