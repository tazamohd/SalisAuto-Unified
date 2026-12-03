# gates

- The frontend gate suite is `npm run gates` in `app/`; it chains registry, expand-assertions, check-no-fake, check-tokens, check-ux, check-i18n, check-a11y, check-headers, check-permissions, check-icons, check-native, check-store, check-design-coverage, check-route-registry.
- CI runs with `working-directory: app` and installs with `npm ci` against `app/package-lock.json`; Node version comes from `.nvmrc` (22).
- A verification build must declare itself: `SALIS_BUILD_KIND=test npm run build`. `scripts/check-api-config.mjs` refuses a build that does not say what it is, and refuses fixture mode shipped as production.
- `node ../tools/ci/check-app-gates-wired.mjs` checks that every check-only frontend gate is actually wired into CI. A new gate that is not wired is a silent gap.
- Server checks are `npm run typecheck` and `npm run check-migrations` in `server/`.
