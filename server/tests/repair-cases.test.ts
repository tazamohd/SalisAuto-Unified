/** The repair-authorization workspace — the stage machine and its controls
 *  (`routes/repair-cases.ts`, contract `entities/repair-case.ts`).
 *
 *  What is pinned here, stage by stage:
 *
 *   - the `insurance` module gates every read and write (technician: 403);
 *   - intake refuses malformed references and a duplicate open claim ref;
 *   - consent cannot be recorded before the policyholder's OTP is verified
 *     (the PDPL attributability rule — the OTP mechanics themselves are
 *     covered by the bound-challenge suites, so this file sets the verified
 *     fact directly and asserts the gate either side of it);
 *   - a failed ID last-4 check refuses AND leaves an audit row;
 *   - submission needs four damage photos, priced lines and a live consent;
 *   - the decision is ceiling-gated and segregated: the submitter may not
 *     decide, an approval must exceed the deductible and stay within the
 *     recomputed subtotal, and an approval mints an authorization number;
 *   - the amendment and supplement loops bump the revision;
 *   - completion needs after-photos, the parts invoice and the sign-off;
 *   - closing is blocked by stable codes until the linked invoices are
 *     cleared/reported and both payments recorded — and the blocked attempt
 *     itself is audited, which is what the compliance story hangs on.
 *
 *  Money is asserted in integer halalas, computed by the server (a 2 × 150.00
 *  line comes back as 30000, never a client sum). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { DEFAULT_ORG_TIMEZONE } from '../src/db/org-timezone'
import { calendarDay } from '../src/modules/maintenance-schedules/maintenance-schedules.service'
import { SEED, startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function query<T>(text: ReturnType<typeof sql>): Promise<T[]> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return (await tx.execute(text)) as unknown as T[]
  })
}

type Row = Record<string, unknown> & { _id: string }

const CREATE = {
  insurerName: 'Wadi Cooperative Insurance',
  insurerNameAr: 'الوادي للتأمين التعاوني',
  policyNo: 'MTR-1048821',
  claimRef: 'CLM-2026-004812',
  najmRef: 'RD26104455',
  /* Riyadh's day, not UTC's: `checkLossDate` compares against the Riyadh
   * date, so after 21:00 UTC a UTC day is already a day behind it. */
  lossDate: calendarDay(DEFAULT_ORG_TIMEZONE, new Date(Date.now() - 2 * 24 * 3600 * 1000)),
  vehicleMake: 'Toyota Camry',
  vehicleYear: 2023,
  vehiclePlate: 'RKB 4821',
  vehicleVin: '4T1B11HK5PU104821',
  policyVin: '4T1B11HK5PU104821',
  policyPlate: 'RKB 4821',
  holderName: 'Abdullah M. Al-Qahtani',
  holderIdLast4: '4471',
  holderPhone: '+966552140812',
  deductibleHalalas: 50_000,
}

async function pokeOtpVerified(id: string): Promise<void> {
  await query(sql`update repair_cases set otp_verified_at = now() where id = ${id}`)
}

async function addPhotos(id: string, phase: 'damage' | 'after', count: number): Promise<void> {
  for (let i = 0; i < count; i++) {
    await query(sql`
      insert into repair_case_photos (id, org_id, branch_id, case_id, phase, caption, storage_key, mime_type, size_bytes)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${id}, ${phase}, ${`${phase} ${i + 1}`}, ${`test/${ulid()}.jpg`}, 'image/jpeg', 1024)
    `)
  }
}

