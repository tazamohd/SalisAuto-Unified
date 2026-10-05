import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { Toggle } from '@/components/ui/Toggle'
import { useToast } from '@/components/ui/Toast'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobileCard, MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { queryKeys, RepositoryError, useCollection } from '@/data/useCollection'
import { dashboardWidgetsApi } from '@/data/repository'

/** Dashboard Widgets (BLK-004). Previously nine hand-picked widgets with a
 *  hardcoded `enabled` flag and `position`, identical for every org and with
 *  no interaction wired at all — the toggle looked real but did nothing.
 *
 *  The catalog below (name, description, icon, size, category) stays static
 *  product content, the same way the workshop service picker's categories
 *  are — there is no per-org invention to make there. What real state
 *  existed to wire up was which widgets *this* org has turned off and in
 *  what order: `dashboardWidgets` (`GET /dashboard-widgets`), one row per
 *  (org, widget) an org has customized. A widget with no row shows the
 *  catalog's own default (enabled, catalog order) rather than a fabricated
 *  stored value.
 *
 *  Toggling is a real write (`PUT /dashboard-widgets/:widgetKey`,
 *  `dashboardWidgetsApi.setPref`) — a create-or-update, since the first
 *  toggle of a widget an org has never touched has no row yet. That api is
 *  `null` on the fixture build, the same way `partsNetwork` is for accepting
 *  a quotation: no server to upsert against, so the toggle is disabled
 *  there rather than faking persistence. */

interface WidgetCatalogEntry {
  key: string
  name: string
  description: string
  icon: string
  size: 'Small' | 'Medium' | 'Large'
  category: 'KPI' | 'Chart' | 'List' | 'Status'
  defaultEnabled: boolean
  defaultPosition: number
}

const CATALOG: WidgetCatalogEntry[] = [
  { key: 'revenue-overview', name: 'Revenue Overview', description: 'Daily and monthly revenue summary', icon: 'Wallet', size: 'Large', category: 'Chart', defaultEnabled: true, defaultPosition: 1 },
  { key: 'active-jobs', name: 'Active Jobs', description: 'Current jobs in progress', icon: 'Wrench', size: 'Small', category: 'KPI', defaultEnabled: true, defaultPosition: 2 },
  { key: 'appointments-today', name: 'Appointments Today', description: 'Upcoming service appointments', icon: 'Calendar', size: 'Medium', category: 'List', defaultEnabled: true, defaultPosition: 3 },
  { key: 'technician-utilization', name: 'Technician Utilization', description: 'Staff workload and efficiency', icon: 'Users', size: 'Medium', category: 'Chart', defaultEnabled: true, defaultPosition: 4 },
  { key: 'parts-low-stock', name: 'Parts Low Stock', description: 'Inventory items below threshold', icon: 'Package', size: 'Small', category: 'Status', defaultEnabled: true, defaultPosition: 5 },
  { key: 'customer-satisfaction', name: 'Customer Satisfaction', description: 'Average rating from surveys', icon: 'Star', size: 'Small', category: 'KPI', defaultEnabled: false, defaultPosition: 6 },
  { key: 'invoice-aging', name: 'Invoice Aging', description: 'Outstanding invoice breakdown', icon: 'Receipt', size: 'Large', category: 'Chart', defaultEnabled: false, defaultPosition: 7 },
  { key: 'service-reminders', name: 'Service Reminders', description: 'Pending follow-up reminders', icon: 'Bell', size: 'Medium', category: 'List', defaultEnabled: true, defaultPosition: 8 },
  { key: 'system-status', name: 'System Status', description: 'Server and integration health', icon: 'Activity', size: 'Small', category: 'Status', defaultEnabled: true, defaultPosition: 9 },
]

