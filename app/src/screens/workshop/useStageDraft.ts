import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { clearStored, readStored, writeStored } from '@/lib/storage'

/** Keeps a stage form's half-typed state per job card.
 *
 *  A check-in interrupted by a phone call used to start over; the odometer,
 *  the fuel level and three lines of reported issues were gone with the tab.
 *  The draft lives in local storage under the job card's id — so two cards
 *  open in two tabs never share a draft — and is written a beat after the last
 *  keystroke rather than on every one. `saved` is what the "Draft saved"
 *  caption reads; `clear` is called once the server has the real record.
 *
 *  `initial` must be a stable reference (a module constant): it is both the
 *  untouched state and the "nothing to save" comparison. */
const DRAFT_PREFIX = 'salis-draft:'

export function draftKeyFor(screen: string, jobId: string): string {
  return `${DRAFT_PREFIX}${screen}:${jobId}`
}

export function useStageDraft<T extends object>(screen: string, jobId: string | undefined, initial: T) {
  const key = jobId ? draftKeyFor(screen, jobId) : null
  const [draft, setDraft] = useState<T>(initial)
  /* Whose draft `draft` is. Set in the same update as the draft it loads, so
   * the pair below always names the card the values were typed against. */
  const [draftFor, setDraftFor] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const loadedFor = useRef<string | null>(null)

  // Load once per job card. A new id (the user followed a link to another
  // card) resets to that card's own draft, or to the blank form.
  useEffect(() => {
    if (!key || loadedFor.current === key) return
    loadedFor.current = key
    setDraftFor(key)
    const raw = readStored(key)
    if (!raw) {
      setDraft(initial)
      setSaved(false)
      return
    }
    try {
      setDraft({ ...initial, ...(JSON.parse(raw) as Partial<T>) })
      setSaved(true)
    } catch {
      setDraft(initial)
      setSaved(false)
    }
  }, [key, initial])

  /* The draft is debounced together with the card it belongs to. Debouncing
   * the values alone let a switch from card A to card B save A's last
   * keystrokes under B's key: the timer fired after the key had changed but
   * before A's values had left the debounce. */
  const owned = useMemo(() => ({ key: draftFor, draft }), [draftFor, draft])
  const settled = useDebouncedValue(owned, 400)
  useEffect(() => {
    if (!key || settled.key !== key || loadedFor.current !== key) return
    if (settled.draft === initial) return
    setSaved(writeStored(key, JSON.stringify(settled.draft)))
  }, [settled, key, initial])

  /** Writes the draft now rather than a beat after the last keystroke, and
   *  says whether this device kept it. With `change`, applies it first: what a
   *  finished request altered must be on disk before the page can be left. */
  const latest = useRef(draft)
  latest.current = draft
  const save = useCallback((change?: (current: T) => T): boolean => {
    if (!key || draftFor !== key) return false
    if (change) {
      latest.current = change(latest.current)
      setDraft(latest.current)
    }
    const kept = writeStored(key, JSON.stringify(latest.current))
    setSaved(kept)
    return kept
  }, [key, draftFor])

  const clear = useCallback(() => {
    if (key) clearStored(key)
    setDraft(initial)
    setSaved(false)
  }, [key, initial])

  return { draft, setDraft, saved, save, clear }
}
