/** localStorage that survives private-mode and disabled-storage browsers.
 *
 *  The prototypes call `localStorage` bare inside render, which throws in
 *  Safari private mode and takes the whole screen down with it. */
export function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Whether the value was kept. Storage that is full or switched off leaves the
 *  session working; only a caller that tells the user "saved" needs to know. */
export function writeStored(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

export function clearStored(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

/** The tab-scoped twin: for state that should survive a reload but not the
 *  tab — a registration half-way through its code step. */
export function readSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeSession(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value)
  } catch {
    /* storage unavailable — the step still works, it just won't survive a reload */
  }
}

export function clearSession(key: string): void {
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

export const STORAGE_KEYS = {
  theme: 'salis-theme',
  lang: 'salis-lang',
  role: 'salis-role',
  notifications: 'salis-notif',
  region: 'salis-region',
  /** The garage a visitor picked on the public directory (JSON: id, name),
   *  so registration knows who it is for after a reload. */
  garage: 'salis-garage',
  /** A car owner's registration that is waiting on its code (JSON: garageId,
   *  phone), in session storage, so a reload returns to the code step rather
   *  than to a details form the server would answer "already registered". */
  pendingRegistration: 'salis-pending-registration',
  /** The commercial registration number given at sign-up, in session storage,
   *  so the business registration form can open with it filled in. */
  pendingCrNumber: 'salis-pending-cr-number',
  /** JWT access token — read by the API client as `Authorization: Bearer`. */
  token: 'salis-token',
  /** Refresh token, exchanged for a new access token on 401. */
  refresh: 'salis-refresh',
  /** The signed-in user object (JSON), so a reload restores the session
   *  without a round-trip to `/auth/me`. */
  user: 'salis-user',
  /** Table density — comfortable (44px rows) or compact (36px). */
  density: 'salis-density',
  /** Sidebar groups the user has folded, as a JSON array of labels. */
  navCollapsed: 'salis-nav-collapsed',
  /** Command palette history. */
  recentSearches: 'salis-recent-searches',
  /** Workflow Builder drafts (JSON array) — device-local until a workflow
   *  engine exists behind the screen. Survives reloads; see
   *  screens/admin/WorkflowBuilder.tsx. */
  workflows: 'salis-workflows',
} as const
