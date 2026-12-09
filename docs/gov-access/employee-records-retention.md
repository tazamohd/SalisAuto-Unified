# Employee records retention — open questions

Register rows: **G-04** (labour systems: Qiwa, GOSI, Mudad) and **G-07**
(PDPL / SDAIA). Built as a follow-up to the live-platform audit (PR #316),
which found employees absent from the retention taxonomy.

This file records what the `employee_record` data class does **not** know.
Everything here is a question for a human — counsel, the Ministry of Human
Resources and Social Development (HRSD), or GOSI — and none of it is answered
in code. Nothing in this document is legal advice, and nothing in the product
is either: the class ships with **no retention period and no enabled policy**,
and like every class it does nothing until a tenant sets a period, enables it,
and records counsel's confirmation (`RETENTION_COUNSEL_NOTICE`).

## What was built, and where it stops

| Thing | Where |
|---|---|
| The data class | `packages/contract/src/entities/retention.ts` (`employee_record` in `DATA_CLASSES`) |
| The eraser | `server/src/retention/erasers/index.ts` (`employeeRecordEraser`) |
| The tests | `server/tests/retention-employees.test.ts` |
| The sealed fields it reaches | `employees.national_id`, `employees.iban` — OC-02 ciphertext at rest (`server/src/security/encrypted-fields.ts`, `docs/gov-access/field-encryption.md`) |

**No government or regulated-authority endpoint is called, and none is
needed.** The eraser acts on the tenant's own `employees` rows: it overwrites
the personal identifiers (name, Arabic name, phone, nationality, GOSI number,
the sealed national ID/Iqama and IBAN, and the link to a staff login) and
keeps the employment facts (employee number, title, department, hire date,
status, pay figures). No HRSD, Qiwa, GOSI, Mudad or Absher system is asked
anything — those are **G-04**, whose port (`server/src/gov/ports/
labour-systems.ts`) is still PLANNED and was deliberately not created here.

## The conservative defaults taken, pending counsel

- **The class is NOT exempt.** The exempt list is reserved for obligations the
  schema itself evidences (a ZATCA-cleared invoice, the balanced ledger, the
  consent evidence, the audit trail). Whether Saudi labour law *requires* a
  workshop to keep employment records, and for how long, is not known here —
  so instead of guessing an exemption (which would make erasure impossible
  forever, with no tenant override), the class relies on the hold every class
  has: **no policy acts until counsel confirms it**, and no period ships.
- **The suggested action is `archive`, not `anonymise`** — the pre-erasure row
  is snapshotted into the append-only `retention_erasures` ledger before the
  identifiers are cleared, so a labour dispute or GOSI inspection that turns
  out to need the full record is not met with "it is gone". A tenant's counsel
  may still choose `anonymise`.
- **Only a `terminated` employee is ever selectable.** Current and on-leave
  staff are excluded in the plan itself, on both selectors, and
  `tests/retention-employees.test.ts` pins it.
- **The clock counts from `updated_at`.** The table carries no termination
  date; a terminated row's last change is approximately when the termination
  was recorded, and any later edit only pushes erasure further out — the
  conservative direction while the period is unconfirmed.

## The questions, in the order they matter

### 1. How long must employment records be kept after termination?

The question the whole class waits on. For counsel, per record type:

- The Saudi Labour Law and its implementing regulations: is there a statutory
  minimum for keeping an employee's file after the employment ends, and does
  it differ for the contract, the wage records and the disciplinary record?
- GOSI: how long must wage and contribution records that back GOSI filings be
  retained, and does erasing the GOSI number from the employee row (while
  payroll lines keep their figures) conflict with that?
- Wage Protection System (Mudad/WPS): the IBAN is the WPS salary account. Is
  there a retention obligation on the paying employer's side, and does it
  attach to the IBAN itself or to the payment evidence?
- Do any of these amount to a **statutory exemption** — in which case the
  class should carry `exempt: true` with the obligation named (a contract and
  migration change, since the exempt list is pinned in code and in
  `retention_policies_not_exempt_check`) — or only to a **minimum period**,
  which the existing counsel-confirmed policy mechanism already expresses?

### 2. What the eraser keeps, and whether that is right

- `salary_halalas`, `hire_date`, `title` and `department_id` are kept as the
  workshop's own employment facts. Is a salary figure on an otherwise
  unidentifiable row still personal data under PDPL? (The same shape of
  question as the plate in `docs/gov-access/pdpl-retention.md` §2.)
- Payroll lines, timesheets, leave requests, commissions and performance
  reviews reference the employee by id and are **not** touched by this class —
  they are the workshop's statutory pay record and its own operational
  history, and several feed the posted ledger (exempt). Should any of them be
  a class of their own (an `employee_payroll_detail`, say), or is anonymising
  the master row the right boundary, as it is for customers?

### 3. The staff login has no data class

The eraser clears `employees.user_id` so the anonymised row no longer joins to
a staff account, but the `users` row itself — the colleague's name and email —
is erased by nothing: `portal_login` deliberately covers only customer portal
accounts, because an age-based sweep over staff logins would lock colleagues
out. A former employee's *login* therefore outlives their employee record.
Question: does a staff account need its own class (restricted, like this one,
to accounts whose employee is terminated), or is deactivation-plus-audit the
right treatment for an authentication record?

### 4. An employee's own erasure request

OC-03's data subject is a `customers` row, so the eraser refuses
`subjectIds` (`SubjectSelectionUnsupported`) rather than matching on a name.
A former employee asking for erasure under PDPL is a real scenario this
product cannot file today. Question for counsel and product: does PDPL's
erasure right extend to employment records held by a former employer, and if
so, the request flow needs an employee subject — a different feature, not a
flag on this one.

### 5. Where the archive of an employee row may live

`action: 'archive'` keeps the whole pre-erasure row — sealed ciphertext
included — in `retention_erasures.snapshot`, in the same database. The general
questions in `docs/gov-access/pdpl-retention.md` §4 (off-box archive, archive
retention, who may read it) apply with more force here, because the snapshot
holds a national ID and a bank account, sealed under the same
`AUTH_ENCRYPTION_KEY` as the live row.
