**Status:** OPERATIONAL PROCEDURE, written and not yet run · **Owner:** the repository owner **[H]** · **Last reviewed:** 2026-12-27

# How to prove the estimate approval journey on staging safely

This proves, on staging, that a customer can receive an estimate, approve or decline it, and that approved work goes on to repair, quality check and delivery. No real customer is texted while you do it, provided the checks in part 1 pass first.

**What keeps it safe.** When the server knows it is not production (`APP_ENV=stage`), the API texts only the numbers in `MESSAGING_TEST_RECIPIENTS`. Any other number is refused before the provider is contacted, and a blank list means nobody. The rule covers everything the API sends by SMS or WhatsApp: approval links, one-time codes (including phone sign-in), reminders and campaigns.

It does **not** cover:

- a server where `APP_ENV` is blank and `NODE_ENV=production`. That server counts as production and texts anyone. Part 1 rules this out;
- email, including sending an archived document from the documents screen. Leave `EMAIL_TRANSPORT` unconfigured on staging, or point it at a mail catcher, while you test;
- the separate Twilio Verify service in `python/`. It is not part of the staging deployment. Do not run it with real credentials for this test.

The same journey runs in the automated suite against a fake gateway (`server/tests/estimate-approval-journey.test.ts`). That is not staging evidence. Only the steps below are.

## Before you start

You need:

- a phone you own, to act as the customer. Use nobody else's number;
- three staff logins on staging that are three different people: a service advisor, a manager, and a technician. QC and accounts logins are needed for the last steps;
- access to staging's `.env` and permission to restart its API.

Choose one way to send:

| Way | What you must have | What it proves |
| --- | --- | --- |
| **A. Msegat** (the chosen provider) | An active sender name approved for your business, the API key, and staging's public IP address registered in the Msegat account | The real path a customer will use |
| **B. SMSGate test gateway** | An Android phone with a SIM and the gateway set up as in [`PROVIDERS.md`](../17_API_INTEGRATION/PROVIDERS.md) §4.4 | Everything except the provider account and sender name |
| **C. No provider** | Nothing | The counter route only (part 4). The link itself cannot be signed |

## 1. Configure staging

In staging's `.env` (never in the repository):

1. **`APP_ENV=stage`, written out.** The example file ships it blank. The scripts in `deploy/stack` set it for you, but an API started any other way with it blank treats itself as production and texts anyone. Do not go on without it.
2. `MESSAGING_TEST_RECIPIENTS` = your test phone, for example `+9665XXXXXXXX`. Separate several with commas.
3. Way A: `MESSAGING_TRANSPORT=msegat`, `MSEGAT_USERNAME`, `MSEGAT_API_KEY`, `MSEGAT_SENDER`. Way B: `MESSAGING_TRANSPORT=smsgate`, `SMSGATE_API_BASE`, `SMSGATE_USERNAME`, `SMSGATE_PASSWORD`.
4. `OTP_TRANSPORT=live`. Without it the link arrives but the code does not.
5. `APPROVAL_LINK_URL_BASE` = staging's own web address ending in `/estimate-approval`.
6. `MESSAGING_PER_NUMBER_PER_HOUR=20`. Each run uses at least two texts, and the default of 5 stops you midway.
7. Restart the API.

If the API does not start and names `MESSAGING_TEST_RECIPIENTS`, an entry is not a phone number.

**Check before sending anything.** Read `GET /api/v1/diagnostics/integrations` with an owner's access token (whoever runs the server can do this for you). The end of the `messaging` line says who can be texted:

| It says | Meaning | Do |
| --- | --- | --- |
| `recipients: restricted to 1 listed number (MESSAGING_TEST_RECIPIENTS)`, with your count | Only your phones | Go on |
| `recipients: restricted to 0 listed numbers …` | Nobody. The list is blank | Fill the list and restart |
| `recipients: unrestricted (production)` | **Anyone can be texted.** `APP_ENV` is not `stage` | **Stop.** Set `MESSAGING_TRANSPORT=unconfigured`, restart, then fix `APP_ENV` |

The API writes the same words to its log when it starts, on the line `live messaging provider connected`, together with `appEnv`, which must be `stage`.

**Prove the block.** Create a customer with a made-up number that is not on the list, make an estimate and send its link by SMS. The screen must say nothing was sent because this is a test environment. Record a screenshot.

## 2. Walk-in, approved on the phone

1. Advisor: on Reception, add a walk-in whose customer has your test phone. Call the ticket, open the job card and check the car in.
2. Advisor: complete the inspection, write an estimate with two lines, choose **SMS** and press **Send approval link**. The screen says the provider accepted the message.
3. Your phone: open the link. Check the lines and total, ask for the code, enter it, sign and approve.
4. Manager: approve the estimate. The card moves to repair by itself.
5. Technician: mark every line done and hand over to quality check. QC: record the pass and release to delivery.
6. Accounts: raise and issue the invoice, then record the payment. Advisor: take the delivery signature. The card closes by itself.

## 3. The other answers

Use a new estimate for each.

| Try | Expected |
| --- | --- |
| Decline, with a reason | The estimate shows rejected and the card stays at estimate |
| Open the same link again after answering | The page says the link has been used |
| Send the link twice, then open the first | The first link no longer opens; the second does |
| Enter a wrong code | The page says how many attempts are left |
| Leave a link for 24 hours | The page says it expired. Send a new one and it opens |
| Choose WhatsApp on Msegat or SMSGate | The screen says WhatsApp is not connected and to use SMS |

## 4. When texting does not work: the counter

This is the way on for a workshop with no provider, and it works today.

1. Advisor: on the estimate, press **Sign on the customer's behalf**, choose how the customer agreed and write a note (at least 10 characters).
2. A **different** person, the manager, approves the estimate. The system refuses the same person doing both.
3. The card moves to repair. Continue from step 5 of part 2.

## 5. Evidence to record

For each run: date and time, the staging commit SHA (from the "Deploy API to stage" run in GitHub Actions), which way you sent (A, B or C), and:

- the estimate and job card numbers, and a screenshot of the final state of each;
- a screenshot of the text on your phone, with the code covered, and of the public page after the answer;
- for the blocked number, the screenshot from part 1;
- from the job card's history, who moved it at each stage.

Do not record the link itself, a code, or a phone number in full.

Give the results to whoever keeps the MVP scenario sheet. A scenario passes only on this evidence.

## 6. Afterwards

Set `MESSAGING_TRANSPORT=unconfigured` and `OTP_TRANSPORT=unconfigured` if you do not want staging to text anyone, and restart. Leaving them on is also safe while the list holds only your own phones.

**In production** `MESSAGING_TEST_RECIPIENTS` must be blank. The API refuses to start with it set, because it would silently hold back customers' messages.

## If something fails

| You see | Cause | Do |
| --- | --- | --- |
| "Messaging is not set up for this garage" | No provider, or one of its keys is missing | Read the `messaging` line in diagnostics; it names the missing keys |
| The link arrives but "SMS not connected" on the page | `OTP_TRANSPORT` is not `live` | Set it and restart |
| "The message could not be sent" | The provider refused. Msegat `M0037`: IP address not registered. `1110`: sender name not active. `1064`: trial sender | Fix it in the Msegat account and press **Try again** |
| "Too many attempts" or no further texts | The hourly limit per number | Wait, or raise `MESSAGING_PER_NUMBER_PER_HOUR` |
