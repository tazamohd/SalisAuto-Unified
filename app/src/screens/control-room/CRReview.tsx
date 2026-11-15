import { useState, type FormEvent, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { Toggle } from '@/components/ui/Toggle'
import { RepositoryError } from '@/data/repository'
import type {
  CrRequestOutcome,
  CrReviewCheck,
  CrReviewChoice,
  CrSignupReviewView,
} from '@/data/repository/rows-control-room'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isNotServed, useControlRoomRequestActions, useControlRoomSignupReview } from './data'
import { crHref } from './nav'
import { CrActionRow, CrLinkRow, CrMobileActionBar, CrPanel, CrStatRow, useUndoToast } from './parts'
import { fill, remaining, useCrRequestText, useCrText } from './text'

const CHOICES: readonly CrReviewChoice[] = ['approve', 'request_info', 'reject']

/** «مراجعة طلب اشتراك» — one sign-up, checked and decided
 *  (CRReview.Web / .iOS). Reached from «الطلبات»; the shell's back button
 *  returns there.
 *
 *  «التحقق» lists what our own checks found on the applicant's papers. Where
 *  the official answer belongs to an authority (the commercial registry,
 *  register row G-05; the activity licence, G-08) the line says that check is
 *  not connected — it never reads «مطابق» for a check nobody ran. Beside it:
 *  the request itself, what approval sets off, and a similar tenant.
 *
 *  «القرار» opens the decision drawer: approve and activate, ask for
 *  information, or reject, with the message to the applicant. Confirming
 *  raises the toast with Undo. States follow `CRHome`, plus "no such
 *  review" for an id that is not a sign-up. */
