import { useEffect, useRef } from 'react'
import type { ZodForm } from '@/components/ui/Form'

/** Keeps a date field's default on the workshop's day when the workshop's zone
 *  arrives after the form has opened.
 *
 *  `useWorkshopTimeZone` answers Asia/Riyadh until the organization's settings
 *  have been read, and a form takes its initial values once, when it opens. A
 *  form opened before that read answers would keep the Riyadh day for a
 *  workshop that keeps another. So when the zone changes, a day nobody has
 *  touched moves to the new default; one the person chose stays theirs.
 *
 *  Nor does a day move once the form was sent. The reply may have been
 *  lost after the server recorded it, and the retry's idempotency key stands
 *  for what was sent: another date would get another key and record the money
 *  a second time. A submit the form itself refused sent nothing, so the day
 *  still moves.
 *
 *  `dayIn` gives the field's default day in a zone. */
export function useWorkshopDayDefault<TValues extends Record<string, unknown>>(
  form: ZodForm<TValues>,
  name: keyof TValues & string,
  timeZone: string,
  dayIn: (timeZone: string) => string,
): void {
  const openedIn = useRef(timeZone)
  useEffect(() => {
    if (openedIn.current === timeZone) return
    const before = dayIn(openedIn.current)
    const day = dayIn(timeZone)
    openedIn.current = timeZone
    if (form.sent || day === before || form.values[name] !== before || form.touched[name]) return
    /* On an untouched form the new day is the new starting point, so closing
     * it asks nothing about unsaved changes. After a refused submit a reset
     * would also clear the messages the person is working through. */
    if (form.dirty || form.submitted) form.setValue(name, day as TValues[typeof name])
    else form.reset({ ...form.values, [name]: day })
    // Runs on a change of zone only: the day and the values are read as they stand then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeZone])
}
