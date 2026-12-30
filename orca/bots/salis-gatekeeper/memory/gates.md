# gates

- The frontend gate suite is `npm run gates` in `app/`; it chains registry, expand-assertions, check-no-fake, check-tokens, check-ux, check-i18n, check-a11y, check-headers, check-permissions, check-icons, check-native, check-store, check-design-coverage, check-route-registry, check-layers. Read the `gates` script in `app/package.json` rather than trusting this list — it is the chain as of 2026-12-17 and gates get added.
- CI runs with `working-directory: app` and installs with `npm ci` against `app/package-lock.json`; Node version comes from `.nvmrc` (22).
- A verification build must declare itself: `SALIS_BUILD_KIND=test npm run build`. `scripts/check-api-config.mjs` refuses a build that does not say what it is, and refuses fixture mode shipped as production.
- `node ../tools/ci/check-app-gates-wired.mjs` checks that every check-only frontend gate is actually wired into CI. A new gate that is not wired is a silent gap.
- Server checks are `npm run typecheck` and `npm run check-migrations` in `server/`.
- `npm run audit-arabic` is not a static check: it drives a browser against a preview on http://localhost:4173 and starts nothing itself. Build with `SALIS_BUILD_KIND=test npm run build`, start `npx vite preview --port 4173`, wait for it, then audit. Without a preview it reports every route clean, because `audit-arabic.mjs` swallows the failed navigation and then reads an empty document. That silent clean is the worst result this bot can produce: report NOT RUN instead.
- `check-tokens.mjs` reads only `app/src`. Brand colours written anywhere else — workflow files, `orca.yaml`, a bot's own avatar — are unchecked, and AGENTS.md's blue-and-orange rule still applies to them.
