import { useQuery } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { StatusChip } from '@/components/ui/StatusChip'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { zatcaAdminApi } from '@/data/repository/apis-zatca'

/** The «ZATCA Ready» badge (live audit, M9): it used to be printed
 *  unconditionally, so a deployment with ZATCA off — or no seller VAT/CR
 *  registered — still claimed readiness over every new invoice. Now it is
 *  drawn only when `GET /zatca/status` says onboarding is actually complete:
 *  the mode is on, the deployment's configuration is whole, and the EGS unit
 *  is `active` (it holds a production CSID, and its seller record carries the
 *  VAT and CR numbers a signed document needs). The read needs `admin:v` —
 *  the same grant the route enforces — so for any other role, a fixture
 *  build, or an incomplete onboarding the badge is simply absent; a chip
 *  saying "not ready" would be noise on a screen about raising one invoice. */
export function ZatcaReadyChip() {
  const { t } = usePreferences()
  const { can } = useSession()
  const mayReadZatca = can('admin', 'v')
  const zatcaStatus = useQuery({
    queryKey: ['zatca', 'status'],
    queryFn: () => zatcaAdminApi!.status(),
    enabled: zatcaAdminApi !== null && mayReadZatca,
    staleTime: 5 * 60_000,
  })
  const zatcaReady =
    zatcaStatus.data !== undefined &&
    zatcaStatus.data.mode !== 'off' &&
    zatcaStatus.data.configured &&
    zatcaStatus.data.unit?.status === 'active' &&
    zatcaStatus.data.unit.seller.vatNumber.trim() !== '' &&
    zatcaStatus.data.unit.seller.crNumber.trim() !== ''
  if (!zatcaReady) return null
  return (
    <StatusChip tone="progress" icon={<Icon name="ShieldCheck" size={14} />}>
      {t('ZATCA Ready')}
    </StatusChip>
  )
}
