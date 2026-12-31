**Status:** OPERATIONAL PROCEDURE, written and not yet run · **Owner:** the repository owner **[H]** · **Last reviewed:** 2026-12-31

# Staging acceptance checklist: P0-1, P0-2, P0-3, P2-1

**Environment:** https://staging.salisauto.app (API https://api.salisauto.app)
**Last smoke-checked commit:** `a1c884d00cae10f37517dc3538702100fcf347ae` (Deploy API run 52771223999, stage, 2026-12-30). It contains all four packages; the anonymous smoke checks passed on it.
**Commit under test:** staging is redeployed often, so this header goes out of date. Before you start, read the commit from the latest successful "Deploy API" run for stage in GitHub Actions and write it here: `____________`. It must contain `cda8463be`, the last of the four package merges.
**Evidence rule:** No MVP scenario is PASS until the matching rows below are filled in with evidence.

## How to use this

- Sign in as real roles. On the UAT tenant the logins are `<role>@uat.salisauto.test` with the staging UAT password: `owner`, `manager`, `advisor`, `technician`, `qc`, `parts`, `accountant`, `hr`, `frontdesk`, `callcenter`, `procurement`, `supplier`, `customer`.
- BILL-2026-0001, INV-2026-0004 and INV-2026-0005 live in whichever staging workshop the original findings came from. Run sections 1 and 3 in that workshop.
- For every row record: Pass or Fail, date and time, who ran it, and a screenshot. Never record a password, a one-time code, a full approval link or a full phone number.
- A row marked **STOP** changes accounting records for good. Do it only after the owner decision it names.
- If a result differs from "Expected", mark Fail, keep the screenshot and carry on with the next row.

## 0. Before anything else (2 minutes)

| # | Do | Expected | Result |
| --- | --- | --- | --- |
| 0.1 | Open https://api.salisauto.app/ready | `{"status":"ready"}` | |
| 0.2 | Sign in as the owner | Dashboard opens, no error banner | |
| 0.3 | Switch the language to Arabic and back | Layout flips right-to-left; no English-only labels on the dashboard | |

## 1. P0-1 Finance and invoice correctness (FI5, FI2, FI6, FI14, RAC4)

Sign in as the accountant unless a row says otherwise.

| # | Do | Expected | Result |
| --- | --- | --- | --- |
| 1.1 | Create a draft invoice and set the due date to a day before today's date | Refused. Message: "The due date … is before the invoice date …. Choose … or a later day." Nothing is saved with that date | |
| 1.2 | Open an existing draft whose due date has already passed and try to issue it | Refused, not warned. The draft shows "This date has passed. Choose a new due date before issuing the invoice." | |
| 1.3 | On that draft choose today or later, then issue | Issues normally | |
| 1.4 | Pick one issued invoice whose due date has passed and is not fully paid. Look at it on: Dashboard, Payments, the customer's own page, global search, and the customer portal (as `customer`) | Shown as overdue on every one of them | |
| 1.5 | Pick one issued invoice due today or later. Look at the same screens | Not shown as overdue on any of them | |
| 1.6 | Open INV-2026-0005 | Still issued and open. It is marked as a duplicate of INV-2026-0004. It has not been changed, cancelled or deleted | |
| 1.7 | Try to raise a second invoice for a job card that already has a live invoice | Refused | |
| 1.8 | Accounting, new manual journal: credit a bank or cash account by more than its balance, press Post Entry | Not posted. The button changes to "Post with a negative balance" and asks for confirmation. **Press Cancel.** Check the journal list: no new entry | |
| 1.9 | Open any invoice that has a credit note for its full amount (skip if none exists yet) | Status reads "Credited in full" | |
| 1.10 | Note the figures as they stand: ledger revenue, sales total, balance of account 1010 | Revenue 600 against sales 500, and 1010 at −100, are **expected to remain** until the correction below is approved. Record the figures; this row is information, not pass or fail | |

**STOP rows: owner decision first.** Procedure: `docs/finance/duplicate-invoice-correction.md`.

