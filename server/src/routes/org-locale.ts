/** `GET` / `PATCH /organization/locale` — the organization's own locale
 *  defaults (BLK-013, Globalization Layer).
 *
 *  `Globalization-Layer` showed an honest gap naming a `globalizationLayer`
 *  collection that did not exist. Before adding anything, `organizations` was
 *  checked for locale columns: it carried none (name, CR, VAT number, plan,
 *  status). `drizzle/0033` adds four — default language, time zone, calendar
 *  display, digit style — to the tenant row itself, because they are
 *  properties of the organization, not rows of a collection.
 *
 *  **Currency is reported, not stored.** Every money column is `bigint`
 *  halalas; VAT, the ZATCA QR payload and every report assume SAR. A currency
 *  field a tenant could edit would be a setting the ledger ignores, so the
 *  response names `SAR` with `currencyConfigurable: false`, and the update
 *  schema is `.strict()` so a body that tries to send one is refused.
 *
 *  **What reads these today, stated plainly.** The franchise royalty summary
 *  dates invoices in `timezone`. Each signed-in user's screen language remains
 *  their own preference (the language toggle), and this build's formatters do
 *  not yet default from the org's calendar or digit settings; the screen says
 *  which of the four settings has a consumer rather than implying all do.
 *
 *  Read gated on `settings:v`, update on `settings:e`, the module the settings
 *  screens already carry (owner/superadmin `vcedax`, manager `ve`). The row is
 *  read and written inside the caller's `withTenant` transaction, scoped to
 *  `principal.orgId` — `organizations`' own `p_self` policy is the boundary.
 */
import { and, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { orgLocaleUpdate, type OrgLocaleSettings } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { organizations } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

const columns = {
  defaultLanguage: organizations.defaultLanguage,
  timezone: organizations.timezone,
  calendar: organizations.calendar,
  numberFormat: organizations.numberFormat,
}

type LocaleRow = { defaultLanguage: string; timezone: string; calendar: string; numberFormat: string }

function present(row: LocaleRow): OrgLocaleSettings {
  return {
    defaultLanguage: row.defaultLanguage as OrgLocaleSettings['defaultLanguage'],
    timezone: row.timezone,
    calendar: row.calendar as OrgLocaleSettings['calendar'],
    numberFormat: row.numberFormat as OrgLocaleSettings['numberFormat'],
    currency: 'SAR',
    currencyConfigurable: false,
  }
}

async function load(tx: Tx, orgId: string): Promise<LocaleRow> {
  const [row] = await tx
    .select(columns)
    .from(organizations)
    .where(and(eq(organizations.id, orgId), isNull(organizations.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Organization')
  return row
}

export function registerOrgLocaleRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/organization/locale', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'v')
    return withTenant(deps.db, principal, async (tx) => present(await load(tx, principal.orgId)))
  })

  app.patch('/organization/locale', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'e')
    const parsed = orgLocaleUpdate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid locale settings.', issue?.path.join('.'))
    }
    const patch = parsed.data
    if (Object.keys(patch).length === 0) throw badRequest('Nothing to change.')

    return withTenant(deps.db, principal, async (tx) => {
      const before = await load(tx, principal.orgId)
      const [after] = await tx
        .update(organizations)
        .set(patch)
        .where(and(eq(organizations.id, principal.orgId), isNull(organizations.deletedAt)))
        .returning(columns)
      if (!after) throw notFound('Organization')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'organization_locale',
        entityId: principal.orgId,
        before,
        after,
        ...metaOf(request),
      })
      return present(after)
    })
  })
}
