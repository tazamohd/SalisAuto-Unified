# ZATCA sandbox onboarding — the owner's checklist

Written by **MVP-17** (2026-12-22), for tasks **7.1.2** (the CSR and the compliance CSID) and **7.1.3** (the
compliance checks). The decision pack is [`docs/gov-access/zatca-tax-mode.md`](zatca-tax-mode.md); the design is
[`docs/26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md`](../26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md). The register row is
**G-06** (ZATCA e-invoicing).

**Status: nothing in this file has been run against ZATCA.** No Fatoora endpoint was called by the work that wrote it,
no OTP was obtained, no CSID was issued, and no compliance check was answered by the authority. The mock in
`server/src/zatca/mock/fatoora.ts` is not ZATCA: it applies no BR-KSA business rule, so passing it proves the
protocol, the cryptography and the state machine, and nothing about tax-rule conformance. What is here is the path, and
the commands, for the owner — the only person who holds the Fatoora portal credentials — to walk it.

---

## 1. What is built, and what is left for the owner

| # | Step | Where it is | State |
|---|---|---|---|
| 1 | The EGS key and the CSR, with the seller's VAT and CR numbers read from the organization's own record | `POST /zatca/onboarding/csr` | **Built and tested** (`server/tests/zatca-e2e.test.ts`, `server/tests/zatca-seller-identity.test.ts`) |
| 2 | The compliance CSID: the CSR plus the portal's OTP | `POST /zatca/onboarding/compliance-csid` | **Built and tested**, against the mock |
| 3 | The compliance checks: a tax invoice, a credit note and a debit note, per profile | `POST /zatca/onboarding/compliance-checks` | **Built and tested** against the mock — six of six samples pass there (`server/tests/zatca-compliance-checks.test.ts`) |
| 4 | The production CSID, which the compliance checks gate | `POST /zatca/onboarding/production-csid` | **Built and tested**, against the mock |
| 5 | **Running steps 1–4 against the real Fatoora sandbox, and the answers** | — | **The owner's alone.** It needs the portal credentials and a real OTP. |
| 6 | A tax adviser's opinion on the nine questions in the design doc §12 | — | **The owner's alone** (P-15) |

Steps 1–4 are reachable two ways: the settings screen (Settings → E-invoicing), which an administrator drives, and
the script below, which an operator drives from a terminal and which is reproducible and reviewable.

---

## 2. The environment the deployment must have

These are the deployment's variables, not the script's. They are read by `server/src/integrations/config.ts`.

| Variable | Value for the sandbox | Why |
|---|---|---|
| `ZATCA_MODE` | `sandbox` (the developer portal) or `simulation` (the meaningful rehearsal) | Which Fatoora environment the requests go to. `off` submits nothing; `production` is an administrator's onboarding, not a script's. |
| `ZATCA_API_BASE` | leave unset for the default; set it to override | The Fatoora base URL. Unset, the mode's published URL is used. |
| `ZATCA_KEY_ENCRYPTION_KEY` | `openssl rand -base64 32` — **generated once, kept in the deployment's secret store, never in the repository** | Seals each organization's EGS private key and both CSID secrets at rest. **Losing it means every organization must re-onboard**; leaking it means every organization's key is readable. |
| `ZATCA_HTTP_TIMEOUT_MS` | the default (15 s) | The per-call timeout. |
| `DATABASE_URL` | the deployment's own | The database the sealed CSID lands in. |

The key-encryption key is the only secret this deployment holds for ZATCA. It is not the same key as
`AUTH_ENCRYPTION_KEY` and it does not rotate with it.

---

## 3. What the organization must record first

**Settings → Organization**: the organization's **real** VAT registration number and its **commercial registration
(CR)** number. These are what a CSR certifies, and they are read from this row — they are never typed into a CSR
request, and the request is refused if the body names a different number.

The onboarding refuses, before anything is sent:

| Problem | What it means | Who fixes it |
|---|---|---|
| `vat_missing` | no VAT registration number is recorded | the organization's admin |
| `vat_invalid` | not 15 digits beginning and ending with 3 | the organization's admin |
| `vat_test_number` | a published sample or demo number (`ZATCA_TEST_VAT_NUMBERS`: `300000000000003`, `399999999900003`, `300123456700003`) — a certificate issued for one of these certifies a registration the organization does not hold | the organization's admin, with the real number |
| `cr_missing` | no CR number is recorded | the organization's admin |
| `cr_invalid` | not 10 digits | the organization's admin |
| `cr_test_number` | the placeholder `0000000000` (`ZATCA_TEST_CR_NUMBERS`), which has ten digits but is no registration | the organization's admin, with the real number |

The sample/demo numbers and the placeholder CR are tolerated **only** against the mock and the developer portal, whose certificates certify
nothing. Against `simulation` and `production` they are refused.

---

## 4. The script: the exact commands

```bash
cd server
npm run zatca:sandbox -- --help
```

### 4.1 The dry run — no network, no writes

```bash
cd server
ZATCA_MODE=sandbox \
npm run zatca:sandbox -- \
  --org 01JXXXXXXXXXXXXXXXXXXXXXX \
  --common-name "SalisAuto-EGS-1" \
  --organizational-unit "Riyadh Main" \
  --egs-serial "1-SalisAuto|2-Server|3-00000001" \
  --location "Riyadh" \
  --industry "Automotive" \
  --invoice-type 1100 \
  --street "King Fahd Road" \
  --building-number 1234 \
  --district "Olaya" \
  --city "Riyadh" \
  --postal-code 12345 \
  --dry-run
```

It prints the organization, the seller identity it will certify, the address, the target URL and the four steps — and
stops. It reads the organization's row and nothing else, calls nothing and writes nothing.

### 4.2 The run

Type the OTP at a prompt first, so it is not shown and does not land in the shell's history:

```bash
read -rsp "Fatoora OTP: " ZATCA_SANDBOX_OTP && export ZATCA_SANDBOX_OTP
```

Then run the walk. **`--confirm` is required**: without it the script refuses to call anything.

```bash
cd server
ZATCA_MODE=sandbox \
npm run zatca:sandbox -- \
  --org 01JXXXXXXXXXXXXXXXXXXXXXX \
  --common-name "SalisAuto-EGS-1" \
  --organizational-unit "Riyadh Main" \
  --egs-serial "1-SalisAuto|2-Server|3-00000001" \
  --location "Riyadh" \
  --industry "Automotive" \
  --invoice-type 1100 \
  --street "King Fahd Road" \
  --building-number 1234 \
  --district "Olaya" \
  --city "Riyadh" \
  --postal-code 12345 \
  --confirm
```

Clear the OTP afterwards:

```bash
unset ZATCA_SANDBOX_OTP
```

- `--org` is the organization's id. Read it from `GET /api/v1/zatca/status` (as an admin) or from the database.
- `ZATCA_SANDBOX_OTP` is the code the organization's own admin took from the Fatoora portal. `--otp` takes it too, but
  leaves it in the shell's history. The
  developer portal publishes a fixed test OTP of its own; `simulation` and `production` need the real one. **The OTP
  is used once and stored nowhere** — it is not written to the database, not to the audit log and not to the console.
- `--egs-serial` is `1-<solution>|2-<model>|3-<serial>`, exactly as Fatoora reads it.
- `--invoice-type 1100` enables both profiles, so the samples cover a standard **and** a simplified invoice, credit
  note and debit note. `1000` is standard only, `0100` simplified only.

**What it prints**, and nothing more:

```
organization   <name> (<org id>)
seller VAT     <the organization's VAT number>
seller CR      <the organization's CR number>
address        <street>, <building>, <district>, <city> <postal code>
target         https://gw-fatoora.zatca.gov.sa/e-invoicing/developer-portal
steps          csr → compliance_csid → compliance_checks → production_csid

✓ csr                 csr_generated
✓ compliance_csid     compliance_issued  (ISSUED)
✓ compliance_checks   6/6 accepted       compliance_checked
✓ production_csid     active             certificate <serial>

The unit is active. The CSID token and secret are sealed in the database.
```

