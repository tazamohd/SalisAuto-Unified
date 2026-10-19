# Website: salisauto.app, SEO and Google Business Profile

Tier 1 (100%). Site generated from `sites/salisauto/` (`config.mjs` PAGES, `page-*.mjs`,
`blocks.mjs`). Demo: `https://app.salisauto.app/login`. Interest list:
`https://salisauto.app/founding-workshops.html`. Contact: `info@salisauto.app`.
Slogans: hero and meta descriptions = product line; meta title, category and Google Business
Profile = descriptor; footer = master slogan (`SLOGANS.md`).

This plan proposes; it does not edit the site. Every change below goes through the site owner and
the site's own build (`node build.mjs`, `node check.mjs`).

## 1. Role in the funnel and audience

**Role:** the hub every bio points at, and the only channel we own outright. It has to (1) say
plainly what the product is and where it stands, (2) put the demo one click away, (3) catch the
founding-workshops signup, and (4) be found by people searching in Arabic for workshop software.
Google Business Profile, if we are eligible, puts the brand name on Maps and in brand searches.

| | Persona | What they need here |
|---|---|---|
| **Primary** | 4.1 Owner, 4.2 Multi-branch operator | The lifecycle page, the roles page, the demo button, the founding-workshops page |
| **Primary** | 4.3 Accountant | The e-invoicing page with the §3 sentence and nothing more; the ledger section |
| **Secondary** | 4.4 Fleet manager; partners; press | The FAQ, "Where it stands" (roadmap), press boilerplate |

## 2. Fix before promoting (gate G6)

`SEO_AND_WEBSITE_COPY.md` records that its fixes were applied on 2026-10-02, but the current
`sites/salisauto/config.mjs` and generated pages still contain the lines below. On 2026-10-17
they contradict `CLAIMS_EVIDENCE.md` or the "no prices" rule. **Until they are fixed, bios link
to the demo, not to salisauto.app.**

| Where | What it says now | Problem | Fix |
|---|---|---|---|
| `config.mjs` PAGES `home` desc (EN + AR); `index.html` meta, og, and footer tag | "Workshop management, Saudi standard… with ZATCA e-invoicing built in" / «بمعيار سعودي… مع فوترة إلكترونية لهيئة الزكاة… مدمجة» | "Saudi standard" reads as an official standard; "built in" overstates Phase 2 | Meta from `SEO_AND_WEBSITE_COPY.md` §2; footer: descriptor + master slogan |
| `pricing.html` (PAGES `pricing`) | Three tiers at **SAR 999** and **SAR 2,499** a month, annual prices, "Professional · most chosen / الأكثر اختياراً" | No public pricing until approved; "most chosen" implies customers | Take the page out of navigation and the sitemap, set `noindex`, or replace it with «الأسعار ما نُشرت للحين» / "Pricing is not published yet" `[owner decision]` |
| PAGES `lifecycle` desc | "Six stages… check-in, inspection, estimate, repair, quality control, delivery" | CE-1 is eight stages (adds invoiced and closed) | «ثماني مراحل على بطاقة عمل واحدة…» / "Eight stages on one job card…" |
| PAGES `zatca` title, PRODUCT_MENU, `index.html` menu, status chip, tab "ZATCA in the core", FAQ "Is the e-invoicing really ZATCA Phase 2?" | "ZATCA Phase 2", "seven-year retention" | Title reads as a claim; retention period is not evidenced (content bank omitted it on purpose) | `SEO_AND_WEBSITE_COPY.md` §4.1–4.5, verbatim |
| PAGES `parts` desc | "price comparison, purchase orders, automatic reorder… inside SALIS AUTO today" | Price comparison and automatic reorder are not in `CLAIMS_EVIDENCE.md`; "today" implies live | "Parts, stock and purchase orders on the same record; low-stock alerts; the supplier portal" `[confirm with product]` |
| PAGES `fleet` desc and `fleet.html` | "vehicles under contract, SLA tracking, cost per vehicle and utilisation, inside SALIS AUTO today" | Fleet-contract features are not in `CLAIMS_EVIDENCE.md` (`POSITIONING.md` §4.4) | Hold the page, or limit it to job cards, approvals, photos and invoices per vehicle |
| PAGES `customer` title, menu | "Customer app / تطبيق العملاء", "watches the job move" | Apps are not published; "watches" leans to live tracking | "Customer portal / بوابة العميل"; §5.1 of `SEO_AND_WEBSITE_COPY.md` |
| PAGES `security` desc | "Tenant isolation at the database level… backups and seven-year retention" | Not in `CLAIMS_EVIDENCE.md` | "Each role sees its scope; every change is recorded with who made it; one-time codes (SMS delivery planned)" |
| PAGES `features` desc | Lists "AI" as one of thirteen domains | AI is built, off by default, needs provider agreement and legal sign-off | Label per `SEO_AND_WEBSITE_COPY.md` §6, or drop from the list |
| PAGES `support` desc | "Response times, uptime and backup by tier" | Implies a running, tiered service | "What support will cover at deployment; what to send us today" `[confirm]` |
| PAGES `contact` desc and page | Lists LinkedIn, X, Instagram and YouTube only | Missing TikTok, Snapchat, WhatsApp, Facebook | Update once the handles are registered (`README.md`) |

