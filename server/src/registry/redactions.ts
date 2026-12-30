import { PARTNER_FIELD_ACCESS } from '@salis/contract'
import type { FieldGate, RedactionRule } from '../security/permissions'

/** A driver's licence and iqama are given to the people who keep them: the
 *  same grant their expiry reminders go to. Everyone else who may read
 *  vehicles sees who drives which car, and no more. */
export const DRIVER_PAPERS = { needs: { module: 'vehicles', action: 'e' } } as const satisfies FieldGate

/** Per-collection field redaction, keyed to the `FIELD_RULES` a role fails
 *  or the grant it lacks (`FieldGate`).
 *  Declared here so the value is dropped on serialisation rather than hidden in
 *  a component, which would leave it on the wire — and §36 is explicit that the
 *  wire, not the component, is the boundary.
 *
 *  `customers` was missing, and the gap was live: `FIELD_RULES` hides "Customer
 *  contact details" from technician, qc and supplier, the client dutifully hid
 *  the column — and the API shipped `phone` and `email` in the row regardless,
 *  because nothing here told it not to. A technician token reading
 *  `GET /customers` got every customer's phone number. The redaction the
 *  designers specified existed only in CSS until this line. */
export const REDACTIONS: Readonly<Record<string, readonly RedactionRule[]>> = {
  /* The `*Bidx` keys are the stored columns an audit snapshot may carry. */
  drivers: [
    {
      ...DRIVER_PAPERS,
      rowKeys: [
        'licenceNumber', 'licenceNumberBidx', 'licenceExpiresOn', 'licenceState', 'licenceDaysRemaining',
        'iqamaNumber', 'iqamaNumberBidx', 'iqamaExpiresOn', 'iqamaState', 'iqamaDaysRemaining',
      ],
    },
  ],
  /* The sell price is what an estimate is built from, so it follows the same
   * rule: a technician reads what is in stock, not what it is sold for. */
  parts: [
    /* `valuedHalalas` is on the part's stock movements in its history: a cost
     * once divided by the quantity beside it. */
    { ruleField: 'Part cost / margin', rowKeys: ['costHalalas', 'valuedHalalas'] },
    { ruleField: 'Estimate prices', rowKeys: ['price', 'priceHalalas'] },
  ],
  diagParts: [{ ruleField: 'Estimate prices', rowKeys: ['price', 'priceHalalas'] }],
  diagLabour: [{ ruleField: 'Estimate prices', rowKeys: ['rate', 'rateHalalas'] }],
  /* A package's line prices live on `GET /canned-jobs/:id/lines`, which
   * applies the same rule itself. */
  cannedJobs: [{ ruleField: 'Estimate prices', rowKeys: ['priceHalalas'] }],
  /* P0-2: contact details (the original gap) and, now, spend — both the
   * formatted `spent` string and the raw halalas the presenter emits beside
   * it. A technician's customer list names the cars' owners and nothing
   * more; what they have spent across the shop is the desk's figure. */
  customers: [
    { ruleField: 'Customer contact details', rowKeys: ['phone', 'email'] },
    { ruleField: 'Customer spend', rowKeys: ['spent', 'totalSpentHalalas'] },
  ],
  /* P0-2: the totals on an estimate row — the formatted `amount` and the
   * halalas breakdown — are prices, hidden from the technician by rule. RLS
   * (0171) already narrows WHICH estimates the role reads; this narrows WHAT
   * each row carries. Line unit prices live on the bespoke
   * `GET /estimates/:id/lines` route, which applies the same rule itself. */
  estimates: [
    { ruleField: 'Estimate prices', rowKeys: ['amount', 'subtotalHalalas', 'taxHalalas', 'discountHalalas', 'totalHalalas'] },
  ],
  /* Finance F1-05: a partner mirrors its customer's phone and e-mail, and
   * carries the vendor's bank details. */
  partners: [
    { ruleField: 'Customer contact details', rowKeys: ['phone', 'email'] },
    { ruleField: 'Bank account details', rowKeys: ['iban', 'bankName'] },
    { needsAny: PARTNER_FIELD_ACCESS.accounting.read, rowKeys: PARTNER_FIELD_ACCESS.accounting.fields },
    { needsAny: PARTNER_FIELD_ACCESS.registration.read, rowKeys: PARTNER_FIELD_ACCESS.registration.fields },
  ],
  /* A booking's price is an estimate before one is written, and its note is
   * the workshop's own: the customer who reads their booking gets neither
   * the note nor, through its history, an earlier one. */
  appointments: [
    { ruleField: 'Booking notes', rowKeys: ['notes'] },
    { ruleField: 'Estimate prices', rowKeys: ['estimateHalalas'] },
  ],
  serviceCatalog: [{ ruleField: 'Estimate prices', rowKeys: ['priceHalalas'] }],
  /* Salary and pay (vertical B). The raw `*Halalas` keys are already swept by
   * `GLOBAL_REDACTIONS` for the `Employee salary` rule; these entries add the
   * *formatted* strings the presenter emits beside them, so a role the rule
   * hides pay from receives neither the number nor `"8,500 SAR"` on the wire —
   * redacting one without the other would leak the value in the string. */
  employees: [{ ruleField: 'Employee salary', rowKeys: ['salary'] }],
  /* `grossHalalas` and `netHalalas` are the stored columns: they are what the
   * audit snapshots, and so the record history, carry. */
  payrollRuns: [
    { ruleField: 'Employee salary', rowKeys: ['grossPay', 'allowances', 'deductions', 'netPay', 'grossHalalas', 'netHalalas'] },
  ],
  payrollLines: [
    { ruleField: 'Employee salary', rowKeys: ['grossPay', 'allowances', 'deductions', 'netPay', 'grossHalalas', 'netHalalas'] },
  ],
  /* A technician works the follow-up list and is not given what the declined
   * work was worth. */
  declinedJobs: [{ ruleField: 'Estimate prices', rowKeys: ['value', 'valueHalalas'] }],
  /* DVHC (Sprint 2, P0). RLS's `r_self` narrows `inspection_findings` to a
   * customer's own job card — they are meant to read their own vehicle's
   * findings — but `internal_note` is the technician's shop-only note, not
   * theirs to see. Row visibility and column visibility are answering
   * different questions here, same as `customers`' phone/email above. The
   * GL-06 review notes (the technician's request to the supervisor, and the
   * supervisor's judgement) are the same kind of shop-only note. */
  inspectionFindings: [
    { ruleField: 'Inspection internal notes', rowKeys: ['internalNote', 'checkRequestNote', 'supervisorNote'] },
    /* What the customer is asked to pay for the finding. */
    { ruleField: 'Estimate prices', rowKeys: ['customerPriceHalalas'] },
  ],
  /* ── BLK-013 pack R: call center ── A caller's number is customer contact
   * data wherever it appears. Defence in depth: no role the rule hides it from
   * holds `callcenter:v` today, but a grant added later must not leak it. */
  callLogs: [{ ruleField: 'Customer contact details', rowKeys: ['phone'] }],
  /* ── end pack R ── */
}

