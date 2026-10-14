/** Tests for tools/uat/feedback-to-defects.mjs.
 *
 *  Run: `node --test tools/uat/` — plain node:test, no dependency.
 *
 *  Every test works on a temporary copy of a ledger (`--ledger <tmp>`); none
 *  reads or writes project-control/DEFECTS.json except the one that proves the
 *  real file is left byte-identical by a dry run against it.
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import {
  DEFAULT_LEDGER,
  main,
  nextDefectIds,
  parseCsv,
  parseCsvRows,
  parseIssueBody,
  planImport,
  validateFinding,
} from './feedback-to-defects.mjs'

const dir = mkdtempSync(join(tmpdir(), 'uat-feedback-'))
after(() => rmSync(dir, { recursive: true, force: true }))

/** A ledger shaped like the real one, small enough to reason about. */
function ledgerWith(ids) {
  return {
    updatedAt: '2026-10-01',
    policy: { ratifiedAt: '2026-09-25', scale: { P0: 'x', P1: 'x', P2: 'x', P3: 'x' } },
    defects: ids.map((id) => ({
      id,
      severity: 'P3',
      status: 'closed',
      opened: '2026-09-25',
      title: `existing ${id}`,
      evidence: 'e',
      closeWhen: 'c',
    })),
  }
}

function writeTemp(name, content) {
  const path = join(dir, name)
  writeFileSync(path, content)
  return path
}

function sink() {
  let text = ''
  return { write: (chunk) => (text += chunk), get text() { return text } }
}

const HEADER = 'title,script,step,expected,actual,severity,role,device,language,screenshots,reference'
const GOOD_ROW =
  '"Total does not update, after removing a line",UAT-01,9,"Total drops by the line amount, VAT recomputed","Total stays at SAR 2,116.00",P2,accountant,"Chrome 129, Windows 11",EN,,https://github.com/o/r/issues/1'

const VALID = {
  title: 'Approve button stays disabled',
  script: 'UAT-05',
  step: '4',
  expected: 'Approve is enabled for the advisor',
  actual: 'Approve is greyed out',
  severity: 'P1 — High: core workflow broken, no workaround',
  role: 'advisor / مستشار الخدمة',
  device: 'iPad Safari 17',
  language: 'AR',
}