## 3. Voice and register

MSA-light Arabic that an owner reads easily, with English beside it. Headings make a statement;
body says what happens on screen. No exclamation marks.

### Do

| | AR | EN |
|---|---|---|
| 1 · Meta title with the descriptor and the status | سلس أوتو — إدارة ورش السيارات، مصمَّمة للورش السعودية (قبل الإطلاق) | SALIS AUTO — Workshop management, built for Saudi workshops (pre-launch) |
| 2 · The status sits next to the button | بيانات تجريبية، وضغطة واحدة لكل دور. | Demo data, one click per role. |
| 3 · An FAQ answer that admits what is not decided | ما تم اختيار الاستضافة للتشغيل الفعلي للحين. نوضح مكانها والجهات المعالِجة كتابةً قبل ما تدخل أي بيانات من عندك. | No production host has been chosen yet. We will state the location and sub-processors in writing before any of your data goes in. |

### Don't

| | Don't | Why | Do instead |
|---|---|---|---|
| 1 | A "Results from deployments" band or any before/after figure | Nothing measured | The fact strip in `SEO_AND_WEBSITE_COPY.md` §3 |
| 2 | `SoftwareApplication` structured data with `aggregateRating`, `review` or `offers.price` | No ratings, no reviews, no published price | `Organization` + `SoftwareApplication` with name, category, operating system "Web", no rating, no offer |
| 3 | Title «برنامج ورش متوافق مع الزكاة والضريبة» / "ZATCA-compliant garage software" | Phase 2 pending; never "compliant" | «الفوترة الإلكترونية للورش: أين تقف» / "E-invoicing for workshops: where it stands" |

## 4. Content pillars, formats and SEO

| Pillar | Mix (new pages and updates) | What it looks like here |
|---|---|---|
| Product pages | 30% | Lifecycle, roles, portals, parts, customer approval: one mechanism per page, real screens labelled demo data |
| Guides (articles) | 45% | The six content-bank articles, then one new guide a month |
| Status and trust | 15% | "Where it stands", FAQ, founding workshops, press boilerplate |
| Local and brand presence | 10% | Google Business Profile updates (if eligible), contact page, social links |

### Keywords (from `SEO_AND_WEBSITE_COPY.md` §1)

| Cluster | Arabic | English | Page |
|---|---|---|---|
| Brand | سلس أوتو، سالس أوتو | SALIS AUTO | Home |
| Core commercial | نظام إدارة ورش السيارات، برنامج ورشة سيارات، برنامج إدارة ورشة، نظام ورش بالعربي | garage management software Saudi Arabia, workshop management system KSA, Arabic garage software | Home |
| Job card | بطاقة عمل ورشة، كرت عمل ورشة، فحص السيارة بالصور | job card software for workshops, digital vehicle inspection with photos | Lifecycle; guide `workshop-job-card-guide` |
| Estimates | عرض سعر صيانة سيارة، موافقة العميل على عرض السعر | customer estimate approval for auto repair | Customer approval; guide `estimates-customers-approve` |
| Parts | برنامج قطع غيار ومخزون للورش | workshop parts inventory software | Spare parts; guide `workshop-parts-control` |
| Multi-branch and roles | إدارة ورشة متعددة الفروع، صلاحيات الموظفين في الورشة | multi-branch workshop management, role-based approval limits | Roles; guide `workshop-kpis-to-track` |
| Money (educational only) | فاتورة ضريبية للورشة، الفوترة الإلكترونية للورش، برنامج محاسبة ورشة سيارات | VAT invoicing for garages Saudi, ZATCA e-invoicing for workshops | E-invoicing page; guide `preparing-for-e-invoicing` (after G5) |
| Getting started | من الورق للنظام | moving a workshop from paper to software | Guide `workshop-paper-to-system` |

