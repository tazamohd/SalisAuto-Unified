import type { UseQueryResult } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, Loading } from '@/components/ui/States'
import type { EntityHistory, RepositoryError } from '@/data/repository'
import { DATE, formatDate } from '@/lib/format'
import { isRoleId, roleMeta } from '@/data/rbac'
import { usePreferences } from '@/providers/PreferencesProvider'
import { AUDIT_ACTION } from './stages'

/** Who did what on this card, from the server-computed trail, with the rows of
 *  anyone holding two duties marked. Not on the board; it is the record the
 *  separation-of-duties rule is checked against. */
export function QcAuditTrail({
  trail,
  conflictActorIds,
}: {
  trail: UseQueryResult<EntityHistory, RepositoryError>
  conflictActorIds: ReadonlySet<string>
}) {
  const { t, rtl, language } = usePreferences()
  const roleName = (role: string | null | undefined): string => {
    if (!isRoleId(role)) return t('unknown role')
    const meta = roleMeta(role)
    return rtl ? meta.ar : meta.label
  }
  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center gap-2.5 border-0 border-b border-solid border-border p-3.5">
        <Icon name="History" size={16} className="flex-shrink-0 text-salis-blue" />
        <div className="min-w-0">
          <p className="font-action text-sm font-semibold text-heading">{t('Audit trail')}</p>
          <p className="mt-0.5 text-xs text-muted">
            {t('Who did what on this job card, and any duties held by one person.')}
          </p>
        </div>
      </div>
      {trail.isLoading ? (
        <div className="p-4">
          <Loading inline label="Loading trail..." />
        </div>
      ) : trail.isError ? (
        <div className="p-4">
          <EmptyState
            icon="ShieldAlert"
            title={t("Couldn't load the audit trail")}
            description={trail.error?.message}
          />
        </div>
      ) : (
        <>
          {trail.data?.entries.length ? (
            <ul className="m-0 flex list-none flex-col p-0">
              {trail.data.entries.map((entry, index) => {
                const conflicted = entry.actorId != null && conflictActorIds.has(entry.actorId)
                return (
                  <li
                    key={entry.id}
                    className={
                      'flex items-start gap-3 p-3.5 ' +
                      (index ? 'border-0 border-t border-solid border-border ' : '') +
                      (conflicted ? 'bg-orange-tint' : '')
                    }
                  >
                    <Icon
                      name={conflicted ? 'AlertTriangle' : 'CircleDot'}
                      size={14}
                      className={'mt-0.5 flex-shrink-0 ' + (conflicted ? 'text-orange-ink' : 'text-muted')}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-heading">
                        {t(AUDIT_ACTION[entry.action] ?? entry.action)}
                        {entry.activities.length ? (
                          <span className="ms-1.5 font-normal text-muted">
                            · {entry.activities.map((a) => t(a)).join(', ')}
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {roleName(entry.actorRole)}
                        {entry.at
                          ? ` · ${formatDate(entry.at, language, { ...DATE, hour: '2-digit', minute: '2-digit' })}`
                          : ''}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="p-4">
              <EmptyState
                icon="History"
                title={t('No trail entries recorded yet.')}
                description={t('Actions appear here as people work on this job card.')}
              />
            </div>
          )}
        </>
      )}
    </Card>
  )
}
