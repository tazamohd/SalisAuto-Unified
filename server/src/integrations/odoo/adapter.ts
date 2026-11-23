/** The Odoo adapter for the Integration Center (catalog key `odoo`).
 *
 *  The first tenant-scoped adapter, and the first whose health check is a
 *  real request — to the **workshop's own** Odoo, at the URL the workshop
 *  typed in, using Odoo's documented ping (`common.version`) and login
 *  (`common.authenticate`). Because that URL is tenant input the server will
 *  call, every request first passes the server-side-request-forgery guard
 *  (`security/outbound-url.ts`, enforced inside `OdooClient`), and redirects
 *  are refused; `ODOO_ALLOW_PRIVATE_URLS` is the test/dev exception that
 *  `loadIntegrationConfig` refuses to produce in production.
 *
 *  What the sync does, and deliberately does not do:
 *
 *   - It pushes **issued** invoices (a draft is not a document yet) into the
 *     tenant's Odoo as **draft** customer invoices, oldest first, at most
 *     `ODOO_SYNC_BATCH` creations per run. It pages past invoices Odoo
 *     already holds, so a backlog drains across runs instead of re-reading
 *     the same oldest page forever.
 *   - It is **idempotent against Odoo itself**: before creating anything in a
 *     page it asks Odoo which of that page's refs already exist, so a re-run
 *     — or a draft the accountant deleted on purpose — never double-books
 *     silently. Odoo is the source of truth for what Odoo holds; a local
 *     "exported" flag would drift from it.
 *   - Two concurrent runs for one organization are **serialized** on a
 *     transaction-scoped advisory lock: without it, both could read the same
 *     absent refs and both create, which is the duplicate the idempotency
 *     check exists to prevent.
 *   - It **never touches the ZATCA document** (register row G-06): it reads
 *     invoice headers and lines, writes nothing back, and sets no tax on the
 *     lines — the tenant's own Odoo chart of accounts decides VAT, and the
 *     narration carries SALIS's totals for reconciliation. A document-level
 *     discount is exported as its own negative line (`mapping.ts`), so the
 *     draft's untaxed total is the discounted net.
 *   - Credential values live and die inside one call. They are opened through
 *     the context, handed to the client, and never written to a log, an
 *     error, an event detail or a stored body.
 */
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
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
import {
  OdooAuthenticationFailed,
  OdooClient,
  OdooRpcFailure,
  UnsafeOutboundUrl,
  type OdooCredentials,
} from './client'
import {
  invoicePayload,
  odooInvoiceRef,
  odooPartnerRef,
  partnerPayload,
  type ExportableInvoice,
  type ExportableInvoiceLine,
} from './mapping'

/** One run creates at most this many drafts. A bounded batch keeps the run
 *  inside one request's patience; the next run takes the next batch, oldest
 *  first, so a backlog drains across runs rather than timing out one. */
export const ODOO_SYNC_BATCH = 25

/** How many pages of already-exported invoices one run will scan past while
 *  hunting for work. A tenant with thousands of exported invoices would
 *  otherwise spend a whole request re-confirming them one page at a time;
 *  when the cap is hit the run says more remain rather than claiming the
 *  backlog is drained. */
const ODOO_SYNC_SCAN_PAGES = 20

/** The statuses that mean "this document was issued and belongs in the
 *  ledger". A draft is not a document, a rejected one never existed for the
 *  authority, and a cancelled one is withdrawn. */
const EXPORTABLE_STATUSES = ['unpaid', 'partial', 'paid', 'overdue', 'credited'] as const