export function CRReview() {
  const { t } = usePreferences()
  const { id = '' } = useParams()
  const review = useControlRoomSignupReview(id)

  if (review.isPending) {
    return (
      <>
        <ReviewHeader />
        <Card className="p-6">
          <Loading label={t('Reading the request…')} />
        </Card>
      </>
    )
  }

  if (review.isError) {
    const missing = review.error instanceof RepositoryError && review.error.code === 'not_found'
    const back = crHref('requests')
    return (
      <>
        <ReviewHeader />
        <Card className="p-4">
          {isNotServed(review.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve sign-up reviews yet')}
              description={t('The checks and the request are read from the platform API. Nothing is shown here rather than invented checks.')}
            />
          ) : missing ? (
            <EmptyState
              icon="Inbox"
              title={t('This request has no sign-up review')}
              description={t('Only a new subscription is reviewed here. Open one from the requests list.')}
              action={back ? <CrLinkRow to={back} title={t('Requests')} /> : undefined}
            />
          ) : (
            <ErrorState title={t('Could not read the request')} onRetry={() => void review.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <ReviewBody data={review.data} />
}

function ReviewHeader({ subtitle, action }: { subtitle?: string; action?: ReactNode }) {
  const { t } = usePreferences()
  return <PageHeader title={t('Subscription review')} titleEn="Subscription review" subtitle={subtitle} primaryAction={action} />
}

function ReviewBody({ data }: { data: CrSignupReviewView }) {
  const { t, language } = usePreferences()
  const text = useCrText()
  const words = useCrRequestText()
  const say = useUndoToast()
  const { bookSession } = useControlRoomRequestActions()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const { request: r, review, tracking, similarTenant } = data
  const tenant = text.name({ name: r.tenantName, nameAr: r.tenantNameAr })
  const city = r.city || r.cityAr ? text.name({ name: r.city ?? '', nameAr: r.cityAr }) : null
  const contact = text.name(review.contact)
  const when = (iso: string) => formatDate(iso, language, { weekday: 'long', hour: 'numeric', minute: '2-digit' })
  const age = remaining(Date.now() - new Date(r.createdAt).getTime())
  const arrived = age.minutes < 60 ? fill(t('arrived {minutes} min ago'), { minutes: age.minutes }) : fill(t('arrived {time} ago'), { time: age.label })
  const subtitle = [tenant, city, arrived].filter(Boolean).join(' · ')

  const decided = r.status !== 'pending' || review.decision !== null || Boolean(tracking?.outcome)
  const verdict = decisionText(tracking?.outcome ?? null, r.status)

  const book = async () => {
    setBusy(true)
    try {
      const done = await bookSession.mutateAsync(r.id)
      say(`${words.checkKey('note')} · ${fill(t('Booked {when}'), { when: when(done.at) })}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(false)
    }
  }

  function decisionText(outcome: CrRequestOutcome | null, status: string): string | null {
    if (outcome?.action === 'request_document') return t('Information requested')
    if (status === 'approved') return t('Approved')
    if (status === 'rejected') return t('Rejected')
    return null
  }

  function checkLine(check: CrReviewCheck) {
    const value = check.value || check.valueAr ? text.name({ name: check.value ?? '', nameAr: check.valueAr }) : null
    const official = check.officialCheck ? fill(t('Official check not connected ({ref})'), { ref: check.officialCheck.ref }) : null
    let detail: (string | null)[] = []
    switch (check.key) {
      case 'cr':
        detail = [value ?? t('No commercial registration'), official]
        break
      case 'vat':
        detail = [value ?? t('No VAT number'), check.state === 'missing' ? null : t('Format check only')]
        break
      case 'signatory':
        detail = [value, check.state === 'code_confirmed' ? t('WhatsApp code confirmed') : t('WhatsApp code not confirmed yet')]
        break
      case 'address':
        detail = [value, check.count !== null ? fill(t('{count} branches on the map'), { count: check.count }) : null]
        break
      case 'activity':
        detail = [value, official]
        break
      case 'payment':
        detail = [check.state === 'card_on_file' ? value : t('No payment method entered')]
        break
      case 'risk':
        detail = [check.state === 'high' ? t('Matches a cancelled or overdue account') : t('No match with cancelled or overdue accounts')]
        break
      case 'note':
        detail = [value]
        break
    }
    const isNote = check.key === 'note'
    return (
      <CrActionRow
        key={check.key}
        title={words.checkKey(check.key)}
        subtitle={detail.filter(Boolean).join(' · ')}
        chip={words.checkState(check.state)}
        action={isNote && check.state === 'needs_session' && !decided ? { label: t('Book a session'), busy, onClick: () => void book() } : undefined}
        outcome={isNote && check.state === 'session_booked' && check.at ? fill(t('Booked {when}'), { when: when(check.at) }) : undefined}
      />
    )
  }

  const similarHref = similarTenant ? crHref('tenant', similarTenant.id) : null
  const similarCaption = similarTenant
    ? [
        text.name(similarTenant),
        text.plan(similarTenant.plan),
        similarTenant.branches !== null ? fill(t('{count} branches'), { count: similarTenant.branches }) : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : null

  const decide = decided ? undefined : (
    <Button variant="primary" onClick={() => setDrawerOpen(true)}>
      {t('Decision')}
    </Button>
  )

  return (
    <>
      <ReviewHeader subtitle={subtitle} action={decide ? <span className="hidden desktop:inline-flex">{decide}</span> : undefined} />

      {decided && verdict ? (
        <p role="status" className="m-0 inline-flex items-center gap-1.5 self-start rounded-md bg-blue-tint px-3 py-2 text-sm font-semibold text-blue-ink">
          <Icon name="Check" size={16} />
          {review.decision
            ? fill(t('{decision} · by {name}'), { decision: verdict, name: review.decision.byName })
            : verdict}
        </p>
      ) : null}

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Checks')}>
            {review.checks.length ? (
              review.checks.map(checkLine)
            ) : (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
            )}
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('The request')}>
            {r.plan ? <CrStatRow label={t('Subscription plan')} value={text.plan(r.plan)} /> : null}
            {r.branches !== null ? <CrStatRow label={t('Branches')} value={r.branches} mono /> : null}
            <CrStatRow label={t('Users')} value={review.users} mono />
            {r.amountHalalas !== null ? (
              <CrStatRow label={t('Monthly, VAT included')} value={formatHalalas(r.amountHalalas, { bare: true })} mono />
            ) : null}
            <CrStatRow label={t('Starts on')} value={formatDate(review.startsOn, language, { day: 'numeric', month: 'long' })} />
          </CrPanel>

          <CrPanel title={t('After approval')}>
            <p className="m-0 border-t border-border pt-2.5 text-sm leading-6 text-body">
              {fill(
                t('We activate the account, copy the starter templates in their brand, and send {name} the set-up link on WhatsApp. The first invoice comes after {days} days.'),
                { name: contact, days: review.firstInvoiceAfterDays },
              )}
            </p>
          </CrPanel>

          {similarTenant && similarCaption ? (
            <CrPanel title={t('Also')}>
              {similarHref ? (
                <CrLinkRow to={similarHref} title={t('Similar tenant')} caption={similarCaption} />
              ) : (
                <div className="flex min-h-[52px] flex-col justify-center border-t border-border">
                  <span className="text-sm font-semibold text-body">{t('Similar tenant')}</span>
                  <span className="text-xs text-muted">{similarCaption}</span>
                </div>
              )}
            </CrPanel>
          ) : null}
        </div>
      </div>

      {decide ? (
        <CrMobileActionBar>
          <Button variant="primary" size="lg" className="w-full" onClick={() => setDrawerOpen(true)}>
            {t('Decision')}
          </Button>
        </CrMobileActionBar>
      ) : null}

      {!decided ? (
        <DecisionDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} data={data} tenant={tenant} contact={contact} />
      ) : null}
    </>
  )
}

/** «القرار · <tenant>» — the 440 px decision panel on the web, a sheet on a
 *  phone. The message follows the choice until the operator edits it. */
function DecisionDrawer({
  open,
  onClose,
  data,
  tenant,
  contact,
}: {
  open: boolean
  onClose: () => void
  data: CrSignupReviewView
  tenant: string
  contact: string
}) {
  const { t } = usePreferences()
  const { userName } = useSession()
  const say = useUndoToast()
  const { decideSignup } = useControlRoomRequestActions()

  const choiceLabel = (code: CrReviewChoice): string => {
    switch (code) {
      case 'approve':
        return t('Approve and activate')
      case 'request_info':
        return t('Ask for information')
      case 'reject':
        return t('Reject')
    }
  }
  const draftFor = (code: CrReviewChoice): string => {
    switch (code) {
      case 'approve':
        return fill(t('Hello {name}, your account is active. The set-up link is valid for 48 hours.'), { name: contact })
      case 'request_info':
        return fill(t('Hello {name}, to finish your request we need:'), { name: contact })
      case 'reject':
        return fill(t('Hello {name}, we cannot open the account because:'), { name: contact })
    }
  }

  const [choice, setChoice] = useState<CrReviewChoice>('approve')
  const [message, setMessage] = useState(() => draftFor('approve'))
  const [edited, setEdited] = useState(false)
  const [notify, setNotify] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const pick = (code: CrReviewChoice) => {
    setChoice(code)
    if (!edited) setMessage(draftFor(code))
    setError(null)
  }

  const toastFor = (code: CrReviewChoice): string => {
    switch (code) {
      case 'approve':
        return notify
          ? fill(t('Approved · {name} is active and the set-up link was sent'), { name: tenant })
          : fill(t('Approved · {name} is active'), { name: tenant })
      case 'request_info':
        return `${tenant} · ${t('Information requested')}`
      case 'reject':
        return notify ? `${tenant} · ${t('Rejected · the reason was sent')}` : `${tenant} · ${t('Rejected')}`
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    /* Asking for information or refusing has to say what, or why; the
     * opening greeting alone says neither. */
    if (choice !== 'approve' && (!message.trim() || message.trim() === draftFor(choice).trim())) {
      return setError(t('Write what is missing, or why the request is refused.'))
    }
    setError(null)
    try {
      const done = await decideSignup.mutateAsync({
        requestId: data.request.id,
        draft: { choice, message, notifyWhatsApp: notify },
        actor: { name: userName },
      })
      say(toastFor(choice), done.undo)
      onClose()
    } catch {
      setError(t('The decision was not saved. Try again.'))
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={fill(t('Decision · {name}'), { name: tenant })} width="w-full desktop:w-[440px]">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <span className="text-[13px] font-semibold text-heading">{t('Decision')}</span>
        <ChipGroup label={t('Decision')}>
          {CHOICES.map((code) => (
            <Chip key={code} label={choiceLabel(code)} selected={choice === code} onToggle={() => pick(code)} />
          ))}
        </ChipGroup>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Message to the tenant')}</span>
          <Textarea
            rows={3}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value)
              setEdited(true)
            }}
            invalid={error !== null}
            maxLength={1000}
          />
        </label>

        <span className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-heading">{t('Send on WhatsApp')}</span>
          <Toggle on={notify} onToggle={() => setNotify((v) => !v)} label={t('Send on WhatsApp')} />
        </span>

        <span className="text-xs text-muted">{t('The decision is recorded in the audit log under your name.')}</span>

        {error ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {error}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={decideSignup.isPending} className="mt-2 w-full">
          {t('Confirm the decision')}
        </Button>
      </form>
    </Drawer>
  )
}
