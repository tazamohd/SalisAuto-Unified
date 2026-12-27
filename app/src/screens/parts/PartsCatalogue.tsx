import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { IntegrationStatusBadge } from '@/components/ui/IntegrationStatusBadge'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  partsCatalogApi,
  repository,
  RepositoryError,
  type PartCatalogReferenceView,
  type PartsCatalogArticleView,
  type PartsCatalogLookupView,
  type PartsCatalogSearchType,
  type PartsCatalogSearchView,
} from '@/data/repository'
import type { PartRow } from '@/data/repository/rows'
import { LiveOnlyNotice } from '@/screens/portals/purchase/insights'

/** Parts Catalogue — the TecDoc boundary (`docs/gov-access/tecdoc.md`).
 *
 *  Four panels, and the first one decides how the other three read:
 *
 *   1. **Status** — whose move it is. The deployment's transport and this
 *      workshop's Integration Center status, in the server's own words, with
 *      the credential fields still missing named and a link to where they are
 *      saved. Nothing on this screen reaches `live` in this build, and the
 *      panel says so rather than hiding it.
 *   2. **Search** — an article, OE or trade number, or free text. A refusal is
 *      rendered as the server sent it (503, both languages). An answer shows
 *      its `source` and `mock` beside every row: the mock lists no article,
 *      and the screen says no catalogue was consulted rather than "no results".
 *   3. **Lookup log** — what this workshop asked and what came back.
 *   4. **Catalogue references** — brand, article number and OE numbers a
 *      parts clerk records on one of the shop's own parts. These are the
 *      workshop's data and need no subscription; a catalogue answer will fill
 *      them in the day an adapter ships.
 *
 *  Live only: there is no fixture that could honestly say what a catalogue
 *  answered. With no API the screen names the endpoint and shows nothing.
 */

const SEARCH_TYPES: { value: PartsCatalogSearchType; label: string }[] = [
  { value: 'article_number', label: 'Article number' },
  { value: 'oe_number', label: 'OE number' },
  { value: 'trade_number', label: 'Trade / EAN number' },
  { value: 'text', label: 'Description' },
]

const LOOKUP_KIND_LABEL: Record<PartsCatalogLookupView['kind'], string> = {
  search: 'Search',
  vehicle_applicability: 'Vehicle applicability',
}

const SEARCH_TYPE_LABEL: Record<PartsCatalogSearchType, string> = {
  article_number: 'Article number',
  oe_number: 'OE number',
  trade_number: 'Trade / EAN number',
  text: 'Description',
}

/** The server's reason, in the reader's language. */
function useSay() {
  const { rtl } = usePreferences()
  return (message: { en: string; ar: string } | null | undefined) => (message ? (rtl ? message.ar : message.en) : '')
}

function refusalText(error: unknown, rtl: boolean): string {
  if (error instanceof RepositoryError) {
    return (rtl ? error.messages?.ar : error.messages?.en) ?? error.message
  }
  return error instanceof Error ? error.message : ''
}

function SourceBadge({ mock, cached }: { mock: boolean; cached: boolean }) {
  const { t } = usePreferences()
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {mock ? (
        <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">
          {t('Mock — no catalogue consulted')}
        </Badge>
      ) : (
        <Badge background="var(--tint-blue)" color="var(--salis-blue)">
          {t('From the catalogue')}
        </Badge>
      )}
      {cached ? (
        <Badge background="var(--tint-neutral)" color="var(--text-muted)">
          {t('Served from an earlier lookup')}
        </Badge>
      ) : null}
    </span>
  )
}

/* ------------------------------------------------------------- status */

function StatusPanel() {
  const { t } = usePreferences()
  const say = useSay()
  const status = useQuery({ queryKey: ['parts-catalog', 'status'], queryFn: () => partsCatalogApi!.status() })

  if (status.isLoading) return <Loading label={t('Checking the catalogue…')} />
  if (status.isError) return <ErrorState description={status.error?.message} onRetry={() => void status.refetch()} />
  const data = status.data
  if (!data) return null

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
            <Icon name="PackageSearch" size={16} />
          </span>
          <h2 className="m-0 text-[15px] font-semibold text-heading">{t('TecDoc parts catalogue (TecAlliance)')}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <IntegrationStatusBadge status={data.integrationStatus} />
          <Badge
            background={data.transport === 'mock' ? 'var(--tint-orange)' : 'var(--tint-neutral)'}
            color={data.transport === 'mock' ? 'var(--salis-orange-ink)' : 'var(--text-muted)'}
          >
            {data.transport === 'mock' ? t('Mock transport') : t('No adapter in this deployment')}
          </Badge>
        </div>
      </div>
      <p className="m-0 text-[13px] text-body">{say(data.detail)}</p>
      {data.missingCredentialKeys.length > 0 ? (
        <p className="m-0 text-[12.5px] text-muted">
          {t('Credential fields not yet saved for this workshop:')}{' '}
          <span dir="ltr" className="font-mono">{data.missingCredentialKeys.join(', ')}</span>
        </p>
      ) : (
        <p className="m-0 text-[12.5px] text-muted">{t('This workshop’s credential fields are on record. Values are sealed and never shown.')}</p>
      )}
      <div>
        <Link to={data.integrationCenterRoute} className="text-[13px] font-medium text-salis-blue underline-offset-2 hover:underline">
          {t('Open the Integration Center')}
        </Link>
      </div>
    </Card>
  )
}

