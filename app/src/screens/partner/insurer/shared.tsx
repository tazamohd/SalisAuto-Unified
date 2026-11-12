import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { InsurerReviewStatus } from '@contract'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { PartnerField } from '@/components/partner/PartnerField'
import {
  PartnerError,
  PartnerLoading,
  PartnerOffline,
  PartnerPermission,
  PartnerSuspended,
  PartnerUnavailable,
} from '@/components/partner/PartnerStates'
import { PARTNER_ROLE_LABEL } from '@/data/partner-vocabulary'
import { insurerApi, type InsurerApi } from '@/data/repository/apis-partner-insurer'
import { RepositoryError } from '@/data/repository/types'
import { usePartnerMe } from '@/data/usePartnerMe'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** What the insurer screens share: the one load/act pattern, the status
 *  vocabulary, and the member's grants.
 *
 *  Every screen reads through `useInsurerLoad` and renders through `LoadGate`,
 *  so the seven states of the boards (loading, empty, error, offline,
 *  permission, suspended - and the success view) are decided in one place and
 *  a screen only adds its own empty state. The grants are a courtesy for
 *  hiding buttons: the server checks the same letters (`requirePartnerGrant`)
 *  and the database refuses anything beyond them. */

export type Load<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'failed'; error: unknown }

export interface Loader<T> {
  state: Load<T>
  reload: () => Promise<void>
}

/** Runs `fetch` on mount and whenever `key` changes; `reload` re-runs it and
 *  keeps the current data on screen meanwhile. A reply that lands after the
 *  screen moved on is dropped. */
export function useInsurerLoad<T>(fetch: (api: InsurerApi) => Promise<T>, key: string = ''): Loader<T> {
  const [state, setState] = useState<Load<T>>({ status: 'loading' })
  const generation = useRef(0)
  const fetchRef = useRef(fetch)
  fetchRef.current = fetch

  const load = useCallback(async () => {
    if (!insurerApi) return
    const mine = ++generation.current
    try {
      const data = await fetchRef.current(insurerApi)
      if (mine === generation.current) setState({ status: 'ready', data })
    } catch (error) {
      if (mine === generation.current) setState({ status: 'failed', error })
    }
  }, [])

  useEffect(() => {
    setState({ status: 'loading' })
    void load()
    return () => {
      generation.current += 1
    }
  }, [load, key])

  return { state, reload: load }
}

/** The reason a failure should be read to a person, in their language. */
export function useErrorText(): (cause: unknown) => string {
  const { t, rtl } = usePreferences()
  return useCallback(
    (cause: unknown) => {
      if (cause instanceof RepositoryError) {
        if (cause.messages) return rtl ? cause.messages.ar : cause.messages.en
        if (cause.status !== 0) return t(cause.message)
      }
      return t('The server could not be reached.')
    },
    [t, rtl],
  )
}

/** The success view, or the state that stands in for it. */
export function LoadGate<T>({ loader, children }: { loader: Loader<T>; children: (data: T) => ReactNode }) {
  const { t, rtl } = usePreferences()
  const { state: me } = usePartnerMe()
  const errorText = useErrorText()
  if (!insurerApi) return <PartnerUnavailable />
  const { state, reload } = loader
  if (state.status === 'loading') return <PartnerLoading />
  if (state.status === 'ready') return <>{children(state.data)}</>

  const cause = state.error
  if (cause instanceof RepositoryError) {
    if (cause.status === 0) return <PartnerOffline onRetry={() => void reload()} />
    if (cause.code === 'forbidden' && cause.field === 'suspended') {
      const text = cause.messages ? (rtl ? cause.messages.ar : cause.messages.en) : undefined
      return <PartnerSuspended message={text} />
    }
    if (cause.code === 'forbidden') {
      const role = me.status === 'ready' ? PARTNER_ROLE_LABEL[me.me.member.role] : null
      return <PartnerPermission roleLabel={role ? (rtl ? role.ar : role.en) : undefined} />
    }
  }
  return <PartnerError description={errorText(cause)} onRetry={() => void reload()} retryLabel={t('Try again')} />
}

