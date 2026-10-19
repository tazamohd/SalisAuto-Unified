# Content bank — copy index

Evergreen library for SALIS AUTO (سلس أوتو). Nothing here is published, scheduled or sent.
Written 2026-10-17 against `brand-completion/handoff/CLAIMS_EVIDENCE.md` (dated 2026-10-02) and
`marketing/prelaunch/POSITIONING.md`. Re-check both before anything goes out: the product moves.

Status wording used everywhere: **Built and tested — pre-launch / مبني ومختبَر — قبل الإطلاق**.
Links used: `app.salisauto.app/login` (demo), `salisauto.app/founding-workshops.html` (interest list),
`info@salisauto.app`.

## What is here

| File | Contents | Count | Sign-off needed |
|---|---|---|---|
| `tips.json` | Workshop tips, AR + EN, kicker/title/body/tie, hashtags, captions | 24 (3 per topic: check-in, estimates, parts, customer, team, money, safety, records); 12 with a product tie line, 12 without | Owner review. Native Saudi read-aloud of the Arabic. tip-17 (credit/debit notes) and tip-23 (record keeping) touch accounting practice: accountant glance recommended |
| `carousels.json` | LinkedIn/Instagram carousels rewritten claim-safe from `docs/marketing/media/carousels/` | 4 carousels x 8 slides = 32 slides (01-lifecycle, 02-zatca, 03-roles, 05-faq) | **02-zatca: tax adviser** (`needs_tax_adviser_signoff: true`). **05-faq: tax adviser** for slide 5 (ZATCA short form). 01 and 03: owner |
| `articles/` | SEO articles, front-matter (title, description, keywords, slug) | 6 topics x 2 languages = 12 files | **preparing-for-e-invoicing (ar + en): tax adviser** (`needs_tax_adviser_signoff: true` in front-matter). Others: owner |
| `one-pagers.json` | Persona sales sheets with `how_evidence` mapping each "how" item to a CLAIMS_EVIDENCE row | 5 (independent owner, multi-branch, service advisor, accountant, fleet manager) | **Accountant: tax adviser** (status line carries ZATCA short form). Others: owner |
| `shorts-batch3.json` | Short-video scripts, same item schema as `brand-completion/editable/motion/shorts/shorts.json`, plus `new_clips` | 8 (ids 11 to 18) | Owner. 7 new clip recordings proposed (below) |

### Articles

| Slug | Topic | Primary keywords | Words (est.) |
|---|---|---|---|
| `workshop-job-card-guide` | Running a job card stage by stage | بطاقة عمل ورشة / كرت عمل ورشة; job card software for workshops | AR ~720, EN ~840 |
| `estimates-customers-approve` | Estimates customers understand and approve | عرض سعر صيانة سيارة; موافقة العميل على عرض السعر; customer estimate approval for auto repair | AR ~760, EN ~860 |
| `workshop-parts-control` | Parts and stock control | برنامج قطع غيار ومخزون للورش; workshop parts inventory software | AR ~780, EN ~870 |
| `workshop-kpis-to-track` | Seven numbers to track yourself (no benchmarks, no targets) | نظام إدارة ورش السيارات; إدارة ورشة متعددة الفروع; multi-branch workshop management | AR ~820, EN ~880 |
| `workshop-paper-to-system` | Moving from paper to a system | برنامج ورشة سيارات; نظام ورش بالعربي; Arabic garage software | AR ~800, EN ~870 |
| `preparing-for-e-invoicing` | What e-invoicing involves, how to prepare (general terms) | الفوترة الإلكترونية للورش; فاتورة ضريبية للورشة; ZATCA e-invoicing for workshops | AR ~830, EN ~880 |

Word counts are estimated section by section, not machine-counted (no shell was available in this
session). Run a word count before publishing; the target band is 600 to 900 per file.

### Shorts batch 3

