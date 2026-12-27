# ZATCA Phase 2 (Integration Phase) — design

**Status:** DRAFT: needs tax-adviser sign-off · **Owner:** Finance engineering · **Scope:** e-invoicing for SALIS AUTO under ZATCA's Phase 2: UBL 2.1 documents, the cryptographic stamp, the ICV/PIH chain, CSID onboarding, and clearance and reporting. This document describes what the system does. It is not legal or tax advice. §12 lists the decisions a tax adviser has to confirm before production use.

| Field | Value |
|---|---|
| Track | H.6 (a2-zatca), delivered in the order Z1 → Z2 → Z3 → Z4 |
| Code | `server/src/zatca/`, `server/src/routes/zatca.ts`, `server/src/routes/invoices.ts` (issue paths), `server/drizzle/0047_zatca_phase2.sql` |
| Contract | `packages/contract/src/entities/invoice.ts` (`INVOICE_STATUS_TRANSITIONS`, `INVOICE_ZATCA_TRANSITIONS`, `buyerAddress`) |
| Builds on | Batch 2's per-org `document_sequences` (0029) and org-wide invoice chain; Batch 3's transition tables and credit notes (0032) |
| Switch | `ZATCA_MODE` (default `off`). An organization signs nothing until an admin has onboarded its EGS unit. |
| Human steps [H] | Tax-adviser sign-off on §12; the real Fatoora portal OTP for each organization's onboarding |

## 1. What Phase 2 requires, in one paragraph

Every tax document an e-invoicing solution produces is a UBL 2.1 XML document. It is stamped with an ECDSA (secp256k1) signature by a key that ZATCA has certified, as a CSID. Each document carries a counter (ICV) and the hash of the previous document (PIH), so an EGS unit's output forms one tamper-evident chain. A **standard** (B2B) tax invoice must be **cleared** by ZATCA before it is given to the buyer. A **simplified** (B2C) one is given to the buyer at once and **reported** within 24 hours. The printed document carries a QR code with nine TLV fields, including the hash, the signature and the public key.

## 2. Audit of the legacy salis-gms implementation

`legacy/salis-gms` contains a Phase-2 attempt: `server/services/zatca-phase2.ts`, `zatca-signing.ts`, `server/scripts/zatca-onboard.ts` and `shared/zatcaUtils.ts`. Nothing was ported as-is. What was kept and what was replaced:

| Legacy behaviour | Finding | This implementation |
|---|---|---|
| UBL built as a template string with `toFixed(2)` on float SAR amounts | Float money; totals re-derived from floats can differ from the ledger by a halala. `InvoiceTypeCode` was 381 for everything that was not "standard", so a simplified invoice was coded as a credit note. | Built from integer halalas. The stored header is reproduced exactly (§5), and the type code and profile are separate fields (388/381/383 × standard/simplified). |
| Hash = SHA-256 of the whole XML string | Not ZATCA's hash. It must exclude `UBLExtensions`, `cac:Signature` and the QR reference, and be taken over canonical XML. | Canonical XML 1.1 over the document with the three node-sets removed (§6.1). |
| `crypto.sign('sha256', hashBytes)`, no XAdES block | The ECDSA step was right, but there was no `ds:Signature`, no `SignedProperties` and no certificate in the document. | Full XAdES-BES enveloped signature (§6.2). |
| New UUID and `ICV = 1` default on every call; PIH defaulted to the initial value | No chain at all: every invoice claimed to be the first. | ICV and PIH come from the org's locked `document_sequences` head (§9). |
| Onboarding shell-script: `openssl` to a CSR on disk; key written to `zatca-ec-key.pem`; secrets printed to stdout for pasting into env vars | Key material on disk and in terminal scrollback. One CSID for the whole deployment, not one per organization. | Per-org onboarding over the API. The CSR is built in-process (§6.4), the key is sealed at rest under an env-only KEK (§7), and no secret is ever printed or logged. |
| `submitToClearance` returned `NOT_CONFIGURED` without a CSID (fail closed) | Correct instinct, kept. | `ZATCA_MODE=off` refuses onboarding with 503. An un-onboarded org issues Phase-1 invoices exactly as before. |
| QR tag 9 read from the certificate's signature bit string | Correct, kept as an idea. | `certificateFacts().signature` (`keys.ts`), on simplified documents only. |
| No XSD validation, no independent verification, no tests against a server | — | Vendored XSDs, an independent verifier, and a local Fatoora mock over real HTTP (§11). |

