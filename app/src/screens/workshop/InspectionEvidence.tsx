import { useRef, useState, type MouseEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Loading } from '@/components/ui/States'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, useUpdate, type RowOf } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import type { InspectionAnnotation } from '@/data/repository'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import { transitionFailureMessage } from './api'
import { uploadInspectionMedia } from './inspection-api'
import { ANNOTATION_COLOR } from './annotation-colors'
import { PhotoCaptureButton } from '@/components/ui/CameraCapture'
import { nativeCaptureAvailable } from '@/lib/capture'

type MediaRow = RowOf<'inspectionMedia'>

type Tool = 'point' | 'arrow' | 'text'

/** The photo/video evidence attached to one DVHC finding: a thumbnail strip,
 *  an "Add photo/video" control, and — for a photo — a click-to-annotate
 *  editor over the media's own 0–1 fractional coordinates, so an overlay
 *  survives being displayed at any size (`packages/contract/src/entities/inspection.ts`). */
export function InspectionEvidence({
  findingId,
  media,
  disabled,
  photosOnly = false,
}: {
  findingId: string
  media: readonly MediaRow[]
  disabled?: boolean
  /** The front desk's arrival photos: the server takes no video from them. */
  photosOnly?: boolean
}) {
  const { t } = usePreferences()
  const addLabel = photosOnly ? t('Add a photo') : t('Add evidence photo or video')
  const toast = useToast()
  const client = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [openMediaId, setOpenMediaId] = useState<string | null>(null)

  async function upload(file: File) {
    setUploading(true)
    try {
      await uploadInspectionMedia(findingId, file)
      await client.invalidateQueries({ queryKey: queryKeys.all('inspectionMedia') })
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

  const openMedia = media.find((m) => m._id === openMediaId)
  const native = nativeCaptureAvailable()

  return (
    <div className="flex flex-wrap items-center gap-2 pt-1.5">
      {media.map((item) => (
        <EvidenceThumb key={item._id} item={item} onClick={() => setOpenMediaId(item._id ?? null)} />
      ))}

      <input
        ref={inputRef}
        type="file"
        aria-label={addLabel}
        accept={photosOnly ? 'image/jpeg,image/png,image/webp' : 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm'}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void upload(file)
        }}
      />
      <button
        type="button"
        disabled={disabled || uploading || !isLive}
        onClick={() => inputRef.current?.click()}
        className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg border border-dashed border-border text-muted transition-colors hover:border-salis-blue hover:text-salis-blue disabled:cursor-not-allowed disabled:opacity-50"
        aria-label={addLabel}
        title={isLive ? addLabel : t("Evidence needs the workshop's server, which this build is not connected to.")}
      >
        {uploading ? <Loading inline /> : <Icon name={native ? 'Paperclip' : 'Camera'} size={18} />}
      </button>

      {/* On a device the camera gets its own button, so a photo is one tap
          rather than a trip through the system file chooser. In a browser the
          file input above already offers the camera on a phone. */}
      {native ? (
        <PhotoCaptureButton
          label="Take a photo"
          busy={uploading}
          disabled={disabled || !isLive}
          onFile={upload}
          className="w-11 px-0"
        />
      ) : null}

      {openMedia ? (
        <EvidenceAnnotator media={openMedia} onClose={() => setOpenMediaId(null)} />
      ) : null}
    </div>
  )
}

export function EvidenceThumb({
  item,
  onClick,
  of,
  className,
}: {
  item: MediaRow
  onClick: () => void
  /** What the photo is of, already translated: named where the thumbnail is
   *  drawn away from the finding it belongs to. */
  of?: string
  className?: string
}) {
  const { t } = usePreferences()
  const name = `${t(item.kind === 'photo' ? 'Photo' : 'Video')} — ${t(item.stage === 'before' ? 'Before' : 'After')}`
  const { src, error } = useAuthenticatedMediaUrl(item.url)

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('relative h-11 w-11 flex-shrink-0 overflow-hidden rounded-lg border border-border bg-inset', className)}
      aria-label={of ? `${name} — ${of}` : name}
    >
      {item.kind === 'photo' && src ? (
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : item.kind === 'video' ? (
        <span className="flex h-full w-full items-center justify-center text-muted">
          <Icon name="Play" size={16} />
        </span>
      ) : error ? (
        <span className="flex h-full w-full items-center justify-center text-muted">
          <Icon name="Image" size={16} />
        </span>
      ) : (
        <Loading inline />
      )}
      {item.annotations.length > 0 ? (
        <span className="absolute bottom-0.5 end-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-salis-orange-ink text-[8px] font-bold text-white dark:text-on-orange">
          {item.annotations.length}
        </span>
      ) : null}
    </button>
  )
}