Do not target as a claim: AI garage software, real-time vehicle tracking, Mada payment, Saudi-hosted,
App Store garage app, best or only garage software.

### Formats and technical

| Item | Spec |
|---|---|
| Meta title | Up to about 60 characters shown; Arabic and English versions |
| Meta description | About 150–160 characters; product line + status + "try the demo" |
| Guides | 600–900 words (bank target); one H1; front-matter title, description, slug from `copy/articles/*.md`; links to the lifecycle page and the demo; date and "pre-launch" note |
| Guides section | Does not exist yet in PAGES. Proposal: `guides/<slug>.html` with separate Arabic and English URLs and `hreflang` pairs `[site owner to build]` |
| Structured data | `Organization`, `WebSite`, `SoftwareApplication` (no rating, no price), `Article` + `BreadcrumbList` on guides. FAQ rich results are no longer shown for most sites; FAQ markup is optional |
| Sitemap and robots | `sitemap.xml` and `robots.txt` exist; regenerate after pricing/fleet decisions |
| Search Console and Bing Webmaster Tools | Verify both domains (`salisauto.app`, `app.salisauto.app`) |
| Analytics | None today, and the Cookie Policy names no vendor. Add only with a Cookie Policy update (D11). Until then: link-tool counts and Search Console |
| WhatsApp button | `wa.me/[WHATSAPP_NUMBER]` on contact, founding and footer |
| Images | Real screens as WebP with Arabic alt text; label «شاشة حقيقية · بيانات تجريبية» |

## 5. Cadence and timing (AST, UTC+3)

| Item | M1 | M2–M3 | M4–M12 |
|---|---|---|---|
| Claims fixes (§2) | All of them, W1–W2 | — | Re-check at each phase start |
| Guides | Build the section | 1/month (bank articles 1–2) | 1/month (bank articles 3–6 in M4–M7; new guides M8–M12) |
| Google Business Profile update (if eligible) | Profile set up | 1/week | 1/week |
| Product page refresh | — | When a short or walkthrough adds a better screen | Monthly review |

Publish guides on Sunday 09:00, at the start of the Saudi work week, so the LinkedIn and X
posts that link to them run Sunday to Tuesday. **Ramadan:** keep the schedule (search does not
stop), but no promotional banner; a calm seasonal note only if useful (opening hours of support,
if any). **National days:** no flag or emblem on the site (`EVENTS.md`).

## 6. Setup checklist

### Website

| Item | Value |
|---|---|
| Home meta title (AR / EN) | سلس أوتو — إدارة ورش السيارات، مصمَّمة للورش السعودية (قبل الإطلاق) / SALIS AUTO — Workshop management, built for Saudi workshops (pre-launch) |
| Home meta description | `SEO_AND_WEBSITE_COPY.md` §2 (product line + status) |
| Hero | h1: «ورشتك كلها على بطاقة وحدة» / "Your whole workshop on one job card." (`<span class="o">` on «بطاقة وحدة» / "one job card"); eyebrow «مبني ومختبَر — قبل الإطلاق»; primary CTA demo, secondary walkthrough (only after G3) |
| Footer | «خلّ ورشتك سلسة» / "Run your workshop smoothly." + descriptor; replaces "Workshop management, Saudi standard" |
| Social links | Every registered account, same order as `README.md` |
| UTM convention | `utm_source=<platform>&utm_medium=<profile|post|story|bio|button>&utm_campaign=m<NN>-<theme>` |
| Founding-workshops form | Consent box + privacy link (G4) |
| Verification | Search Console, Bing Webmaster Tools |

### Google Business Profile: eligibility first

Google Business Profile is for businesses that meet customers in person, at a staffed location
during stated hours, or that serve customers at the customers' own locations. Online-only
businesses are not eligible, and a virtual office or a home address used to qualify leads to
suspension.

| Situation | Action |
|---|---|
| SALIS AUTO has an office where workshop owners can visit during posted hours | Create the profile with that address |
| No visitable office, but the team visits workshops to deliver a service | Probably not enough pre-launch (sales visits are not a service delivered). Check the current guidelines and decide in writing `[owner to decide]` |
| Neither | **Do not create a profile.** Revisit at production deployment, when onboarding visits to workshops begin |

