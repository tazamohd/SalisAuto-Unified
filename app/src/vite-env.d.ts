/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the SALIS AUTO API, including the `/api/v1` prefix (e.g.
   *  `http://localhost:3001/api/v1`). Unset → the app runs on the design
   *  fixtures; set → every screen reads through the HTTP repository and
   *  login authenticates against `POST /auth/login`. This is the single
   *  variable the runtime reads — `repository.ts`'s `API_URL`. */
  readonly VITE_API_URL?: string
  /** Sub-path the SPA is served under (GitHub Pages: `/SalisAuto-Unified/`). */
  readonly VITE_BASE_PATH?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
