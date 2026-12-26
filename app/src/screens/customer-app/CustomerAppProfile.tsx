// Design: project/CustomerApp.Profile.dc.html — "My account".
// Graduated out of CustomerApp.tsx (the file crossed its 1000-line ceiling
// with the account section in it); the registry credits the screen through
// the panels this file exports, the same way AccountingConfig's tabs do.
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  MobileCard,
  MobileCardHeader,
  MobileCardRow,
} from '@/components/shell/MobileShell'
import { AppSection } from '@/components/shell/CustomerAppShell'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { MonoId } from '@/components/ui/MonoId'
import { EmptyState } from '@/components/ui/DataTable'
import { Loading, ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  customerErasureRequestsApi,
  portalApi,
  type CustomerPortalProfile,
  type PortalProfilePatch,
} from '@/data/repository'
import { LiveOnlyNotice, failureText } from './bits'

// ── Profile ─────────────────────────────────────────────────────────────────
/** `CustomerApp.Profile.dc.html` — "My account".
 *
 *  The board draws an avatar, a name and a phone over a menu list. What the
 *  account section shows now is the signed-in customer's own record, read from
 *  `GET /portal/customer/profile`: the name, the customer number (the record's
 *  own id — the number the workshop's documents cite), the mobile the workshop
 *  calls, the email, and the branch they belong to. Name, mobile and email are
 *  editable in place through `PATCH /portal/customer/profile` — the record the
 *  workshop actually reads, validated by the same contract the server parses.
 *
 *  The menu rows stay navigation: every destination is a real screen.
 *  "Delete account" (the shared `DeleteAccountSection`, mounted by the screen)
 *  deletes the customer's own sign-in. Erasing what the *workshop* holds is a
 *  different act and stays a request: `ProfileErasure` files one through
 *  `POST /customer-app/erasure-requests` (the same `erasure_requests` flow the
 *  staff queue works), with a confirm step, and stops at "request submitted".
 *  Who may follow a request mid-flight is the access question 0105 left open,
 *  so the app promises nothing about what happens next. */
function profileFailureText(error: unknown, t: (s: string) => string): string | undefined {
  const status = (error as { status?: number } | null)?.status
  if (status === 401) return t('Your session has expired. Sign in again to see your account.')
  if (status === 0 || (error as { code?: string } | null)?.code === 'network') {
    return t('You are offline. Your account shows here when the connection returns.')
  }
  return failureText(error, t)
}

/** The erasure request section: what it asks, the confirm dialog, and the one
 *  state that follows a submit — "request submitted". Its body carries the
 *  POST, so the registry credits the profile screen with the endpoint it
 *  calls. */
