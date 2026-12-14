import { useEffect, useState } from 'react'

/** `value`, once it has stopped changing for `delayMs`.
 *
 *  For a search box that asks the server: typing "Ahmed" should send one
 *  request for "Ahmed", not five for "A", "Ah", "Ahm"… The first render
 *  returns `value` itself, so a screen that opens with a term already set does
 *  not wait a beat before asking for it. The same trailing value serves a
 *  search box that filters on the settled term, or a draft that saves once
 *  the user stops typing. */
export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return settled
}
