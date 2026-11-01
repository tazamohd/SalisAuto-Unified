/** The Odoo adapter for the Integration Center (catalog key `odoo`).
 *
 *  The first tenant-scoped adapter, and the first whose health check is a
 *  real request — allowed because the server it pings is the **workshop's
 *  own** Odoo, at the URL the workshop typed in, using Odoo's documented
 *  ping (`common.version`) and login (`common.authenticate`). Nothing is
 *  billed and no third party is asked anything; the open questions the
 *  Center's port records about pinging strangers do not arise here.
 *
 *  What the sync does, and deliberately does not do:
 *
 *   - It pushes **issued** invoices (a draft is not a document yet) into the
 *     tenant's Odoo as **draft** customer invoices, oldest first, a bounded
 *     batch per run. The accountant posts them in Odoo after review.
 *   - It is **idempotent against Odoo itself**: before creating anything it
 *     asks Odoo which of the batch's refs already exist, so a re-run — or a
 *     draft the accountant deleted on purpose — never double-books silently.
 *     Odoo is the source of truth for what Odoo holds; a local "exported"
 *     flag would drift from it.
 *   - It **never touches the ZATCA document** (register row G-06): it reads
 *     invoice headers and lines, writes nothing back, and sets no tax on the
 *     lines — the tenant's own Odoo chart of accounts decides VAT, and the
 *     narration carries SALIS's totals for reconciliation.
 *   - Credential values live and die inside one call. They are opened through
 *     the context, handed to the client, and never written to a log, an
 *     error, an event detail or a stored body.
 */
import { and, asc, eq, inArray, isNull } from 'drizzle-orm'
import { ODOO_CREDENTIAL_KEYS } from '@salis/contract'
import { customers, invoiceLines, invoices } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import type { FetchLike } from '../http'
import type {
  IntegrationAdapter,
  IntegrationHealthContext,
  IntegrationHealthResult,
  IntegrationSyncContext,
  IntegrationSyncResult,
} from '../center/port'
import { OdooAuthenticationFailed, OdooClient, OdooRpcFailure, type OdooCredentials } from './client'
import {
  invoicePayload,
  odooInvoiceRef,
  odooPartnerRef,
  partnerPayload,
  type ExportableInvoice,
  type ExportableInvoiceLine,
} from './mapping'

/** One run exports at most this many invoices. A bounded batch keeps the run
 *  inside one request's patience; the next run takes the next batch, oldest
 *  first, so a backlog drains across runs rather than timing out one. */
export const ODOO_SYNC_BATCH = 25

/** The statuses that mean "this document was issued and belongs in the
 *  ledger". A draft is not a document, a rejected one never existed for the
 *  authority, and a cancelled one is withdrawn. */
const EXPORTABLE_STATUSES = ['unpaid', 'partial', 'paid', 'overdue', 'credited'] as const

export interface OdooAdapterDeps {
  tx: Tx
  /** Injectable for the tests' in-file fake server; defaults to global fetch. */
  fetchImpl?: FetchLike
}

/** The opened set, shaped — or the field names still missing. */
function credentialsOf(values: Record<string, string> | null): { credentials: OdooCredentials | null; missing: string[] } {
  const missing = ODOO_CREDENTIAL_KEYS.filter((key) => !values?.[key]?.trim())
  if (!values || missing.length > 0) return { credentials: null, missing: [...missing] }
  return {
    credentials: {
      baseUrl: values.base_url as string,
      database: values.database as string,
      username: values.username as string,
      apiKey: values.api_key as string,
    },
    missing: [],
  }
}

/** A failure as the operator reads it. The English carries the client's own
 *  sentence (which never contains a credential); the Arabic names the same
 *  failure without echoing Odoo's English fault text. */
function failureDetail(cause: unknown): { en: string; ar: string } {
  if (cause instanceof OdooAuthenticationFailed) {
    return {
      en: 'Odoo refused the login: the database, username or API key is wrong. Nothing was sent.',
      ar: 'رفض أودو تسجيل الدخول: قاعدة البيانات أو اسم المستخدم أو مفتاح الواجهة غير صحيح. لم يُرسل أي شيء.',
    }
  }
  if (cause instanceof OdooRpcFailure) {
    return {
      en: `${cause.message} Nothing was booked.`,
      ar: `رفض خادم أودو الطلب (${cause.call}). لم يُسجَّل أي قيد.`,
    }
  }
  return {
    en: 'The Odoo server could not be reached. Check the base URL and that the server is up. Nothing was sent.',
    ar: 'تعذّر الوصول إلى خادم أودو. تحقّق من عنوان الخادم ومن أنه يعمل. لم يُرسل أي شيء.',
  }
}