| Id | Clips (existing) | New clips proposed |
|---|---|---|
| 11-bay-board-and-calendar | calendar, dashboard | `bayboard` → `/service-bay-dashboard` |
| 12-second-technician-qc | jobdetail, qc | none |
| 13-parts-reorder | inventory | `purchaseorders` → `/purchase-orders`; `supplierorders` → `/supplier-portal/orders` |
| 14-roles-and-spending-limits | jobdetail | `roles` → `/roles-permissions`; `approvalinbox` → route guessed, screen `ApprovalInbox` |
| 15-paper-to-platform | jobcards, jobdetail | none |
| 16-vin-decoding | vehicles | `vindecoder` → `/vin-decoder` |
| 17-kiosk-check-in | vehicles | `kiosk` → `/kiosk-check-in` |
| 18-journal-from-invoices | invoices, invoicedetail | `journal` → `/journal-entries` |

Routes are from `app/src/data/generated/master-registry.ts` except `approvalinbox`, which is a guess.

## Sign-off list

**Tax adviser (before first use):**
- `carousels.json` → `carousel-02-zatca` (all slides and both captions).
- `carousels.json` → `carousel-05-faq` slide 5 and caption (ZATCA short form).
- `articles/preparing-for-e-invoicing.ar.md` and `.en.md` (whole article; the general description of Phase 1/Phase 2, clearance vs reporting, onboarding and retention is written from general knowledge and must be checked, and no retention period or wave dates are stated on purpose).
- `one-pagers.json` → `onepager-accountant` status line.

**Product confirmation:**
- Corrections are made with credit/debit notes in the current build (CE-5 says so; `SEO_AND_WEBSITE_COPY.md` 4.2 flags a conflict with the site FAQ). Used in tip-17, carousel-02 slide 5, the accountant one-pager, and the product paragraph of the e-invoicing article (the job-card article mentions credit/debit notes only as general practice).
- Purchase orders are visible to the supplier in the supplier portal (short 13, parts article). Inferred from CE-9 and the `/supplier-portal/orders` route.
- The service bay dashboard shows cars per bay (short 11 `new_clips` only; the script lines themselves stay at calendar/job-card level).
- Approval inbox route for short 14.

**Owner:**
- Everything, with a native Saudi speaker reading the Arabic aloud.
- tip-05 caption: the illustrative amount was replaced with "a single total" (no figures in the bank).
- Founding workshops programme is mentioned as "a draft, terms under legal review" in the job-card and paper-to-system articles.

## Deliberate omissions

- Fleet-contract features (contract vehicles, service levels, cost per vehicle, utilisation) are not claimed anywhere; the old roles carousel's fleet slide was replaced with QC, and the fleet one-pager stays on job cards, approvals, photos and invoices.
- VIN copy says manufacturer, country and model year only. `VinDecoder.tsx` states it does not decode the model.
- No data isolation claim (the old FAQ carousel's "isolated at the database level" is not in CLAIMS_EVIDENCE).
- No retention period figure (the old ZATCA carousel's "seven years" is not evidenced).
- AI is not mentioned at all.

## Claims self-check

Grep, case-insensitive, over every file in this folder for: compliant, certified, AI-powered,
real-time, trusted by, the only, %, Mada, Apple Pay, STC Pay, SMS, WhatsApp, free, مجاني, متوافق,
معتمد من, الوحيد, لحظي. A second pass checked: live, seamless, cutting-edge, game-changing, smart,
best, leading, App Store, Google Play, Fatoora integration, ذكي, مباشر, الذكاء, متاح الآن, لا تفوّت,
and the exclamation mark.

Result after fixes (this INDEX.md is excluded, since it lists the search terms):

| Hit | File | Verdict |
|---|---|---|
| "SMS" in "removed SMS-code signature" | `carousels.json`, `carousel-01-lifecycle.source` | Metadata note recording a removed claim; not copy. Fine |
| "live" in "Is it live? Who uses it?" | `carousels.json`, `carousel-05-faq` slide 2 | A question answered honestly on the same slide ("Built and tested, and pre-launch"). Fine |
| "live" in "the invoice live in different places" | `articles/workshop-job-card-guide.en.md` | Ordinary verb, not a status claim. Fine |

Fixed during the check: «المكان الوحيد» in the Arabic job-card article reworded to «المرجع».
Messaging is described as "text message / chat app / رسالة نصية" and as planned, so the words SMS
and WhatsApp do not appear in copy. No percentage sign appears anywhere.

JSON: all four JSON files were structurally checked with pattern searches (stray quotes, missing or
trailing commas). Python validation was requested but could not be run in this session; run
`python3 -m json.tool <file>` on each before use.
