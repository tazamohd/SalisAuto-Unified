import { usePreferences } from '@/providers/PreferencesProvider'
import { cn } from '@/lib/cn'

/** A collection or endpoint named in a gap notice — `workshopSettings`,
 *  `GET /invoices/summary (period revenue, VAT and receivable totals)`.
 *
 *  The name is an identifier: it stays Latin, left-to-right and monospaced in
 *  either language, and is marked `translate="no"`. Some of these strings also
 *  carry a plain-language explanation after the path, in parentheses or after
 *  an em dash; that part is prose, so it is translated like any other copy
 *  rather than hidden inside the identifier. */
export function EndpointRef({ value, className }: { value: string; className?: string }) {
  const { t } = usePreferences()
  const match = /^(.*?)(?: \((.+)\)| — (.+))$/.exec(value)
  const name = match ? match[1] : value
  const note = match ? (match[2] ?? match[3]) : undefined
  return (
    <>
      <span dir="ltr" translate="no" className={cn('font-mono text-body', className)}>
        {name}
      </span>
      {note ? <> ({t(note)})</> : null}
    </>
  )
}