If eligible:

| Field | Value | Count / limit |
|---|---|---|
| Business name | SALIS AUTO سلس أوتو (exactly the real-world name; no keywords added) | |
| Primary category | Software company | |
| Description | Below | about 380 / 750 (re-count in the field) |
| Website | `https://salisauto.app` (after G6) | |
| Phone | Office or WhatsApp number | |
| Hours | Real staffed hours; Ramadan hours set as special hours | |
| Photos | Logo, cover (A-02), office, team (consent), screens labelled demo data | |
| Updates (posts) | Weekly, up to 1,500 characters; link to the newest guide or the demo | |
| Reviews | None asked for until real customers exist; never incentivised; never written by us or friends | |
| Verification | Google's method at the time (video, phone or postcard) | |

**Description (AR then EN):**
> إدارة ورش السيارات، مصمَّمة للورش السعودية. ورشتك كلها على بطاقة وحدة: من الاستقبال والفحص بالصور وعرض السعر، لين الفاتورة الضريبية بالهللة. مبني ومختبَر — قبل الإطلاق، والعرض التجريبي مفتوح.
> Workshop management, built for Saudi workshops. Your whole workshop on one job card, from check-in to a VAT invoice to the halala. Built and tested — pre-launch; the demo is open.

## 7. Twelve-month roadmap (activity goals only)

| Phase | Focus | Activity goals |
|---|---|---|
| **M1 · Setup** | §2 fixes; social links; Search Console; GBP decision | Every §2 row closed or explicitly held by the owner. Search Console verified. GBP decision written down |
| **M2–M3 · Launch quarter** | Guides section built; first two guides; founding form live | 2 guides published (AR + EN). Every social post that links to a guide uses a UTM. Founding form tested end to end |
| **M4–M6 · Proof and education** | Guides 3–5; walkthrough videos embedded on product pages | 3 guides. 3 product pages with an embedded YouTube walkthrough. Search Console queries reviewed monthly; one page title adjusted per review |
| **M7–M9 · Community and partnerships** | Guide 6 (after G5); partner page reviewed; honest directory listings | 3 guides. Listings in relevant Saudi business directories and event exhibitor/visitor pages where allowed, no paid links |
| **M10–M12 · Scale** | New guides from questions logged all year; site status page refreshed for production deployment | 3 new guides. "Where it stands" updated. Year-2 keyword list from Search Console |

## 8. Jobs and tasks

| Task | Frequency | Owner | Time / week | Tool or asset |
|---|---|---|---|---|
| §2 claims fixes | M1, then each phase start | Founder (approve) + site owner | 4 h in M1 | `sites/salisauto/config.mjs`, `SEO_AND_WEBSITE_COPY.md` |
| Publish a guide (AR + EN), internal links, social snippets | Monthly | Marketing | 1 h (averaged) | `copy/articles/*.md` |
| Search Console review | Monthly | Marketing | 0.25 h (averaged) | Search Console |
| GBP update and messages (if eligible) | Weekly | Marketing | 0.5 h | GBP |
| Inbox `info@salisauto.app` | Daily | Founder / Sales | 1 h | `EMAIL_SEQUENCE.md` |
| Founding-form entries to the lead sheet | Weekly | Marketing | 0.25 h | Form export |
| **Total** | | | **about 3 h** (plus 4 h one-off in M1) | |

## 9. KPIs to track

| Measure | Where to find it |
|---|---|
| Search impressions, clicks, average position, by query and page | Search Console → Performance |
| Brand searches (سلس أوتو, SALIS AUTO, سالس أوتو) | Search Console query filter |
| Demo clicks from the site | Link tool (site links tagged `utm_source=site`) |
| Founding-workshops signups, by segment | Form export |
| Emails to `info@salisauto.app` and their source | Inbox, logged |
| GBP views, website clicks, calls, direction requests (if eligible) | GBP performance |
| Pages indexed, errors | Search Console → Pages |

## 10. Content-bank items used here

| Item | Use |
|---|---|
| Articles | All six, AR + EN; `preparing-for-e-invoicing` only after G5 |
| Copy | `SEO_AND_WEBSITE_COPY.md` §2–§7 (meta, hero, fact strip, ZATCA, customer approval, boilerplate) |
| One-pagers | PDFs linked from the matching product pages |
| Shorts and walkthroughs | Embedded on product pages from YouTube |
