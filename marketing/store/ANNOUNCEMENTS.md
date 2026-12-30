# Store launch — the announcement week

**Arabic first.** Every Arabic line here is read aloud by a native Saudi speaker before it is posted.
The dialect is Saudi on the social platforms and professional Gulf Arabic on LinkedIn; the English is
plain and short.

The posts live in `launch-posts.json` in the same shape as the social plan's month files
(`days[]` → `morning` / `night` / `status` / `reel`), so the same renderer and the same review
discipline apply. The card designs are in `designs/`; how to re-render them is in `README.md`.

## The week

Five days, counted from the day the Salla storefront goes live. There are no dates in this file,
because the launch date is the storefront's, not ours.

| Day | Theme | Posts | What has to be true first |
|---|---|---|---|
| 1 | The shop opens | morning (brand card) + night (question card) | the storefront is live, and `[SALLA_STORE_URL]` is published on `salisauto.app/store` |
| 2 | The catalogue | morning (catalogue card) + midday (status card) | the catalogue is loaded with prices and stock, and the first ten parts are photographed |
| 3 | How to pay | morning (payment card) + night (battery card) | Salla Pay and cash on delivery both work, and the cash cap is set to SAR 1,000 in the storefront |
| 4 | Returns and warranty | morning (returns card) + evening (30-second reel) | the returns flow is tested end to end, and the reel is shot where the part and the packaging are the ones we ship |
| 5 | Fitment | morning (tip card) + night (question card) | the fitment rule is on the store page |

Every post in the JSON carries a `hold` field saying what it waits for. Nothing goes out before its
hold is met — that is the same rule the rest of the programme runs on.

## The posting order

Saudi time, from the content system. These are the hours the rest of the programme uses; the store
does not get its own.

| Platform | Time | Format | Language |
|---|---|---|---|
| LinkedIn | 09:30 | text + card | professional Gulf Arabic and plain English |
| YouTube | 18:00 | Short (day 4 only) | Arabic and English on screen, no voice |
| Instagram | 20:30 | card, story, reel | Saudi dialect |
| X | 21:00 | card | Saudi dialect |
| TikTok | 21:30 | card, reel | Saudi dialect |
| Snapchat | 21:30 | card, story | Saudi dialect |
| WhatsApp Business | 21:30 | status, catalogue card | Saudi dialect |
| Facebook | cross-post of the X card | card | Saudi dialect |
| Website | — | the store page carries it | both, always |

A cross-post is a copy, not a post of its own: the Facebook version is the X version, and the
Instagram caption is the base copy with the story card on top. No platform gets a rewrite of the
facts, only of the voice.

## The WhatsApp Business side

**Catalogue card.** One card for the shop, in both languages, with the brand names written as text
and no manufacturer logo. It appears in the WhatsApp Business catalogue the moment the storefront
accepts it.

**Quick replies.** Four, so the most common answers take one tap:

| Shortcut | Arabic | English |
|---|---|---|
| `/order` | «اكتب موديل سيارتك وسنها ونجهّز لك القطعة» | "Send your model and year and we will tell you what fits" |
| `/pay` | «الدفع: سلة باي، أو ميسر، أو عند الاستلام حتى ١٬٠٠٠ ريال» | "Payment: Salla Pay, Moyasar, or cash on delivery up to SAR 1,000" |
| `/check` | «المطابقة تتأكد من رقم هيكل سيارتك قبل الشحن» | "We confirm the fitment against your VIN before shipping" |
| `/invoice` | «الفاتورة تصدر عبر تطبيق الفوترة في سلة» | "The invoice is issued through Salla's own ZATCA app" |

The `/invoice` reply changes only when the gate in `TAX_INVOICES.md` opens, and it changes on every
platform at the same time.

## The reel (day 4)

Thirty seconds, no voice, bilingual on-screen text — the same rule as the rest of the shorts. The
shots are in `launch-posts.json` under `days[3].reel.shots`; the summary:

1. The bench, the part in the hand — «القطعة اللي تنقص خلجانك»
2. The order on a phone — «اطلبها أونلاين»
3. The packed box — «توصيل داخل الرياض»
4. The part back on the bench — «إرجاع خلال ٧ أيام»
5. The card and the link — «salisauto.app/store»

Nothing in the reel claims a delivery time, an order count or a price, because none of those are
published terms.

## The claims this week does not make

From `marketing/prelaunch/POSITIONING.md` §5 and `brand-completion/handoff/CLAIMS_EVIDENCE.md`:

- No "ZATCA compliant", no "certified", no «متوافق مع الزكاة والضريبة». The invoice comes from
  Salla's own ZATCA app until our Phase 2 onboarding is done, and the posts say exactly that.
- No price in a caption. The price is on the storefront, and only when it is in `catalogue.csv`.
- No delivery time, no "next-day", no "same-day" — the slot is confirmed at checkout.
- No order count, no customer count, no rating, no "the workshop's choice".
- No discount and no limited-time offer without full, approved terms.
- No manufacturer logo. BMW and Toyota appear as words, to say which vehicles a part fits.
