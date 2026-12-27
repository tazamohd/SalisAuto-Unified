import { localeFor } from '@/lib/formatDate'
import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/Icon'
import { formatSar } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The honest-notice card the BLK-013 workshop-ops screens share: why a figure
 *  is absent, what a number is measured against, or that an integration is not
 *  live. Blue, informational — an absence is not an error. `title` is a literal
 *  key the caller's `t()` coverage already includes; `children` arrive
 *  translated. */
export function OpsNote({ title, children, icon = 'Info' }: { title: string; children: ReactNode; icon?: string }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name={icon} size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="m-0 font-semibold text-heading">{t(title)}</p>
        <div className="mt-0.5 text-muted">{children}</div>
      </div>
    </div>
  )
}

/** A monospace endpoint label, pinned LTR so an Arabic page does not reorder it. */
export function EndpointLabel({ path }: { path: string }) {
  return (
    <span dir="ltr" translate="no" className="font-mono text-[11px] text-body">
      {path}
    </span>
  )
}

/** Formats halalas as SAR for display. The browser formats, never computes. */
export function sarFromHalalas(halalas: number): string {
  return formatSar(halalas / 100)
}

/** A timestamp for a table cell, in the viewer's locale. */
export function shortDateTime(iso: string | null | undefined, lang: string): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(localeFor(lang === 'ar' ? 'ar' : 'en'), {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}