const SIZE_STYLES: Record<string, { bg: string; fg: string }> = {
  Small: { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' },
  Medium: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  Large: { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
}

interface ResolvedWidget extends WidgetCatalogEntry {
  enabled: boolean
  position: number
}

export function DashboardWidgets() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const { data: prefs = [], isLoading, isError, error, refetch } = useCollection('dashboardWidgets')
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const canWriteLive = dashboardWidgetsApi !== null

  const widgets = useMemo<ResolvedWidget[]>(() => {
    const byKey = new Map(prefs.map((p) => [p.widgetKey, p]))
    return CATALOG.map((entry) => {
      const pref = byKey.get(entry.key)
      return {
        ...entry,
        enabled: pref ? pref.enabled : entry.defaultEnabled,
        position: pref ? pref.position : entry.defaultPosition,
      }
    }).sort((a, b) => a.position - b.position)
  }, [prefs])

  const enabledCount = widgets.filter((w) => w.enabled).length

  /* The read answered with no rows: this org has never changed a widget, so
   * every card below is the catalog default rather than a saved choice. Said
   * once above the list, which stays fully usable — the first toggle is what
   * creates a row. */
  const noCustomizations =
    !isLoading && !isError && prefs.length === 0 ? (
      <EmptyState
        icon="LayoutGrid"
        title="No widget changes saved yet"
        description="Every widget below shows its default setting until one is turned on or off."
      />
    ) : null

  const handleToggle = async (widget: ResolvedWidget) => {
    if (!dashboardWidgetsApi) return
    setBusyKey(widget.key)
    try {
      await dashboardWidgetsApi.setPref(widget.key, { enabled: !widget.enabled, position: widget.position })
      void client.invalidateQueries({ queryKey: queryKeys.all('dashboardWidgets') })
    } catch (cause) {
      toast.show({
        title: t('Could not update widget'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusyKey(null)
    }
  }

  /* The preference read's own states (BLK-013 pack U). A failed read renders
   * no widget list at all: the catalog defaults shown in its place would be a
   * claim about this organisation's layout the screen could not make. The
   * catalog always has entries, so "empty" is the real case of every widget
   * turned off — the dashboard then shows none of them. */
  const status = isLoading ? (
    <Loading label="Loading widget settings..." />
  ) : isError ? (
    <ErrorState
      title={t('Widget settings could not be loaded')}
      description={error?.message}
      onRetry={() => void refetch()}
    />
  ) : enabledCount === 0 ? (
    <EmptyState
      icon="LayoutGrid"
      title={t('All widgets are hidden')}
      description={t('The dashboard shows none of these. Turn one on below.')}
    />
  ) : null
  const showWidgets = !isLoading && !isError

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="LayoutGrid" title={t('Widgets')} subtitle={t('Dashboard configuration')} />
        <div className="flex items-center gap-2">
          <Badge background="var(--tint-blue)" color="var(--salis-blue)">{enabledCount} {t('active')}</Badge>
          <Badge background="var(--tint-neutral)" color="var(--text-muted)">{widgets.length - enabledCount} {t('hidden')}</Badge>
        </div>
        {!canWriteLive ? (
          <p className="text-xs text-muted">{t('Widget visibility can only be changed on a live deployment.')}</p>
        ) : null}
        {noCustomizations}
        {status}
        {!showWidgets
          ? null
          : widgets.map((widget) => (
              <MobileCard key={widget.key}>
                <MobileCardHeader
                  leading={
                    <div className="flex items-center gap-2">
                      <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden>
                        <Icon name={widget.icon} size={14} />
                      </span>
                      <div>
                        <p className="text-[13px] font-semibold text-heading">{t(widget.name)}</p>
                        <p className="text-xs text-muted">{t(widget.description)}</p>
                      </div>
                    </div>
                  }
                  trailing={
                    <Toggle
                      on={widget.enabled}
                      onToggle={() => void handleToggle(widget)}
                      disabled={!canWriteLive || busyKey === widget.key}
                      label={t(widget.enabled ? 'Disable widget' : 'Enable widget')}
                    />
                  }
                />
                <MobileCardRow label={t('Size')} value={t(widget.size)} />
                <MobileCardRow label={t('Category')} value={t(widget.category)} />
              </MobileCard>
            ))}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="LayoutGrid" title={t('Dashboard Widgets')} subtitle={t('Configure and arrange dashboard components')} />

      {!canWriteLive ? (
        <p className="text-xs text-muted">{t('Widget visibility can only be changed on a live deployment.')}</p>
      ) : null}
      {noCustomizations}

      {status}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {!showWidgets
          ? null
          : widgets.map((widget) => (
              {/* A disabled widget reads as disabled through the dashed border,
                * the dimmed decorative icon and the Toggle itself — never by
                * dimming its text: card-level opacity-60 pushed text-muted and
                * the category badge under the 4.5:1 axe threshold
                * (color-contrast, serious; CI axe inventory 2/4). */}
              <Card key={widget.key} className={`rounded-2xl p-5 shadow-sm${!widget.enabled ? ' border border-dashed' : ''}`}>
                <div className="flex items-start justify-between">
                  <span className={`flex rounded-xl p-2.5 bg-tint-blue text-salis-blue${!widget.enabled ? ' opacity-60' : ''}`} aria-hidden>
                    <Icon name={widget.icon} size={20} />
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge background={SIZE_STYLES[widget.size].bg} color={SIZE_STYLES[widget.size].fg}>{t(widget.size)}</Badge>
                  </div>
                </div>
                <p className="mt-3 text-sm font-semibold text-heading">{t(widget.name)}</p>
                <p className="mt-1 text-xs text-muted">{t(widget.description)}</p>
                <div className="mt-3 flex items-center justify-between">
                  <Badge background="rgba(107,114,128,.08)" color="var(--text-muted)">{t(widget.category)}</Badge>
                  <Toggle
                    on={widget.enabled}
                    onToggle={() => void handleToggle(widget)}
                    disabled={!canWriteLive || busyKey === widget.key}
                    label={t(widget.enabled ? 'Disable widget' : 'Enable widget')}
                  />
                </div>
              </Card>
            ))}
      </div>
    </div>
  )
}