/** Runs a write, then a toast either way. Returns whether it succeeded. */
export function useAct(): (run: () => Promise<unknown>, done: string) => Promise<boolean> {
  const toast = useToast()
  const { t } = usePreferences()
  const errorText = useErrorText()
  return useCallback(
    async (run, done) => {
      try {
        await run()
        toast.show({ title: done })
        return true
      } catch (cause) {
        toast.show({ title: t('Error'), description: errorText(cause), error: true })
        return false
      }
    },
    [toast, t, errorText],
  )
}

/** What the signed-in member may do in the insurer module. */
export function useInsurerGrants(): { has: (letter: 'v' | 'c' | 'e' | 'd' | 'a' | 'x') => boolean; memberId: string | null } {
  const { state } = usePartnerMe()
  const grants = state.status === 'ready' ? (state.me.member.grants.partnerinsurer ?? '') : ''
  return {
    has: (letter) => grants.includes(letter),
    memberId: state.status === 'ready' ? state.me.member.id : null,
  }
}

export const REVIEW_TONE: Record<InsurerReviewStatus, StatusTone> = {
  new: 'progress',
  needs_info: 'attention',
  survey: 'progress',
  approved: 'done',
  rejected: 'attention',
}

export function ReviewStatusChip({ status }: { status: InsurerReviewStatus }) {
  const { t } = usePreferences()
  const label: Record<InsurerReviewStatus, string> = {
    new: t('New'),
    needs_info: t('Waiting for the workshop'),
    survey: t('Survey'),
    approved: t('Approved'),
    rejected: t('Rejected'),
  }
  return <StatusChip tone={REVIEW_TONE[status]}>{label[status]}</StatusChip>
}

/** A label above a value, the detail screens' basic cell. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="m-0 break-words text-sm text-heading">{children}</dd>
    </div>
  )
}

/** Riyals typed by a person to integer halalas, by string arithmetic so no
 *  float touches the amount. `null` when the text is not an amount with at
 *  most two decimals. */
export function sarToHalalas(text: string): number | null {
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(text.trim())
  if (!match) return null
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}

/** A dialog that asks for one piece of text and sends it. The caller decides
 *  what sending means; the dialog closes only when that succeeded. */
export function NoteDialog({
  open,
  onClose,
  title,
  label,
  hint,
  submitLabel,
  required = true,
  onSubmit,
}: {
  open: boolean
  onClose: () => void
  /** English source strings, translated here. */
  title: string
  label: string
  hint?: string
  submitLabel: string
  required?: boolean
  onSubmit: (note: string) => Promise<boolean>
}) {
  const { t } = usePreferences()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function send() {
    if (required && !note.trim()) {
      setError(t('This is required.'))
      return
    }
    setError(null)
    setBusy(true)
    const ok = await onSubmit(note.trim())
    setBusy(false)
    if (ok) {
      setNote('')
      onClose()
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      variant="actions"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" loading={busy} onClick={() => void send()}>
            {t(submitLabel)}
          </Button>
        </>
      }
    >
      <PartnerField label={t(label)} hint={hint ? t(hint) : undefined} error={error}>
        {({ invalid, ...props }) => (
          <Textarea {...props} invalid={invalid} rows={4} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        )}
      </PartnerField>
    </Modal>
  )
}

/** One photograph, fetched through the authenticated route it is served from. */
export function ProtectedImage({ path, alt, className }: { path: string; alt: string; className?: string }) {
  const { t } = usePreferences()
  const { src, error } = useAuthenticatedMediaUrl(path)
  if (error) {
    return (
      <span className={cn('flex items-center justify-center bg-chip text-xs text-muted', className)}>
        {t('Photo not available')}
      </span>
    )
  }
  if (!src) return <span className={cn('block animate-pulse bg-chip motion-reduce:animate-none', className)} aria-hidden="true" />
  return <img src={src} alt={alt} className={cn('object-cover', className)} />
}
