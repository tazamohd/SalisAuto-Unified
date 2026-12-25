import { useCallback, useEffect, useRef, useState } from 'react'
import { isDrawnSignature, type ArrivalSignature } from '@contract'

interface SignedPhoto {
  _id?: string
  annotations?: unknown
}

/** The customer's signature while check-in is being filled in.
 *
 *  Held in memory only: it is not written to the draft this device keeps,
 *  because a signature left in a shared counter tablet's storage is the
 *  customer's, and because it belongs to the condition it was given for.
 *  Whoever changes that condition calls `withdraw`, which clears the pad and
 *  leaves `withdrawn` set so the screen can say why. */
export function useArrivalSignature(photos: readonly SignedPhoto[] | undefined) {
  const [path, setPath] = useState('')
  const [name, setName] = useState<string | null>(null)
  const [withdrawn, setWithdrawn] = useState(false)
  /* The pad keeps its own ink; a new key is how it is emptied from here. */
  const [padKey, setPadKey] = useState(0)

  const current = useRef(path)
  const capture = useCallback((next: string) => {
    current.current = next
    setPath(next)
    if (next) setWithdrawn(false)
  }, [])
  const withdraw = useCallback(() => {
    if (!current.current) return
    current.current = ''
    setPath('')
    setWithdrawn(true)
    setPadKey((key) => key + 1)
  }, [])

  /* A photo taken after signing, or damage marked on one, shows something the
   * customer did not see. Compared by content: a mark leaves the count as it
   * was. */
  const shown = (photos ?? [])
    .map((photo) => `${photo._id}:${JSON.stringify(photo.annotations ?? [])}`)
    .sort()
    .join('|')
  const seen = useRef(shown)
  useEffect(() => {
    if (seen.current !== shown) withdraw()
    seen.current = shown
  }, [shown, withdraw])

  /** What to send, or what is wrong with it, given the card's customer as the
   *  name nobody has changed. Neither when nobody signed. */
  function read(customerName: string): { signature: ArrivalSignature | null; error: 'path' | 'name' | null } {
    if (!path) return { signature: null, error: null }
    if (!isDrawnSignature(path)) return { signature: null, error: 'path' }
    const signedByName = (name ?? customerName).trim()
    return signedByName ? { signature: { svgPath: path, signedByName }, error: null } : { signature: null, error: 'name' }
  }

  return { path, name, setName, withdrawn, padKey, capture, withdraw, read }
}
export type ArrivalSignatureState = ReturnType<typeof useArrivalSignature>
