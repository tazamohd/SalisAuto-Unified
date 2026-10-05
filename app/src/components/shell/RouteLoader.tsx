import { STORAGE_KEYS, readStored } from '@/lib/storage'

/** The one word this loader says, in the language the visitor chose.
 *
 *  The loader cannot ask `usePreferences` (see below), but the choice it
 *  would read is persisted under `STORAGE_KEYS.lang` before any provider
 *  mounts, so the same source is read directly. The Arabic is the dictionary's
 *  own entry for "Loading..." (`src/data/generated/ar.ts`), repeated here
 *  rather than imported because importing the dictionary into the outermost
 *  Suspense fallback would pull it into the entry chunk. Without a stored
 *  choice the app is English, and so is this. The runtime Arabic audit used
 *  to catch the English on whichever lazy routes it read mid-load. */
function loadingText(): { text: string; lang: 'ar' | 'en' } {
  return readStored(STORAGE_KEYS.lang) === 'ar'
    ? { text: 'جارٍ التحميل...', lang: 'ar' }
    : { text: 'Loading...', lang: 'en' }
}

/** Lightweight loading indicator for route-level Suspense boundaries.
 *
 *  Unlike `Loading` from `ui/States`, this has zero provider dependencies — it
 *  can render before the preference context or i18n layer mounts, which matters
 *  for the outermost Suspense that gates lazy route chunks. The spinner uses
 *  the design tokens directly through CSS variables so it stays in sync with
 *  light/dark mode without importing anything. Its one word of text comes
 *  from `loadingText()` above, for the same reason. */
export function RouteLoader() {
  const loading = loadingText()
  return (
    <div
      role="status"
      aria-live="polite"
      data-route-loader
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        minHeight: '60vh',
      }}
    >
      <div
        aria-hidden
        style={{
          width: 32,
          height: 32,
          borderRadius: '50%',
          border: '3px solid var(--salis-blue, #0A5ED7)',
          borderTopColor: 'var(--salis-navy, #0B1F3B)',
          animation: 'route-loader-spin 0.8s linear infinite',
        }}
      />
      <span
        lang={loading.lang}
        dir={loading.lang === 'ar' ? 'rtl' : 'ltr'}
        style={{
          fontSize: 13,
          color: 'var(--text-muted, #526176)',
        }}
      >
        {loading.text}
      </span>
      <style>{`@keyframes route-loader-spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){[role="status"] div{animation:none}}`}</style>
    </div>
  )
}
