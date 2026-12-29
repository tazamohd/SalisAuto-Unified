import { useRef, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useModal } from '@/components/ui/Modal'
import { Toggle } from '@/components/ui/Toggle'
import { useDateFormat } from '@/lib/formatDate'
import { usePreferences } from '@/providers/PreferencesProvider'
import { API_URL, type CardAccountsApi, type CardAccountsSetup, type CardAccountView } from '@/data/repository'
import { useToast } from '@/components/ui/Toast'
import { CardAccountForm, type CardFormError } from './CardAccountForm'

/** Runs one write; the setup it answers with replaces what is on screen. A
 *  refusal goes to `onRefused`, or to a toast when there is none. */
export type RunCardChange = (
  write: (api: CardAccountsApi) => Promise<CardAccountsSetup>,
  onDone?: (setup: CardAccountsSetup) => void,
  onRefused?: (error: CardFormError) => void,
) => void

/** The address Moyasar must call: this API's public origin plus the path. */
export function webhookAddress(path: string): string {
  return new URL(API_URL.replace(/\/api\/v1\/?$/, '') + path, window.location.origin).href
}

export function SetupNote({ icon = 'Info', text, warning = false }: { icon?: string; text: string; warning?: boolean }) {
  return (
    <p className="m-0 flex items-start gap-1.5 text-xs text-muted">
      <Icon
        name={icon}
        size={12}
        className={warning ? 'mt-0.5 flex-shrink-0 text-salis-orange-ink' : 'mt-0.5 flex-shrink-0 text-salis-blue'}
        aria-hidden
      />
      <span>{text}</span>
    </p>
  )
}

/** Moves the focus to a field as its form opens. Constant, so React calls it
 *  once per mount and not on every render. */
const focusOnOpen = (input: HTMLInputElement | null) => input?.focus()

/** One Moyasar account: whether it takes payments and why not, and for the
 *  owner its keys, check, switch and the address Moyasar notifies. */
