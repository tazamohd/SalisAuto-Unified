import { PARTNER_FIELD_ACCESS, fieldHidden } from '@contract'
import type { Action } from '@/data/types'
import { useSession } from '@/providers/SessionProvider'

type FieldGroup = keyof typeof PARTNER_FIELD_ACCESS

/** Which of a partner's guarded field groups this session is given and which
 *  it may set, by the contract's own table. The server withholds and refuses
 *  by the same table; a body that only names a field it may not set is
 *  refused, so a form must leave such a field out. */
export function usePartnerFieldAccess() {
  const { can, role } = useSession()
  const holdsAny = (grants: readonly string[] | null) =>
    grants === null ||
    grants.some((grant) => {
      const [module, action] = grant.split(':') as [string, Action]
      return can(module, action)
    })
  const sees = (group: FieldGroup) => holdsAny(PARTNER_FIELD_ACCESS[group].read)
  const sets = (group: FieldGroup) => {
    const access = PARTNER_FIELD_ACCESS[group]
    if ('unlessHidden' in access && fieldHidden(access.unlessHidden, role)) return false
    return sees(group) && holdsAny(access.write)
  }
  return {
    sees,
    sets,
    /** Sets a supplier's bank details without editing the rest of it. */
    setsBankAlone: sets('bank') && holdsAny(PARTNER_FIELD_ACCESS.bank.alone),
    /** Whether a body may name this field: true for one no group guards. */
    setsField: (field: string) =>
      (Object.keys(PARTNER_FIELD_ACCESS) as FieldGroup[]).every(
        (group) => !(PARTNER_FIELD_ACCESS[group].fields as readonly string[]).includes(field) || sets(group),
      ),
    /** Whether the accounting card has anything of its own to show. */
    seesCard: sees('accounting') || sees('registration'),
  }
}
