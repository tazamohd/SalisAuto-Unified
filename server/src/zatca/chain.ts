/** The org's document hash chain, across both recipes.
 *
 *  - **v1** (every invoice issued before an org's Phase-2 onboarding):
 *    `hash_self = sha256hex(hash_prev | id | code | customer_name | total |
 *    tax)`. Immutable history; re-derived here from the row itself.
 *  - **zatca** (every document signed under a CSID): `hash_self` is the
 *    base64 ZATCA invoice hash of the stored signed XML, whose PIH is the
 *    previous document's `hash_self`.
 *
 *  The bridge between them is `pihOf`: a v1 head is 32 digest bytes written
 *  as hex, and ZATCA's PIH is a digest written as base64, so the first
 *  Phase-2 document's PIH is those same 32 bytes re-encoded. The chain does
 *  not restart and no issued invoice is rewritten (`drizzle/0047`).
 *
 *  `verifyChain` walks every chained document of the org in ICV order and
 *  names each break it finds. It reads under the caller's RLS, so it must be
 *  given an org-wide principal — a branch-scoped view of the chain is a
 *  different chain. */
import { createHash } from 'node:crypto'
import { and, asc, eq, isNotNull } from 'drizzle-orm'
import { creditNotes, debitNotes, documentSequences, invoices } from '../db/schema'
import type { Tx } from '../db/tenant'
import { INITIAL_PIH } from './ubl'
import { verifySignedXml } from './xades'

/** The pre-Phase-2 recipe, exactly as `routes/invoices.ts` has always issued it. */
export function v1Hash(row: {
  id: string
  code: string
  customerName: string
  totalHalalas: number
  taxHalalas: number
}, previous: string | null): string {
  return createHash('sha256')
    .update([previous ?? '', row.id, row.code, row.customerName, row.totalHalalas, row.taxHalalas].join('|'))
    .digest('hex')
}

const HEX_DIGEST = /^[0-9a-f]{64}$/

/** The PIH a document signed after `previousHash` must carry. */
export function pihOf(previousHash: string | null): string {
  if (previousHash === null) return INITIAL_PIH
  if (HEX_DIGEST.test(previousHash)) return Buffer.from(previousHash, 'hex').toString('base64')
  return previousHash
}

export interface ChainLink {
  kind: 'invoice' | 'credit_note' | 'debit_note'
  id: string
  code: string
  icv: number
  scheme: 'v1' | 'zatca'
  hashPrev: string | null
  hashSelf: string
}

export interface ChainReport {
  ok: boolean
  length: number
  head: string | null
  /** The ICV of the first Phase-2 document, if the org has one. */
  firstSignedIcv: number | null
  links: ChainLink[]
  problems: { icv: number | null; code: string | null; problem: string }[]
}

export async function verifyChain(tx: Tx, orgId: string): Promise<ChainReport> {
  const invoiceRows = await tx
    .select()
    .from(invoices)
    .where(and(eq(invoices.orgId, orgId), isNotNull(invoices.icv)))
    .orderBy(asc(invoices.icv))
  const noteRows = await tx
    .select()
    .from(creditNotes)
    .where(and(eq(creditNotes.orgId, orgId), isNotNull(creditNotes.icv)))
    .orderBy(asc(creditNotes.icv))

  const debitRows = await tx
    .select()
    .from(debitNotes)
    .where(and(eq(debitNotes.orgId, orgId), isNotNull(debitNotes.icv)))
    .orderBy(asc(debitNotes.icv))

  type Row = {
    kind: ChainLink['kind']
    row: (typeof invoiceRows)[number] | (typeof noteRows)[number] | (typeof debitRows)[number]
  }
  const all: Row[] = [
    ...invoiceRows.map((row) => ({ kind: 'invoice' as const, row })),
    ...noteRows.map((row) => ({ kind: 'credit_note' as const, row })),
    ...debitRows.map((row) => ({ kind: 'debit_note' as const, row })),
  ].sort((a, b) => Number(a.row.icv) - Number(b.row.icv))

  const problems: ChainReport['problems'] = []
  const links: ChainLink[] = []
  let previous: string | null = null
  let firstSignedIcv: number | null = null

  all.forEach(({ kind, row }, index) => {
    const icv = Number(row.icv)
    const code = row.code
    const report = (problem: string) => problems.push({ icv, code, problem })
    if (icv !== index + 1) report(`ICV ${icv} is out of sequence; expected ${index + 1}`)
    if (!row.hashSelf) {
      report('a chained document has no hash')
      return
    }
    if ((row.hashPrev ?? null) !== previous) report('hash_prev is not the previous document’s hash')

    if (row.hashScheme === 'v1') {
      if (kind !== 'invoice') report(`a ${kind.replace('_', ' ')} cannot carry a v1 hash`)
      const expected = v1Hash(row as (typeof invoiceRows)[number], row.hashPrev ?? null)
      if (expected !== row.hashSelf) report('the v1 hash does not re-derive from the row')
    } else if (row.hashScheme === 'zatca') {
      firstSignedIcv ??= icv
      if (!row.signedXml) report('a signed document has no stored XML')
      else {
        const verified = verifySignedXml(row.signedXml)
        for (const p of verified.problems) report(p)
        if (verified.invoiceHash !== row.hashSelf) report('hash_self is not the hash of the stored XML')
        if (verified.icv !== icv) report(`the XML carries ICV ${verified.icv}, the row ${icv}`)
        if (verified.pih !== pihOf(previous)) report('the XML’s PIH is not the previous document’s hash')
        if (verified.uuid !== row.zatcaUuid) report('the XML’s UUID is not the row’s')
      }
    } else {
      report(`unknown hash scheme ${String(row.hashScheme)}`)
    }

    links.push({
      kind,
      id: row.id,
      code,
      icv,
      scheme: row.hashScheme as 'v1' | 'zatca',
      hashPrev: row.hashPrev ?? null,
      hashSelf: row.hashSelf,
    })
    previous = row.hashSelf
  })

  const [head] = await tx
    .select({ chainHash: documentSequences.chainHash, lastValue: documentSequences.lastValue })
    .from(documentSequences)
    .where(
      and(
        eq(documentSequences.orgId, orgId),
        eq(documentSequences.docType, 'INV-CHAIN'),
        eq(documentSequences.period, 0),
      ),
    )
  if (all.length > 0 || head) {
    if ((head?.chainHash ?? null) !== previous) {
      problems.push({ icv: null, code: null, problem: 'the chain head is not the last document’s hash' })
    }
    if (Number(head?.lastValue ?? 0) !== all.length) {
      problems.push({
        icv: null,
        code: null,
        problem: `the chain head counts ${Number(head?.lastValue ?? 0)} documents; ${all.length} are chained`,
      })
    }
  }

  return { ok: problems.length === 0, length: all.length, head: previous, firstSignedIcv, links, problems }
}