| # | Do | Expected | Result |
| --- | --- | --- | --- |
| 1.11 | Run section 2 of the procedure (read-only queries, as the application role, never the admin role) | Two invoices for one job; no payment or credit note on INV-2026-0005 | |
| 1.12 | **STOP.** Only after the owner signs section 7: issue the full credit note on INV-2026-0005 through the app | INV-2026-0005 reads "Credited in full"; ledger revenue equals sales (500). An issued credit note cannot be withdrawn | |
| 1.13 | **STOP.** The −100 on account 1010 is a separate hand-posted journal. Do not reverse it until the owner has explained it | No change made | |

## 2. P0-2 Customer estimate approval (WF3, WF10, RA6, WF1, W1)

Full runbook: `docs/29_OPERATIONS_DEVOPS/ESTIMATE_APPROVAL_STAGING_TEST.md`.

### 2A. Can run today (no SMS provider needed)

| # | Do | Expected | Result |
| --- | --- | --- | --- |
| 2.1 | Without signing in, open `https://staging.salisauto.app/estimate-approval/not-a-real-token` (adjust to the approval page address if it differs) | "No such approval link." No estimate data shown | |
| 2.2 | Advisor: on Reception add a walk-in customer (use a made-up name and your own phone number), open the job card, check the car in, complete the inspection, write an estimate with two lines | Estimate saved; card is at the estimate stage | |
| 2.3 | Advisor: choose SMS and press Send approval link | Nothing is sent. The screen says plainly that messaging is not set up (or, once a provider is set, that the number is not an approved test number). It must not claim the message was sent | |
| 2.4 | Advisor: press "Sign on the customer's behalf", choose how the customer agreed, write a note of at least 10 characters | Recorded against the advisor's name | |
| 2.5 | Same advisor tries to approve the estimate | Refused: a different person must approve | |
| 2.6 | Manager approves the estimate | Approved. The job card moves to repair by itself | |
| 2.7 | Technician marks every line done and hands over to quality check; QC records the pass and releases to delivery | Card reaches delivery | |
| 2.8 | Accountant raises and issues the invoice and records the payment; advisor takes the delivery signature | Card closes by itself. Job card history names who moved it at each stage | |
| 2.9 | New estimate: record a decline on the customer's behalf with a reason | Estimate shows rejected; card stays at estimate | |

### 2B. Blocked until Msegat is set up

Needed first: Msegat sender name, username and API key, staging IP registered with Msegat, and staging settings `APP_ENV=stage`, `MESSAGING_TRANSPORT=msegat`, `OTP_TRANSPORT=live`, `APPROVAL_LINK_URL_BASE`, `MESSAGING_TEST_RECIPIENTS` (your own phone only), `MESSAGING_PER_NUMBER_PER_HOUR=20`.

| # | Do | Expected | Result |
| --- | --- | --- | --- |
| 2.10 | Owner: read the messaging line of the integrations diagnostics | Ends "recipients: restricted to 1 listed number". **If it says "unrestricted", stop and do not send anything** | |
| 2.11 | Send an approval link to a made-up number that is not on the list | "Nothing was sent: this is a test environment, and this number is not one of its approved test numbers." | |
| 2.12 | Send to your own listed phone, open the link, check lines and total, request the code, enter it, sign, approve | Text arrives; page accepts the answer; after manager approval the card moves to repair | |
| 2.13 | Open the same link again | "This approval link has already been used. Ask the workshop for a new link to change your answer." | |
| 2.14 | Press Approve twice quickly on a fresh link | One answer recorded, one evidence record | |
| 2.15 | Send a link twice, open the first | First no longer opens; second does | |
| 2.16 | Enter a wrong code | Page says how many attempts are left | |
| 2.17 | Leave a link 24 hours, then open it | "This approval link has expired. Ask the workshop for a new one." A new link opens | |
| 2.18 | Decline with a reason on the phone | Estimate rejected; card stays at estimate | |

## 3. P0-3 Supplier bill posting and input VAT (RAC9)

