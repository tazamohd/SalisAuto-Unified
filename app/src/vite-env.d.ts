/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the SALIS AUTO API, including its `/api/v1` prefix. Unset →
   *  the app runs on mock data; set (locally `http://localhost:3001/api/v1`,
   *  the server's default `PORT` in server/src/env.ts and the port
   *  docker-compose publishes) → screens read through the HTTP repository and
   *  login authenticates against `/auth/login`. See app/.env.example. */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
