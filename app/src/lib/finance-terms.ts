import { FINANCE_GLOSSARY, enumLabel, type FinanceTerm } from '@contract'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Glossary readings for the session's language (finance F1-09, H2).
 *
 *  `term` is the one reading; `pair` both, the session's language first, in
 *  the `tPair` shape the sidebar and table headers already draw; `label` reads
 *  one enum value out of a contract label table. */
export function useFinanceTerms() {
  const { language } = usePreferences()
  const lang: 'en' | 'ar' = language === 'ar' ? 'ar' : 'en'
  const other: 'en' | 'ar' = lang === 'ar' ? 'en' : 'ar'
  return {
    lang,
    term: (key: FinanceTerm) => FINANCE_GLOSSARY[key][lang],
    pair: (key: FinanceTerm) => ({ primary: FINANCE_GLOSSARY[key][lang], secondary: FINANCE_GLOSSARY[key][other] }),
    label: <V extends string>(table: readonly { readonly value: V; readonly en: string; readonly ar: string }[], value: string) =>
      enumLabel(table, value, lang),
  }
}

/** True when a string names a glossary term. */
export function isFinanceTerm(key: string | undefined): key is FinanceTerm {
  return key !== undefined && Object.prototype.hasOwnProperty.call(FINANCE_GLOSSARY, key)
}
