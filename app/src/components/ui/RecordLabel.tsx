/** The human name of a record another record points at by id.
 *
 *  A `jobCardId` or `branchId` on a row is the database key: 26 characters
 *  nobody can read, say over the phone or match against paper. Each label reads
 *  that one record by id (`useEntity`, so rows naming the same record share a
 *  request and a record past any list page still resolves).
 *
 *  A value that is not a raw key (demo rows carry the code itself) is shown as
 *  it is. «Not available» is said only when the server answers that the record
 *  is missing or not this role's to read; a request still running or one that
 *  failed says so instead. */
import { MonoId } from '@/components/ui/MonoId'
import type { CollectionKey } from '@/data/repository'
import { useEntity } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

const RAW_KEY = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/

/** `label` is the resolved field, `note` what to say while there is none. */
function useRecordField(key: CollectionKey, id: string, field: string): { label?: string; note?: string } {
  const { t } = usePreferences()
  const raw = RAW_KEY.test(id)
  const record = useEntity(key, raw ? id : undefined)
  if (!raw) return { label: id }
  const value = (record.data as Record<string, unknown> | undefined)?.[field]
  if (typeof value === 'string' && value) return { label: value }
  if (record.isPending) return { note: '…' }
  const unreadable = !record.error || record.error.code === 'not_found' || record.error.code === 'forbidden'
  return { note: unreadable ? t('Not available') : t('Could not load') }
}

/** Job card key → its code (`JC-1042`). */
export function JobCardCode({ id }: { id: string }) {
  const { label, note } = useRecordField('jobs', id, 'id')
  /* Only a code is pinned left-to-right; a sentence follows the page. */
  return label ? <MonoId id={label} /> : <span className="text-sm text-muted">{note}</span>
}

/** The «Deliver To» fact of a purchase order: its branch, or that it names none. */
export function DeliveryBranch({ id }: { id?: string | null }) {
  const { t } = usePreferences()
  return (
    <>
      <p className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">{t('Deliver To')}</p>
      <p className="text-[13px] text-body">{id ? <BranchName id={id} /> : t('The order is not assigned to a branch.')}</p>
    </>
  )
}

/** Branch key → the branch's name in the reading language. */
export function BranchName({ id }: { id: string }) {
  const { rtl } = usePreferences()
  const arabic = useRecordField('branches', id, rtl ? 'nameAr' : 'name')
  const english = useRecordField('branches', id, 'name')
  const { label, note } = rtl && arabic.label && arabic.label !== id ? arabic : english
  return <>{label ?? note}</>
}
