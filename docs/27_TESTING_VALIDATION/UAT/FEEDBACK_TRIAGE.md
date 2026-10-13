# UAT feedback triage — from a finding to a `DEFECTS.json` entry

**فرز ملاحظات اختبار القبول — من الملاحظة إلى سجل العيوب**

**Status:** AUTHORED · Batch 12, pack RC2 (S14-T3)

A UAT finding counts once it is an entry in [`project-control/DEFECTS.json`](../../../project-control/DEFECTS.json), the defect ledger that release gates RB-01 (no open P0) and RB-02 (no open P1) read. This page describes the one route a finding takes to get there, and the template the coordinator applies on the way.

## The route

```mermaid
flowchart LR
  T[Tester fails a step] --> F[GitHub issue, UAT feedback form<br/>or a CSV row with the same columns]
  F --> C[Coordinator triage<br/>labels: uat, triage]
  C -->|accepted| I[tools/uat/feedback-to-defects.mjs<br/>dry run, then write]
  C -->|not a defect| O[Exit report section 7<br/>observation]
  C -->|duplicate| D[Comment with the existing DEF id, close]
  I --> L[project-control/DEFECTS.json<br/>status open, source UAT]
```

1. **The tester reports.** Use the **UAT feedback / ملاحظة اختبار القبول** issue form ([`.github/ISSUE_TEMPLATE/uat-feedback.yml`](../../../.github/ISSUE_TEMPLATE/uat-feedback.yml)), which opens with the labels `uat` and `triage`. A workshop that cannot use GitHub fills one row per finding in a spreadsheet with the CSV columns below, and the coordinator collects it.
2. **The coordinator triages** each report within one working day, using the template below.
3. **The coordinator imports** the accepted findings with the importer: a dry run first, then `--write`.
4. **The ledger is the record.** The issue stays open until its DEF entry closes, and the issue's link is stored on the entry. Never delete a ledger entry (`policy.howToRecord`).

## What the tester provides

| Field id (issue form = CSV column) | Required | Content |
|---|---|---|
| `title` | yes | One line saying what went wrong (the issue title; the importer strips a leading `[UAT]`). |
| `script` | yes | `UAT-01` … `UAT-23`, or `other`. |
| `step` | yes | The step number (`#` column). `n/a` is allowed only with `other`. |
| `expected` | yes | The Expected result from the script. |
| `actual` | yes | What happened, including any on-screen message word for word. |
| `severity` | yes | The tester's guess, `P0`–`P3` (the issue form's options start with the grade). |
| `role` | yes | The role signed in: `owner`, `manager`, `advisor`, `technician`, `qc`, `parts`, `accountant`, `hr`, `frontdesk`, `callcenter`, `procurement`, `supplier`, `customer`, `superadmin`, or `public (not signed in)`. |
| `device` | no | Device and browser, e.g. `iPad Safari 17`. |
| `language` | yes | `AR`, `EN` or `Both`. |
| `screenshots` | no | Attached images, or links to them. |
| `reference` | no (CSV) | The issue URL. Filled automatically when importing GitHub issues. It is what makes a re-import skip the finding as a duplicate. |
| `triageSeverity` | no (CSV) | The coordinator's confirmed grade. It overrides the guess, and the guess is kept on the entry. |

**Synthetic data only.** No field may contain a real person's name, phone number, email, national ID or iqama number. The importer rejects any row with a Saudi mobile number outside `+966 50 000 0xxx`, an email outside `example.test` / `uat.salisauto.test` (or `example.com` / `example.sa`), or a 10-digit number shaped like a national ID. Redact and resubmit.

## Triage template (coordinator)

Work through this for each report and record the answers as a comment on the issue:

| # | Question | Outcome |
|---|---|---|
| 1 | Does the report contain any real personal data, in text or screenshots? | If yes: delete the attachment or edit the text first, then continue. A real-data leak *from the product* is itself P0. |
| 2 | Can you reproduce it on the UAT tenant, following the script step? | Yes → continue. No → ask the tester for more detail; keep `triage`. |
| 3 | Is it a defect — something wrong with what exists — or scope not built yet, a training need, or a process question? | Not a defect → record it in the exit report's § 7 and close the issue with the reason. Defect → continue. |
| 4 | Is it already in the ledger or in another issue? | Duplicate → comment with the existing DEF id or issue and close. |
| 5 | What is the grade on the ratified scale (`DEFECTS.json` `policy.scale`)? | Set `triageSeverity`. Any cross-customer, cross-tenant or personal-data exposure is **P0**. A wrong amount, VAT or stock figure is at least **P1**. A broken step with a workaround is **P2**. Wording, translation and layout are **P3**. |
| 6 | Is the closing condition observable? | The importer writes `closeWhen` as "this script step passes when re-executed". Edit it after import if the fix needs a stronger condition, such as a regression test. |
| 7 | Import | Run the importer (below), then replace the issue's `triage` label with the DEF id in a comment. |

