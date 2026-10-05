import type { ReactNode } from 'react'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Presentation shared by the pack-AA BI screens. The figures are the
 *  server's; a bar's length or a cell's shade is that figure scaled against the
 *  largest one shown — a way of drawing it, never a new number. */

/** One horizontal bar per row, scaled to the largest value in the list. */
export function BarList({
  rows,
  format,
  caption,
}: {
  rows: readonly { key: string; label: ReactNode; value: number }[]
  format: (value: number) => ReactNode
  caption: string
}) {
  const { t } = usePreferences()
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)))
  if (rows.length === 0) {
    return <p className="m-0 text-[13px] text-muted">{t('Nothing recorded in this period.')}</p>
  }
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t(caption)}>
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-[13px]">
          <span className="truncate text-body">{r.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-inset">
            <span
              className={`block h-full rounded-full ${r.value < 0 ? 'bg-salis-orange' : 'bg-salis-blue'}`}
              style={{ width: `${(Math.abs(r.value) / max) * 100}%` }}
            />
          </span>
          <span className="text-end">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Five shades of the brand blue, lightest to darkest. Literal class names so
 *  the stylesheet generator sees every one. */
const SHADES = [
  'bg-inset text-muted',
  'bg-salis-blue/[.15] text-heading',
  'bg-salis-blue/[.35] text-heading',
  'bg-salis-blue/[.6] text-white',
  'bg-salis-blue text-white',
] as const

export function shadeFor(value: number, max: number): string {
  if (value <= 0 || max <= 0) return SHADES[0]
  const step = Math.min(4, Math.max(1, Math.ceil((value / max) * 4)))
  return SHADES[step] ?? SHADES[4]
}