export function CardAccountPanel({
  account,
  canManage,
  mock,
  busy,
  reading,
  run,
  refresh,
  onRemoved,
}: {
  account: CardAccountView
  canManage: boolean
  mock: boolean
  busy: boolean
  /** The setup is being read again. */
  reading: boolean
  run: RunCardChange
  refresh: () => void
  onRemoved: () => void
}) {
  const { t, rtl } = usePreferences()
  const { dateTime } = useDateFormat()
  const { confirm } = useModal()
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  const [checking, setChecking] = useState(false)
  const [askedForCode, setAskedForCode] = useState(false)
  const [editing, setEditing] = useState<'keys' | 'name' | null>(null)
  const [refused, setRefused] = useState<CardFormError | null>(null)
  const keysButton = useRef<HTMLButtonElement>(null)
  const nameButton = useRef<HTMLButtonElement>(null)
  const [name, setName] = useState(account.name)
  const { id } = account
  const say = (message: { en: string; ar: string }) => (rtl ? message.ar : message.en)
  /* The switch can go on only when nothing but the switch itself is missing. */
  const blocked = account.blockers.some((blocker) => blocker.code !== 'switched_off')
  const address = webhookAddress(account.webhookPath)

  const edit = (what: 'keys' | 'name') => {
    setRefused(null)
    setName(account.name)
    setEditing(editing === what ? null : what)
  }
  /* The form goes away, so the focus goes back to the button that opened it. */
  const leave = (button: typeof keysButton) => {
    setEditing(null)
    button.current?.focus()
  }
  const check = () => {
    setChecking(true)
    run(
      (api) => api.check(id),
      (setup) => {
        setChecking(false)
        const result = setup.accounts.find((each) => each.id === id)?.lastCheck
        if (result) toast.show({ title: account.name, description: say(result.detail), error: !result.ok })
      },
      (error) => {
        setChecking(false)
        toast.show({ title: t('Not done'), description: error.message, error: true })
      },
    )
  }
  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard_unavailable')
      await navigator.clipboard.writeText(address)
      setCopied(true)
    } catch {
      toast.show({ title: t('Could not copy the address. Select it and copy it yourself.'), error: true })
    }
  }

  const close = async () => {
    const agreed = await confirm({
      title: 'Close this account?',
      subject: account.name,
      subjectIsName: true,
      description:
        'It takes no new card payments, and its branches stop taking cards. Payments already started and refunds keep working, because its keys are kept.',
      confirmLabel: 'Close account',
      destructive: true,
    })
    if (agreed) run((api) => api.setClosed(id, true))
  }
  const remove = async () => {
    const agreed = await confirm({
      title: 'Remove this account?',
      subject: account.name,
      subjectIsName: true,
      description: 'Its keys are deleted, and its branches stop taking cards.',
      confirmLabel: 'Remove account',
      destructive: true,
    })
    if (agreed) run((api) => api.remove(id), onRemoved)
  }

  return (
    <section aria-label={account.name} className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 min-w-0 max-w-full break-words text-sm font-semibold text-heading">
          <bdi>{account.name}</bdi>
        </h3>
        <Badge
          background={account.ready ? 'var(--tint-blue)' : 'var(--tint-orange)'}
          color={account.ready ? 'var(--salis-blue)' : 'var(--salis-orange-ink)'}
        >
          {account.ready ? t('Ready for payments') : account.closed ? t('Closed') : t('Not ready')}
        </Badge>
      </div>
      {account.blockers.map((blocker) => (
        <SetupNote key={blocker.code} icon="TriangleAlert" text={say(blocker.message)} warning />
      ))}
      {!mock && account.testMode ? <SetupNote icon="FlaskConical" text={t('Test keys: no real card can be charged.')} /> : null}
      {account.lastCheck ? (
        <SetupNote
          icon={account.lastCheck.ok ? 'CircleCheck' : 'TriangleAlert'}
          text={say(account.lastCheck.detail)}
          warning={!account.lastCheck.ok}
        />
      ) : null}
      {account.lastCheck ? (
        <p className="m-0 text-xs text-muted">
          {t('Checked on')}: {dateTime(account.lastCheck.checkedAt)}
        </p>
      ) : null}

      {canManage ? (
        <>
          {account.closed ? null : (
            <span className="flex items-center gap-2 text-xs text-body">
              <Toggle
                on={account.enabled}
                onToggle={() => run((api) => api.setEnabled(id, !account.enabled))}
                label={`${t('Turn card payment on or off')}: ${account.name}`}
                disabled={busy || (!account.enabled && blocked)}
              />
              {t('Card payment')}
            </span>
          )}

          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-heading">{t('Webhook address to add in Moyasar')}</span>
            <span dir="ltr" translate="no" className="self-start break-all font-mono text-xs text-body">
              {address}
            </span>
          </div>
          <p role="status" className="m-0 flex flex-wrap items-center gap-2 text-sm text-heading empty:hidden">
            {account.verificationCode ? (
              <>
                {t('Moyasar verification code')}
                <span dir="ltr" translate="no" className="font-mono font-semibold">
                  {account.verificationCode}
                </span>
              </>
            ) : askedForCode && !reading ? (
              t('No code has arrived yet. Choose Verify Webhook in Moyasar, then try again.')
            ) : null}
          </p>
          {account.webhookReceivedAt ? (
            <p className="m-0 text-xs text-muted">
              {t('Last message from Moyasar')}: {dateTime(account.webhookReceivedAt)}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void copy()}>
              <Icon name="Copy" size={14} aria-hidden />
              {copied ? t('Address copied') : t('Copy address')}
            </Button>
            <Button variant="outline" loading={checking} disabled={busy} onClick={check}>
              <Icon name="RefreshCw" size={14} aria-hidden />
              {t('Check connection')}
            </Button>
            <Button
              variant="ghost"
              loading={askedForCode && reading}
              onClick={() => {
                setAskedForCode(true)
                refresh()
              }}
            >
              {t('Show the verification code')}
            </Button>
            <Button ref={keysButton} variant="ghost" aria-expanded={editing === 'keys'} onClick={() => edit('keys')}>
              <Icon name="KeyRound" size={14} aria-hidden />
              {t('Replace keys')}
            </Button>
            <Button ref={nameButton} variant="ghost" aria-expanded={editing === 'name'} onClick={() => edit('name')}>
              {t('Rename')}
            </Button>
            {account.closed ? (
              <Button variant="ghost" disabled={busy} onClick={() => run((api) => api.setClosed(id, false))}>
                {t('Open again')}
              </Button>
            ) : (
              <Button variant="ghost" disabled={busy} onClick={() => void close()}>
                {t('Close account')}
              </Button>
            )}
            {account.hasPayments ? null : (
              <Button variant="ghost" disabled={busy} onClick={() => void remove()}>
                <Icon name="Trash2" size={14} aria-hidden />
                {t('Remove account')}
              </Button>
            )}
          </div>

          {editing === 'name' ? (
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                if (name.trim()) run((api) => api.rename(id, name.trim()), () => leave(nameButton))
              }}
            >
              <label className="flex flex-col gap-1 text-xs text-muted">
                <span className="font-semibold text-heading">{t('Account name')}</span>
                <Input ref={focusOnOpen} dir="auto" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
              </label>
              <Button type="submit" disabled={busy || !name.trim()}>
                {t('Save name')}
              </Button>
            </form>
          ) : null}
          {editing === 'keys' ? (
            <CardAccountForm
              withName={false}
              busy={busy}
              error={refused}
              onSave={(keys) => run((api) => api.replaceKeys(id, keys), () => leave(keysButton), setRefused)}
              onCancel={() => leave(keysButton)}
            />
          ) : null}
        </>
      ) : null}
    </section>
  )
}
