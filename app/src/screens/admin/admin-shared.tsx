import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePreferences } from '@/providers/PreferencesProvider'
import { RepositoryError } from '@/data/repository'

/** Shared pieces of the administration & platform screens (BLK-013 wave 2,
 *  pack AH): the page frame, the notice a live-only screen shows on a build
 *  with no API, the notice a platform screen shows a tenant account, and the
 *  small formatters for sizes and instants. */

/** The page frame. `isMobile` comes from the screen's own `useIsMobile()`, so
 *  each screen states the branch it renders rather than inheriting it. */
export function AdminPage({
  isMobile,
  icon,
  title,
  subtitle,
  maxWidth,
  actions,
  children,
}: {
  isMobile: boolean
  icon: string
  title: string
  subtitle?: string
  maxWidth?: string
  actions?: ReactNode
  children: ReactNode
}) {
  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon={icon} title={title} subtitle={subtitle} />
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        {children}
      </div>
    )
  }
  return (
    <div className={`flex ${maxWidth ?? ''} animate-fade-up flex-col gap-6 motion-reduce:animate-none`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader icon={icon} title={title} subtitle={subtitle} />
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </div>
  )
}

/** A build with no API: these screens read live records only and show none
 *  rather than invented ones. */
export function LiveOnlyNotice({ icon, title, source }: { icon: string; title: string; source: string }) {
  const { t } = usePreferences()
  return (
    <Card className="p-5">
      <EmptyState icon={icon} title={title} description={t('This screen reads live records only. Connect the API to see them; nothing is invented in the meantime.')} />
      <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
        {t('Reads:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-body">
          {source}
        </span>
      </p>
    </Card>
  )
}

/** A tenant account on a platform screen. The API answers 403 for it — even
 *  an owner, whose role holds the Super Admin module for its own
 *  organization — and this says why instead of showing a failure. */
export function PlatformOnlyNotice() {
  const { t } = usePreferences()
  return (
    <Card className="p-5">
      <EmptyState
        icon="Lock"
        title={t('Platform accounts only')}
        description={t('This console spans every organization on the platform, so it is open to the platform administrator only. An organization account — including its owner — sees its own organization in Settings.')}
      />
    </Card>
  )
}

export function isForbidden(error: unknown): boolean {
  return error instanceof RepositoryError && (error.code === 'forbidden' || error.status === 403)
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** `4521000000` → `"4.2 GB"`. Binary units, one decimal. */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null) return '—'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${units[unit]}`
}

/** An ISO instant as `YYYY-MM-DD HH:MM UTC`, pinned left-to-right. The zone is
 *  stated because the server records UTC and no reporting zone is assumed. */
export function Instant({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-muted">—</span>
  return (
    <span dir="ltr" className="font-mono text-[12.5px] text-body">
      {value.slice(0, 16).replace('T', ' ')} UTC
    </span>
  )
}

/** `1080` → `"18m 0s"`. */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m ${s}s`
}

/** Saves a blob the API returned as a file the browser downloads. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
