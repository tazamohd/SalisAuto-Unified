import { useQuery } from '@tanstack/react-query'
import { FeatureHeader } from '@/components/shell/FeatureScreen'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { IntegrationStatusBadge } from '@/components/ui/IntegrationStatusBadge'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { integrationCenterApi } from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { ApiRequiredNotice } from '@/screens/marketing/crm-loyalty-ui'

/** Read-only ERP boundary. The Integration Center returns the whole catalog
 * with tenant-scoped capability evidence; the legacy integrations collection
 * is a paginated display list, not proof that an accounting adapter exists. */

export function AccountingIntegration() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const center = useQuery({
    queryKey: ['integration-center'],
    queryFn: () => integrationCenterApi!.list(),
    enabled: integrationCenterApi !== null,
  })
  const header = isMobile
    ? <MobilePageHeader icon="Link" title={t('Accounting Integrations')} subtitle={t('Accounting')} />
    : <FeatureHeader icon="Link" title={t('Accounting Integrations')} subtitle={t('External system connections and sync status')} />
  const connectors = center.data?.integrations.filter((row) => row.category === 'accounting') ?? []
  const explanation = rtl
    ? 'اختر مزوّدًا واحصل على صلاحية وصول معتمدة قبل ربط النظام المحاسبي. لا يتم إرسال قيود أو تنفيذ مزامنة من هذه الشاشة.'
    : 'Select a provider and obtain authorized access before connecting accounting. No journals are sent or synchronized from this screen.'

  return (
    <div className="flex min-w-0 animate-fade-up flex-col gap-4 motion-reduce:animate-none desktop:gap-6">
      {header}
      <Card className="flex items-start gap-3 p-4">
        <Icon name="Info" size={18} className="shrink-0 text-salis-blue" />
        <p className="m-0 text-sm text-muted">{explanation}</p>
      </Card>
      {!integrationCenterApi ? (
        <ApiRequiredNotice
          icon="Link"
          title={rtl ? 'حالة الربط المحاسبي غير متاحة دون الخادم' : 'Accounting connection status requires the live API'}
          description={rtl ? 'الربط غير مُهيّأ. لا تُعد أسماء المزوّدين دليلاً على اتصال معتمد.' : 'Integration is unconfigured. Provider names are not evidence of an authorized connection.'}
          endpoint="GET /integration-center"
        />
      ) : center.isLoading ? (
        <Loading label="Loading integrations..." />
      ) : center.isError ? (
        <ErrorState description={rtl ? 'تعذّر تحميل حالة الربط المحاسبي.' : 'Could not load accounting connection status.'} onRetry={() => void center.refetch()} />
      ) : connectors.length === 0 ? (
        <Card className="p-6"><EmptyState icon="Link" title={t('No integrations found')} /></Card>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
          {connectors.map((row) => (
            <Card key={row.providerKey} className="flex min-w-0 flex-col gap-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="m-0 min-w-0 break-words text-base font-semibold text-heading">{rtl ? row.nameAr : row.nameEn}</h2>
                <IntegrationStatusBadge status={row.status} />
              </div>
              {row.unavailableReason ? <p className="m-0 text-sm text-muted">{rtl ? row.unavailableReason.ar : row.unavailableReason.en}</p> : null}
              {/* A health line only for an entry that has an adapter. A row
                  restored from a build that had one can still carry a
                  successful check, and printing it beside "Not connected"
                  reads as a working connection that is not there. */}
              {row.hasAdapter && row.health ? <p className="m-0 text-sm text-muted">{rtl ? row.health.detail.ar : row.health.detail.en}</p> : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