## 3. Architecture

```mermaid
flowchart LR
  subgraph API["server (Fastify)"]
    ISSUE["POST /invoices/:id/issue<br/>POST /credit-notes/:id/issue"]
    ONB["/zatca/onboarding/*<br/>(admin:e, audited)"]
    SVC["ZatcaService<br/>sign · enqueue · process · drain"]
    SCHED["per-org scheduler"]
  end
  subgraph Z["src/zatca (pure)"]
    UBL["ubl.ts<br/>388/381/383"]
    X["xml.ts<br/>parse · C14N"]
    XA["xades.ts<br/>hash · XAdES · QR"]
    K["keys.ts · der.ts<br/>secp256k1 · CSR · seal"]
    CH["chain.ts<br/>v1 ↔ zatca"]
  end
  DB[("PostgreSQL<br/>invoices · credit_notes<br/>document_sequences INV-CHAIN<br/>zatca_egs_units · zatca_submissions")]
  F["Fatoora<br/>(or the local mock)"]
  WORKER["jobs/zatca-drain.ts<br/>(every 5 min, in the API)"]
  ISSUE --> SVC --> UBL --> XA --> X
  SVC --> K
  ONB --> K
  SVC <--> DB
  ONB <--> DB
  SVC -- "after commit" --> F
  ONB --> F
  SCHED --> SVC
  WORKER --> SVC
```

The `src/zatca` modules are pure: no database and no clock, except where a caller passes one in. They are tested on their own in `tests/zatca-signing.test.ts`. The service and the routes add persistence, tenancy and HTTP.

## 4. The document model (Z1)

### 4.1 Profile and type

| | Standard (`0100000`) | Simplified (`0200000`) |
|---|---|---|
| Chosen when | the invoice has a buyer VAT number | it has none |
| Tax invoice | 388, **cleared** | 388, **reported** |
| Credit note | 381, in the profile of the invoice it corrects | 381 |
| Debit note | 383 | 383 |
| Buyer | name, VAT number and national address, all required (422 if missing) | optional; an empty `AccountingCustomerParty` when none, because the UBL schema requires the element |
| QR | tags 1–8 (ZATCA stamps its own QR on the cleared copy) | tags 1–9 |

All three kinds use the UBL `Invoice` root, as ZATCA prescribes. The kind is carried only by `cbc:InvoiceTypeCode`, so one schema validates everything. Debit notes (383) are issued by `server/src/routes/debit-notes.ts` (migration `0049_debit_notes`), for additional charges on an issued invoice. A debit note is **its own receivable**, with its own total, `paid_halalas` and payments (`POST /debit-notes/:id/payments`, with an `Idempotency-Key` required). It is not folded into the invoice's balance, because an invoice's `paid`, `cancelled` and `credited` states are final, and a charge added to a paid invoice would have to reopen it. The invoice row is never touched.

Otherwise a debit note behaves like a credit note:
- it takes its invoice's profile and joins the org's ICV/PIH chain;
- a standard note is cleared synchronously and is not payable, shareable or posted until it is cleared;
- a simplified note is posted at issue and reported in the background;
- the approval ceiling applies to the invoice's running debit total.

**An issued debit note is reduced only by a credit note that references it** (migration `0051_debit_note_reversal`). `POST /debit-notes/:id/credit-notes` drafts a 381 whose BillingReference (BG-3) is the debit note's code and issue date, not the invoice's. Its lines point at the debit note's lines (`credit_note_lines.debit_note_line_id`), and it is priced from the debit note's own figures by the same cumulative differencing as an invoice credit, so partial reversals can never add up to more than the debit note. A CHECK (`credit_notes_one_reference`) makes every credit note name exactly one of an invoice or a debit note.

It is issued and refunded through the ordinary `POST /credit-notes/:id/issue` and `/refund`, which dispatch to the reversal handlers in `routes/debit-notes.ts`. Its effects (`applyDebitReversalEffects` in `accounting/credit-effects.ts`) land on the **debit note's** receivable and never touch the invoice:
- the part still owed reduces the debit note's balance (`debit_notes.credit_applied_halalas`);
- the part already paid becomes refundable on the credit note, and a refund draws only on money collected on that debit note;
- it posts Dr revenue / Dr VAT against Cr receivables and Cr Customer Refunds Payable, as an invoice credit does.

