import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { orgSettingsApi, type BusinessHoursDay, type EffectiveOrgSettings } from '@/data/repository'
import {
  DEFAULT_WORKSHOP_TIME_ZONE,
  storedDay,
  workshopDayOf,
  workshopTimeZone,
  workshopToday,
} from '@contract/rules/calendar'

/** The workshop's time zone, in one place.
 *
 *  A workshop day is a calendar day in the organization's own time zone, not
 *  in the reader's browser: the app can be opened anywhere, while the
 *  workshop's day decides when a purchase order is late or an invoice falls
 *  due. The organization records its zone in `org_settings` (the row
 *  Advanced Settings edits, read through `GET /org-settings/effective`).
 *
 *  Asia/Riyadh is only the default — the zone the server dates by when the
 *  organization has not configured one (`server/src/db/org-timezone.ts`).
 *  Where the app knows the organization's zone, that zone is used; a fixture
 *  build, an unanswered read or a value `Intl` cannot use falls back to the
 *  default. */

/** The reading of a day lives in the contract, not here.
 *
 *  `packages/contract/src/rules/calendar.ts` holds it, because the contract
 *  is the one place both halves can reach: the rules that ask whether
 *  something is late need the same reading of a day as the screens that show
 *  it, and a second copy of it is a second answer to the same question. This
 *  module re-exports it and adds what is the app's alone — the reads that
 *  need React. */
export {
  DEFAULT_WORKSHOP_TIME_ZONE,
  storedDay,
  workshopDayOf,
  workshopTimeZone,
  workshopToday,
}

/** The key the effective organization settings are cached under
 *  (`ORG_SETTINGS_EFFECTIVE_KEY` in `screens/admin/org-settings-shared.tsx`). */
const ORG_SETTINGS_EFFECTIVE_KEY = ['org-settings', 'effective'] as const

/** The organization's time zone where the app knows it.
 *
 *  Reads the effective organization settings under the same query key the
 *  Globalization Layer and the settings screens use, so they share one cache
 *  entry and one read. While that read has not answered, has failed, or the
 *  organization has not set a zone, it answers Asia/Riyadh. */
export function useWorkshopTimeZone(): string {
  return workshopTimeZone(useEffectiveOrgSettings().data?.settings.timezone)
}

function useEffectiveOrgSettings() {
  return useQuery<EffectiveOrgSettings>({
    queryKey: ORG_SETTINGS_EFFECTIVE_KEY,
    queryFn: () => orgSettingsApi!.effective(),
    enabled: orgSettingsApi !== null,
  })
}

/** The workshop's opening hours, from the same read as its time zone.
 *
 *  `hours` is null both when none are recorded and while they are not known;
 *  `isLoading` and `isError` tell those apart, so a screen can say it could
 *  not read the hours rather than act as if the workshop had set none. */
export function useWorkshopHours(): { hours: BusinessHoursDay[] | null; isLoading: boolean; isError: boolean } {
  const settings = useEffectiveOrgSettings()
  return {
    hours: settings.data?.settings.businessHours ?? null,
    isLoading: settings.isLoading,
    isError: settings.isError,
  }
}

/** Minutes past midnight now, on the workshop's clock. */
export function workshopMinute(timeZone?: string | null, now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: workshopTimeZone(timeZone),
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const part = (type: string) => Number(parts.find((entry) => entry.type === type)?.value ?? 0)
  return part('hour') * 60 + part('minute')
}

/** The date a money form that keeps its own state opens with: today in the
 *  workshop's calendar, not UTC's day, which is yesterday until 03:00 in
 *  Riyadh. A `useZodForm` form uses `useWorkshopDayDefault` instead.
 *
 *  Counted from the moment the form opened, so it moves only when the zone is
 *  read after that, never at midnight: a retry must send the same date. Pass
 *  `open` when the form stays mounted while closed. */
export function useOpeningDay(open = true): string {
  const [openedAt, setOpenedAt] = useState(() => new Date())
  useEffect(() => {
    if (open) setOpenedAt(new Date())
  }, [open])
  return workshopToday(useWorkshopTimeZone(), openedAt)
}
