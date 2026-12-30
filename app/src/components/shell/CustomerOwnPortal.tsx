import type { ReactNode } from 'react'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { PermissionDenied } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** Around every customer screen that reads the general collections (vehicles,
 *  invoices, jobs, estimates, appointments) as the reader's own.
 *
 *  The server narrows those lists to one customer only for a `self`-scoped
 *  caller. Staff hold the portal module too, and their scope is a branch or
 *  the whole tenant, so for them "My vehicles" would be every customer's. The
 *  records screen is a child, so for anyone else it never mounts and none of
 *  its reads is sent. */
export function CustomerOwnPortal({ children }: { children: ReactNode }) {
  const { t } = usePreferences()
  const { roleMeta } = useSession()
  const isMobile = useIsMobile()
  if (roleMeta.scope === 'self') return <>{children}</>
  return (
    <div className="flex flex-col gap-4">
      {isMobile ? (
        <MobilePageHeader icon="User" title={t('Customer Portal')} />
      ) : (
        <PageHeader icon="User" title={t('Customer Portal')} />
      )}
      <Card className="p-6">
        <PermissionDenied
          title={t('This is the customer’s own portal')}
          description={t('Staff accounts have no records of their own here. Open the customer’s profile to see their vehicles, bookings and invoices.')}
        />
      </Card>
    </div>
  )
}