Exit codes: **0** done · **1** ran and something failed · **2** refused to run (a missing flag, a mode this script
does not drive, no `--confirm`).

### 4.3 If a step fails

The unit stays where it was, and `GET /zatca/status` says which step got that far:

| Unit status | What happened | What to do |
|---|---|---|
| `csr_generated` | the CSR is fine; the OTP or the authority refused the compliance CSID | check the OTP and the environment, then run again — the unfinished attempt is retired and a new key is generated |
| `compliance_issued` | the compliance CSID was issued; a sample did not pass | read the per-sample errors the script prints, fix the cause, run again |
| `compliance_checked` | every sample passed | ask for the production CSID |

---

## 5. The request sequence, for the settings screen

The same four steps over HTTP, as an administrator walks them. Every step needs `admin:e` and refuses unless the
previous one has completed; every step writes an audit row without its secrets.

```bash
# 1 — the key and the CSR. The VAT and CR numbers come from the organization's record.
curl -sS -X POST "$API/api/v1/zatca/onboarding/csr" \
  -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"commonName":"SalisAuto-EGS-1","organizationalUnit":"Riyadh Main",
       "egsSerialNumber":"1-SalisAuto|2-Server|3-00000001","location":"Riyadh",
       "industry":"Automotive","invoiceType":"1100",
       "seller":{"address":{"street":"King Fahd Road","buildingNumber":"1234",
               "district":"Olaya","city":"Riyadh","postalCode":"12345"}}}'

# 2 — the compliance CSID: the CSR plus the portal's OTP.
curl -sS -X POST "$API/api/v1/zatca/onboarding/compliance-csid" \
  -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"otp":"123456"}'

# 3 — the compliance checks: six signed samples.
curl -sS -X POST "$API/api/v1/zatca/onboarding/compliance-checks" \
  -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{}'

# 4 — the production CSID. The unit becomes active and signs from now on.
curl -sS -X POST "$API/api/v1/zatca/onboarding/production-csid" \
  -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{}'
```

The script in §4 does the same four steps in one command, with the same rules and the same sealing.

---

## 6. The compliance checks (7.1.3): what they are, and what to record

ZATCA reads three documents before it issues a production CSID: a **tax invoice** (388), a **credit note** (381) and a
**debit note** (383), each signed with the *compliance* CSID and chained among themselves from the initial PIH. They
are samples — not the organization's invoices, not in the organization's chain — and they never enter the ledger, the
chain or the submission queue.

With `--invoice-type 1100` there are **six**: an invoice, a credit note and a debit note for the standard profile, and
the same three for the simplified profile. Each of the three document types is present in both profiles.

**What the local mock answers** (the run in `server/tests/zatca-compliance-checks.test.ts`): **six accepted, none
rejected, no errors, no warnings** — two of each document type. That is the shape of a passing run; it is *not* a
statement that ZATCA accepts them.

**What to record from the real run**, per sample: the sample's label, the outcome, the status, every warning and every
error. Warnings are not failures — the developer portal answers every CSR with a fixed test certificate that does not
certify our key, so signature and certificate warnings there are expected and are not a reason to stop.

**Two things to watch on the real run**, which the mock cannot show:

1. **The seller's VAT number must be the organization's real registration.** The developer portal accepts a test number;
   `simulation` and `production` do not, and the certificate is issued for the registration on the CSR.
2. **The sample buyer's VAT number is a published sample.** The standard-profile samples are addressed to
   `300000000000003`, ZATCA's own SDK sample buyer. If the authority refuses it, the standard samples will be refused
   with it — that is a question for the tax adviser, not a code change, and it is recorded here rather than guessed at.

---

## 7. The CSID and the secrets: where they live, and where they must not

