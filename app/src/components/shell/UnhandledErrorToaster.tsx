import { useEffect } from 'react'
import { RepositoryError } from '@/data/repository'
import { useToast } from '@/components/ui/Toast'
import { refusalToastContent } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The safety net under every server refusal no screen caught (H2,
 *  live-platform audit 22–23 Nov: an estimate approve answered 422, a gate
 *  pass 409, a purchase-order self-approve 403 — and the user saw nothing).
 *
 *  Every HTTP call in the app ends in a thrown `RepositoryError` — the
 *  repository's `request()`, and the action modules that mirror it
 *  (screens/workshop/api.ts, gate-pass-api.ts). A screen that handles the
 *  failure catches that promise; a screen that forgot leaves an *unhandled
 *  rejection*, which is the one signal that is true exactly when nobody else
 *  spoke. This component listens for it and shows the refusal as an error
 *  toast in the reader's language, with the server's own wording where the
 *  server sent any (`refusalToastContent`).
 *
 *  Why this cannot double-toast: `unhandledrejection` fires only for a
 *  promise with no rejection handler at all. A screen that toasts, renders an
 *  ErrorState, or maps the failure to a form field necessarily attached a
 *  `catch`/`try` to do it — so the event never fires for errors a screen
 *  already handles, with no opt-out registry to keep in step.
 *
 *  Deliberately *not* wired into react-query's MutationCache: a cache-level
 *  `onError` fires even when the screen awaited `mutateAsync` inside its own
 *  try/catch (the form-modal pattern across screens/accounting/*), which
 *  would toast on top of the field errors the form already shows. Mutations
 *  fired through `.mutate()` route their failures to the mutation's own
 *  `onError`; ones awaited through `mutateAsync` without a catch reject
 *  normally and land here.
 *
 *  Only `RepositoryError` is claimed. A programming error (TypeError and
 *  friends) stays on the console and the ErrorBoundary's turf — telling the
 *  user "the server refused this" about a client bug would be a lie. */
export function UnhandledErrorToaster() {
  const { t, rtl } = usePreferences()
  const toast = useToast()

  useEffect(() => {
    function onRejection(event: PromiseRejectionEvent) {
      if (!(event.reason instanceof RepositoryError)) return
      // Claimed: the toast is the report. Keep the console record for support
      // (the requestId in it is what a server-side trace is found by).
      event.preventDefault()
      console.error('[UnhandledErrorToaster]', event.reason)
      const { title, description } = refusalToastContent(event.reason, t, rtl)
      toast.show({ title, description, error: true })
    }
    window.addEventListener('unhandledrejection', onRejection)
    return () => window.removeEventListener('unhandledrejection', onRejection)
  }, [t, rtl, toast])

  return null
}