export interface OdooAdapterDeps {
  tx: Tx
  /** Injectable for the tests' in-file fake server; defaults to global fetch. */
  fetchImpl?: FetchLike
  /** Threads `ODOO_ALLOW_PRIVATE_URLS` to the client's URL guard. Tests and
   *  development only; false in every production configuration. */
  allowPrivateUrl?: boolean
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

/** Why a call failed, as the operator reads it — the reason alone, with no
 *  claim about what was or was not sent, so the caller can state that part
 *  honestly for its own situation. The English carries the client's own
 *  sentence (which never contains a credential); the Arabic names the same
 *  failure without echoing Odoo's English fault text. */
function failureReason(cause: unknown): { en: string; ar: string } {
  if (cause instanceof UnsafeOutboundUrl) {
    return {
      en: `The Odoo base URL was refused: it ${cause.message}. It must be a public https address.`,
      ar: 'رُفض عنوان خادم أودو: يجب أن يكون عنوان https عامًا، لا عنوانًا داخليًا أو خاصًا.',
    }
  }
  if (cause instanceof OdooAuthenticationFailed) {
    return {
      en: 'Odoo refused the login: the database, username or API key is wrong.',
      ar: 'رفض أودو تسجيل الدخول: قاعدة البيانات أو اسم المستخدم أو مفتاح الواجهة غير صحيح.',
    }
  }
  if (cause instanceof OdooRpcFailure) {
    return {
      en: cause.message,
      ar: `رفض خادم أودو الطلب (${cause.call}).`,
    }
  }
  return {
    en: 'The Odoo server could not be reached. Check the base URL and that the server is up.',
    ar: 'تعذّر الوصول إلى خادم أودو. تحقّق من عنوان الخادم ومن أنه يعمل.',
  }
}

export function odooAdapter(deps: OdooAdapterDeps): IntegrationAdapter {
  const clientFor = (credentials: OdooCredentials) =>
    new OdooClient(credentials, { fetchImpl: deps.fetchImpl, allowPrivateUrl: deps.allowPrivateUrl })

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
        const reason = failureReason(cause)
        return {
          ok: false,
          mode: null,
          missingCredentialKeys: [],
          detail: { en: `${reason.en} Nothing was sent.`, ar: `${reason.ar} لم يُرسل أي شيء.` },
        }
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

      /* Two runs for one organization are serialized: both reading the same
       * absent refs and both creating is exactly the duplicate booking the
       * remote-existence check exists to prevent. Transaction-scoped, so the
       * lock cannot leak past the request; keyed on org + provider, so other
       * organizations' syncs are untouched. */
      await deps.tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`odoo-sync:${context.orgId}`}))`)

      let created = 0
      let skipped = 0
      let scanned = 0
      let exhausted = false

      try {
        const client = clientFor(credentials)
        const uid = await client.authenticate()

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

        /* Oldest issued first, a page at a time, paging PAST what Odoo
         * already holds so a long-exported backlog cannot pin every run to
         * the same first page. Explicitly scoped to the asking organization —
         * RLS narrows staff scopes, but a platform-scoped principal is not
         * narrowed, and an export must never book one workshop's invoices
         * against another's ERP. */
        pages: for (let page = 0; page < ODOO_SYNC_SCAN_PAGES; page++) {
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
            .limit(ODOO_SYNC_BATCH)
            .offset(page * ODOO_SYNC_BATCH)) as Array<Omit<ExportableInvoice, 'issuedAt'> & { issuedAt: Date | null }>

          if (batch.length === 0) {
            exhausted = true
            break
          }
          const issued = batch.filter((row) => row.issuedAt !== null)
          scanned += issued.length

          if (issued.length > 0) {
            /* Ask Odoo which of this page it already holds. */
            const refs = issued.map((row) => odooInvoiceRef(row.code))
            const existing = (await client.executeKw(uid, 'account.move', 'search_read', [[['ref', 'in', refs]]], {
              fields: ['ref'],
            })) as Array<{ ref?: unknown }>
            const held = new Set(existing.map((row) => String(row.ref ?? '')))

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
                  and(
                    eq(invoiceLines.orgId, context.orgId),
                    eq(invoiceLines.invoiceId, row.id),
                    isNull(invoiceLines.deletedAt),
                  ),
                )) as ExportableInvoiceLine[]
              const partnerId = await partnerIdFor(row)
              const exportable: ExportableInvoice = { ...row, issuedAt: (row.issuedAt as Date).toISOString() }
              await client.executeKw(uid, 'account.move', 'create', [invoicePayload(exportable, lines, partnerId)])
              created += 1
              if (created >= ODOO_SYNC_BATCH) break pages
            }
          }
          if (batch.length < ODOO_SYNC_BATCH) {
            exhausted = true
            break
          }
        }

        if (scanned === 0) {
          return {
            ok: true,
            detail: {
              en: 'Nothing to export: no issued invoices.',
              ar: 'لا يوجد ما يُصدَّر: لا توجد فواتير صادرة.',
            },
          }
        }
        /* `exhausted` means the scan reached the end of the issued invoices;
         * anything else — the creation cap or the scan cap — means another
         * run picks up where this one stopped. */
        const more = !exhausted
        return {
          ok: true,
          detail: {
            en:
              `Exported ${created} invoice(s) to Odoo as drafts; ${skipped} already there. Review and post them in Odoo.` +
              (more ? ' More remain — run the sync again to continue.' : ''),
            ar:
              `صُدّرت ${created} فاتورة/فواتير إلى أودو كمسودات؛ ${skipped} موجودة هناك من قبل. راجِعها ورحِّلها في أودو.` +
              (more ? ' لا تزال هناك فواتير أخرى — شغّل المزامنة مرة أخرى للمتابعة.' : ''),
          },
        }
      } catch (cause) {
        /* What already happened, happened: drafts created before the failure
         * are in Odoo and stay there, and the request that failed may itself
         * have reached the server (a timed-out create). The trail must say
         * so, not "nothing was sent" — the re-run's remote-existence check is
         * what makes either case safe. */
        const reason = failureReason(cause)
        const aftermath =
          created > 0
            ? {
                en: ` ${created} draft(s) had already been created in Odoo before the failure and remain there; the failed request itself may also have reached the server. Re-running the sync checks Odoo first, skips what exists and continues.`,
                ar: ` أُنشئت ${created} مسودة في أودو قبل هذا الخطأ وتبقى هناك؛ وقد يكون الطلب الذي فشل وصل إلى الخادم أيضًا. إعادة تشغيل المزامنة تتحقق من أودو أولًا وتتخطى الموجود وتُكمل.`,
              }
            : {
                en: ' No draft is known to have been created in this run, though the failed request itself may have reached the server. Re-running the sync checks Odoo first and never double-books.',
                ar: ' لا يُعرف عن إنشاء أي مسودة في هذه المزامنة، وإن كان الطلب الذي فشل قد يصل إلى الخادم رغم ذلك. إعادة تشغيل المزامنة تتحقق من أودو أولًا ولا تُسجّل القيد مرتين.',
              }
        return { ok: false, detail: { en: reason.en + aftermath.en, ar: reason.ar + aftermath.ar } }
      }
    },
  }
}