The debit note's status does not move; `issued` is final and its settlement lives in its money columns. The rules of §8.3 apply unchanged: a standard reversal waits for clearance, reserves its quantities while pending, and never applies if rejected. Lock order is debit note → credit note.

The database holds these references on its own, not just the routes:
- the new foreign keys are composite on `(org_id, id)`, so a row can never name another org's debit note or line;
- a trigger requires a credit-note line to credit a line of the document its note references, and a refund to pay back money of that document;
- once a credit note is issued or signed, its reference (BG-3) and its lines' sources are frozen, as 0041 froze its signed content.

### 4.2 Mapping from the invoice aggregate

| UBL | Source |
|---|---|
| `cbc:ID` | `invoices.code` (the org's gapless INV series, 0029) |
| `cbc:UUID` | a v4 UUID fixed at signing (`invoices.zatca_uuid`) |
| `cbc:IssueDate` / `IssueTime` | `issued_at`, as the KSA civil date and time (UTC+3, no zone suffix) |
| ICV / PIH references | the `document_sequences` INV-CHAIN head (§9) |
| Seller party | the onboarded EGS unit: registration name, VAT number, CRN, national address |
| Buyer party | `customer_name`, `buyer_vat_number`, `buyer_address` (new, 0041) |
| `cac:Delivery/ActualDeliveryDate` (KSA-5, standard 388 only) | the tax point. No separate supply date is recorded (§12 item 4). |
| Lines | `invoice_lines`: description, exact 3-decimal quantity, net unit price |
| `cac:AllowanceCharge` | the header discount. Also the rounding adjustment, if any (§5.3). |
| Two `cac:TaxTotal` | tax-currency total, then document-currency total with its `TaxSubtotal` (category S, 15.00) |
| `cac:LegalMonetaryTotal` | derived to reproduce the stored header (§5) |
| 381: `BillingReference`, `PaymentMeans/InstructionNote` | `credit_notes.invoice_code`, `reason` (KSA-10). Payment means code 10 by default. |

The element order is the XSD's sequence. Every generated document, unsigned and signed, in all four shapes, is validated against the vendored schemas (§4.3) in the tests.

### 4.3 Vendored schemas

`server/src/zatca/xsd/` holds `maindoc/UBL-Invoice-2.1.xsd` and its import closure from the OASIS UBL 2.1 distribution: the common aggregate, basic and extension components, the qualified and unqualified data types, CCTS, and the signature, XAdES 1.3.2/1.4.1 and XML-DSig modules. The extension content is validated laxly, so the signature block is schema-checked too. Validation runs libxml2 compiled to WebAssembly (`xmllint-wasm`), so it needs no system package. Schema validity is necessary but not sufficient: ZATCA's BR-KSA business rules are the authority's to apply, and they are exercised by the compliance checks and the sandbox (§10).

## 5. Money: halala-exact (Z1)

### 5.1 The rule

Every figure is an integer count of halalas until it is printed. Printing (`sar()`) is integer arithmetic, never `toFixed` on a float. The document is **derived from the stored header** (`subtotal`, `discount`, `tax`, `total`), not recomputed beside it. `ublTotals()` throws `ZatcaTotalsError`, and the issue route returns 422 with the invoice still a draft, if:

- the header does not satisfy `subtotal − discount + tax = total`, or
- the lines cannot be the header's lines (a difference of more than half a halala per line).

### 5.2 Line figures

For each line, `LineExtensionAmount = qty × price`, exact in milli-halalas and rounded half-up once. The line's informative VAT (KSA-11) is that amount × 15 %, rounded half-up, and `RoundingAmount` (KSA-12) is their sum.

### 5.3 The one rounding divergence, and how it is carried

UBL requires the document's `LineExtensionAmount` to be the exact sum of the rounded line amounts (BR-CO-10). `computeInvoiceTotals` instead rounds the subtotal **once**, over the exact milli-halala sum: that is how 500 fractional lines avoid drifting by 500 halalas, and it is the figure in the ledger. The two differ only when quantities have three decimals. Example: three lines of 0.7 × 45 halalas are 31.5 each, which round to 32 each (96 in all), while the subtotal is 94.5, which rounds once to 95.

The difference is carried as a **document-level allowance** (when the lines round up) or **charge** (when they round down), with the reason "Rounding adjustment". With it, `TaxExclusiveAmount`, `TaxAmount` and `PayableAmount` are exactly the stored figures. A warning is recorded on the invoice (`zatca_messages`). This case is covered in both the unit tests and the e2e tests.

### 5.4 Credit-note VAT

A credit note reverses a proportional share of its invoice's **own** VAT (`creditedTotals`), not "taxable × 15 %". The two can differ by one halala. The stored (ledger) amount is printed, with a warning. It is never silently changed.

## 6. The cryptographic stamp (Z2)

### 6.1 Canonicalisation and the invoice hash

`xml.ts` is a small, deliberately narrow XML toolkit:

- **Parser.** It refuses a DOCTYPE, so there are no DTDs, external entities or entity expansion. It accepts only the five predefined entities and character references, and refuses processing instructions inside the document.
- **Canonical XML** in its inclusive and exclusive forms, and namespace resolution by URI rather than by prefix.

For documents without `xml:id`/`xml:base`, which covers everything this system produces or accepts, C14N 1.0 and 1.1 are byte-identical.

**Invoice hash.** Remove `ext:UBLExtensions`, `cac:Signature` and the `cac:AdditionalDocumentReference` whose `cbc:ID` is `QR`, canonicalise (inclusive), SHA-256, then base64. The signature's own `ds:Transforms` state exactly that.

Documents are generated **compact**, with no indentation text nodes, and stored as their canonical bytes. The stored, hashed and transmitted document is therefore one string, and removing the three node-sets leaves no stray whitespace. Any conformant tool recomputes the same hash.

### 6.2 XAdES-BES and the signature value

`xades.ts` writes the enveloped signature in `ext:UBLExtensions` as ZATCA's specification lays it out:

- `sig:UBLDocumentSignatures`, containing `sac:SignatureInformation` and `ds:Signature Id="signature"`;
- the C14N 1.1 canonicalization method and ECDSA-SHA256 signature method;
- two references: the invoice, with the three XPath transforms and C14N 1.1, and `#xadesSignedProperties`;
- `KeyInfo/X509Certificate`, and `xades:QualifyingProperties/SignedProperties` carrying the signing time, the certificate digest and the issuer and serial.

Three ZATCA-specific points, each reproduced from the ZATCA SDK's behaviour and each checked by the independent verifier:

1. **The signature value is ECDSA-SHA256 over the 32 raw bytes of the invoice hash.** Generic XML-DSig would sign the canonical `SignedInfo`; ZATCA's profile signs the invoice hash.
2. **The SignedProperties digest** is base64 of the **hex** SHA-256 of the element's **exclusive** canonical form. The exclusive form is what places the `ds` namespace declarations where the SDK's template has them.
3. **The certificate digest** is base64 of the hex SHA-256 of the base64 certificate text (not of the DER).

`X509IssuerName` is written in RFC 4514 order: `CN=…, DC=…`.

### 6.3 The Phase-2 QR

TLV entries, each with a single length byte (a value over 255 bytes is refused with 422, never truncated):

| Tag | Content |
|---|---|
| 1 | seller name |
| 2 | VAT number |
| 3 | `IssueDate` + `T` + `IssueTime` |
| 4 | total with VAT |
| 5 | VAT total |
| 6 | invoice hash |
| 7 | signature value (base64) |
| 8 | public key (DER SPKI) |
| 9 | the CA's signature over the stamp certificate (simplified documents only) |

The QR reference is excluded from the hash, as the specification requires.

### 6.4 Keys and the CSR

Signing always uses the **document's** organization (its unit, its seller identity, its chain), never the caller's. A platform-scoped issuer therefore cannot sign one org's invoice with another org's key.

The key is secp256k1, generated by Node's crypto. The CSR is a PKCS#10 request built in-process by a small DER encoder (`der.ts`), with:

- **Subject:** `C=SA, OU=<unit>, O=<taxpayer>, CN=<EGS name>`.
- **Extensions**, carried in the `extensionRequest` attribute:
  - the certificate template name (`1.3.6.1.4.1.311.20.2`): `TSTZATCA-Code-Signing`, `PREZATCA-Code-Signing` or `ZATCA-Code-Signing`, per environment;
  - a `subjectAltName` directory name holding the SN (`1-<solution>|2-<model>|3-<serial>`), UID (VAT number), title (the `1100` invoice-type flag), registeredAddress and businessCategory.

The CSR is signed ECDSA-SHA256. OpenSSL verifies it and reads every field back in the tests.

## 7. Secrets (Z2)

- **Only the key-encryption key comes from the environment:** `ZATCA_KEY_ENCRYPTION_KEY`, 32 bytes in base64, declared in `integrations/config.ts` with no default literal. Unset, `zatcaConfigured` is false and every ZATCA route answers 503, naming the missing key but never its value.
- **Per-org key material** is generated during onboarding and stored only as AES-256-GCM ciphertext in `zatca_egs_units.*_sealed`. This covers the EGS private key and both CSID secrets. The GCM additional data binds each ciphertext to its organization and purpose, so a value copied to another org's row, or to another column, does not decrypt. A CHECK constraint refuses an unsealed value, and a trigger makes the key immutable once written.
- **Nothing prints.** Decryption yields a `KeyObject`, or a `Sealed` wrapper whose `toJSON`, `toString` and `inspect` all render `[redacted]`, so a key that reaches a log line or an audit blob by accident prints nothing. Other layers add to this:
  - the request logger already redacts `body.otp`;
  - the audit scrubber redacts `token`, `secret` and `otp`;
  - the onboarding responses are shaped by `presentUnit`, which omits every sealed field and token;
  - the tests assert that no key, token, secret or OTP reaches a response or the audit log.
- **Rotating the KEK** means decrypting and re-sealing each org's `*_sealed` columns with the new key. That is an operations script to write before the first rotation (§13). **Losing the KEK** means every organization must re-onboard. Store it in the deployment's secret manager.

## 8. Lifecycle (Z3)

### 8.1 Joined into the invoice transition table

The contract already forecast this: `pending_clearance`, `cleared`, `reported` and `rejected`. They are split across two declared tables, both enforced by `checkTransition` and both in `LIFECYCLES`. The split exists because `cleared` and `reported` are facts about the authority, while the invoice `status` column is about money.

**Invoice `status` (payment lifecycle).** New states: `pending_clearance` and `rejected`.

```
draft ──issue (Phase 1, or simplified)──▶ unpaid ─▶ partial / paid / overdue / credited
draft ──issue (standard, onboarded)─────▶ pending_clearance ──cleared/reported──▶ unpaid
                                                     └──rejected──▶ rejected ──▶ cancelled
```

**`zatca_status` (the authority).** Declared as `INVOICE_ZATCA_TRANSITIONS`:

```
pending_clearance ─▶ cleared | reported (clearance switched off) | rejected
pending_reporting ─▶ reported | rejected
cleared, reported, rejected: final
```

A cleared invoice is therefore `unpaid` with `zatcaStatus = cleared`. Putting `cleared` in the payment column would have to be undone by the first payment. And a B2C invoice paid at the counter before it is reported (the normal case in a workshop) could never record that it was reported.

### 8.2 Not shareable, not payable and not posted until cleared

A standard invoice in `pending_clearance` or `rejected` is withheld in three ways:

- It **takes no payment.** `checkPayment` refuses it with a sentence saying why, and the table has no edge from those states.
- Its **QR is withheld** on the wire, by `zatcaShareable()` in both the registry presenter and the credit-note presenter.
- `GET /zatca/documents/:type/:id` answers **409**. Once the invoice is cleared, the same route serves the authority's cleared copy.

It also **posts nothing to the ledger** until cleared. The Dr receivable / Cr revenue / Cr VAT entry is made in the same transaction that records the clearance, because until then it is not a tax invoice. A rejected invoice never reached the ledger. It is voided with `POST /zatca/invoices/:id/cancel` (reason required, audited), and the corrected supply is invoiced anew under the next ICV. Resubmitting the identical signed document would only be rejected again.

A simplified invoice is shareable and payable at once. It is posted at issue, as before, and reported in the background.

### 8.3 Credit notes

An onboarded org's credit note is a signed 381 in the same ICV/PIH chain (§9). It takes the profile of the invoice it corrects, and it is cleared (synchronously) or reported like an invoice. Its `status` stays `draft → issued | cancelled`, and its authority state is `credit_notes.zatca_status`. Its QR is withheld until a standard note is cleared.

**A standard credit note's effects wait for clearance, as a standard invoice's posting does.** `server/src/accounting/credit-effects.ts` is the one function that applies a credit note:
- it reduces the invoice's receivable, or makes the already-paid part refundable;
- it moves the invoice's credited figures and status;
- it posts the proportional reversal.

The issue route calls it at issue for every note that is a tax document the moment it is issued: all notes of an org that isn't onboarded, and every simplified note. For a standard note of an onboarded org, the ZATCA queue calls it when ZATCA clears the note, or reports it if clearance is switched off.

- **While the note is pending clearance**, it is signed and chained but moves no money. Its applied/refundable split is 0/0 (migration `0050_credit_note_clearance` admits that only while the note is pending or rejected).
- **Its quantities are reserved.** `creditedByLine` counts it, so a competing note cannot over-credit.
- **Its total counts towards the approval ceiling's running total**, so notes waiting on clearance cannot be used to get round the ceiling.
- **The split is decided at clearance**, against the invoice's payments at that moment. A payment made while the note waited is correctly treated as paid, so that part becomes refundable.
- **A rejected note never applies.** Its quantities are released, so the supply can be credited again by a new, compliant note.

Lock order is invoice → credit note in every path, the queue included (`db/document-sequences.ts`).

**The VAT return follows the same rule** (`GET /accounting/tax/return`). A standard invoice, credit note or debit note that is pending clearance or was rejected contributes nothing. Debit notes add output VAT at their own tax point, and credit notes subtract it at theirs, so a debit note and its full reversal net to zero.

## 9. The chain: ICV, PIH, and migrating it forward (Z2)

### 9.1 One head, org-wide, locked

Batch 2 made the chain head org-wide: `document_sequences` row `INV-CHAIN`, locked by an upsert and held until commit. This track reuses it and adds the ICV. `lockChain()` returns both the previous hash and the incremented `last_value`, and that count is the ICV of the document being chained. As a result:

- concurrent issuers queue on one row;
- ICVs are gapless, because a rolled-back issue returns both its number and its hash;
- the head never forks per branch.

For an onboarded org, credit notes take the same head: ZATCA numbers every document an EGS unit signs in one sequence. The lock order is unchanged: document row(s) → INV-CHAIN → chart of accounts → JE sequence.

### 9.2 Two recipes, one chain

| Scheme | Who | `hash_self` |
|---|---|---|
| `v1` | every invoice issued before the org's onboarding (and every invoice of an org that never onboards) | `sha256hex(hash_prev \| id \| code \| customer_name \| total \| tax)`, re-derived from the row |
| `zatca` | every document signed under a CSID | the base64 ZATCA invoice hash of the stored `signed_xml` |

**Migration 0041 does not rewrite a single issued invoice.** It adds `hash_scheme = 'v1'`, and an `icv` in chain order, to every already-hashed invoice. Existing triggers are suspended for that one metadata write, so no row's `version` moves.

- **Chain order is the hash linkage, not the clock.** A recursive walk follows `hash_prev → hash_self` from each org's genesis. `issued_at` is a clock read on whichever instance served the request, so neighbours can be skewed by it. It is used only to break ties between siblings at a pre-0029 fork, and to order rows whose parent is missing, which go last.
- **The head is reconciled.** It is set to the chain-order tip: the highest ICV and that row's hash. 0029's resync had seeded the head from the latest `issued_at`, which under skew is an interior invoice; the next issue would then have forked the chain. The migration test covers exactly that case.
- **Chained and signed rows are immutable** by trigger. `hash_self`, `hash_prev`, `icv`, `hash_scheme`, `signed_xml`, `zatca_uuid`, `zatca_profile` and `qr_code` cannot be rewritten once set. It is a trigger, not a REVOKE, because `migrate.ts` re-grants on every run. The authority's answer (status, cleared XML, messages) stays writable. EGS units cannot be deleted, only revoked.

**The bridge.** A v1 head is 32 digest bytes written as hex, and a PIH is a digest written as base64. So the first Phase-2 document's PIH is the last v1 hash's bytes, re-encoded (`pihOf`). The chain is cryptographically continuous across the change of recipe. `tests/zatca-chain-migration.test.ts` proves this on a database built to 0040 with a real v1 chain and then migrated. `tests/zatca-e2e.test.ts` proves it across the first signed invoice.

### 9.3 Verification

`GET /zatca/chain/verify` needs `audit:v` and an organization-wide role; a branch-scoped view of the chain is a different chain. It walks every chained invoice and credit note in ICV order and checks each of the following, naming every break:

- the ICVs are contiguous from 1;
- `hash_prev` equals the previous document's `hash_self`;
- a v1 hash re-derives from the row;
- a zatca document's stored XML verifies (digest, ECDSA, SignedProperties, certificate digest, QR);
- the XML's hash, ICV, PIH and UUID match the row;
- the head's hash and count match the last document.

Chains that forked before 0029 were never repaired (0029's header says so). The verifier reports those forks as breaks rather than hiding them.

## 10. Onboarding and submission (Z3)

### 10.1 CSID onboarding: per org, admin-only, audited

| Step | Route | Unit status after |
|---|---|---|
| Key + CSR | `POST /zatca/onboarding/csr` (seller registration and address, EGS serial). The seller VAT number must be the org's registered one. | `csr_generated` |
| Compliance CSID | `POST /zatca/onboarding/compliance-csid` `{ otp }`: the **portal OTP is the human step [H]** | `compliance_issued` |
| Compliance checks | `POST /zatca/onboarding/compliance-checks`: signs and submits a tax invoice, credit note and debit note for each enabled profile (six for `1100`), signed with the compliance certificate and chained among themselves from the initial PIH. They are samples, not the org's invoices. | `compliance_checked` (only if all pass) |
| Production CSID | `POST /zatca/onboarding/production-csid` | `active`: the org signs from now on |
| Revoke | `POST /zatca/onboarding/revoke` `{ reason }` | `revoked` (final; onboard a new unit) |

Every step requires `admin:e` (owner, superadmin and the QA role) and refuses unless the previous step has completed. Every step writes an audit row without its secrets. `GET /zatca/status` (`admin:v`) shows the mode, the missing configuration, the unit (never its secrets) and the queue counts. There is at most one live unit per org (a partial unique index), and the unit rows are FORCE-RLS org-scoped.

### 10.2 Clearance, reporting and the durable queue

Every signed document gets one `zatca_submissions` row, **in the transaction that signs and chains it**, so a document cannot be issued without a record that it must reach ZATCA. The row names the EGS unit that signed the document. The document is submitted under that unit's CSID even if the unit has since been revoked and another onboarded, because the XML carries its certificate. The queue is org-level, like the chain, so reading it or draining it needs an organization-wide role. Submission happens outside any transaction:

1. A short transaction leases the row: a compare-and-set on `next_attempt_at` that pushes it past the HTTP timeout, and bumps `attempts`.
2. The Fatoora call is made with no lock held. The chain head is never held across a network call.
3. A second short transaction applies the answer.

Each answer is classified by the client (`fatoora.ts`):

| Answer | Outcome | Effect |
|---|---|---|
| 200/202 CLEARED or REPORTED | accepted | final: document → cleared/reported; the invoice → `unpaid` and posted (standard) |
| 400 NOT_CLEARED / NOT_REPORTED | rejected | final: document and invoice → rejected |
| 303 on clearance | clearance off | report instead, now |
| network failure, timeout, 401/403, 429, 5xx | retry | stays pending. Backoff 30 s, 1 min, 2 min … capped at 1 h. |

Clearance runs **synchronously**: the issue route submits right after its commit and answers with the outcome. If ZATCA is unreachable, the invoice stays `pending_clearance` and the queue retries it. Reporting is scheduled at once in the background, with the 24-hour deadline recorded on the row (`deadline_at`).

Retries are driven two ways:

- an in-process per-org timer, where a new document pre-empts an older one's backoff;
- a worker in the API (`server/src/jobs/zatca-drain.ts`), ten seconds after start and then every five minutes, which is what survives a restart. One short read under a `platform` principal lists the org ids with something due, as the other scheduled jobs do; each org is then drained under its own tenant context. It takes no job lease, because a lease would hold a transaction open across the network call, and step 1 already stops two API copies sending one document twice. It starts only when ZATCA is configured.

`npm run zatca:drain` runs the same pass by hand.

A settled submission is immutable (enforced by a trigger).

`POST /zatca/submissions/drain` (`invoices:e`) submits the org's due rows on demand. `GET /zatca/submissions` lists them.

## 11. Verification strategy (Z4)

| What | How |
|---|---|
| Schema validity | Every generated document (388/381/383 × standard/simplified; unsigned and signed) against the vendored XSDs. A deliberately invalid document must fail. |
| Signature | **Independent verifier** (`tests/zatca/independent-verifier.ts`), which shares no code with `src/zatca`: xmldom parser, libxml2 C14N (`xmllint --c14n`) cross-checked with xml-crypto's C14N, xml-crypto's exclusive canonicaliser, and Node's X.509. It checks the digest, the ECDSA signature, the SignedProperties and certificate digests, the issuer and serial, and QR tags 1–9 against the document. |
| CSR and certificate | the OpenSSL CLI (`openssl req -verify`, `openssl x509`) |
| End to end | `tests/zatca-e2e.test.ts` against PostgreSQL and the **local Fatoora mock**, a real HTTP server (`src/zatca/mock/fatoora.ts`). It issues certificates from its own CA, requires the OTP and the compliance request id, schema-validates and signature-verifies every submission, checks that the signer is the authenticating CSID, and refuses the wrong profile on the wrong endpoint. Faults (5xx, dropped connection, rejection, clearance off) are injected to drive the queue. |
| The migration | `tests/zatca-chain-migration.test.ts`: build to 0040, add a real v1 chain, apply 0041, verify. |
| The real sandbox | `npm run zatca:sandbox -- --org <id> … --confirm` (opt-in; never in CI; `--dry-run` calls and writes nothing). It runs key → CSR → compliance CSID → six compliance checks → production CSID for one organization, against the environment in `ZATCA_MODE`, seals the result into that organization's `zatca_egs_units` row and prints no secret. The commands are in [`zatca-sandbox-onboarding.md`](../gov-access/zatca-sandbox-onboarding.md). The developer portal answers with a fixed test certificate, so signature warnings there are expected; `simulation` is the meaningful rehearsal. |

The mock is not ZATCA. It applies no BR-KSA business rules. Passing it proves the protocol, the cryptography and the state machine, not tax-rule conformance. Tax-rule conformance comes from the compliance checks against the real sandbox, and from §12.

## 12. For the tax adviser: decisions to confirm [H]

1. **Profile rule.** A buyer VAT number makes an invoice standard (cleared); its absence makes it simplified. Should a B2B buyer without a VAT number, identified by CRN or other ID, be treated as standard?
2. **Rounding adjustment (§5.3).** Carrying the per-line rounding difference as a document-level allowance or charge named "Rounding adjustment". Confirm that ZATCA accepts a document-level **charge**, for the rare case where the lines round down.
3. **Credit-note VAT (§5.4).** Printing the ledger's proportional VAT, which may be one halala from taxable × 15 %.
4. **Supply date (KSA-5)** is the tax point, because the system records no separate delivery date. Is the job card's completion date the better value? The VAT return has the same question for its period, with three others: `docs/gov-access/zatca-tax-mode.md` §4a.
5. **Chain continuity at onboarding (§9.2).** The first signed document continues the org's existing ICV numbering, and its PIH is the last Phase-1 invoice's hash, rather than restarting at ICV 1 with the initial PIH. The alternative is a one-line change in `pihOf`.
6. **Rejected documents stay in the chain.** A rejected invoice keeps its ICV, and the next document's PIH is its hash. Confirm this against ZATCA's current guidance.
7. **Standard documents post to the ledger at clearance, not at issue (§8.2, §8.3).** This covers invoices, credit notes and debit notes. Simplified documents post at issue.
8. **Times.** `IssueTime` and QR tag 3 are KSA civil time without a zone suffix.
9. **Payment means** defaults to code 10 (cash) on credit and debit notes. Should it follow the refund method?

The **real onboarding OTP** for each organization comes from the Fatoora portal and is entered by that organization's admin. No code path fabricates one.

## 13. Known gaps and follow-ups

- **Debit notes.** A debit note is a separate receivable from the invoice. The app has no screen yet that shows an invoice together with its notes' balances, or that drafts a debit-note reversal (the API exists, §4.1).
- **KEK rotation script** (§7): decrypt and re-seal every org's sealed columns.
- **Certificate renewal.** CSIDs expire (`certificate_expires_at` is stored). The renewal flow (`PATCH /production/csids`) is not built, and neither is an alert ahead of expiry.
- **Reporting deadline breach.** A submission still pending past `deadline_at` should raise an alert. Today it is only visible in `GET /zatca/submissions`.
- **Cleared copy.** The authority's cleared XML is stored and served. Printing the invoice from it, with ZATCA's own QR, is for the invoice-print work.
- **App screens.** The API is complete: the new statuses are in the shared contract, and the app typechecks with them. The onboarding and queue screens, with their bilingual copy, are for the frontend track.

[← Documentation index](../00_DOCUMENT_CONTROL/DOCS_INDEX.md)
