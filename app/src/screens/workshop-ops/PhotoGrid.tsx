import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/Icon'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import type { WorkshopPhotoRow } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'

/** One walkaround or QC photo, fetched through its authenticated route
 *  (`GET /workshop-photos/:id/file`) — a plain `<img src>` cannot carry the
 *  bearer token that route requires. */
function Photo({ photo, footer }: { photo: WorkshopPhotoRow; footer?: ReactNode }) {
  const { t } = usePreferences()
  const { src, error } = useAuthenticatedMediaUrl(photo.url)
  const label = photo.caption ?? t('Photo')
  return (
    <figure className="m-0 flex flex-col gap-1.5">
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-border bg-tint-blue">
        {src ? (
          <img src={src} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1 text-[11px] text-muted">
            <Icon name={error ? 'Image' : 'Loader'} size={18} />
            {error ? t('Photo unavailable') : t('Loading...')}
          </span>
        )}
      </div>
      <figcaption className="truncate text-[12px] text-muted">{label}</figcaption>
      {footer}
    </figure>
  )
}

export function PhotoGrid({
  photos,
  footer,
}: {
  photos: readonly WorkshopPhotoRow[]
  footer?: (photo: WorkshopPhotoRow) => ReactNode
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {photos.map((photo) => (
        <Photo key={photo._id ?? photo.url} photo={photo} footer={footer?.(photo)} />
      ))}
    </div>
  )
}