describe('the repair-authorization stage machine', () => {
  let caseId = ''

  it('gates the collection and the actions on the insurance module', async () => {
    expectStatus(await api('technician').get('/api/v1/repair-cases'), 403)
    expectStatus(await api('technician').post('/api/v1/repair-cases', undefined, CREATE), 403)
  })

  it('opens a case at intake, refusing bad references and duplicates', async () => {
    expectStatus(
      await api('accountant').post('/api/v1/repair-cases', undefined, { ...CREATE, policyNo: 'nope' }),
      400,
    )
    expectStatus(
      await api('accountant').post('/api/v1/repair-cases', undefined, {
        ...CREATE,
        lossDate: calendarDay(DEFAULT_ORG_TIMEZONE, new Date(Date.now() + 24 * 3600 * 1000)),
      }),
      400,
    )
    const created = expectStatus(await api('accountant').post('/api/v1/repair-cases', undefined, CREATE), 201) as Row
    expect(String(created.caseNumber)).toMatch(/^RAC-/)
    expect(created.stage).toBe('intake')
    expect(created.holderIdLast4).toBe('4471')
    caseId = created._id

    /* The same open claim reference again is a duplicate. */
    expectStatus(await api('accountant').post('/api/v1/repair-cases', undefined, CREATE), 409)
  })

  it('confirms references into verify', async () => {
    const next = expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/confirm-references', { id: caseId }, {
        policyNo: CREATE.policyNo,
        claimRef: CREATE.claimRef,
        najmRef: CREATE.najmRef,
        lossDate: CREATE.lossDate,
      }),
      200,
    ) as Row
    expect(next.stage).toBe('verify')
  })

  it('refuses consent before the OTP, and audits a failed ID check', async () => {
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/consent', { id: caseId }, { kind: 'share' }), 422)

    expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/verify-holder', { id: caseId }, { idLast4: '0000' }),
      400,
    )
    const misses = await query<{ n: number }>(sql`
      select count(*)::int as n from audit_log
      where entity = 'repair_case' and entity_id = ${caseId}
        and after->>'command' = 'verify_holder' and after->>'result' = 'mismatch'
    `)
    expect(Number(misses[0]!.n)).toBe(1)

    const ok = expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/verify-holder', { id: caseId }, { idLast4: '4471' }),
      200,
    ) as Row
    expect(ok.holderVerifiedAt).toBeTruthy()
  })

  it('records both consents once the OTP fact is on the row, then completes verification', async () => {
    /* The bound-challenge OTP itself is covered by the estimate/OBD OTP
     * suites; here the verified fact is written directly so the gate on either
     * side of it is what this file proves. */
    await pokeOtpVerified(caseId)
    const share = expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/consent', { id: caseId }, { kind: 'share' }),
      200,
    ) as Row
    expect(share.consentShareBy).toBe(CREATE.holderName)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/consent', { id: caseId }, { kind: 'use' }), 200)

    const next = expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/verification-complete', { id: caseId }, {}),
      200,
    ) as Row
    expect(next.stage).toBe('evidence')
  })

  it('computes line amounts in integer halalas and holds submission until the evidence is complete', async () => {
    const lines = expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/lines', { id: caseId }, {
        lines: [
          { description: 'Front bumper cover (OEM)', kind: 'part', quantity: 1, unitHalalas: 145_000 },
          { description: 'Body labour', kind: 'labour', quantity: 2, unitHalalas: 15_000 },
        ],
      }),
      200,
    ) as Row[]
    expect(lines.map((l) => l.amountHalalas)).toEqual([145_000, 30_000])

    /* No photos yet: the submit refusal names what is missing. */
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/submit', { id: caseId }, {}), 422)

    await addPhotos(caseId, 'damage', 4)
    const next = expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/submit', { id: caseId }, {}), 200) as Row
    expect(next.stage).toBe('review')
    expect(next.submittedAt).toBeTruthy()
  })

  it('segregates the decision from the submitter and bounds the approval', async () => {
    /* The accountant submitted, so the accountant may not decide. */
    expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/decision', { id: caseId }, { decision: 'approve', approvedHalalas: 100_000 }),
      403,
    )
    /* Above the recomputed subtotal (175,000) and below the deductible both refuse. */
    expectStatus(
      await api('owner').post('/api/v1/repair-cases/:id/decision', { id: caseId }, { decision: 'approve', approvedHalalas: 200_000 }),
      400,
    )
    expectStatus(
      await api('owner').post('/api/v1/repair-cases/:id/decision', { id: caseId }, { decision: 'approve', approvedHalalas: 40_000 }),
      400,
    )
    /* An amendment needs a real reason. */
    expectStatus(await api('owner').post('/api/v1/repair-cases/:id/decision', { id: caseId }, { decision: 'amend', note: 'short' }), 400)
    const amended = expectStatus(
      await api('owner').post('/api/v1/repair-cases/:id/decision', { id: caseId }, {
        decision: 'amend',
        note: 'Confirm repair vs replace with a close-up of the mounting tabs.',
      }),
      200,
    ) as Row
    expect(amended.stage).toBe('evidence')
    expect(amended.estimateRev).toBe(2)
    expect(amended.amendmentNote).toBeTruthy()

    /* Resubmit revision 2 and approve it. */
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/submit', { id: caseId }, {}), 200)
    const approved = expectStatus(
      await api('owner').post('/api/v1/repair-cases/:id/decision', { id: caseId }, { decision: 'approve', approvedHalalas: 160_000 }),
      200,
    ) as Row
    expect(approved.stage).toBe('repair')
    expect(String(approved.authorizationNo)).toMatch(/^RAUTH-/)
    expect(approved.approvedHalalas).toBe(160_000)
    expect(approved.amendmentNote).toBeNull()

    const decisions = expectStatus(
      await api('accountant').get('/api/v1/repair-case-decisions', undefined, { query: { 'filter[caseId]': caseId } }),
      200,
    ) as { rows: Row[] }
    expect(decisions.rows.map((d) => d.decisionType).sort()).toEqual(['amend', 'approve'])
  })

  it('walks the repair and the supplement loop', async () => {
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/finish', { id: caseId }, {}), 422)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/start-repair', { id: caseId }, {}), 200)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/start-repair', { id: caseId }, {}), 422)

    /* Hidden damage: back to evidence as revision 3, then resubmit and
     * re-approve to continue. */
    const supp = expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/supplement', { id: caseId }, {
        note: 'Hidden damage behind the bumper reinforcement; two lines to follow.',
      }),
      200,
    ) as Row
    expect(supp.stage).toBe('evidence')
    expect(supp.estimateRev).toBe(3)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/submit', { id: caseId }, {}), 200)
    expectStatus(
      await api('owner').post('/api/v1/repair-cases/:id/decision', { id: caseId }, { decision: 'approve', approvedHalalas: 160_000 }),
      200,
    )
    /* The work had already started before the supplement paused it, so the
     * started fact persists across the loop and finishing needs no re-start. */
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/start-repair', { id: caseId }, {}), 422)
    const done = expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/finish', { id: caseId }, {}), 200) as Row
    expect(done.stage).toBe('completion')
  })

  it('holds completion until the after-photos, parts invoice and sign-off exist', async () => {
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/complete', { id: caseId }, {}), 422)
    await addPhotos(caseId, 'after', 2)
    expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/parts-invoice', { id: caseId }, { reference: 'PI-88213' }),
      200,
    )
    /* The sign-off is OTP-verified (purpose repair_case_signoff) — a staff
     * click without a code is refused, so an employee cannot fabricate the
     * settlement prerequisite. The bound-challenge mechanics are covered by
     * the estimate/OBD OTP suites; the verified fact is written directly so
     * the gates either side of it are what this file proves. */
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/signoff', { id: caseId }, {}), 400)
    await query(sql`
      update repair_cases set signoff_at = now(), signoff_by = holder_name where id = ${caseId}
    `)
    const next = expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/complete', { id: caseId }, {}), 200) as Row
    expect(next.stage).toBe('settlement')
  })

  it('blocks the close on the four codes, audits the attempt, and closes once settled', async () => {
    const blocked = await api('owner').post('/api/v1/repair-cases/:id/close', { id: caseId }, {})
    expect(blocked.status, blocked.text).toBe(409)

    const attempts = await query<{ n: number }>(sql`
      select count(*)::int as n from audit_log
      where entity = 'repair_case' and entity_id = ${caseId}
        and after->>'command' = 'close_blocked'
    `)
    expect(Number(attempts[0]!.n)).toBe(1)

    const workspace = expectStatus(await api('accountant').get('/api/v1/repair-cases/:id/workspace', { id: caseId }), 200) as {
      blockers: string[]
      estimateSubtotalHalalas: number
    }
    expect(workspace.blockers.sort()).toEqual([
      'customer_invoice_not_reported',
      'deductible_payment_missing',
      'insurer_invoice_not_cleared',
      'insurer_payment_missing',
    ])
    expect(workspace.estimateSubtotalHalalas).toBe(175_000)

    /* Settle: two invoices stamped as the ZATCA module would leave them
     *  (`cleared` standard, `reported` simplified — the signed columns move
     *  together, as the invoices_zatca_signed CHECK requires), linked, and the
     *  two payment facts recorded. */
    const insurerInvoiceId = ulid()
    const customerInvoiceId = ulid()
    const mk = (id: string, code: string, profile: string, status: string) => sql`
      insert into invoices (id, org_id, branch_id, code, customer_name, due_date, status,
                            subtotal_halalas, tax_halalas, total_halalas,
                            zatca_profile, zatca_status, zatca_uuid, signed_xml, hash_scheme, hash_self)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, 'Wadi Cooperative Insurance', current_date, 'issued',
              110000, 16500, 126500,
              ${profile}, ${status}, ${id.toLowerCase()}, '<Invoice/>', 'zatca', 'dGVzdC1oYXNo')
    `
    await query(mk(insurerInvoiceId, 'INV-RAC-TEST-1', 'standard', 'cleared'))
    await query(mk(customerInvoiceId, 'INV-RAC-TEST-2', 'simplified', 'reported'))

    expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/link-invoices', { id: caseId }, { insurerInvoiceId, customerInvoiceId }),
      200,
    )
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/payments', { id: caseId }, { kind: 'insurer' }), 200)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/payments', { id: caseId }, { kind: 'deductible' }), 200)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/payments', { id: caseId }, { kind: 'deductible' }), 422)

    const closed = expectStatus(await api('owner').post('/api/v1/repair-cases/:id/close', { id: caseId }, {}), 200) as Row
    expect(closed.stage).toBe('closed')
    expect(closed.outcome).toBe('completed')
    expect(closed.closedAt).toBeTruthy()

    /* A closed file does not change. */
    expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/consent/withdraw', { id: caseId }, { kind: 'share' }),
      422,
    )
  })

  it('keeps another tenant blind to the case', async () => {
    expectStatus(
      await api('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }).get('/api/v1/repair-cases/:id/workspace', {
        id: caseId,
      }),
      404,
    )
  })

  it('rejects a claim outright into a closed, rejected file', async () => {
    const created = expectStatus(
      await api('accountant').post('/api/v1/repair-cases', undefined, {
        ...CREATE,
        claimRef: 'CLM-2026-004899',
        policyNo: 'MTR-1037740',
      }),
      201,
    ) as Row
    const id = created._id
    expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/confirm-references', { id }, {
        policyNo: 'MTR-1037740',
        claimRef: 'CLM-2026-004899',
        lossDate: CREATE.lossDate,
      }),
      200,
    )
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/verify-holder', { id }, { idLast4: '4471' }), 200)
    await pokeOtpVerified(id)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/consent', { id }, { kind: 'share' }), 200)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/consent', { id }, { kind: 'use' }), 200)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/verification-complete', { id }, {}), 200)
    expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/lines', { id }, {
        lines: [{ description: 'Headlamp assembly LH', kind: 'part', quantity: 1, unitHalalas: 98_000 }],
      }),
      200,
    )
    await addPhotos(id, 'damage', 4)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/submit', { id }, {}), 200)
    const rejected = expectStatus(
      await api('owner').post('/api/v1/repair-cases/:id/decision', { id }, {
        decision: 'reject',
        note: 'Damage pre-dates the policy period per the accident report.',
      }),
      200,
    ) as Row
    expect(rejected.stage).toBe('closed')
    expect(rejected.outcome).toBe('rejected')

    /* A closed file frees its claim reference for a genuinely new claim. */
    expectStatus(
      await api('accountant').post('/api/v1/repair-cases', undefined, {
        ...CREATE,
        claimRef: 'CLM-2026-004899',
        policyNo: 'MTR-1037740',
      }),
      201,
    )
  })

  it('voids a mistyped file at intake or verify, freeing the claim reference', async () => {
    const created = expectStatus(
      await api('accountant').post('/api/v1/repair-cases', undefined, {
        ...CREATE,
        claimRef: 'CLM-2026-004933',
        vehicleVin: `${CREATE.policyVin.slice(0, -1)}X`,
      }),
      201,
    ) as Row
    const id = created._id

    /* The reason is required: an unexplained void would be an unexplained
     * freeing of a claim reference. */
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/void', { id }, { note: 'typo' }), 400)

    const voided = expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/void', { id }, {
        note: 'One VIN character typed wrong at intake; reopening corrected.',
      }),
      200,
    ) as Row
    expect(voided.stage).toBe('closed')
    expect(voided.outcome).toBe('void')
    expect(voided.closedAt).toBeTruthy()

    const audits = await query<{ n: number }>(sql`
      select count(*)::int as n from audit_log
      where entity = 'repair_case' and entity_id = ${id} and action = 'cancel' and after->>'outcome' = 'void'
    `)
    expect(Number(audits[0]!.n)).toBe(1)

    /* The void freed the reference; the corrected intake can proceed, and a
     * voided file takes no further action. */
    const reopened = expectStatus(
      await api('accountant').post('/api/v1/repair-cases', undefined, { ...CREATE, claimRef: 'CLM-2026-004933' }),
      201,
    ) as Row
    expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/void', { id }, { note: 'voiding twice must refuse' }),
      422,
    )

    /* From evidence onwards the file carries attested facts and must run its
     * machine: the void refuses. */
    const rid = reopened._id
    expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/confirm-references', { id: rid }, {
        policyNo: CREATE.policyNo,
        claimRef: 'CLM-2026-004933',
        lossDate: CREATE.lossDate,
      }),
      200,
    )
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/verify-holder', { id: rid }, { idLast4: '4471' }), 200)
    await pokeOtpVerified(rid)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/consent', { id: rid }, { kind: 'share' }), 200)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/consent', { id: rid }, { kind: 'use' }), 200)
    expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/verification-complete', { id: rid }, {}), 200)
    expectStatus(
      await api('accountant').post('/api/v1/repair-cases/:id/void', { id: rid }, { note: 'too late to void this file' }),
      422,
    )
  })

  it('refuses a settlement invoice another case already uses', async () => {
    /* The main case above closed holding its two invoices. A second case poked
     * to settlement may not borrow either document. */
    const other = expectStatus(
      await api('accountant').post('/api/v1/repair-cases', undefined, { ...CREATE, claimRef: 'CLM-2026-004944' }),
      201,
    ) as Row
    const oid = other._id
    await query(sql`update repair_cases set stage = 'settlement' where id = ${oid}`)

    const used = await query<{ insurer_invoice_id: string }>(sql`
      select insurer_invoice_id from repair_cases where id = ${caseId}
    `)
    const reuse = await api('accountant').post('/api/v1/repair-cases/:id/link-invoices', { id: oid }, {
      insurerInvoiceId: used[0]!.insurer_invoice_id,
    })
    expect(reuse.status, reuse.text).toBe(409)
  })
})
