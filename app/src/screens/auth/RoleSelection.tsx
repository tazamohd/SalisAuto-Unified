import { useNavigate } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { AuthLayout, BrandMark } from '@/components/shell/AuthLayout'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { destinationFor } from '@/data/rbac'
import { useIsMobile } from '@/lib/useMediaQuery'

/** What each role is for, in one line. English source strings, translated at
 *  render. A role without a line here gets the generic sentence below — the
 *  list is copy, not the role catalogue (`ROLES` in the generated bundle is). */
const ROLE_PURPOSE: Readonly<Record<string, string>> = {
  owner: 'Full workshop & team management',
  superadmin: 'Platform console across every organization',
  manager: 'Reports, oversight & permissions',
  advisor: 'Customer intake & service orders',
  technician: 'Execute jobs & update status',
  qc: 'Quality checks before delivery',
  parts: 'Stock, parts issue and returns',
  accountant: 'Invoices, payments and the ledger',
  hr: 'Staff records, leave and payroll',
  frontdesk: 'Reception, bookings and check-in',
  callcenter: 'Calls, follow-ups and bookings',
  procurement: 'Suppliers and purchase orders',
  supplier: 'Your orders and deliveries',
  customer: 'Your vehicles, visits and invoices',
  test: 'The all-access QA account',
}

/** The role this account holds — shown, not chosen.
 *
 *  Roles are never a sign-up input. `POST /auth/register` makes the registrant
 *  the `owner` of the organization they just created and nothing else; every
 *  other staff account is created by an administrator (`POST /admin/staff`)
 *  with the role the administrator picked, and a car owner registering at a
 *  garage is a `customer` and nothing else. A screen that offered a role
 *  picker after sign-up therefore had nothing it could truthfully submit, and
 *  this one no longer pretends to: it shows the role the session carries, says
 *  who sets it, and continues to where that role lands
 *  (`destinationFor`, the same answer sign-in gives). */
export function RoleSelection() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { role, roleMeta, roleLabel } = useSession()

  const purpose = ROLE_PURPOSE[role] ?? 'Your access follows this role'

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[560px]'}>
      <div className={`flex flex-col ${isMobile ? 'gap-4' : 'gap-6'}`}>
        {/* Header */}
        <div className="text-center">
          <BrandMark width={isMobile ? 70 : 90} />
          <h1 className={`mt-3 font-display font-black text-heading ${isMobile ? 'text-lg' : 'text-[22px]'}`}>
            {t('Your Role')}
          </h1>
          <p className="mt-1.5 text-[13px] text-muted">
            {t('Roles are assigned by your organization, not chosen at sign-up')}
          </p>
        </div>

        {/* The role in force */}
        <div
          role="status"
          className="flex w-full flex-col gap-2.5 rounded-[14px] border-[1.5px] border-salis-blue bg-salis-blue/[.06] p-4 text-start text-salis-blue shadow-[0_8px_24px_rgba(10,94,215,.12)]"
        >
          <div className="flex items-center gap-2.5">
            <span
              className="flex flex-shrink-0 items-center justify-center rounded-xl bg-salis-gradient p-2.5 text-white shadow-[0_4px_12px_rgba(10,94,215,.25)]"
              aria-hidden
            >
              <Icon name={roleMeta.icon} size={20} />
            </span>
            <span className="font-action text-sm font-bold">{roleLabel}</span>
          </div>
          <p className="text-xs leading-[1.4] text-salis-blue-ink">{t(purpose)}</p>
        </div>

        {/* Who sets it */}
        <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 text-[13px] leading-[1.6] text-body">
          <p className="flex items-start gap-2">
            <Icon name="UserCog" size={16} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
            <span>
              {t(
                'The person who registered the organization is its owner. Every other staff role is set by an administrator when the account is created, and can be changed in Users & Teams.',
              )}
            </span>
          </p>
          <p className="flex items-start gap-2">
            <Icon name="Car" size={16} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
            <span>{t('A car owner who registers at a garage is a customer, and only a customer.')}</span>
          </p>
          <p className="flex items-start gap-2">
            <Icon name="ShieldCheck" size={16} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
            <span>
              {t('Access is decided by the role alone: only role-based access is active in this release.')}
            </span>
          </p>
        </div>

        {/* Continue */}
        <Button
          size="lg"
          className="w-full"
          onClick={() => navigate(destinationFor(role), { replace: true })}
          aria-label={t('Continue')}
        >
          {t('Continue')}
          <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={16} aria-hidden />
        </Button>
      </div>
    </AuthLayout>
  )
}
