import { useEffect, useRef, useState } from 'react'

/** How long a kiosk step may sit untouched before the countdown starts. */
export const KIOSK_IDLE_MS = 60_000
/** How long the countdown runs before the terminal clears itself. */
export const KIOSK_COUNTDOWN_SECONDS = 15

/** Input that proves someone is still at the terminal. `input` covers on-screen
 *  keyboards that type without a key event the page can see. */
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'input'] as const

/** Clears a public terminal nobody is using.
 *
 *  While `active`, a minute with no pointer, key or touch input starts a
 *  countdown; any input cancels it and restarts the minute. When the countdown
 *  reaches zero `onReset` runs — the kiosk uses it to wipe the identified
 *  customer's name and vehicles, which otherwise stay on screen for whoever
 *  walks up next.
 *
 *  Returns the seconds left on the countdown, or `null` when none is running. */
export function useKioskIdleReset(active: boolean, onReset: () => void): number | null {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  /* The latest reset handler, so a re-render does not restart the minute. */
  const onResetRef = useRef(onReset)
  useEffect(() => {
    onResetRef.current = onReset
  }, [onReset])

  useEffect(() => {
    if (!active) {
      setSecondsLeft(null)
      return undefined
    }

    let idleTimer: ReturnType<typeof setTimeout> | undefined
    let tick: ReturnType<typeof setInterval> | undefined

    const stopCountdown = () => {
      if (tick !== undefined) clearInterval(tick)
      tick = undefined
    }

    const startCountdown = () => {
      let remaining = KIOSK_COUNTDOWN_SECONDS
      setSecondsLeft(remaining)
      tick = setInterval(() => {
        remaining -= 1
        if (remaining > 0) {
          setSecondsLeft(remaining)
          return
        }
        stopCountdown()
        setSecondsLeft(null)
        onResetRef.current()
      }, 1000)
    }

    const restart = () => {
      if (idleTimer !== undefined) clearTimeout(idleTimer)
      stopCountdown()
      setSecondsLeft(null)
      idleTimer = setTimeout(startCountdown, KIOSK_IDLE_MS)
    }

    restart()
    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, restart, { passive: true })
    return () => {
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, restart)
      if (idleTimer !== undefined) clearTimeout(idleTimer)
      stopCountdown()
    }
  }, [active])

  return secondsLeft
}