export function odooAdapter(deps: OdooAdapterDeps): IntegrationAdapter {
  const clientFor = (credentials: OdooCredentials) => new OdooClient(credentials, { fetchImpl: deps.fetchImpl })

  return {
    key: 'odoo',
    supportsSync: true,

    async health(context: IntegrationHealthContext): Promise<IntegrationHealthResult> {
      const { credentials, missing } = credentialsOf(await context.openCredentials())
      if (!credentials) {
        return {
          ok: false,
          mode: null,
          missingCredentialKeys: missing,
          detail: {
            en: `Odoo is missing ${missing.join(', ')}. Save the server URL, database, username and API key first.`,
            ar: `تنقص إعدادات أودو الحقول التالية: ${missing.join(', ')}. احفظ عنوان الخادم وقاعدة البيانات واسم المستخدم ومفتاح الواجهة أولًا.`,
          },
        }
      }
      try {
        const client = clientFor(credentials)
        const { serverVersion } = await client.version()
        const uid = await client.authenticate()
        return {
          ok: true,
          /* `live` because the check really connected and really logged in to
           * the server the workshop configured. There is no Odoo "test key"
           * convention to read a sandbox from; a staging server is still a
           * live connection to the server named in the credentials. */
          mode: 'live',
          missingCredentialKeys: [],
          detail: {
            en: `Connected: Odoo ${serverVersion}, database "${credentials.database}", user #${uid}.`,
            ar: `تم الاتصال: أودو ${serverVersion}، قاعدة البيانات "${credentials.database}"، المستخدم رقم ${uid}.`,
          },
        }
      } catch (cause) {
        return { ok: false, mode: null, missingCredentialKeys: [], detail: failureDetail(cause) }
      }
    },

    async sync(context: IntegrationSyncContext): Promise<IntegrationSyncResult> {
      const { credentials, missing } = credentialsOf(await context.openCredentials())
      if (!credentials) {
        return {
          ok: false,
          detail: {
            en: `Odoo is missing ${missing.join(', ')}, so nothing was exported.`,
            ar: `تنقص إعدادات أودو الحقول التالية: ${missing.join(', ')}، لذلك لم يُصدَّر أي شيء.`,
          },
        }
      }

      /* Oldest issued first. Explicitly scoped to the asking organization —
       * RLS narrows staff scopes, but a platform-scoped principal is not
       * narrowed, and an export must never book one workshop's invoices
       * against another's ERP. */
      const batch = (await deps.tx
        .select({
          id: invoices.id,
          code: invoices.code,
          customerId: invoices.customerId,
          customerName: invoices.customerName,
          issuedAt: invoices.issuedAt,
          subtotalHalalas: invoices.subtotalHalalas,
          taxHalalas: invoices.taxHalalas,
          discountHalalas: invoices.discountHalalas,
          totalHalalas: invoices.totalHalalas,
        })
        .from(invoices)
        .where(
          and(
            eq(invoices.orgId, context.orgId),
            inArray(invoices.status, [...EXPORTABLE_STATUSES]),
            isNull(invoices.deletedAt),
          ),
        )
        .orderBy(asc(invoices.issuedAt), asc(invoices.id))
        .limit(ODOO_SYNC_BATCH)) as Array<Omit<ExportableInvoice, 'issuedAt'> & { issuedAt: Date | null }>

      const issued = batch.filter((row) => row.issuedAt !== null)
      if (issued.length === 0) {
        return {
          ok: true,
          detail: {
            en: 'Nothing to export: no issued invoices.',
            ar: 'لا يوجد ما يُصدَّر: لا توجد فواتير صادرة.',
          },
        }
      }

      try {
        const client = clientFor(credentials)
        const uid = await client.authenticate()

        /* Ask Odoo which of this batch it already holds. */
        const refs = issued.map((row) => odooInvoiceRef(row.code))
        const existing = (await client.executeKw(uid, 'account.move', 'search_read', [[['ref', 'in', refs]]], {
          fields: ['ref'],
        })) as Array<{ ref?: unknown }>
        const held = new Set(existing.map((row) => String(row.ref ?? '')))

        /* One partner id per SALIS customer, resolved once per run. */
        const partnerIds = new Map<string, number>()
        const partnerIdFor = async (row: { customerId: string | null; customerName: string }): Promise<number> => {
          const cacheKey = row.customerId ?? `name:${row.customerName}`
          const cached = partnerIds.get(cacheKey)
          if (cached) return cached
          const domain = row.customerId
            ? [['ref', '=', odooPartnerRef(row.customerId)]]
            : [['name', '=', row.customerName]]
          const found = (await client.executeKw(uid, 'res.partner', 'search', [domain], { limit: 1 })) as number[]
          let partnerId = found[0]
          if (!partnerId) {
            const contact = row.customerId
              ? (
                  await deps.tx
                    .select({ phone: customers.phone, email: customers.email })
                    .from(customers)
                    .where(and(eq(customers.orgId, context.orgId), eq(customers.id, row.customerId)))
                    .limit(1)
                )[0]
              : undefined
            partnerId = (await client.executeKw(uid, 'res.partner', 'create', [
              partnerPayload({
                customerId: row.customerId ?? '',
                name: row.customerName,
                phone: contact?.phone ?? null,
                email: contact?.email ?? null,
              }),
            ])) as number
          }
          partnerIds.set(cacheKey, partnerId)
          return partnerId
        }

        let created = 0
        let skipped = 0
        for (const row of issued) {
          if (held.has(odooInvoiceRef(row.code))) {
            skipped += 1
            continue
          }
          const lines = (await deps.tx
            .select({
              description: invoiceLines.description,
              descriptionAr: invoiceLines.descriptionAr,
              qty: invoiceLines.qty,
              unitPriceHalalas: invoiceLines.unitPriceHalalas,
              sort: invoiceLines.sort,
            })
            .from(invoiceLines)
            .where(
              and(eq(invoiceLines.orgId, context.orgId), eq(invoiceLines.invoiceId, row.id), isNull(invoiceLines.deletedAt)),
            )) as ExportableInvoiceLine[]
          const partnerId = await partnerIdFor(row)
          const exportable: ExportableInvoice = { ...row, issuedAt: (row.issuedAt as Date).toISOString() }
          await client.executeKw(uid, 'account.move', 'create', [invoicePayload(exportable, lines, partnerId)])
          created += 1
        }

        return {
          ok: true,
          detail: {
            en: `Exported ${created} invoice(s) to Odoo as drafts; ${skipped} already there. Review and post them in Odoo.`,
            ar: `صُدّرت ${created} فاتورة/فواتير إلى أودو كمسودات؛ ${skipped} موجودة هناك من قبل. راجِعها ورحِّلها في أودو.`,
          },
        }
      } catch (cause) {
        return { ok: false, detail: failureDetail(cause) }
      }
    },
  }
}
