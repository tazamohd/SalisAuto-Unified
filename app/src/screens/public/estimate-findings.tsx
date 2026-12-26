/** What the inspection found behind a line of the customer's estimate
 *  (BOARD-038). Only findings the advisor released reach this page. */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { publicEstimateApi, type PublicEstimateFinding } from '@/data/repository'
import { readAsDataUrl } from '@/lib/readAsDataUrl'
import { usePreferences } from '@/providers/PreferencesProvider'
import { INSPECTION_READINGS } from '@/screens/workshop/inspection-points'

/** The photos, the readings, then the advisor's words. */
export function FindingBlock({ token, finding }: { token: string; finding: PublicEstimateFinding }) {
  const { t, rtl } = usePreferences()
  return (
    <>
      {finding.photoIds.length > 0 ? (
        <FindingPhotos token={token} photoIds={finding.photoIds} item={rtl && finding.itemAr ? finding.itemAr : t(finding.item)} />
      ) : null}
      {finding.measurements.length > 0 ? (
        <dl className="m-0 flex flex-col gap-1.5 p-0">
          {finding.measurements.map(({ key, hundredths }) => (
            <div key={key} className="flex items-baseline justify-between gap-3 text-[13px]">
              <dt className="text-muted">{t(INSPECTION_READINGS[key].label)}</dt>
              <dd dir="ltr" className="m-0 font-mono font-semibold text-heading">
                {hundredths / 100} {INSPECTION_READINGS[key].unit}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {finding.note ? (
        <p className="m-0 whitespace-pre-line break-words rounded-lg bg-page px-3 py-2.5 text-[13px] leading-relaxed text-body">
          <bdi>“{finding.note}”</bdi>
        </p>
      ) : null}
    </>
  )
}

/** One photo at a time: the customer may be on mobile data, and only the photo
 *  on screen is fetched. Shown whole, never cropped, because it is evidence. */
function FindingPhotos({ token, photoIds, item }: { token: string; photoIds: string[]; item: string }) {
  const { t } = usePreferences()
  const [index, setIndex] = useState(0)
  const photoId = photoIds[index] as string
  const photo = useQuery({
    queryKey: ['public-estimate-photo', token, photoId],
    queryFn: async () => readAsDataUrl(await publicEstimateApi!.photo(token, photoId)),
    enabled: Boolean(publicEstimateApi),
    staleTime: Infinity,
    retry: 1,
  })
  const position = t('{n} of {total}').replace('{n}', String(index + 1)).replace('{total}', String(photoIds.length))

  return (
    <figure className="m-0 flex flex-col gap-2">
      <div className="flex h-56 items-center justify-center overflow-hidden rounded-[10px] border border-border bg-page">
        {photo.data ? (
          <img
            src={photo.data}
            alt={`${t('Inspection photo')} · ${item} · ${position}`}
            className="h-full w-full object-contain"
          />
        ) : photo.isError ? (
          <div role="alert" className="flex flex-col items-center gap-2 px-4 text-center text-xs text-orange-ink">
            <span className="flex items-center gap-1.5">
              <Icon name="warning" size={16} />
              {t('This photo could not be loaded.')}
            </span>
            <Button variant="secondary" size="sm" onClick={() => void photo.refetch()}>
              {t('Try again')}
            </Button>
          </div>
        ) : (
          <span role="status" className="text-xs text-muted">
            {t('Loading photo…')}
          </span>
        )}
      </div>
      <figcaption className="flex items-center justify-between gap-2 text-xs text-muted">
        <span aria-live="polite">
          {t('Inspection photo')}
          {photoIds.length > 1 ? ` · ${position}` : null}
        </span>
        {photoIds.length > 1 ? (
          <span className="flex gap-1.5">
            <Button variant="secondary" size="sm" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              {t('Previous photo')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={index === photoIds.length - 1}
              onClick={() => setIndex(index + 1)}
            >
              {t('Next photo')}
            </Button>
          </span>
        ) : null}
      </figcaption>
    </figure>
  )
}