export function ProfileErasure() {
  const { t } = usePreferences()
  const [confirming, setConfirming] = useState(false)
  const [note, setNote] = useState('')
  const submitted = useMutation({
    mutationFn: (input: { note?: string }) => customerErasureRequestsApi!.submit(input),
  })

  if (customerErasureRequestsApi === null) {
    return <LiveOnlyNotice endpoint="customer-app/erasure-requests" />
  }

  if (submitted.isSuccess) {
    return (
      <section aria-labelledby="profile-erasure-title" className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] bg-tint-orange text-salis-orange">
            <Icon name="ShieldCheck" size={18} />
          </span>
          <h2 id="profile-erasure-title" className="text-base font-bold text-heading">
            {t('Request submitted')}
          </h2>
        </div>
        <p className="m-0 text-pretty text-xs leading-[1.6] text-muted">
          {t(
            'The workshop has your request to erase your personal data. They will confirm your identity before erasing anything, and the records the law requires them to keep stay kept.',
          )}
        </p>
        <p className="m-0 text-pretty text-xs leading-[1.6] text-muted">
          {t('You have been signed out of nothing yet — you may keep using the app while the workshop works on the request.')}
        </p>
      </section>
    )
  }

  return (
    <section aria-labelledby="profile-erasure-title" className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] bg-tint-orange text-salis-orange">
          <Icon name="UserMinus" size={18} />
        </span>
        <h2 id="profile-erasure-title" className="text-base font-bold text-heading">
          {t('Erase the data your workshop holds')}
        </h2>
      </div>
      <p className="m-0 text-pretty text-xs leading-[1.6] text-muted">
        {t(
          'This asks the workshop to erase the personal data it holds about you. It does not delete your sign-in. The workshop confirms your identity first, and keeps the records the law requires, such as invoices. Send this before you delete your account.',
        )}
      </p>
      {!confirming ? (
        <Button variant="outline" className="border-salis-orange text-salis-orange" onClick={() => setConfirming(true)}>
          {t('Request data erasure')}
        </Button>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-erasure-note" className="font-action text-xs font-medium text-body">
              {t('Anything you want the workshop to know (optional)')}
            </label>
            <Input
              id="profile-erasure-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={2000}
            />
          </div>
          {submitted.isError ? (
            <p role="alert" className="m-0 text-xs text-orange-ink">
              {profileFailureText(submitted.error, t) ?? t('The request could not be submitted.')}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              className="bg-salis-orange shadow-none hover:bg-salis-orange-hover hover:shadow-none"
              onClick={() => submitted.mutate(note.trim() ? { note } : {})}
              loading={submitted.isPending}
              disabled={submitted.isPending}
            >
              {t('Submit request')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirming(false)
                setNote('')
              }}
              disabled={submitted.isPending}
            >
              {t('Cancel')}
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}

/** The account section: the signed-in customer's own record, read, edited and
 *  saved. Its body carries the read and the write — row scope is the server's,
 *  like every other customer-app screen — and every state the read passes
 *  through, so the registry credits the profile screen with exactly what it
 *  renders. The avatar row, the navigation rows and the logout belong to the
 *  screen in `CustomerApp.tsx`, which mounts this panel and `ProfileErasure`. */
export function CustomerAppAccount() {
  const { t } = usePreferences()
  const queryClient = useQueryClient()
  const profile = useQuery<CustomerPortalProfile>({
    queryKey: ['customer-app', 'profile'],
    queryFn: () => portalApi!.customerProfile(),
    enabled: portalApi !== null,
  })
  const save = useMutation({
    mutationFn: (patch: PortalProfilePatch) => portalApi!.updateCustomerProfile(patch),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['customer-app', 'profile'] }),
  })
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [mobile, setMobile] = useState('')
  const [email, setEmail] = useState('')
  const [saveError, setSaveError] = useState<string | null>(null)

  const customer = profile.data?.customer ?? null

  function startEditing() {
    if (!customer) return
    setName(customer.name)
    setMobile(customer.phone)
    setEmail(customer.email ?? '')
    setSaveError(null)
    setEditing(true)
  }

  function submitEdit() {
    if (!customer) return
    setSaveError(null)
    save.mutate(
      {
        name: name.trim(),
        phone: mobile.trim(),
        email: email.trim() === '' ? null : email.trim(),
      },
      {
        onSuccess: () => {
          setEditing(false)
          toast.show({ title: t('Changes saved.'), description: t('The workshop sees these on your record.') })
        },
        onError: (error) => {
          setSaveError(profileFailureText(error, t) ?? t('Your changes could not be saved.'))
        },
      },
    )
  }

  return (
    <>
      <AppSection title={t('My account')} />

      {portalApi === null ? (
        <LiveOnlyNotice endpoint="portal/customer/profile" />
      ) : profile.isLoading ? (
        <Loading label="Loading..." />
      ) : profile.isError ? (
        <ErrorState description={profileFailureText(profile.error, t)} onRetry={() => void profile.refetch()} />
      ) : !customer ? (
        <EmptyState
          icon="User"
          title={t('This account is not linked to a customer record')}
          description={t(
            'The workshop links portal logins to customer records. Ask them to link yours, and your account appears here.',
          )}
        />
      ) : editing ? (
        <MobileCard>
          <MobileCardHeader title="Edit account" />
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-edit-name" className="font-action text-xs font-medium text-body">
                {t('Name')}
              </label>
              <Input id="profile-edit-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-edit-mobile" className="font-action text-xs font-medium text-body">
                {t('Mobile')}
              </label>
              <Input
                id="profile-edit-mobile"
                type="tel"
                dir="ltr"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                maxLength={32}
                inputMode="tel"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-edit-email" className="font-action text-xs font-medium text-body">
                {t('Email')}
              </label>
              <Input
                id="profile-edit-email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={254}
                inputMode="email"
                aria-describedby="profile-edit-email-hint"
              />
              <span id="profile-edit-email-hint" className="text-[11px] text-muted">
                {t('Leave empty to remove the email from your record.')}
              </span>
            </div>
            {saveError ? (
              <p role="alert" className="m-0 text-xs text-orange-ink">
                {saveError}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => submitEdit()} loading={save.isPending} disabled={save.isPending}>
                {t('Save changes')}
              </Button>
              <Button variant="ghost" onClick={() => setEditing(false)} disabled={save.isPending}>
                {t('Cancel')}
              </Button>
            </div>
          </div>
        </MobileCard>
      ) : (
        <MobileCard>
          <MobileCardHeader
            title="My account"
            trailing={
              <Button size="sm" variant="ghost" onClick={() => startEditing()} aria-label={t('Edit account')}>
                <Icon name="Pencil" size={14} />
                {t('Edit')}
              </Button>
            }
          />
          <MobileCardRow label="Customer number" value={<MonoId id={customer.customerNumber} className="text-xs" />} />
          <MobileCardRow label="Name" value={customer.name} />
          <MobileCardRow label="Mobile" value={<span dir="ltr">{customer.phone}</span>} />
          <MobileCardRow
            label="Email"
            value={customer.email ? <span dir="ltr">{customer.email}</span> : <span className="text-muted">—</span>}
          />
          <MobileCardRow label="Branch" value={customer.branchName ?? t('Not stated')} />
        </MobileCard>
      )}
      {save.isSuccess && !editing ? (
        <p role="status" className="m-0 text-xs text-body">
          {t('Changes saved.')}
        </p>
      ) : null}
    </>
  )
}
