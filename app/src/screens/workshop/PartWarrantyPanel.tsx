import { useState } from 'react'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/FieldGrid'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import type { PartWarrantyClaimRow, PartWarrantyRow } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Labeled, useOpsAction } from '../workshop-ops/OpsKit'
import { PhotoGrid } from '../workshop-ops/PhotoGrid'
import { liveOnly, opsApi, type PartWarrantyClaimMove } from '../workshop-ops/ops-api'
import { usePartWarrantySettings } from '../workshop-ops/useWorkshopOps'
import { PartWarrantyCoverBadge, PartWarrantyExpiry, localToday } from './PartWarrantyCover'

/** Replaced parts and their customer warranty, on the job card (GL-07).
 *
 *  A technician records each part they fit — the part number as invoiced, or
 *  the invoice part line itself — with its manufacture date and warranty
 *  window, and an optional labour warranty on the same record. Two photos
 *  belong to each line: the new part before it goes on and the old part that
 *  came off. Closing the line marks the part fitted; when the garage requires
 *  photos, the server refuses the close until both are there, and the button
 *  here says so before it is pressed.
 *
 *  A closed card takes no new part — the server refuses it, because a part
 *  fitted on a later visit belongs on that visit's card — so it offers none.
 *
 *  Claims against the supplier or the OEM show to the roles that hold
 *  `procurement` and are raised once the part is fitted. */
type LineRow = RowOf<'invoiceLines'> & { invoiceId?: string }

const COLLECTIONS = ['partWarranties', 'workshopPhotos', 'partWarrantyClaims']

interface Draft {
  invoiceLineId: string
  partNumber: string
  partName: string
  manufactureDate: string
  warrantyStart: string
  warrantyEnd: string
  labourWarrantyEnd: string
}

const blank = (): Draft => ({
  invoiceLineId: '',
  partNumber: '',
  partName: '',
  manufactureDate: '',
  warrantyStart: localToday(),
  warrantyEnd: '',
  labourWarrantyEnd: '',
})

