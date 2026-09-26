import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { API_URL, getAccessToken } from '@/data/repository'
import { hapticResult, isNative, listenPushTap, pushPermission, type PushPermission } from '@/lib/native'
import { disablePush, enablePush, PUSH_TARGET, PUSH_TOKEN_KEY } from '@/lib/push'
import { readStored, writeStored } from '@/lib/storage'
import { usePreferences } from './PreferencesProvider'
import { useSession } from './SessionProvider'

/** Remembers "not now" so the prompt does not reappear on every launch. The
 *  OS dialog is never shown without the user choosing "allow" here first. */
export const PUSH_OPT_IN_DISMISSED_KEY = 'salis-push-optin-dismissed'

/** Push notifications on the device (MB2). Renders the opt-in when there is
 *  one to show, and nothing otherwise.
 *
 *  Three jobs:
 *
 *  1. **Ask properly.** iOS shows its permission dialog once per install. So
 *     the in-app explanation comes first, in the user's language (Arabic by
 *     default), and only its "allow" spends the OS dialog.
 *  2. **Stay in step with the setting.** The existing notifications switch
 *     (`usePreferences().notifications`, set on the first screen and in
 *     settings) is the user's intent: on with permission granted re-registers
 *     silently on start-up — tokens rotate — and off removes this device from
 *     the server.
 *  3. **Open the inbox on a tap.**
 *
 *  Live builds only: with no API there is nowhere to register a token, so the
 *  prompt would promise alerts that could never be sent. Inert off native, like
 *  everything in `lib/native.ts`. */
export function PushBridge() {
  const { user, live } = useSession()
  const { notifications, language, t } = usePreferences()
  const navigate = useNavigate()
  const signedIn = live && user != null
  const [permission, setPermission] = useState<PushPermission>('unsupported')
  const [dismissed, setDismissed] = useState(() => readStored(PUSH_OPT_IN_DISMISSED_KEY) === '1')
  const [busy, setBusy] = useState(false)

  const connection = useCallback(() => ({ apiUrl: API_URL, accessToken: getAccessToken() }), [])

  useEffect(() => {
    if (!signedIn || !isNative()) return
    let cancelled = false
    void pushPermission().then((p) => {
      if (!cancelled) setPermission(p)
    })
    return () => {
      cancelled = true
    }
  }, [signedIn])

  useEffect(() => {
    if (!signedIn || !isNative()) return
    if (notifications && permission === 'granted') {
      void enablePush(connection(), language, { ask: false })
    } else if (!notifications && readStored(PUSH_TOKEN_KEY)) {
      void disablePush(connection())
    }
  }, [signedIn, notifications, permission, language, connection])

  useEffect(() => listenPushTap(() => navigate(PUSH_TARGET)), [navigate])

  const dismiss = () => {
    writeStored(PUSH_OPT_IN_DISMISSED_KEY, '1')
    setDismissed(true)
  }

  const allow = async () => {
    setBusy(true)
    const result = await enablePush(connection(), language)
    setBusy(false)
    hapticResult(result === 'registered')
    setPermission(await pushPermission())
    dismiss()
  }

  if (!signedIn || !notifications || permission !== 'prompt' || dismissed) return null
  return <PushOptInPrompt busy={busy} onAllow={() => void allow()} onDismiss={dismiss} t={t} />
}

/** The opt-in card itself. Exported separately so it can be rendered and
 *  checked without a device. */
export function PushOptInPrompt({
  busy,
  onAllow,
  onDismiss,
  t,
}: {
  busy: boolean
  onAllow: () => void
  onDismiss: () => void
  t: (source: string) => string
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-center p-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
      <section
        role="dialog"
        aria-modal="false"
        aria-labelledby="push-optin-title"
        aria-describedby="push-optin-body"
        className="pointer-events-auto w-full max-w-[440px] rounded-lg border border-border bg-card p-4 shadow-[0_12px_32px_rgba(11,31,59,.18)]"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-[38px] w-[38px] flex-shrink-0 items-center justify-center rounded-[10px] bg-salis-gradient text-white">
            <Icon name="Bell" size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="push-optin-title" className="font-action text-sm font-bold text-heading">
              {t('Get workshop alerts on this phone')}
            </h2>
            <p id="push-optin-body" className="mt-1 text-pretty text-xs leading-[1.5] text-muted">
              {t(
                'We will tell you when a job, appointment, invoice or stock item needs you. The alert only says what kind of update it is — the details stay inside the app.'
              )}
            </p>
            <p className="mt-1 text-xs text-muted">{t('You can change this any time in Settings.')}</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Button className="flex-1" onClick={onAllow} disabled={busy}>
            {t('Allow notifications')}
          </Button>
          <Button variant="outline" className="flex-1" onClick={onDismiss} disabled={busy}>
            {t('Not now')}
          </Button>
        </div>
      </section>
    </div>
  )
}