| Thing | Where it is | Where it must never be |
|---|---|---|
| The EGS private key | `zatca_egs_units.private_key_sealed` — AES-256-GCM, bound to the organization as additional authenticated data | the repository, a log, a response, a screenshot |
| The compliance CSID secret | `zatca_egs_units.compliance_secret_sealed` | as above |
| The production CSID secret | `zatca_egs_units.production_secret_sealed` | as above |
| The CSID token (the certificate) | `zatca_egs_units.compliance_token` / `production_token` | a response body, an audit payload |
| The key-encryption key | the deployment's secret store | the repository, the database, a backup of this document |
| The OTP | nowhere — used once, stored nowhere | the repository, the database, the audit log, a shell history file |

The seal is bound to the organization: a ciphertext copied into another organization's row does not open. A wrong
key-encryption key, a wrong organization, a wrong column and a tampered row all fail with the same message, and none of
them opens anything.

The API never returns a token, a secret or the private key: the unit is presented as `hasComplianceCsid`,
`hasProductionCsid` and a certificate's issuer, serial and expiry.

---

## 8. What to file as evidence

Per organization, after a successful run:

| # | Evidence | Where from |
|---|---|---|
| 1 | The mode, `configured: true`, `missing: []`, `seller.problems: []` | `GET /zatca/status` |
| 2 | The unit id and its status at each step | `GET /zatca/status` |
| 3 | The compliance request id and the disposition message | the `compliance-csid` answer |
| 4 | Every compliance-check result, including warnings | the `compliance-checks` answer |
| 5 | The certificate's issuer, serial and expiry | the `production-csid` answer |
| 6 | The audit rows for the four steps | the audit log, `entity = 'zatca_egs_unit'` |

**Redaction rules for everything filed**: no OTP, no CSID token, no sealed secret, no key-encryption key, no private
key, no buyer's national address in full. Keep the request ids, the statuses and the serial numbers — those are the
point.

**Do not manufacture a rejection or a retry against the real authority.** A refusal is recorded against the taxpayer.
Take that evidence from the mock suite (`server/tests/zatca-e2e.test.ts`, "a rejection" and "the durable queue"), or
from a genuine refusal the portal returns.

---

## 9. What is still the owner's alone

| Ref | Question | Who answers |
|---|---|---|
| P-15 | The tax adviser's opinion on the nine questions in the design doc §12 | Qualified tax adviser |
| P-16 | The ZATCA mode at T-0 and for each pilot organization | Owner, on the adviser's advice |
| P-17 | The **real** Fatoora portal OTP, per organization | The organization's own admin, entered by them |
| — | The Fatoora portal account, and the pre-production registration of the seller's VAT and CR | Owner |
| — | Whether the authority accepts a standard-profile sample addressed to a published sample buyer VAT number | Tax adviser, after the first real run |

Until P-15 and P-16 are recorded in §9 of [`zatca-tax-mode.md`](zatca-tax-mode.md), the required state is
`ZATCA_MODE=off`: invoices issue as Phase-1 documents, every onboarding route answers 503, and nothing claims a
clearance. That is tested, not asserted — `server/tests/zatca-tax-mode-boundary.test.ts`.

---

## 10. Cross-references

- [`docs/gov-access/zatca-tax-mode.md`](zatca-tax-mode.md) — the decision pack: the modes, the twelve adviser
  questions, the operator checklist, and what may be said in each state.
- [`docs/26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md`](../26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md) §10–§12 — the
  onboarding steps, the verification strategy and the questions for the adviser.
- `server/scripts/zatca-sandbox.ts` — the command line in §4.
- `server/src/modules/zatca/onboarding.ts` — the four steps it drives.
- `server/tests/zatca-sandbox-onboarding.test.ts` — the same path against the local mock and a closed local port.
- `server/tests/zatca-compliance-checks.test.ts` — the six samples and the counts.
- `server/tests/zatca-tax-mode-boundary.test.ts` — what the deployment does before any of this is granted.
