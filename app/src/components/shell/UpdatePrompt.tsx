import { useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { applyUpdate, subscribeToUpdate, waitingUpdate } from '@/lib/app-update'
import { usePreferences } from '@/providers/PreferencesProvider'

/** «New version available», with the reload left to the person.
 *
 *  «Later» puts it away for this build only; the next deploy asks again. It
 *  sits where the toast does, above the phone's bottom action bar, and under
 *  it in the stack, so a toast is still read first. */
export function UpdatePrompt() {
  const { t } = usePreferences()
  const update = useSyncExternalStore(subscribeToUpdate, waitingUpdate)
  const [putAway, setPutAway] = useState<ServiceWorker | null>(null)
  const [reloading, setReloading] = useState(false)
  const showing = update !== null && update !== putAway

  return (
    <div aria-live="polite">
      {showing ? (
        <section
          aria-label={t('New version available')}
          className="fixed bottom-[calc(1.5rem+var(--bottom-bar-h,0px)+var(--safe-bottom,0px))] start-4 z-[90] flex w-[min(400px,calc(100vw-2rem))] flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-lg desktop:start-6"
        >
          <div className="flex items-start gap-3">
            <Icon name="RefreshCw" size={18} className="mt-0.5 flex-shrink-0 text-salis-blue" />
            <div className="min-w-0">
              <p className="m-0 text-sm font-semibold text-heading">{t('New version available')}</p>
              <p className="m-0 mt-0.5 text-[13px] text-muted">
                {t('Save your work, then reload to use it.')}
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="subtle" onClick={() => setPutAway(update)} disabled={reloading}>
              {t('Later')}
            </Button>
            <Button
              disabled={reloading}
              onClick={() => {
                setReloading(true)
                applyUpdate()
              }}
            >
              {t('Reload')}
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  )
}
