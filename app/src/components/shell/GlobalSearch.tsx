import { lazy, Suspense, useEffect, useState } from 'react'

/** The palette itself — its entity definitions, matching and result UI — is
 *  ~10 kB that renders nothing until someone presses Cmd+K, yet every shell
 *  mounts it, which put it in the entry chunk and every first paint (it is what
 *  tipped the entry past its 300 kB budget). Only the open state and the
 *  shortcut need to exist up front, so they stay here and the palette module is
 *  fetched on the first open. Once loaded it stays mounted, as it always was,
 *  so its open and close effects run exactly as they did before the split. */
const LazyPalette = lazy(async () => ({
  default: (await import('./GlobalSearchPalette')).GlobalSearchPalette,
}))

export function GlobalSearchPalette({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [requested, setRequested] = useState(open)
  if (open && !requested) setRequested(true)
  if (!requested) return null
  return (
    <Suspense fallback={null}>
      <LazyPalette open={open} onClose={onClose} />
    </Suspense>
  )
}

/** Hook: manages the search palette open/close state and the Cmd+K / Ctrl+K
 *  global shortcut. Returns `{ open, setOpen }`. */
export function useGlobalSearch() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  return { open, setOpen }
}
