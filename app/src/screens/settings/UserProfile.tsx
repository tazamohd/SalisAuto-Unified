import { Avatar } from '@/components/ui/Avatar'
import { Card } from '@/components/ui/Card'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MobileCard, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection } from '@/data/useCollection'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'

/** A read-only profile view — editing lives on `Profile` (`/profile`).
 *
 *  Previously a single hardcoded `PROFILE` object ("Ahmed Al-Rashid",
 *  Operations, Riyadh Main, joined 2023-03-15, last login "2026-08-18 09:14")
 *  regardless of who was actually signed in, plus a `STATS` row ("1,247 Jobs
 *  Completed", "4.8 Avg Rating") with no collection behind either number.
 *  `useSession()` already carries the real identity: name, email, role and
 *  branch. `department`, `joinedDate` and `lastLogin` have no column on
 *  `users` (`server/src/db/schema/tenancy.ts`) to read them from, and the stats have
 *  no collection at all, so all five are dropped rather than re-invented. */
export function UserProfile() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { userName, roleLabel, user } = useSession()
  const branches = useCollection('branches')

  const branchName = user?.branchId
    ? (branches.data ?? []).find((b) => b._id === user.branchId)?.name
    : undefined

  /* The branch is the one read on this screen, with states of its own
   * (BLK-013 pack U): a failed read used to print "—" exactly as a user with
   * no branch does. */
  const branchValue =
    user?.branchId && branches.isLoading ? (
      <Loading inline label="Loading..." />
    ) : (
      (branchName ?? '—')
    )
  /* The read answered, and no branch in it carries this account's
   * `branchId` — removed since, or outside what this role may list. "—" would
   * read as "not assigned to a branch", which is not what the record says. */
  const branchMissing = Boolean(user?.branchId) && branches.isSuccess && !branchName
  const branchNotice =
    user?.branchId && branches.isError ? (
      <ErrorState
        title={t('The branch could not be loaded')}
        description={branches.error?.message}
        onRetry={() => void branches.refetch()}
      />
    ) : branchMissing ? (
      <EmptyState
        icon="MapPin"
        title="Your branch is not in the branch list"
        description="Your account is assigned to a branch this list does not include. It may have been removed, or be outside what your role can list."
      />
    ) : null
  /* A demo build has a picked role and its persona, not an account: say so
   * rather than presenting the persona as a signed-in user's record. */
  const noAccount = !user ? (
    <EmptyState
      icon="UserCircle"
      title={t('No signed-in account on this deployment')}
      description={t('This build has no API, so the name and role shown are the demo persona, not an account.')}
    />
  ) : null

  const details = [
    { label: t('Role'), value: roleLabel },
    { label: t('Email'), value: user?.email ?? '—' },
    { label: t('Branch'), value: branchValue },
  ]

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="User" title={t('User Profile')} subtitle={t('Profile view')} />
        <MobileCard>
          <div className="flex items-center gap-3 pb-3">
            <Avatar name={userName} size={48} />
            <div>
              <p className="text-[15px] font-semibold text-heading">{userName}</p>
              <p className="text-xs text-muted">{roleLabel}</p>
            </div>
          </div>
          {details.map((d) => (
            <MobileCardRow key={d.label} label={d.label} value={<span dir="ltr">{d.value}</span>} />
          ))}
          {branchNotice}
        </MobileCard>
        {noAccount ? <MobileCard>{noAccount}</MobileCard> : null}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="User" title={t('User Profile')} subtitle={t('Profile view')} />

      <Card className="rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-4 border-b border-border/50 pb-5">
          <Avatar name={userName} size={64} />
          <div>
            <h2 className="text-lg font-semibold text-heading">{userName}</h2>
            <p className="text-sm text-muted">{roleLabel}</p>
          </div>
        </div>
        <div className="mt-5 grid gap-4">
          {details.map((d) => (
            <div key={d.label} className="flex items-center justify-between border-b border-border/50 pb-3 last:border-0 last:pb-0">
              <span className="text-sm text-muted">{d.label}</span>
              <span dir="ltr" className="text-sm font-medium text-heading">{d.value}</span>
            </div>
          ))}
        </div>
        {branchNotice}
      </Card>
      {noAccount ? <Card className="rounded-2xl p-6 shadow-sm">{noAccount}</Card> : null}
    </div>
  )
}
