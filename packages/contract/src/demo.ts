/** The one shared demo password.
 *
 *  Every demo account the seed creates, the role cards on the login screen, the
 *  e2e suite and every onboarding or training document use this value, so it
 *  lives here — the package both the app and the server already import — rather
 *  than in the four places it used to be typed by hand (with two different
 *  values, `Demo@1234` in the app and `salis1234` in the server, both shorter
 *  than the server's own 12-character minimum, so neither could ever have been
 *  set through `POST /auth/register`).
 *
 *  It is a fixture, not a credential: `scripts/seed.ts` ships no password hash,
 *  and `scripts/set-demo-passwords.ts` refuses to run against production. */
export const DEMO_PASSWORD = 'Salis-Demo-2026'
