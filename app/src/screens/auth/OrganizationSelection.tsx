import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { AuthLayout, BrandMark } from '@/components/shell/AuthLayout'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { destinationFor } from '@/data/rbac'
import { useIsMobile } from '@/lib/useMediaQuery'
import { fetchMyOrganization } from './organization'

/** The organization an account belongs to — one, shown; never a list to pick
 *  from.
 *
 *  Previously a hardcoded list of three invented organizations with a search
 *  box over it, then — once that was removed — an honest empty state over a
 *  Continue that could never be pressed. The product's answer is in its own
 *  model: an account belongs to exactly one organization (`users.org_id`),
 *  the one its owner registered or the one it is invited into, and a session
 *  is bound to it. Sign-in refuses an address that exists in two
 *  organizations rather than guess (`POST /auth/login`), and nothing in the
 *  API lists or switches memberships — so no screen can truthfully offer a
 *  choice between them.
 *
 *  So this screen says that, and its Continue leads somewhere real:
 *
 *    - signed in, it shows the session's own organization — read from
 *      `GET /auth/me`, the server's answer, in the reader's language — and
 *      continues to where the session's role lands (`destinationFor`, the
 *      same answer sign-in gives);
 *    - signed out, it explains that the organization is decided by the
 *      address you sign in from, and continues to sign-in, with the way to
 *      register a new organization beside it.
 *
 *  Belonging to several organizations, and switching between them, is not an
 *  MVP behaviour: it needs a server decision (a memberships read and a
 *  re-issued session) that has not been made. Nothing here pretends it has. */
export function OrganizationSelection() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { signedIn, live, role } = useSession()

  /* Only a live, signed-in session has an organization to read. */
  const organization = useQuery({
    queryKey: ['auth', 'my-organization', signedIn],
    queryFn: fetchMyOrganization,
    enabled: live && signedIn,
    retry: false,
    staleTime: 60_000,
  })

  const continueTo = () => navigate(signedIn ? destinationFor(role) : '/login', { replace: true })

  return (
    <AuthLayout className={isMobile ? 'mx-auto max-w-full' : 'mx-auto max-w-[440px]'}>
      <div className={`flex flex-col ${isMobile ? 'gap-3.5' : 'gap-5'}`}>
        {/* Header */}
        <div className="text-center">
          <BrandMark width={isMobile ? 80 : 100} />
          <h1 className={`mt-3 font-display font-extrabold text-heading ${isMobile ? 'text-lg' : 'text-xl'}`}>
            {t('Organization Selection')}
          </h1>
          <p className="mt-1.5 text-[13px] text-muted">
            {t('An account belongs to one organization')}
          </p>
        </div>

        {live && signedIn ? (
          organization.isLoading ? (
            <div className="rounded-2xl border border-border bg-card p-4">
              <Loading label={t('Loading your organization...')} rows={2} />
            </div>
          ) : organization.isError ? (
            <div className="rounded-2xl border border-border bg-card p-4">
              <ErrorState
                title={t("Couldn't load your organization")}
                description={organization.error.message}
                onRetry={() => void organization.refetch()}
              />
            </div>
          ) : organization.data ? (
            <div
              role="status"
              data-testid="my-organization"
              className="flex flex-col gap-2 rounded-[14px] border-[1.5px] border-salis-blue bg-salis-blue/[.06] p-4 text-start text-salis-blue shadow-[0_8px_24px_rgba(10,94,215,.12)]"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="flex flex-shrink-0 items-center justify-center rounded-xl bg-salis-gradient p-2.5 text-white shadow-[0_4px_12px_rgba(10,94,215,.25)]"
                  aria-hidden
                >
                  <Icon name="Building2" size={20} />
                </span>
                <span className="min-w-0 flex-1 truncate font-action text-sm font-bold text-salis-blue-ink">
                  {rtl && organization.data.nameAr ? organization.data.nameAr : organization.data.name}
                </span>
              </div>
              <p className="m-0 text-xs leading-[1.4] text-salis-blue-ink">
                {t('This is the only organization your account belongs to. To work in another one, ask it for an invite and sign in from its address.')}
              </p>
            </div>
          ) : (
            /* The server answered and named none: the account has no
             * organization it can see. Said plainly, and still not a dead
             * end — Continue goes where the session's role lands. */
            <div className="rounded-2xl border border-border bg-card p-4">
              <EmptyState
                icon="Building2"
                title={t('No organization on this account')}
                description={t('The server named no organization for this account. Continue to your home screen, or sign in again.')}
              />
            </div>
          )
        ) : (
          <div className="rounded-2xl border border-border bg-card p-4 text-[13px] leading-[1.6] text-body">
            <p className="m-0 flex items-start gap-2">
              <Icon name="Building2" size={16} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
              <span>
                {t(
                  'Your organization is the one you registered, or the one that invited you. Sign in from your email address and you are placed in it.',
                )}
              </span>
            </p>
            <p className="m-0 mt-2 flex items-start gap-2">
              <Icon name="UserPlus" size={16} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
              <span>{t('Starting a new workshop or company? Register and its organization is created with you as its owner.')}</span>
            </p>
          </div>
        )}

        {/* Continue */}
        <Button size="lg" className="w-full" onClick={continueTo} aria-label={t('Continue')}>
          {t('Continue')}
          <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={16} aria-hidden />
        </Button>

        {live && signedIn ? null : (
          <Link
            to="/register"
            className="inline-flex h-11 w-full items-center justify-center rounded border border-border bg-transparent font-action text-sm font-medium text-body no-underline hover:no-underline"
          >
            {t('Register a new organization')}
          </Link>
        )}
      </div>
    </AuthLayout>
  )
}
