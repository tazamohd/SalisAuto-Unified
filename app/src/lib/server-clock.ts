import { useEffect, useState } from 'react'

/** Minutes as `H:MM` — digits only, so it reads the same in both languages
 *  and needs no translated unit. */
export function formatHm(minutes: number | null | undefined): string {
  if (minutes == null) return '—'
  const whole = Math.max(0, Math.round(minutes))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** The server's clock, ticking locally for display only. The offset between
 *  `serverNow` and this device's clock is taken once per read, so a device
 *  clock that is wrong by an hour still shows the right elapsed time. */
export function useServerClock(serverNow: string | undefined, everyMs = 30_000): number {
  const [tick, setTick] = useState(() => Date.now())
  const [offset, setOffset] = useState(0)
  useEffect(() => {
    if (serverNow) setOffset(Date.parse(serverNow) - Date.now())
  }, [serverNow])
  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), everyMs)
    return () => window.clearInterval(id)
  }, [everyMs])
  return tick + offset
}