/* ------------------------------------------------------------- search */

function ArticleOeNumbers({ article }: { article: PartsCatalogArticleView }) {
  const { t } = usePreferences()
  if (article.oeNumbers.length === 0) return <span className="text-muted">{t('None listed')}</span>
  return (
    <span dir="ltr" className="font-mono text-[12.5px]">
      {article.oeNumbers.join(', ')}
    </span>
  )
}

function SearchPanel() {
  const { t, rtl } = usePreferences()
  const [type, setType] = useState<PartsCatalogSearchType>('article_number')
  const [q, setQ] = useState('')
  const [submitted, setSubmitted] = useState<{ q: string; type: PartsCatalogSearchType } | null>(null)
  const queryClient = useQueryClient()

  const result = useQuery({
    queryKey: ['parts-catalog', 'search', submitted?.type, submitted?.q],
    queryFn: () => partsCatalogApi!.search({ q: submitted!.q, type: submitted!.type, limit: 25 }),
    enabled: submitted !== null,
    retry: false,
  })

  /* A lookup that was answered wrote a log row; the log panel re-reads once
   * the answer is in, not when the question is asked. */
  const lookupId = result.data?.lookupId
  useEffect(() => {
    if (lookupId) void queryClient.invalidateQueries({ queryKey: ['parts-catalog', 'lookups'] })
  }, [lookupId, queryClient])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = q.trim()
    if (trimmed.length < 2) return
    /* The same question again is a request to ask again: after a refusal or
     * a dropped connection the query key would not change, so the catalogue
     * would not be asked. */
    if (submitted && submitted.q === trimmed && submitted.type === type) {
      void result.refetch()
      return
    }
    setSubmitted({ q: trimmed, type })
  }

  const columns: Column<PartsCatalogArticleView>[] = [
    { header: t('Brand'), cell: (a) => <span className="font-medium text-heading">{a.brandName}</span> },
    { header: t('Article number'), cell: (a) => a.articleNumber, code: true },
    { header: t('Product group'), cell: (a) => a.genericArticleName ?? <span className="text-muted">—</span> },
    { header: t('OE numbers'), cell: (a) => <ArticleOeNumbers article={a} /> },
  ]

  const data: PartsCatalogSearchView | undefined = result.data

  return (
    <Card className="flex flex-col gap-4 p-4">
      <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Look up an article')}</h2>
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex flex-col gap-1 text-[12.5px] font-medium text-muted">
          {t('Search by')}
          <Select value={type} onChange={(e) => setType(e.target.value as PartsCatalogSearchType)} aria-label={t('Search by')}>
            {SEARCH_TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.label)}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-[12.5px] font-medium text-muted">
          {t('Number or text')}
          <Input
            inputSize="sm"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('e.g. an OE number from the old part')}
            aria-label={t('Number or text')}
            minLength={2}
            maxLength={120}
          />
        </label>
        <Button type="submit" size="sm" disabled={q.trim().length < 2}>
          {t('Search the catalogue')}
        </Button>
      </form>

      {result.isLoading && submitted ? <Loading inline label={t('Asking the catalogue…')} /> : null}

      {result.isError ? (
        <Alert variant="warning" title={t('The catalogue did not answer')}>
          {refusalText(result.error, rtl)}
        </Alert>
      ) : null}

      {data ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-muted">
            <span>
              {t('Query')}: <span dir="ltr" className="font-mono text-heading">{data.query}</span> · {t(SEARCH_TYPE_LABEL[data.searchType])}
            </span>
            <SourceBadge mock={data.mock} cached={data.cached} />
          </div>
          {data.mock ? (
            <Alert variant="warning" title={t('No catalogue was consulted')}>
              {t('This deployment runs the mock transport. It answers every lookup with no article so that nothing is ever ordered on a catalogue’s authority that was never asked. Nothing here is a claim that a part fits.')}
            </Alert>
          ) : null}
          <DataTable
            caption="Catalogue articles"
            columns={columns}
            rows={data.articles}
            rowKey={(a) => a.articleId}
            empty={<p className="py-6 text-center text-sm text-muted">{t('No articles were returned for this query.')}</p>}
          />
        </div>
      ) : null}
    </Card>
  )
}

