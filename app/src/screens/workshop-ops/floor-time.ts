/** A wait in whole minutes, as the floor reads it: `45 min`, `3 hr 20 min`,
 *  `1 day 4 hr`. The minutes are the server's, counted at read time; this only
 *  says them. Seconds are not shown — nothing on a workshop floor turns on
 *  them. */
export function ageLabel(minutes: number, t: (key: string) => string): string {
  if (minutes < 60) return `${minutes} ${t('min')}`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    const rest = minutes % 60
    return rest === 0 ? `${hours} ${t('hr')}` : `${hours} ${t('hr')} ${rest} ${t('min')}`
  }
  const days = Math.floor(hours / 24)
  const dayWord = days === 1 ? t('day') : t('days')
  const restHours = hours % 24
  return restHours === 0 ? `${days} ${dayWord}` : `${days} ${dayWord} ${restHours} ${t('hr')}`
}
