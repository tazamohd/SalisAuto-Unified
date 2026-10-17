# SALIS AUTO slogan system

Owner decision. Four lines, and each one has its own job. Do not swap them around, shorten
them or translate them freshly: copy them from this file.

| # | Line | AR | EN | Characters (AR / EN) | Its job |
|---|---|---|---|---|---|
| 1 | **Master slogan** | خلّ ورشتك سلسة | Run your workshop smoothly. | 14 / 27 | The sign-off on every platform: last line of a post, last frame of a video, email signature, the footer of the website |
| 2 | **Product line** | ورشتك كلها على بطاقة وحدة | Your whole workshop on one job card. | 25 / 36 | Explains the product. LinkedIn tagline and cover, website hero and meta, one-pagers |
| 3 | **Process line** | سلس من الاستلام للفاتورة | Smooth from check-in to invoice. | 24 / 32 | Shows the flow. X header, TikTok, Snapchat and YouTube covers, and the end card of every short video |
| 4 | **Descriptor** | إدارة ورش السيارات، مصمَّمة للورش السعودية | Workshop management, built for Saudi workshops. | 42 / 47 | Says what we are. Bios, category and SEO fields, the Google Business Profile description, store-style listings |

Character counts include spaces, punctuation and the Arabic diacritics (the shadda in «خلّ»
and the fatha plus shadda in «مصمَّمة» count as characters on most platforms). Re-count in the
field before saving, because some platforms count differently.

## Which lines go where

| Platform | Bio / about | Cover / header / end card | Sign-off on posts |
|---|---|---|---|
| LinkedIn | Tagline: product line + descriptor | Cover: product line | Master slogan |
| X | Descriptor | Header: process line | Master slogan (when there is room; never at the cost of the point) |
| Instagram | Master slogan + descriptor | Highlight covers: icons only; Reel end card: process line | Master slogan |
| Facebook | Master slogan + descriptor | Cover: master slogan + descriptor (same as Instagram) | Master slogan |
| WhatsApp Business | Descriptor + master slogan (in that order) | Catalogue cards: unchanged | Master slogan in the greeting message |
| TikTok | Descriptor | Video end card: process line | Master slogan as the last on-screen line |
| Snapchat | Descriptor | Story and Spotlight end card: process line | Master slogan |
| YouTube | Descriptor (first line of the channel description) | Banner and Shorts end card: process line | Master slogan in the last line of every description |
| Website | Meta title and Google Business Profile: descriptor | Hero: product line | Footer: master slogan |
| One-pagers and sales deck | — | Headline area: product line | Footer: master slogan |
| Reserve-only (Threads, Telegram, Pinterest) | Descriptor | — | — |

## Rules

1. **The status line travels with the slogans.** Anywhere a bio or cover makes a statement
   about the product, add «مبني ومختبَر — قبل الإطلاق» / "Built and tested — pre-launch" (or the
   short «قبل الإطلاق · Pre-launch») where the space allows. A slogan never stands in for the
   status.
2. **The slogans are a promise of smoothness, not a measured result.** Never attach a number to
   them ("40% smoother"), never pair them with "guaranteed", and never use «سلس» to mean
   "compliant" next to ZATCA copy. Keep the master slogan away from the ZATCA sentence in
   `marketing/prelaunch/POSITIONING.md` §3: the sign-off goes after the status paragraph, never
   inside it.
3. **Arabic first.** In a bilingual block the Arabic line sits first (on the right in RTL
   layouts), with the English line under it or after a middle dot «·».
4. **Typography, not colour, carries the slogan.** Blue and orange only (`--salis-blue`,
   `--salis-navy`, `--salis-orange`). The word «سلسة» / "smoothly" may take the orange accent,
   as `<span class="o">` does on the website; nothing else in the line does.
5. **The old tagline «معيار سعودي» / "Saudi standard" is retired.** It can be read as an
   official standard (`SEO_AND_WEBSITE_COPY.md` §2). It is still on the website home page
   meta and footer; replace it with the descriptor (see `platforms/website.md`).
6. **«سلس» is the brand word.** Use «سلسة» / «سلس» in copy sparingly so it stays ours: once in
   the sign-off is enough; do not pun on it in every caption.

## Ready-made sign-off blocks

Short (posts, captions):
> خلّ ورشتك سلسة · Run your workshop smoothly.

Video end card (shorts, Spotlight, Reels, TikTok):
> سلس من الاستلام للفاتورة
> Smooth from check-in to invoice.
> app.salisauto.app/login
> قبل الإطلاق · شاشات حقيقية على بيانات تجريبية · Pre-launch · real screens on demo data
> خلّ ورشتك سلسة

The current end card in `brand-completion/editable/motion/shorts/shorts.json` (`endcard`)
carries the CTA, the address and the note but neither the process line nor the master slogan.
Add both before the next re-render (asset task A-03 in `README.md`).
