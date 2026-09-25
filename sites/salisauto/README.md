# SALIS AUTO marketing site

Deployed two ways from this same directory:

- **Vercel** (`vercel.json`) — create the project with **Root Directory** =
  `sites/salisauto`.
- **Netlify** (`netlify.toml`) — deployed as its own site with **Base
  directory** = `sites/salisauto`; Netlify then reads that file instead of
  the app's root `netlify.toml`.

Either way, the committed HTML is the artifact — the build (`node build.mjs
&& node build-resources.mjs`) only re-generates it in place, so a stale page
can never ship. Response headers are duplicated in both `vercel.json` and
`netlify.toml`; keep them and `SITE_PLAN.md` §5 in step when either changes.

`vercel.json` is validated by Vercel against a strict schema with no room for
an explanatory comment (JSON has none, and an unrecognised key fails the
deploy) — this file is that comment's home instead.
