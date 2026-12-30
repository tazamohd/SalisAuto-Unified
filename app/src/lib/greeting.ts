/** The greeting before a name, by the hour on the reader's own clock: morning
 *  until noon, afternoon until five, evening after. The value is a dictionary
 *  key, comma included, because Arabic writes its own comma. */
export function greetingBeforeName(now: Date): 'Good morning,' | 'Good afternoon,' | 'Good evening,' {
  const hour = now.getHours()
  if (hour < 12) return 'Good morning,'
  if (hour < 17) return 'Good afternoon,'
  return 'Good evening,'
}
