import { useState } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from '../Icon'

/** The design's drop zone (Upload Files / Upload Image), plus the native input
 *  behind it — a drop target alone is unreachable from a keyboard. */
export function FileField({
  id,
  name,
  accept,
  multiple,
  files,
  invalid,
  disabled,
  onFiles,
  onBlur,
  describedBy,
}: {
  id: string
  name: string
  accept?: string
  multiple?: boolean
  files: readonly File[]
  invalid?: boolean
  disabled?: boolean
  onFiles: (files: File[]) => void
  onBlur: () => void
  describedBy?: string
}) {
  const { t } = usePreferences()
  const [over, setOver] = useState(false)

  const add = (incoming: FileList | null) => {
    if (!incoming?.length) return
    const list = [...incoming]
    onFiles(multiple ? [...files, ...list] : list.slice(0, 1))
  }

  return (
    <div className="flex flex-col gap-2">
      {/* The input leads the label in source, not just for the `htmlFor` pairing
          but so the drop zone can be its `peer`: the native control is visually
          hidden, so its focus ring has to be borrowed by the label a keyboard
          user actually sees. Order is invisible here — the input is `sr-only`. */}
      <input
        id={id}
        name={name}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onBlur={onBlur}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        onChange={(event) => add(event.target.files)}
        className="peer sr-only"
      />
      <label
        htmlFor={id}
        onDragOver={(event) => {
          event.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault()
          setOver(false)
          if (!disabled) add(event.dataTransfer.files)
        }}
        className={cn(
          'flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border-2 border-dashed px-4 py-7 text-center',
          'transition-colors duration-150',
          'peer-focus-visible:border-salis-blue peer-focus-visible:ring-2 peer-focus-visible:ring-salis-blue peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-card',
          disabled && 'cursor-not-allowed opacity-60',
          invalid
            ? 'border-salis-orange'
            : over
              ? 'border-salis-blue bg-salis-blue/[.04]'
              : 'border-border bg-inset'
        )}
      >
        <Icon name="Upload" size={28} className="text-muted" />
        <span className="font-action text-[13px] font-semibold text-heading">
          {t('Drop files here')}
        </span>
        <span className="text-[11px] text-muted">{t('or click to browse')}</span>
      </label>
      {files.length ? (
        <ul className="flex flex-col gap-1.5">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="flex items-center gap-2 rounded border border-border bg-inset px-2.5 py-1.5"
            >
              <Icon name="FileText" size={14} className="flex-shrink-0 text-salis-blue" />
              <span dir="ltr" className="min-w-0 flex-1 truncate font-mono text-[11px] text-body">
                {file.name}
              </span>
              <button
                type="button"
                aria-label={`${t('Remove')} ${file.name}`}
                onClick={() => onFiles(files.filter((_, at) => at !== index))}
                className="flex cursor-pointer border-none bg-transparent p-0 text-muted"
              >
                <Icon name="X" size={13} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