| # | Do | Expected | Result |
| --- | --- | --- | --- |
| 3.1 | Before posting, note the input VAT figure for the period of the bill date (VAT return) | Record the figure (reported as 0) | |
| 3.2 | Accountant (the person who recorded it): Accounts Payable, BILL-2026-0001 | Post is disabled. Reason shown: "You recorded or edited this bill, so someone else must post it." | |
| 3.3 | Owner: Accounts Payable, BILL-2026-0001 | Post button is visible and enabled | |
| 3.4 | Owner: press Post and confirm | Status becomes Posted | |
| 3.5 | Open the journal the posting created | One journal: debit expense 40.00, debit 1400 input VAT 6.00, credit 2000 payables 46.00. If the bill is linked to a purchase order: only debit 1400 6.00, credit 2000 6.00 | |
| 3.6 | Re-read the VAT return for that period | Input VAT is up by exactly 6.00 | |
| 3.7 | Owner: open the posted bill again | Post is no longer offered; there is still exactly one journal | |
| 3.8 | Manager: Accounts Payable | No Post button. Record payment is offered on open bills | |
| 3.9 | A role with no accounting approval (for example `advisor`) | Cannot post a bill | |

## 4. P2-1 Role menus, labels and translations (RM1, RA1, RD1, RD3, RQ1, RP1, RAC1, RH1, G7)

Run 4.1 to 4.3 on a phone or a narrow browser window.

| # | Do | Expected | Result |
| --- | --- | --- | --- |
| 4.1 | Sign in as `qc`, `parts`, `accountant`, `callcenter`, `technician` in turn; look at the bottom tab bar | No "Check-in" tab for any of them | |
| 4.2 | Sign in as `advisor` | "Check-in" tab is present and opens | |
| 4.3 | For each of the 13 roles: open every item in the side menu and the command palette | Every item opens. None leads to a "not allowed" page, and no menu is empty | |
| 4.4 | `frontdesk`: open the Accounting menu | No Day close item | |
| 4.5 | `frontdesk`: reach Day close another way if a link exists | Form is disabled and says "Closing needs payment approval." Nothing can be opened or closed | |
| 4.6 | `accountant` or `owner`: Day close | Item is in the menu and the form works | |
| 4.7 | `qc`: Quality Control list and one record | Job card and branch show as a code or name, never a long raw id | |
| 4.8 | `owner`: Customer Reviews, and one Purchase Order detail | Same: codes and names, no raw ids | |
| 4.9 | `owner`: access policy panel for a role | Role shown by name, not by id | |
| 4.10 | Switch to Arabic. Open Dashboard, Job cards, Invoices, Payments, Quality Control, Purchase Orders, Customer detail | Dates read correctly right-to-left; status chips are in Arabic; no English fallback text or broken characters | |
| 4.11 | Switch to English, same screens | Dates are consistent across screens. Note the order shown (month-first is expected today; the owner has yet to choose day-first or month-first) | |
| 4.12 | `technician`: sign in on a phone | Standard layout with notification bell, search and menu. The portal-only layout was deliberately not shipped | |

## 5. Sign-off

| Package | Rows passed | Rows failed | Rows blocked | Accepted on staging? | Signed by, date |
| --- | --- | --- | --- | --- | --- |
| P0-1 | | | 1.12, 1.13 await owner decision | | |
| P0-2 | | | 2.10 to 2.18 await Msegat | | |
| P0-3 | | | | | |
| P2-1 | | | | | |

A package is staging accepted only when every unblocked row passes. Blocked rows keep their scenario open.

## Open owner decisions that affect these results

1. Approve the full credit note on INV-2026-0005 (row 1.12).
2. Explain the −100 journal on bank account 1010 (row 1.13).
3. Keep refusing, rather than warning, when a past-due draft is issued (row 1.2).
4. A one-person workshop cannot post its own supplier bills (row 3.2 applies to the owner too).
5. Should reception be able to close the day (rows 4.4, 4.5).
6. Technician layout (row 4.12).
7. English date order (row 4.11).
