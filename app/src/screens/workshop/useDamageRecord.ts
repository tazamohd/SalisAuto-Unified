import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { RepositoryError, repository } from '@/data/repository'
import { queryKeys } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { opsApi } from '../workshop-ops/ops-api'
import { transitionFailureMessage } from './api'
import type { DamageDraft } from './CheckInDamage'

const markKey = (mark: DamageDraft) => JSON.stringify([mark.zone, mark.kind, mark.note ?? ''])
const sameMarks = (a: readonly DamageDraft[], b: readonly DamageDraft[]) =>
  a.length === b.length && a.every((mark, index) => markKey(mark) === markKey(b[index]!))
/** `marks` less one copy of each in `stored`. */
function withoutMarks(marks: readonly DamageDraft[], stored: readonly DamageDraft[]): readonly DamageDraft[] {
  const left = stored.map(markKey)
  return marks.filter((mark) => {
    const at = left.indexOf(markKey(mark))
    if (at < 0) return true
    left.splice(at, 1)
    return false
  })
}
/** The server answered and said no, so nothing was stored. Anything else (no
 *  answer, or a gateway's) leaves open whether it was. */
const isAnsweredNo = (cause: unknown) =>
  cause instanceof RepositoryError && cause.status !== undefined && cause.status >= 400 && cause.status < 500

/** The part of the check-in draft this hook reads and writes. */
interface DamageDraftState {
  damage: readonly DamageDraft[]
  damageSent: readonly DamageDraft[] | null
}

/** Stores the check-in's damage marks on the card. */
export function useDamageRecord<T extends DamageDraftState>(
  jobId: string | undefined,
  draft: T,
  save: (change: (current: T) => T) => boolean,
) {
  const { t } = usePreferences()
  const client = useQueryClient()
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  /** Records the marked damage against the card, as one check-in walkaround.
   *  Before the move, so a car is never past the counter with its damage lost;
   *  once stored the marks leave the draft, on disk and at once, so a refused
   *  move, a reload or a second press does not record them twice. When an
   *  answer never came the server may have stored them all the same, so the
   *  next press looks on the card first. The odometer and the fuel are not sent
   *  with it: they travel on the intake, and two readings would be two facts. */
  async function record(): Promise<boolean> {
    setFailure(null)
    if (draft.damage.length === 0) return true
    if (!opsApi || !jobId) return false
    setSaving(true)
    let unsent = draft.damage
    try {
      if (draft.damageSent) {
        const sent = draft.damageSent
        const { rows } = await repository.vehicleWalkarounds.list({ filter: { jobCardId: jobId, kind: 'checkin' } })
        if (rows.some((row) => sameMarks(row.damage, sent))) unsent = withoutMarks(draft.damage, sent)
        save((current) => ({ ...current, damage: unsent, damageSent: null }))
      }
      if (unsent.length > 0) {
        const sending = unsent
        save((current) => ({ ...current, damageSent: sending }))
        try {
          await opsApi.recordWalkaround({ jobCardId: jobId, kind: 'checkin', damage: [...sending] })
        } catch (cause) {
          if (isAnsweredNo(cause)) save((current) => ({ ...current, damageSent: null }))
          throw cause
        }
        save((current) => ({ ...current, damage: withoutMarks(current.damage, sending), damageSent: null }))
      }
      await client.invalidateQueries({ queryKey: queryKeys.all('vehicleWalkarounds') })
      return true
    } catch (cause) {
      setFailure(transitionFailureMessage(cause, t('The damage marks could not be saved.')))
      return false
    } finally {
      setSaving(false)
    }
  }

  return { record, saving, failure }
}
