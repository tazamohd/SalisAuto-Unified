import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { loadArOverrides } from '@/data/ar-overrides'
import { CHROME_PAIRS } from '@/data/chrome-pairs'
import type { Language, Theme } from '@/data/types'
import { readStored, writeStored, STORAGE_KEYS } from '@/lib/storage'
import { localizeLabel } from '@/lib/format'

/** Theme + language, persisted and applied to <html>.
 *
 *  The prototypes had a persistence bug worth not repeating: every screen
 *  computed `this.props.theme ?? localStorage.getItem(...)`, and since the prop
 *  always resolved to that file's own hardcoded default, the stored value was
 *  never read. Because each `<a href>` was a full page load, a toggle died the
 *  moment you navigated. Here the preference lives above the router, so it
 *  simply persists. */

interface PreferencesValue {
  theme: Theme
  language: Language
  /** `true` when the language is Arabic — the document is then RTL. */
  rtl: boolean
  dir: 'rtl' | 'ltr'
  notifications: boolean
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
  setLanguage: (language: Language) => void
  toggleLanguage: () => void
  setNotifications: (on: boolean) => void
  /** Translate an English source string. Falls back to the source when a key
   *  has no Arabic yet — never renders an empty label. */
  t: (source: string) => string
  /** Both readings of one label, for the places the design stacks them: an
   *  Arabic line with its English underneath, in the sidebar, the stage rail,
   *  table headers and KPI tiles. `secondary` is omitted when there is only
   *  one reading to show, so the caller renders one line without a test. */
  tPair: (source: string) => { primary: string; secondary?: string }
}

const PreferencesContext = createContext<PreferencesValue | null>(null)

function initialTheme(): Theme {
  const stored = readStored(STORAGE_KEYS.theme)
  if (stored === 'light' || stored === 'dark') return stored
  const prefersLight =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: light)').matches
  return prefersLight ? 'light' : 'dark'
}

/** The language a session starts in, read from storage.
 *
 *  Arabic is the product default: a session with no stored preference — a
 *  first visit, or storage cleared — starts in Arabic. A session that
 *  explicitly picked English (`LanguageSelection`, or the in-app toggle)
 *  stays English; the choice persists in `STORAGE_KEYS.lang` either way, so
 *  this only ever decides the very first paint.
 *
 *  Exported because `main.tsx` has to answer the same question before it can
 *  decide whether to wait for the dictionary, and two copies of the rule would
 *  drift the moment the stored value grows a third case. */
export function initialLanguage(): Language {
  const stored = readStored(STORAGE_KEYS.lang)
  return stored === 'en' ? 'en' : 'ar'
}

let arCache: Record<string, string> | null = null

/** Resolve the Arabic dictionary, once per module instance.
 *
 *  The dictionary modules are lazy so an English session never downloads a
 *  dictionary it will not read (the overrides themselves arrive as three
 *  parallel shard chunks — see `ar-overrides.ts`). The cost is that `t()`
 *  falls back to the English source until they resolve — invisible on a
 *  mid-session toggle, but a visible English flash for a returning Arabic
 *  user whose stored preference is `ar`. Callers that know the session is
 *  Arabic before the first paint (`main.tsx`, and the test harness) await
 *  this, which fills `arCache` so the `useState` initialiser below picks
 *  the dictionary up synchronously. */
export async function preloadArabic(): Promise<Record<string, string>> {
  if (arCache) return arCache
  const [{ AR }, { AR_SUPPLEMENT }, overrides] = await Promise.all([
    import('@/data/generated/ar'),
    import('@/data/ar-supplement'),
    loadArOverrides(),
  ])
  arCache = { ...AR, ...AR_SUPPLEMENT, ...overrides }
  return arCache
}

/** Drops the cached dictionary so the next load goes back through the lazy
 *  import. Only the test that covers the un-warmed path needs this — the app
 *  itself wants the cache to live for the session. */
export function resetArabicCacheForTests(): void {
  arCache = null
}

/** Where an Arabic-mode `t()` miss goes: nowhere, unless something asked.
 *
 *  `check-i18n` sees only calls whose argument is a string literal; roughly a
 *  thousand call sites pass a variable — a feature definition's title, a
 *  status from a row, a column header. Those misses are invisible to any static scan, so the
 *  runtime audit (`scripts/audit-arabic.mjs`) installs a `Set` here before the
 *  app boots and reads back every source string that fell through to English.
 *  With no collector installed this is one property read per miss. */
/** A number, then a unit word: "85 tons", "42 jobs/day", "+7.1% faster". */
const QUANTITY = /^([+-]?[\d.,]+%?)\s+([A-Za-z][A-Za-z /]*)$/