test('a dry run (the default) prints the plan and writes nothing', () => {
  const original = `${JSON.stringify(ledgerWith(['DEF-001']), null, 2)}\n`
  const ledger = writeTemp('dry.json', original)
  const input = writeTemp('dry.csv', `${HEADER}\n${GOOD_ROW}\n`)
  const out = sink()
  const code = main([input, '--ledger', ledger, '--opened', '2026-10-05'], out, sink())
  assert.equal(code, 0)
  assert.match(out.text, /DRY RUN/)
  assert.match(out.text, /\+ DEF-002 P2 UAT-01 #9/)
  assert.match(out.text, /Nothing written/)
  assert.equal(readFileSync(ledger, 'utf8'), original)
})

test('a dry run against the real ledger leaves it byte-identical', () => {
  const before = readFileSync(DEFAULT_LEDGER, 'utf8')
  const input = writeTemp('real.csv', `${HEADER}\n${GOOD_ROW}\n`)
  const code = main([input], sink(), sink())
  assert.equal(code, 0)
  assert.equal(readFileSync(DEFAULT_LEDGER, 'utf8'), before)
})

test('--write appends in the ledger’s schema and keeps its formatting', () => {
  const ledger = writeTemp('write.json', `${JSON.stringify(ledgerWith(['DEF-001', 'DEF-002']), null, 2)}\n`)
  const input = writeTemp('write.csv', `${HEADER}\n${GOOD_ROW}\n`)
  const code = main([input, '--ledger', ledger, '--write', '--opened', '2026-10-05'], sink(), sink())
  assert.equal(code, 0)
  const text = readFileSync(ledger, 'utf8')
  const parsed = JSON.parse(text)
  assert.equal(text, `${JSON.stringify(parsed, null, 2)}\n`)
  assert.equal(parsed.updatedAt, '2026-10-05')
  const added = parsed.defects.at(-1)
  assert.deepEqual(Object.keys(added).slice(0, 7), ['id', 'severity', 'status', 'opened', 'title', 'evidence', 'closeWhen'])
  assert.equal(added.id, 'DEF-003')
  assert.equal(added.status, 'open')
  assert.equal(added.severity, 'P2')
  assert.equal(added.opened, '2026-10-05')
  assert.equal(added.source, 'UAT')
  assert.deepEqual(
    { script: added.uat.script, step: added.uat.step, role: added.uat.role, language: added.uat.language },
    { script: 'UAT-01', step: '9', role: 'accountant', language: 'EN' },
  )
  assert.match(added.title, /^\[UAT\] Total does not update, after removing a line$/)
  assert.match(added.closeWhen, /UAT-01 step 9 passes/)

  /* Re-running the same import is a no-op: the reference is already there. */
  const again = sink()
  main([input, '--ledger', ledger, '--write', '--opened', '2026-10-05'], again, sink())
  assert.match(again.text, /1 duplicate/)
  assert.equal(JSON.parse(readFileSync(ledger, 'utf8')).defects.length, 3)
})

test('id allocation skips the integrator range DEF-090..DEF-099', () => {
  assert.deepEqual(nextDefectIds(ledgerWith(['DEF-001', 'DEF-011', 'DEF-090']).defects, 2), ['DEF-012', 'DEF-013'])
  assert.deepEqual(nextDefectIds(ledgerWith(['DEF-088', 'DEF-089']).defects, 3), ['DEF-100', 'DEF-101', 'DEF-102'])
  assert.deepEqual(nextDefectIds(ledgerWith(['DEF-089', 'DEF-095', 'DEF-100']).defects, 1), ['DEF-101'])
  const many = nextDefectIds(ledgerWith(['DEF-080']).defects, 15)
  assert.equal(many.some((id) => /^DEF-09\d$/.test(id)), false)
  assert.equal(many[0], 'DEF-081')
  assert.equal(many.at(-1), 'DEF-105')
})

test('CSV parsing handles quoted commas, doubled quotes, CRLF and line breaks in a field', () => {
  const rows = parseCsvRows('a,b,c\r\n"x, y","say ""hi""","line1\nline2"\r\n')
  assert.deepEqual(rows, [
    ['a', 'b', 'c'],
    ['x, y', 'say "hi"', 'line1\nline2'],
  ])
  const [finding] = parseCsv(`﻿${HEADER}\n${GOOD_ROW}`)
  assert.equal(finding.title, 'Total does not update, after removing a line')
  assert.equal(finding.actual, 'Total stays at SAR 2,116.00')
  assert.equal(finding.device, 'Chrome 129, Windows 11')
  assert.throws(() => parseCsvRows('a,"unterminated\n'), /quoted field/)
})

test('rejects a finding with missing required fields, and writes none of it', () => {
  const { errors } = validateFinding({ ...VALID, expected: '', role: '' })
  assert.ok(errors.some((e) => e.includes('"expected"')))
  assert.ok(errors.some((e) => e.includes('"role"')))

  const ledger = writeTemp('reject.json', `${JSON.stringify(ledgerWith(['DEF-001']), null, 2)}\n`)
  const before = readFileSync(ledger, 'utf8')
  const input = writeTemp('reject.csv', `${HEADER}\n"No step",UAT-02,,x,y,P3,owner,,EN,,\n`)
  const out = sink()
  const code = main([input, '--ledger', ledger, '--write'], out, sink())
  assert.equal(code, 1)
  assert.match(out.text, /row 1 rejected: missing required field "step"/)
  assert.equal(readFileSync(ledger, 'utf8'), before)
})

test('rejects unknown script ids, roles, languages and severities', () => {
  assert.match(validateFinding({ ...VALID, script: 'UAT-24' }).errors.join(), /unknown script/)
  assert.match(validateFinding({ ...VALID, role: 'janitor' }).errors.join(), /unknown role/)
  assert.match(validateFinding({ ...VALID, language: 'FR' }).errors.join(), /language/)
  assert.match(validateFinding({ ...VALID, severity: 'urgent' }).errors.join(), /severity/)
  const ok = validateFinding(VALID).finding
  assert.equal(ok.severity, 'P1')
  assert.equal(ok.role, 'advisor')
  assert.equal(ok.script, 'UAT-05')
})

test('refuses anything shaped like real personal data', () => {
  assert.match(validateFinding({ ...VALID, actual: 'Customer 0551234567 got no SMS' }).errors.join(), /mobile number/)
  assert.match(validateFinding({ ...VALID, actual: 'Sent to someone@gmail.com' }).errors.join(), /email/)
  assert.match(validateFinding({ ...VALID, actual: 'ID 1098765432 shown' }).errors.join(), /national id/)
  /* Synthetic UAT data is fine. */
  assert.equal(validateFinding({ ...VALID, actual: 'Turki Al-Wahmi +966 50 000 0244, owner@uat.salisauto.test' }).errors, undefined)
})

test('a coordinator’s triageSeverity overrides the tester’s guess and is recorded', () => {
  const { entries } = planImport(ledgerWith(['DEF-001']), [{ ...VALID, triageSeverity: 'P2' }], '2026-10-05')
  assert.equal(entries[0].severity, 'P2')
  assert.equal(entries[0].uat.severityGuess, 'P1')
  assert.match(entries[0].evidence, /guess P1; triaged to P2/)
})

test('reads GitHub issues exported as JSON, from the issue-form body', () => {
  const body = [
    '### UAT script / سيناريو الاختبار', '', 'UAT-07', '',
    '### Step number / رقم الخطوة', '', '5', '',
    '### Expected result / النتيجة المتوقعة', '', 'On Hand rises by 30', '',
    '### Actual result / النتيجة الفعلية', '', 'On Hand unchanged', '',
    '### Severity (your best guess) / الخطورة (تقديرك)', '', 'P1 — High', '',
    '### Role used / الدور المستخدم', '', 'parts / أمين المستودع', '',
    '### Device and browser / الجهاز والمتصفح', '', '_No response_', '',
    '### Language / اللغة', '', 'AR — العربية', '',
  ].join('\n')
  assert.equal(parseIssueBody(body).device, '')
  const issues = [{ title: '[UAT] Receiving does not update stock', body, html_url: 'https://github.com/o/r/issues/9' }]
  const input = writeTemp('issues.json', JSON.stringify(issues))
  const ledger = writeTemp('issues-ledger.json', `${JSON.stringify(ledgerWith(['DEF-011', 'DEF-090']), null, 2)}\n`)
  const out = sink()
  assert.equal(main([input, '--ledger', ledger, '--write', '--opened', '2026-10-05'], out, sink()), 0)
  const added = JSON.parse(readFileSync(ledger, 'utf8')).defects.at(-1)
  assert.equal(added.id, 'DEF-012')
  assert.equal(added.title, '[UAT] Receiving does not update stock')
  assert.deepEqual([added.uat.script, added.uat.step, added.uat.role, added.uat.language], ['UAT-07', '5', 'parts', 'AR'])
  assert.equal(added.uat.reference, 'https://github.com/o/r/issues/9')
})
