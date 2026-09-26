import { useT } from '@/providers/PreferencesProvider'

/** The shared layout for the Tier C legal pages — Privacy Policy, Terms and
 *  Cookie Policy.
 *
 *  These are **design-system pages**: no `PublicPortal.*.dc.html` exists for
 *  them, so they are composed from the approved public section system, not
 *  presented as design-authoritative (§A25 provenance).
 *
 *  The public copy states the document's version and effective date and
 *  nothing more — no "not reviewed by counsel" disclaimer, which would make
 *  the live site look careless, and no claim that legal review has happened,
 *  which would not be true. Open legal-review items (operating entity name,
 *  DPO contact, cross-border transfer specifics, etc.) are tracked in
 *  `LEGAL_REVIEW_REQUIRED.md` at the repo root, not surfaced here.
 *
 *  One `<h1>` (the document title) owned here; every clause is an `<h2>`, so the
 *  heading hierarchy the public-pages test enforces never skips a level. */
export interface LegalClause {
  heading: string
  /** A stable anchor for linking straight to the clause — e.g. the account
   *  deletion link a store listing points at. Omitted: no anchor. */
  id?: string
  /** Each string is one paragraph under the clause heading. */
  paragraphs: readonly string[]
}

export interface LegalDocumentProps {
  title: string
  /** Human-readable effective date, e.g. "16 August 2026". */
  updated: string
  /** Document version, e.g. "1.1". */
  version: string
  /** The lede paragraph under the title, before the first clause. */
  intro: string
  clauses: readonly LegalClause[]
}

export function LegalDocument({ title, updated, version, intro, clauses }: LegalDocumentProps) {
  const t = useT()
  return (
    <div className="mx-auto max-w-[800px] animate-fade-up motion-reduce:animate-none px-5 py-10 md:px-10 md:py-[60px]">
      <h1 className="mb-2 mt-0 font-display text-3xl font-black text-heading md:text-[40px]">
        {t(title)}
      </h1>
      <p className="mb-8 mt-0 text-[13px] text-muted">
        {t('Effective date')}: <span>{t(updated)}</span>
        {' · '}
        {t('Version')} <span dir="ltr">{version}</span>
      </p>

      <p className="mb-8 mt-0 text-[15px] leading-[1.7] text-body">{t(intro)}</p>

      <div className="flex flex-col gap-7">
        {clauses.map((clause, index) => (
          <section key={clause.heading} id={clause.id} className="scroll-mt-24">
            <h2 className="mb-2.5 mt-0 text-xl font-bold text-heading">
              <span dir="ltr" className="text-muted">
                {index + 1}.
              </span>{' '}
              {t(clause.heading)}
            </h2>
            <div className="flex flex-col gap-2.5">
              {clause.paragraphs.map((paragraph) => (
                <p key={paragraph} className="m-0 text-[15px] leading-[1.7] text-body">
                  {t(paragraph)}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