export function PartWarrantyPanel({
  jobCardId,
  lines,
  closed,
  headingLevel,
}: {
  jobCardId: string | undefined
  /** The card's stage is closed. */
  closed: boolean
  lines: readonly LineRow[]
  /** 3 where it sits under the card's Parts section, as on the desktop board. */
  headingLevel?: 2 | 3
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const warranties = useCollection('partWarranties', { filter: { jobCardId: jobCardId ?? '' }, pageSize: MAX_PAGE_SIZE }, { enabled: Boolean(jobCardId) })
  const settings = usePartWarrantySettings()
  const action = useOpsAction(COLLECTIONS)
  const [draft, setDraft] = useState<Draft | null>(null)
  const mayRecord = can('jobcards', 'e')
  const photosRequired = settings.data?.photosRequired === true
  const partLines = lines.filter((line) => line.kind === 'part' && line._id)
  const problem = draft ? draftProblem(draft, partLines.find((line) => line._id === draft.invoiceLineId)) : null

  const save = async () => {
    if (!draft) return
    const saved = await action.run(async () => {
      if (!opsApi || !jobCardId) throw liveOnly()
      return opsApi.createPartWarranty(jobCardId, {
        ...(draft.invoiceLineId ? { invoiceLineId: draft.invoiceLineId } : {}),
        ...(draft.partNumber.trim() ? { partNumber: draft.partNumber.trim() } : {}),
        ...(draft.partName.trim() ? { partName: draft.partName.trim() } : {}),
        ...(draft.manufactureDate ? { manufactureDate: draft.manufactureDate } : {}),
        warrantyStart: draft.warrantyStart,
        warrantyEnd: draft.warrantyEnd,
        ...(draft.labourWarrantyEnd ? { labourWarrantyEnd: draft.labourWarrantyEnd } : {}),
      })
    }, 'Part recorded')
    if (saved) setDraft(null)
  }

  const set = (key: keyof Draft) => (event: { target: { value: string } }) =>
    setDraft((current) => (current ? { ...current, [key]: event.target.value } : current))

  return (
    <Panel
      icon="ShieldCheck"
      title={t('Replaced parts and warranty')}
      headingLevel={headingLevel}
      action={
        mayRecord && !closed && !draft ? (
          <Button size="sm" variant="subtle" onClick={() => setDraft(blank())} disabled={!opsApi || !jobCardId}>
            <Icon name="PackagePlus" size={13} />
            {t('Record a part')}
          </Button>
        ) : undefined
      }
    >
      {photosRequired ? (
        <p className="m-0 flex items-center gap-1.5 text-[12px] text-muted">
          <Icon name="Camera" size={13} />
          {t('This garage requires a photo of the new part and of the old part before a part line is closed.')}
        </p>
      ) : null}

      {draft ? (
        <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Labeled label={t('Invoice part line')}>
              <Select value={draft.invoiceLineId} onChange={set('invoiceLineId')} aria-label={t('Invoice part line')}>
                <option value="">{t('Not billed yet')}</option>
                {partLines.map((line) => (
                  <option key={line._id} value={line._id}>
                    {line.part ? `${line.part} · ${line.desc}` : line.desc}
                  </option>
                ))}
              </Select>
            </Labeled>
            <Labeled label={t('Part number as invoiced')}>
              <Input value={draft.partNumber} onChange={set('partNumber')} dir="ltr" aria-label={t('Part number as invoiced')} />
            </Labeled>
            <Labeled label={t('Part')}>
              <Input value={draft.partName} onChange={set('partName')} aria-label={t('Part')} />
            </Labeled>
            <Labeled label={t('Manufacture date')}>
              <Input type="date" value={draft.manufactureDate} onChange={set('manufactureDate')} aria-label={t('Manufacture date')} />
            </Labeled>
            <Labeled label={t('Warranty start')}>
              <Input type="date" value={draft.warrantyStart} onChange={set('warrantyStart')} aria-label={t('Warranty start')} />
            </Labeled>
            <Labeled label={t('Warranty end')}>
              <Input type="date" value={draft.warrantyEnd} onChange={set('warrantyEnd')} aria-label={t('Warranty end')} />
            </Labeled>
            <Labeled label={t('Labour warranty end (optional)')}>
              <Input
                type="date"
                value={draft.labourWarrantyEnd}
                onChange={set('labourWarrantyEnd')}
                aria-label={t('Labour warranty end (optional)')}
              />
            </Labeled>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {problem ? (
              <span id="part-draft-problem" className="min-w-0 flex-1 text-[12px] text-muted">
                {t(problem)}
              </span>
            ) : null}
            <Button size="sm" variant="subtle" onClick={() => setDraft(null)}>
              {t('Cancel')}
            </Button>
            <Button
              size="sm"
              onClick={() => void save()}
              disabled={action.busy || problem !== null}
              aria-describedby={problem ? 'part-draft-problem' : undefined}
            >
              {t('Save')}
            </Button>
          </div>
        </div>
      ) : null}

      {warranties.isLoading ? (
        <Loading inline label="Loading parts..." />
      ) : warranties.isError ? (
        <ErrorState description={warranties.error?.message} onRetry={() => void warranties.refetch()} />
      ) : (warranties.data ?? []).length === 0 ? (
        <EmptyState
          icon="ShieldCheck"
          title={t('No replaced parts recorded')}
          description={t('Each part fitted on this job card is recorded here with its warranty.')}
        />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {(warranties.data ?? []).map((row) => (
            <PartLine key={row._id} row={row} photosRequired={photosRequired} mayRecord={mayRecord} />
          ))}
        </ul>
      )}
    </Panel>
  )
}

/** What the server would refuse, said before the press. The invoice line stands
 *  in for a number and a name the form leaves empty, as it does there. */
function draftProblem(draft: Draft, line: LineRow | undefined): string | null {
  if (!(draft.partNumber.trim() || line?.part)) return 'Enter the part number as invoiced.'
  if (!(draft.partName.trim() || line?.desc)) return 'Name the part.'
  if (!draft.warrantyStart || !draft.warrantyEnd) return 'Enter the warranty start and end dates.'
  if (draft.warrantyEnd < draft.warrantyStart) return 'The warranty cannot end before it starts.'
  if (draft.labourWarrantyEnd && draft.labourWarrantyEnd < draft.warrantyStart) {
    return 'The labour warranty cannot end before the warranty starts.'
  }
  if (draft.manufactureDate > draft.warrantyStart) return 'A part cannot be manufactured after its warranty starts.'
  return null
}

function PartLine({ row, photosRequired, mayRecord }: { row: PartWarrantyRow; photosRequired: boolean; mayRecord: boolean }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const photos = useCollection('workshopPhotos', { filter: { partWarrantyId: row._id ?? '' }, pageSize: MAX_PAGE_SIZE }, { enabled: Boolean(row._id) })
  const action = useOpsAction(COLLECTIONS)
  const [files, setFiles] = useState<{ new: File | null; old: File | null }>({ new: null, old: null })
  const pending = row.status === 'pending'
  const photoRows = photos.data ?? []
  const has = {
    new: photoRows.some((photo) => photo.purpose === 'part_new'),
    old: photoRows.some((photo) => photo.purpose === 'part_old'),
  }
  const blocked = photosRequired && (!has.new || !has.old)

  const upload = async (kind: 'new' | 'old') => {
    const file = files[kind]
    const done = await action.run(async () => {
      if (!opsApi || !file || !row._id) throw liveOnly()
      return opsApi.uploadPartPhoto(row._id, kind, file)
    }, 'Photo saved')
    if (done) setFiles((current) => ({ ...current, [kind]: null }))
  }

  const close = () =>
    action.run(async () => {
      if (!opsApi || !row._id) throw liveOnly()
      return opsApi.closePartWarranty(row._id)
    }, 'Part line closed')

  return (
    <li className="flex flex-col gap-2.5 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate text-[13px] font-semibold text-heading">{row.partName}</p>
          <p className="m-0 mt-px font-mono text-[11px] text-muted" dir="ltr">
            {row.partNumber}
          </p>
        </div>
        <StatusBadge value={pending ? 'pending' : 'completed'} label={t(pending ? 'Not fitted yet' : 'Fitted')} />
        <PartWarrantyCoverBadge start={row.warrantyStart} end={row.warrantyEnd} />
      </div>
      <PartWarrantyExpiry row={row} />

      {photos.isError ? (
        <ErrorState description={photos.error?.message} onRetry={() => void photos.refetch()} />
      ) : photoRows.length > 0 ? (
        <PhotoGrid
          photos={photoRows}
          footer={(photo) => (
            <span className="text-[11px] text-muted">
              {t(photo.purpose === 'part_new' ? 'New part, before fitting' : 'Old part removed')}
            </span>
          )}
        />
      ) : (
        <p className="m-0 text-[12px] text-muted">{t('No photos yet')}</p>
      )}

      {pending && mayRecord ? (
        <div className="flex flex-col gap-2">
          {(['new', 'old'] as const).map((kind) => (
            <div key={kind} className="flex flex-wrap items-end gap-2">
              <Labeled label={t(kind === 'new' ? 'New part, before fitting' : 'Old part removed')}>
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setFiles((current) => ({ ...current, [kind]: e.target.files?.[0] ?? null }))}
                  aria-label={t(kind === 'new' ? 'New part, before fitting' : 'Old part removed')}
                />
              </Labeled>
              <Button size="sm" variant="subtle" onClick={() => void upload(kind)} disabled={!opsApi || !files[kind] || action.busy}>
                <Icon name="Upload" size={13} />
                {t('Upload')}
              </Button>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {blocked ? (
              <span className="flex items-center gap-1 text-[12px] text-salis-orange-ink">
                <Icon name="Camera" size={13} />
                {t('Add both photos to close this part line.')}
              </span>
            ) : null}
            <Button size="sm" onClick={() => void close()} disabled={!opsApi || blocked || action.busy}>
              <Icon name="PackageCheck" size={13} />
              {t('Close part line')}
            </Button>
          </div>
        </div>
      ) : null}

      {can('procurement', 'v') && row._id ? <Claims warranty={row} /> : null}
    </li>
  )
}

const CLAIM_NEXT: Record<PartWarrantyClaimRow['status'], PartWarrantyClaimRow['status'][]> = {
  draft: ['submitted', 'cancelled'],
  submitted: ['accepted', 'rejected', 'cancelled'],
  accepted: ['settled'],
  rejected: [],
  settled: [],
  cancelled: [],
}

const CLAIM_STATUS_LABEL: Record<PartWarrantyClaimRow['status'], string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  accepted: 'Accepted',
  rejected: 'Rejected',
  settled: 'Settled',
  cancelled: 'Cancelled',
}

const CLAIM_MOVE_LABEL: Record<PartWarrantyClaimRow['status'], string> = {
  draft: 'Draft',
  submitted: 'Submit claim',
  accepted: 'Mark accepted',
  rejected: 'Mark rejected',
  settled: 'Mark settled',
  cancelled: 'Cancel claim',
}

function Claims({ warranty }: { warranty: PartWarrantyRow }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const claims = useCollection('partWarrantyClaims', { filter: { partWarrantyId: warranty._id ?? '' } })
  const action = useOpsAction(COLLECTIONS)
  const [raising, setRaising] = useState(false)
  const suppliers = useCollection(
    'suppliers',
    { sort: 'name:asc', pageSize: MAX_PAGE_SIZE },
    { enabled: raising || (claims.data ?? []).some((claim) => claim.claimAgainst === 'supplier') },
  )
  const [against, setAgainst] = useState<'supplier' | 'oem'>(warranty.supplierId ? 'supplier' : 'oem')
  const [supplierId, setSupplierId] = useState(warranty.supplierId ?? '')
  const [oemName, setOemName] = useState('')
  const [reason, setReason] = useState('')
  const [settlement, setSettlement] = useState<'replacement' | 'credit' | 'refund'>('replacement')
  const mayRaise = can('procurement', 'c') && warranty.status === 'fitted'
  const mayMove = can('procurement', 'e') || can('procurement', 'a')

  const raise = async () => {
    const done = await action.run(async () => {
      if (!opsApi || !warranty._id) throw liveOnly()
      return opsApi.raisePartWarrantyClaim(warranty._id, {
        claimAgainst: against,
        ...(against === 'oem' ? { oemName: oemName.trim() } : { supplierId }),
        reason: reason.trim(),
      })
    }, 'Claim raised')
    if (done) {
      setRaising(false)
      setReason('')
      setOemName('')
    }
  }

  const move = (claim: PartWarrantyClaimRow, to: PartWarrantyClaimMove['to']) =>
    action.run(async () => {
      if (!opsApi || !claim._id) throw liveOnly()
      return opsApi.movePartWarrantyClaim(claim._id, to === 'settled' ? { to, settlementKind: settlement } : { to })
    }, 'Claim updated')

  const rows = claims.data ?? []
  const supplierName = (id: string | null) => (suppliers.data ?? []).find((row) => row._id === id)?.name
  /* A supplier no longer traded with can still be the one who sold this part. */
  const choices = (suppliers.data ?? []).filter((row) => row.status === 'active' || row._id === warranty.supplierId)
  return (
    <div className="flex flex-col gap-2 border-0 border-t border-solid border-border pt-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-[12px] font-semibold text-heading">{t('Warranty claims')}</p>
        {mayRaise && !raising ? (
          <Button size="sm" variant="subtle" onClick={() => setRaising(true)} disabled={!opsApi}>
            <Icon name="Send" size={13} />
            {t('Raise a claim')}
          </Button>
        ) : null}
      </div>
      {claims.isError ? (
        <ErrorState description={claims.error?.message} onRetry={() => void claims.refetch()} />
      ) : rows.length === 0 && !raising ? (
        <p className="m-0 text-[12px] text-muted">{t('No claims raised')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((claim) => (
            <li key={claim._id} className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <span className="font-mono text-heading" dir="ltr">
                {claim.claimNumber}
              </span>
              <span className="text-muted">
                {claim.claimAgainst === 'oem' ? (claim.oemName ?? t('Manufacturer')) : (supplierName(claim.supplierId) ?? t('Supplier'))}
              </span>
              <Badge background="var(--tint-blue)" color="var(--salis-blue)">
                {t(CLAIM_STATUS_LABEL[claim.status])}
              </Badge>
              {claim.claimedHalalas > 0 ? <Money sar={claim.claimedHalalas / 100} className="text-[12px]" /> : null}
              <span className="flex-1" />
              {mayMove && claim.status === 'accepted' ? (
                <Select
                  value={settlement}
                  onChange={(e) => setSettlement(e.target.value as typeof settlement)}
                  aria-label={t('Settled by')}
                >
                  <option value="replacement">{t('Replacement part')}</option>
                  <option value="credit">{t('Supplier credit')}</option>
                  <option value="refund">{t('Refund')}</option>
                </Select>
              ) : null}
              {mayMove
                ? CLAIM_NEXT[claim.status].map((to) => (
                    <Button key={to} size="sm" variant="subtle" onClick={() => void move(claim, to)} disabled={action.busy}>
                      {t(CLAIM_MOVE_LABEL[to])}
                    </Button>
                  ))
                : null}
            </li>
          ))}
        </ul>
      )}
      {raising ? (
        <div className="flex flex-col gap-2 rounded-lg border border-border p-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Labeled label={t('Claim against')}>
              <Select value={against} onChange={(e) => setAgainst(e.target.value as 'supplier' | 'oem')} aria-label={t('Claim against')}>
                <option value="supplier">{t('Supplier')}</option>
                <option value="oem">{t('Manufacturer')}</option>
              </Select>
            </Labeled>
            {against === 'oem' ? (
              <Labeled label={t('Manufacturer')}>
                <Input value={oemName} onChange={(e) => setOemName(e.target.value)} aria-label={t('Manufacturer')} />
              </Labeled>
            ) : (
              <Labeled label={t('Supplier')}>
                <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} aria-label={t('Supplier')}>
                  <option value="">{t(suppliers.isLoading ? 'Loading suppliers...' : 'Choose a supplier')}</option>
                  {choices.map((row) => (
                    <option key={row._id} value={row._id}>
                      {row.name}
                    </option>
                  ))}
                </Select>
              </Labeled>
            )}
          </div>
          {against === 'supplier' && suppliers.isError ? (
            <ErrorState description={suppliers.error?.message} onRetry={() => void suppliers.refetch()} />
          ) : against === 'supplier' && suppliers.data && choices.length === 0 ? (
            <p className="m-0 text-[12px] text-muted">{t('No suppliers on file. Add one under Procurement first.')}</p>
          ) : null}
          <Labeled label={t('What failed')}>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} aria-label={t('What failed')} />
          </Labeled>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="subtle" onClick={() => setRaising(false)}>
              {t('Cancel')}
            </Button>
            <Button
              size="sm"
              onClick={() => void raise()}
              disabled={action.busy || !reason.trim() || (against === 'oem' ? !oemName.trim() : !supplierId)}
            >
              {t('Raise a claim')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