A P0 or P1 grade fails RB-01 or RB-02 the moment it is written. That is intended, so confirm the grade at step 5 before running with `--write`.

## Running the importer

From the repository root, with Node 20 or later and no extra dependencies:

```bash
# GitHub issues → JSON, then a dry run (the default: prints, writes nothing)
gh api "repos/<owner>/<repo>/issues?labels=uat&state=open&per_page=100" > /tmp/uat-issues.json
node tools/uat/feedback-to-defects.mjs /tmp/uat-issues.json

# or a spreadsheet exported as CSV
node tools/uat/feedback-to-defects.mjs uat-findings.csv

# after checking the dry-run output
node tools/uat/feedback-to-defects.mjs uat-findings.csv --write
```

| Option | Meaning |
|---|---|
| *(none)* | Dry run: lists each entry it would add (`+`), each duplicate it would skip (`=`) and each rejected row with the reason (`!`). Writes nothing. |
| `--write` | Appends the entries to the ledger and sets `updatedAt`. The file keeps its exact formatting: two-space JSON with a trailing newline. |
| `--ledger <path>` | Use another ledger file, e.g. a copy for rehearsal. The importer's own tests always use a temporary copy. |
| `--opened YYYY-MM-DD` | The `opened` date to record. Default: today. |

The importer's guarantees:

- **ids:** the next free `DEF-NNN` numbers above the highest existing one, **never** in `DEF-090`–`DEF-099`, which is reserved for the integrator.
- **status:** `open`. The ledger has two states, `open` and `closed`, and a new finding is open. Untriaged findings stay in GitHub with the `triage` label; they are not parked in the ledger under a status the gates do not know.
- **schema:** the ledger's own fields (`id`, `severity`, `status`, `opened`, `title`, `evidence`, `closeWhen`), plus `source: "UAT"` and a `uat` object with the script, step, role, language, device, reference and the tester's guess. The gates read only `id`, `severity`, `status` and `title`.
- **rejects** rows with a missing required field, an unknown script, role, language or grade, or anything shaped like real personal data. Rejected rows are listed and never written, and the exit code is 1 when any row was rejected.
- **idempotent:** a report whose `reference` is already on an entry is skipped.

Tests: `node --test tools/uat/*.test.mjs` (Node 22 does not expand a bare directory argument).

## Example entry

> **EXAMPLE ONLY — not a real defect.** It shows the shape the importer writes. It is not in `DEFECTS.json`.

```json
{
  "id": "DEF-012",
  "severity": "P3",
  "status": "open",
  "opened": "2026-10-20",
  "title": "[UAT] Decline button on the estimate reads «انخفاض» (decrease) in Arabic",
  "evidence": "UAT feedback (UAT-05 step 6), role advisor, language AR, device iPad Safari 17. Expected: The Arabic label means \"decline / reject\" (for example «رفض»). Actual: The button reads «انخفاض». Tester's severity guess P2; triaged to P3. Report: https://github.com/<owner>/<repo>/issues/123",
  "closeWhen": "UAT-05 step 6 passes when the UAT coordinator re-executes it as role advisor in the AR interface on a build containing the fix, with the expected result: The Arabic label means \"decline / reject\" (for example «رفض»).",
  "source": "UAT",
  "uat": {
    "script": "UAT-05",
    "step": "6",
    "role": "advisor",
    "language": "AR",
    "device": "iPad Safari 17",
    "reference": "https://github.com/<owner>/<repo>/issues/123",
    "severityGuess": "P2"
  }
}
```

The CSV row that produces it:

```csv
title,script,step,expected,actual,severity,role,device,language,screenshots,reference,triageSeverity
"Decline button on the estimate reads «انخفاض» (decrease) in Arabic",UAT-05,6,"The Arabic label means ""decline / reject"" (for example «رفض»).",The button reads «انخفاض».,P2,advisor,iPad Safari 17,AR,,https://github.com/<owner>/<repo>/issues/123,P3
```

## Closing a UAT defect

Closing follows the ledger policy: set `status` to `closed` and add `closedAt`, `closedBy` and a `resolution` that names the fix and the evidence. For a UAT defect, the evidence is the coordinator re-executing the script step on a build containing the fix, plus the regression test where one was added. Close the GitHub issue with a link to the commit.