/** Sort keys that would rank rows by a figure the role is not given: ordering
 *  payroll lines by net pay tells who earns more without showing a number. */
export const SORT_REDACTIONS: Readonly<Record<string, Readonly<Record<string, FieldGate>>>> = {
  parts: { priceHalalas: { ruleField: 'Estimate prices' } },
  cannedJobs: { priceHalalas: { ruleField: 'Estimate prices' } },
  estimates: { totalHalalas: { ruleField: 'Estimate prices' } },
  payrollRuns: { netHalalas: { ruleField: 'Employee salary' } },
  payrollLines: { netHalalas: { ruleField: 'Employee salary' } },
  declinedJobs: { valueHalalas: { ruleField: 'Estimate prices' } },
  drivers: { licenceExpiresOn: DRIVER_PAPERS },
}

/** Searched columns a role is not given: finding the row would confirm the
 *  number. The search still runs on the collection's other columns. */
export const SEARCH_REDACTIONS: Readonly<Record<string, Readonly<Record<string, FieldGate>>>> = {
  drivers: { licenceNumber: DRIVER_PAPERS },
  partners: {
    vatNumber: { needsAny: PARTNER_FIELD_ACCESS.registration.read },
    crNumber: { needsAny: PARTNER_FIELD_ACCESS.registration.read },
  },
}