/* ---------------------------------------------------------- lookup log */

function LookupLogPanel() {
  const { t, language } = usePreferences()
  const lookups = useQuery({
    queryKey: ['parts-catalog', 'lookups'],
    queryFn: () => partsCatalogApi!.lookups({ page: 1, pageSize: 10 }),
  })

  const columns: Column<PartsCatalogLookupView>[] = [
    { header: t('When'), cell: (row) => <span dir="ltr">{formatDate(row.fetchedAt, language, DATE_TIME)}</span> },
    { header: t('Kind'), cell: (row) => t(LOOKUP_KIND_LABEL[row.kind]) },
    { header: t('Query'), cell: (row) => row.query, code: true },
    { header: t('Search by'), cell: (row) => (row.searchType ? t(SEARCH_TYPE_LABEL[row.searchType]) : <span className="text-muted">—</span>) },
    { header: t('Catalogue articles'), cell: (row) => <span dir="ltr">{row.resultCount}</span> },
    { header: t('Source'), cell: (row) => <SourceBadge mock={row.mock} cached={false} /> },
  ]

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Recent lookups')}</h2>
      {lookups.isError ? (
        <ErrorState description={lookups.error?.message} onRetry={() => void lookups.refetch()} />
      ) : (
        <DataTable
          caption="Catalogue lookup log"
          columns={columns}
          rows={lookups.data?.lookups ?? []}
          rowKey={(row) => row.id}
          loading={lookups.isLoading}
          empty={<p className="py-6 text-center text-sm text-muted">{t('No catalogue lookups have been made yet.')}</p>}
        />
      )}
    </Card>
  )
}

/* ---------------------------------------------------- part references */

