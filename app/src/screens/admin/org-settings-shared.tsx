import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { RepositoryError, type SettingSource } from '@/data/repository'

/** Pieces `Settings.tsx` and `AdvancedSettings.tsx` share over
 *  `org_settings` (BLK-013, pack P). The reads and writes themselves stay in
 *  each screen's own body, where the registry credits them. */

/** The prefix every settings query shares, so one invalidation refreshes both
 *  screens and the effective read. */
export const ORG_SETTINGS_KEY = ['org-settings'] as const
export const ORG_SETTINGS_ADMIN_KEY = ['org-settings', 'admin'] as const
export const ORG_SETTINGS_EFFECTIVE_KEY = ['org-settings', 'effective'] as const
export const ORG_TAX_PROFILE_KEY = ['organization'] as const

/** The scopes the server's `r_branch` narrows to one branch. The same list
 *  `routes/org-settings.ts` uses to decide who may change the org row; here it
 *  only decides which form to show, the server re-checks. */
const BRANCH_SCOPES: readonly string[] = ['branch', 'own', 'self', 'assigned', 'external']
export const isOrgWideScope = (scope: string) => !BRANCH_SCOPES.includes(scope)

/** How a failed save should be answered on screen. */
export type SaveFailure =
  | { kind: 'conflict'; message: string }
  | { kind: 'field'; field: string; message: string }
  | { kind: 'denied'; message: string }
  | { kind: 'other'; message: string }

/** What a screen's save handler tells its form: done, a field to mark, or a
 *  failure already announced by toast. */
export type SaveOutcome = 'ok' | 'failed' | { field: string; message: string }

export function classifySaveError(error: unknown): SaveFailure {
  if (error instanceof RepositoryError) {
    if (error.code === 'version_conflict' || error.code === 'conflict') return { kind: 'conflict', message: error.message }
    if (error.status === 403) return { kind: 'denied', message: error.message }
    if (error.field) return { kind: 'field', field: error.field, message: error.message }
    return { kind: 'other', message: error.message }
  }
  return { kind: 'other', message: String(error) }
}

export function isForbidden(error: unknown): boolean {
  return error instanceof RepositoryError && error.status === 403
}

/** One titled card per settings group. */
export function SettingsSection({
  icon,
  title,
  description,
  children,
  action,
}: {
  icon: string
  title: string
  description?: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <Card className="rounded-2xl p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
            <Icon name={icon} size={16} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-heading">{title}</h2>
            {description ? <p className="text-[12px] text-muted">{description}</p> : null}
          </div>
        </div>
        {action}
      </div>
      {children}
    </Card>
  )
}

/** Where an effective value comes from. Blue for a branch's own value, neutral
 *  for one inherited from the organization, orange for nothing recorded. */
export function SourceBadge({ source }: { source: SettingSource }) {
  const { t } = usePreferences()
  if (source === 'branch') {
    return <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Branch override')}</Badge>
  }
  if (source === 'org') {
    return <Badge background="var(--tint-neutral)" color="var(--text-muted)">{t('Inherited from organization')}</Badge>
  }
  return <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">{t('Not set')}</Badge>
}

/** D3: nothing reads these values yet — say so rather than imply delivery,
 *  printing or the shell language changes when they do. */
export function RecordedNotice() {
  const { t } = usePreferences()
  return (
    <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted">
      <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      <span>{t('Recorded preference — delivery is not yet switched by this setting')}</span>
    </p>
  )
}

/** A field's inline error, bound by id for `aria-describedby`. */
export function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="mt-1 text-[12px] text-salis-orange-ink">
      {message}
    </p>
  )
}
