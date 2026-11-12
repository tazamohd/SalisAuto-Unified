# Insurer portal — open questions

Opened by the partner-portals insurer portal (see REGISTER.md, "Partner portals
· insurer"). **Nothing here has been confirmed with any authority or bank.** Where
this document names a shape it is ours.

## Where our code stops

| What | File |
|---|---|
| Najm report fetch for a claim | `server/src/partner/insurer/claims-routes.ts` (`GET /partner/insurer/claims/:id/najm`) → `server/src/gov/ports/accident-reports.ts` |
| Licence standing check | `server/src/partner/insurer/network-routes.ts` (`POST /partner/insurer/licence-check`) → `server/src/gov/ports/insurer-licence.ts` |
| Release a batch to a bank | `server/src/partner/insurer/payments-routes.ts` (`POST …/batches/:id/release`) → `server/src/gov/ports/payout-rail.ts` |

Each port has no adapter registered. Each route answers 503
`external_dependency_unavailable` with the reason in Arabic and English, and the
Settings screen lists all three as «Not connected» using the same wording.

## What the portal does instead

- **Najm.** The claim shows the report number the workshop typed from the
  printed report, labelled as such. Nothing is fetched or marked verified.
- **Licence.** The licence file uploaded at registration is read by a platform
  operator, as before. The portal shows no standing it did not receive.
- **Payment.** A batch is made by one person and approved by another. «Record
  the transfer» stores the bank reference and date a person types after paying
  outside SALIS, with their name. It does not confirm that money moved.

## Questions for a human

### PayoutRail (PP-5)

1. Which bank or banks will insurers pay workshops through, and does each offer
   a bulk-transfer file, an API, or both?
2. What file or message format, character set (Arabic beneficiary names) and
   signing or encryption does each require? We have not guessed any.
3. Who holds the credentials: the insurer, SALIS, or both (one agreement per
   insurer vs one platform agreement)?
4. How does the bank report back (acknowledgement, rejection, value date), and
   should that arrive as a bank-statement match (the WF-FI-1 question) rather
   than a status our code sets?
5. Are there limits per file or per beneficiary, and a cut-off time?

### Najm for the insurer (PP-3)

See `najm-accident-reports.md` and the PP-3 section of `partner-onboarding.md`.
Added by this portal: the claim detail needs, at most, the report reference,
the liability split, the parties, and whether the report is final. Which of
those Najm returns to an insurer is the open question; nothing is displayed
until a real answer exists.

### Licence standing (PP-4)

See `partner-onboarding.md`. The settings screen shows «Connected» or «Not
connected» only; a standing and a date can be added once the authority is
identified and a look-up exists.

### Repeat-claim rule

A second claim on the same chassis inside 60 days
(`INSURER_REPEAT_CLAIM_DAYS`) is flagged for a person. The 60 days is a product
default, not a legal figure. Should it be configurable per insurer, and does an
insurer want it measured from the loss date rather than the submission date?

### Rating

The network screen shows no workshop rating: nothing in the system records one.
If an insurer wants a score, who defines it, and from which measured inputs?