function ReferencesPanel() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const mayEdit = can('inventory', 'e')
  const mayDelete = can('inventory', 'd')
  const queryClient = useQueryClient()
  const [partQuery, setPartQuery] = useState('')
  const [part, setPart] = useState<PartRow | null>(null)
  const [brandName, setBrandName] = useState('')
  const [articleNumber, setArticleNumber] = useState('')
  const [oeNumbers, setOeNumbers] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const parts = useQuery({
    queryKey: ['parts-catalog', 'parts', partQuery],
    queryFn: () => repository.parts.list({ q: partQuery, pageSize: 8 }),
    enabled: partQuery.trim().length >= 2,
  })
  const partId = part?._id ?? null
  const references = useQuery({
    queryKey: ['parts-catalog', 'references', partId],
    queryFn: () => partsCatalogApi!.references(partId!),
    enabled: partId !== null,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['parts-catalog', 'references', partId] })
  const add = useMutation({
    mutationFn: () =>
      partsCatalogApi!.addReference(partId!, {
        brandName: brandName.trim(),
        articleNumber: articleNumber.trim(),
        oeNumbers: oeNumbers
          .split(/[,\n;]+/)
          .map((n) => n.trim())
          .filter(Boolean),
      }),
    onSuccess: () => {
      setBrandName('')
      setArticleNumber('')
      setOeNumbers('')
      setFormError(null)
      void invalidate()
    },
    onError: (error) => setFormError(refusalText(error, rtl)),
  })
  const remove = useMutation({
    mutationFn: (referenceId: string) => partsCatalogApi!.removeReference(partId!, referenceId),
    onSuccess: () => void invalidate(),
    onError: (error) => setFormError(refusalText(error, rtl)),
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!partId || !brandName.trim() || !articleNumber.trim()) return
    add.mutate()
  }

  const columns: Column<PartCatalogReferenceView>[] = [
    { header: t('Brand'), cell: (r) => <span className="font-medium text-heading">{r.brandName}</span> },
    { header: t('Article number'), cell: (r) => r.articleNumber, code: true },
    {
      header: t('OE numbers'),
      cell: (r) =>
        r.oeNumbers.length > 0 ? (
          <span dir="ltr" className="font-mono text-[12.5px]">{r.oeNumbers.join(', ')}</span>
        ) : (
          <span className="text-muted">{t('None listed')}</span>
        ),
    },
    {
      header: t('Source'),
      cell: (r) =>
        r.source === 'catalog' ? (
          <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('From the catalogue')}</Badge>
        ) : (
          <Badge background="var(--tint-neutral)" color="var(--text-muted)">{t('Typed in')}</Badge>
        ),
    },
    ...(mayDelete
      ? [
          {
            header: t('Actions'),
            cell: (r: PartCatalogReferenceView) => (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={t('Withdraw this reference')}
                disabled={remove.isPending}
                onClick={() => remove.mutate(r.id)}
              >
                <Icon name="Trash2" size={14} />
              </Button>
            ),
          },
        ]
      : []),
  ]

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div>
        <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Catalogue references on a stock part')}</h2>
        <p className="m-0 mt-1 text-[12.5px] text-muted">
          {t('Brand, article number and the OE numbers it replaces, recorded against one of your own parts. These are your workshop’s data and need no subscription.')}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <Input
          type="search"
          inputSize="sm"
          value={partQuery}
          onChange={(e) => setPartQuery(e.target.value)}
          placeholder={t('Find a part by name or SKU…')}
          aria-label={t('Find a part by name or SKU')}
          className="max-w-sm"
        />
        {parts.data && partQuery.trim().length >= 2 ? (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {parts.data.rows.length === 0 ? (
              <li className="text-[12.5px] text-muted">{t('No parts match')}</li>
            ) : (
              parts.data.rows.map((row) => (
                <li key={row._id}>
                  <Button
                    type="button"
                    size="sm"
                    variant={part?._id === row._id ? 'primary' : 'outline'}
                    onClick={() => setPart(row)}
                  >
                    <span dir="ltr" className="font-mono">{row.sku}</span> · {row.name}
                  </Button>
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>

      {part ? (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[13px] text-body">
            {t('Selected part')}: <span className="font-medium text-heading">{part.name}</span>{' '}
            <span dir="ltr" className="font-mono text-muted">{part.sku}</span>
          </p>
          {references.isError ? (
            <ErrorState description={references.error?.message} onRetry={() => void references.refetch()} />
          ) : (
            <DataTable
              caption="Catalogue references"
              columns={columns}
              rows={references.data?.references ?? []}
              rowKey={(r) => r.id}
              loading={references.isLoading}
              empty={<p className="py-6 text-center text-sm text-muted">{t('No catalogue references are recorded on this part yet.')}</p>}
            />
          )}
          {mayEdit ? (
            <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
              <label className="flex flex-col gap-1 text-[12.5px] font-medium text-muted">
                {t('Brand')}
                <Input inputSize="sm" value={brandName} onChange={(e) => setBrandName(e.target.value)} maxLength={120} aria-label={t('Brand')} />
              </label>
              <label className="flex flex-col gap-1 text-[12.5px] font-medium text-muted">
                {t('Article number')}
                <Input inputSize="sm" value={articleNumber} onChange={(e) => setArticleNumber(e.target.value)} maxLength={80} aria-label={t('Article number')} />
              </label>
              <label className="flex flex-1 flex-col gap-1 text-[12.5px] font-medium text-muted">
                {t('OE numbers, comma-separated')}
                <Input inputSize="sm" value={oeNumbers} onChange={(e) => setOeNumbers(e.target.value)} aria-label={t('OE numbers, comma-separated')} />
              </label>
              <Button type="submit" size="sm" disabled={add.isPending || !brandName.trim() || !articleNumber.trim()}>
                {t('Record reference')}
              </Button>
            </form>
          ) : (
            <p className="m-0 text-[12.5px] text-muted">{t('Your role can read references but not record them.')}</p>
          )}
          {formError ? (
            <Alert variant="warning" title={t('Could not save the reference')} onDismiss={() => setFormError(null)}>
              {formError}
            </Alert>
          ) : null}
        </div>
      ) : null}
    </Card>
  )
}

/* -------------------------------------------------------------- screen */

export function PartsCatalogue() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const title = t('Parts Catalogue')
  const subtitle = t('TecDoc article lookup and cross-references')
  const header = isMobile ? (
    <MobilePageHeader icon="PackageSearch" title={title} subtitle={subtitle} />
  ) : (
    <PageHeader icon="PackageSearch" title={title} subtitle={subtitle} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  if (partsCatalogApi === null) {
    return (
      <div className={shell}>
        {header}
        <LiveOnlyNotice endpoint="parts-catalog/status" />
      </div>
    )
  }

  return (
    <div className={shell}>
      {header}
      <StatusPanel />
      <SearchPanel />
      <LookupLogPanel />
      <ReferencesPanel />
    </div>
  )
}