function reportMiss(source: string): void {
  const sink = (globalThis as { __salisI18nMisses?: Set<string> }).__salisI18nMisses
  if (sink && /[A-Za-z]/.test(source)) sink.add(source)
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(initialTheme)
  const [language, setLanguageState] = useState<Language>(initialLanguage)
  const [notifications, setNotificationsState] = useState(
    () => (readStored(STORAGE_KEYS.notifications) ?? 'on') === 'on'
  )
  const [arLookup, setArLookup] = useState<Record<string, string> | null>(arCache)

  useEffect(() => {
    if (language === 'ar' && !arLookup) {
      preloadArabic().then(setArLookup)
    }
  }, [language, arLookup])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
  }, [language])

  const setTheme = useCallback((next: Theme) => {
    writeStored(STORAGE_KEYS.theme, next)
    setThemeState(next)
  }, [])

  /** Switching to Arabic waits for the dictionary, so the language and the
   *  words it renders change in the same paint.
   *
   *  Flipping the state first is what a lazy chunk tempts you into, and it
   *  reads as a bug: the layout mirrors to RTL while every label is still
   *  English, for as long as the chunk takes — a blink on a desk, seconds on a
   *  phone on 3G, with nothing on screen to say the app is working. Waiting
   *  makes the click cost the download once, then never again. A failed load
   *  still switches: `t()` falls back to the English source, and a user who
   *  asked for Arabic should at least get the RTL layout they asked for. */
  const setLanguage = useCallback((next: Language) => {
    writeStored(STORAGE_KEYS.lang, next)
    if (next !== 'ar' || arCache) {
      if (arCache) setArLookup(arCache)
      setLanguageState(next)
      return
    }
    preloadArabic().then(
      (dict) => {
        setArLookup(dict)
        setLanguageState(next)
      },
      () => setLanguageState(next)
    )
  }, [])

  const setNotifications = useCallback((on: boolean) => {
    writeStored(STORAGE_KEYS.notifications, on ? 'on' : 'off')
    setNotificationsState(on)
  }, [])

  const value = useMemo<PreferencesValue>(() => {
    const rtl = language === 'ar'
    const dict = arLookup
    const translate = (source: string) => {
      if (!rtl || !dict || typeof source !== 'string') return source
      // Own keys only: any string can arrive here now, and a bare lookup of
      // "constructor" would return Object's, not undefined.
      if (Object.hasOwn(dict, source)) return dict[source]
      // A date, time or "3 days ago" is a value, not a key: re-render it.
      const localized = localizeLabel(source, 'ar')
      if (localized !== source) return localized
      // A quantity whose unit is a key — "85 tons" — keeps its number.
      const quantity = QUANTITY.exec(source)
      if (quantity && Object.hasOwn(dict, quantity[2])) return `${quantity[1]} ${dict[quantity[2]]}`
      reportMiss(source)
      return source
    }
    return {
      theme,
      language,
      rtl,
      dir: rtl ? 'rtl' : 'ltr',
      notifications,
      setTheme,
      toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
      setLanguage,
      toggleLanguage: () => setLanguage(rtl ? 'en' : 'ar'),
      setNotifications,
      t: translate,
      tPair: (source: string) => {
        // The reading in the other language, whichever way round the session
        // is. In Arabic that is the dictionary's translation, with the English
        // source underneath — what this always did. In English it is the
        // static chrome map: `translate` returns the source unchanged there,
        // so there was no second reading to show and every two-line label in
        // the app collapsed to one line, which is not the same interface.
        //
        // `secondary` stays absent rather than empty when there is genuinely
        // no second reading, so a label with no Arabic renders one line
        // instead of the same word printed twice under itself.
        const translated = translate(source)
        const fromChrome = CHROME_PAIRS[source]
        if (rtl) {
          // An Arabic session normally has the full dictionary. The chrome map
          // is the fallback for the window before the lazy chunks resolve, and
          // for a key the dictionary happens to miss.
          const arabic = translated !== source ? translated : fromChrome
          return arabic ? { primary: arabic, secondary: source } : { primary: source }
        }
        return fromChrome
          ? { primary: source, secondary: fromChrome }
          : { primary: translated }
      },
    }
  }, [theme, language, notifications, arLookup, setTheme, setLanguage, setNotifications])

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences(): PreferencesValue {
  const value = useContext(PreferencesContext)
  if (!value) throw new Error('usePreferences must be used within a PreferencesProvider')
  return value
}

/** Shorthand for the common case of just needing the translator. */
export function useT(): (source: string) => string {
  return usePreferences().t
}