/** Click-to-annotate over the media's natural size, converting every click to
 *  the 0–1 fraction the server stores. Three tools, chosen explicitly rather
 *  than inferred from click timing — a technician marking up a brake pad photo
 *  should never have a fast double-click misread as an arrow. */
export function EvidenceAnnotator({ media, onClose }: { media: MediaRow; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const { src, error } = useAuthenticatedMediaUrl(media.url)
  /* Marks are saved with a PATCH, which takes `jobcards:e`. Without it the
   * photo is shown with its marks and nothing that could only be refused. */
  const { can } = useSession()
  const mayMark = media.kind === 'photo' && can('jobcards', 'e')
  const update = useUpdate('inspectionMedia')
  const imgRef = useRef<HTMLImageElement>(null)

  const [tool, setTool] = useState<Tool>('point')
  const [color, setColor] = useState<InspectionAnnotation['color']>('orange')
  const [draft, setDraft] = useState<InspectionAnnotation[]>(media.annotations)
  const [arrowStart, setArrowStart] = useState<{ x: number; y: number } | null>(null)
  const [textDraft, setTextDraft] = useState<{ x: number; y: number; value: string } | null>(null)

  function fractionOf(e: MouseEvent<HTMLDivElement>): { x: number; y: number } {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    }
  }

  function handleClick(e: MouseEvent<HTMLDivElement>) {
    if (media.kind !== 'photo') return
    const point = fractionOf(e)
    if (tool === 'point') {
      setDraft((prev) => [...prev, { type: 'box', x: point.x, y: point.y, color }])
    } else if (tool === 'text') {
      setTextDraft({ ...point, value: '' })
    } else if (tool === 'arrow') {
      if (!arrowStart) {
        setArrowStart(point)
      } else {
        setDraft((prev) => [...prev, { type: 'arrow', x: arrowStart.x, y: arrowStart.y, x2: point.x, y2: point.y, color }])
        setArrowStart(null)
      }
    }
  }

  function commitText() {
    if (textDraft && textDraft.value.trim()) {
      setDraft((prev) => [...prev, { type: 'text', x: textDraft.x, y: textDraft.y, text: textDraft.value.trim(), color }])
    }
    setTextDraft(null)
  }

  function removeAt(index: number) {
    setDraft((prev) => prev.filter((_, i) => i !== index))
  }

  async function save() {
    try {
      if (!media._id) return
      await update.mutateAsync({ id: media._id, patch: { annotations: draft } as Partial<MediaRow> })
      toast.show({ title: t('Annotations saved'), description: `${draft.length} ${t('marks')}` })
      onClose()
    } catch (cause) {
      toast.show({
        title: t('Could not save annotations'),
        description: transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    }
  }

  const dirty = JSON.stringify(draft) !== JSON.stringify(media.annotations)

  return (
    <Modal
      open
      onClose={onClose}
      title="Inspection evidence"
      variant="data"
      icon="Camera"
      footer={
        mayMark ? (
          <>
            <Button variant="outline" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button onClick={() => void save()} disabled={!dirty || update.isPending}>
              {update.isPending ? t('Saving...') : t('Save annotations')}
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={onClose}>
            {t('Close')}
          </Button>
        )
      }
    >
      {media.kind === 'photo' && !mayMark ? (
        <MarkedPhoto media={media} src={src} error={error} />
      ) : media.kind === 'photo' ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton icon="Circle" label={t('Point')} active={tool === 'point'} onClick={() => setTool('point')} />
            <ToolButton icon="ArrowUpRight" label={t('Arrow')} active={tool === 'arrow'} onClick={() => setTool('arrow')} />
            <ToolButton icon="Type" label={t('Text')} active={tool === 'text'} onClick={() => setTool('text')} />
            <span className="mx-1 h-5 w-px bg-border" aria-hidden />
            <ToolButton icon="Palette" label={t('Blue')} active={color === 'blue'} onClick={() => setColor('blue')} dotColor="var(--salis-blue)" />
            <ToolButton icon="Palette" label={t('Orange')} active={color === 'orange'} onClick={() => setColor('orange')} dotColor="var(--salis-orange)" />
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-label={t('Click the photo to place a mark.')}
            onClick={handleClick}
            className="relative aspect-video w-full cursor-crosshair overflow-hidden rounded-lg border border-border bg-inset"
          >
            {src ? (
              <img ref={imgRef} src={src} alt="" className="h-full w-full object-contain" draggable={false} />
            ) : (
              <Loading inline label={t('Loading evidence...')} />
            )}
            {draft.map((a, i) => (
              <AnnotationMark key={i} annotation={a} onRemove={() => removeAt(i)} />
            ))}
            {arrowStart ? (
              <span
                className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
                style={{ left: `${arrowStart.x * 100}%`, top: `${arrowStart.y * 100}%`, background: ANNOTATION_COLOR[color] }}
              />
            ) : null}
          </div>

          {textDraft ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                type="text"
                aria-label={t('Label this mark...')}
                value={textDraft.value}
                onChange={(e) => setTextDraft({ ...textDraft, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitText()
                  if (e.key === 'Escape') setTextDraft(null)
                }}
                placeholder={t('Label this mark...')}
                className="h-9 flex-1 rounded-lg border border-border bg-card px-3 text-sm"
              />
              <Button size="sm" onClick={commitText}>
                {t('Add')}
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted">
              {tool === 'arrow' && arrowStart
                ? t('Click the arrow head.')
                : t('Click the photo to place a mark.')}
            </p>
          )}
        </div>
      ) : (
        <video src={src ?? undefined} controls className="w-full rounded-lg" />
      )}
    </Modal>
  )
}

function ToolButton({
  icon,
  label,
  active,
  onClick,
  dotColor,
}: {
  icon: string
  label: string
  active: boolean
  onClick: () => void
  dotColor?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
        active ? 'border-salis-blue bg-tint-blue text-salis-blue' : 'border-border text-muted hover:text-body'
      }`}
    >
      {dotColor ? (
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: dotColor }} aria-hidden />
      ) : (
        <Icon name={icon} size={14} />
      )}
      {label}
    </button>
  )
}

/** A photo and its marks, for someone who may look but not mark. */
function MarkedPhoto({ media, src, error }: { media: MediaRow; src: string | null; error: boolean }) {
  const { t } = usePreferences()
  const count = media.annotations.length
  const name = `${t('Photo')} — ${t(media.stage === 'before' ? 'Before' : 'After')}`
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-inset">
      {src ? (
        <>
          {/* The shapes are silent to a screen reader, so the count is here. */}
          <img src={src} alt={count > 0 ? `${name}, ${count} ${t('marks')}` : name} className="h-full w-full object-contain" />
          {media.annotations.map((a, i) => (
            <AnnotationMark key={i} annotation={a} />
          ))}
        </>
      ) : error ? (
        <p role="status" className="flex h-full items-center justify-center text-sm text-muted">
          {t('Photo unavailable')}
        </p>
      ) : (
        <Loading inline label={t('Loading evidence...')} />
      )}
    </div>
  )
}

/** One mark. Without `onRemove` it is only shown, not a control. */
function AnnotationMark({ annotation, onRemove }: { annotation: InspectionAnnotation; onRemove?: () => void }) {
  const { t } = usePreferences()
  const color = ANNOTATION_COLOR[annotation.color]
  const at = { left: `${annotation.x * 100}%`, top: `${annotation.y * 100}%` }
  if (annotation.type === 'text') {
    const label = 'absolute -translate-x-1/2 -translate-y-1/2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white'
    if (!onRemove) {
      return (
        <span dir="auto" className={label} style={at}>
          {annotation.text}
        </span>
      )
    }
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onRemove()
        }}
        className={label}
        style={at}
      >
        {annotation.text}
      </button>
    )
  }
  if (annotation.type === 'arrow' && annotation.x2 !== undefined && annotation.y2 !== undefined) {
    return (
      <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
        <line
          x1={`${annotation.x * 100}%`}
          y1={`${annotation.y * 100}%`}
          x2={`${annotation.x2 * 100}%`}
          y2={`${annotation.y2 * 100}%`}
          stroke={color}
          strokeWidth={2}
          markerEnd="url(#dvhc-arrowhead)"
        />
        <defs>
          <marker id="dvhc-arrowhead" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill={color} />
          </marker>
        </defs>
      </svg>
    )
  }
  if (!onRemove) {
    return (
      <span
        aria-hidden="true"
        className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
        style={{ ...at, background: color }}
      />
    )
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onRemove()
      }}
      className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
      style={{ ...at, background: color }}
      aria-label={t('Remove mark')}
    />
  )
}
