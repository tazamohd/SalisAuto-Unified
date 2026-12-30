// Design: project/workshop-flow/NewCustomer.dc.html
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { customerCreate, decodeVin, vehicleCreate, type CustomerType } from '@contract'
import { isSaudiPlate, normalizeSaudiPlate, PLATE_FORMAT_HINT, PLATE_FORMAT_REFUSAL } from '@contract/rules/plates'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { OtherPlateChoice } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { ErrorState, Loading, SuccessState } from '@/components/ui/States'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { MAX_PAGE_SIZE, useCollection, useCreate, type RowOf } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { checkVin, normalizeVin } from '@/lib/vin'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { NoWritesNotice, asPatch, derived, rowId } from './writes'
import { zodIssueMessage } from '@/lib/errorMessage'
import {
  DecodedPanel,
  DuplicatePanel,
  LINK_PRIMARY,
  LINK_SECONDARY,
  Section,
  TypePicker,
  nationalMobile,
  storedMobile,
  type Owner,
} from './new-customer-parts'

/** New customer & vehicle (`NewCustomer`, `/customers/new`) — the
 *  workshop-flow board `NewCustomer{,.Mobile}.dc.html`.
 *
 *  Carved out of the «Add New Customer» modal (`CustomerForm.tsx`) and the
 *  vehicle modal (`VehicleForm.tsx`) that `Customers` opens (PLAN.md §2,
 *  class B′). Both modals stay where they are; this page writes through the
 *  same two collections and the same contract schemas, `customerCreate` and
 *  `vehicleCreate`, so what one accepts the other accepts.
 *
 *  THE DUPLICATE CHECK is a real lookup: once the mobile is a complete Saudi
 *  number, the customers collection is searched on the server (`?q=`, which
 *  searches name, phone and email) by the number's last four digits, at the
 *  page-size ceiling, and the answers are narrowed to the ones whose stored
 *  phone is the same national number once spacing and the country code are
 *  stripped. A phone stored with its last four digits split by a space would
 *  not be found — recorded in WAVE-0. A number is unique per garage
 *  (`customers_org_phone_idx`), so the board's «different person sharing the
 *  number» choice cannot be saved and is not offered: the only resolution is
 *  to add the vehicle to the existing profile, or to correct the number.
 *
 *  THE VIN DECODE is the contract's offline `decodeVin` — the same function
 *  `VinDecoder` and the check-in stage run, with no network call (REGISTER.md
 *  checked: no decoder service exists or is pretended). It reads the
 *  manufacturer, country and model year from the VIN's published sections;
 *  the model and engine the board draws live in each maker's private coding,
 *  so they are not shown and the make and model stay the advisor's to type.
 *
 *  Saving creates the customer, then the vehicle owned by it. If the vehicle
 *  is refused after the customer was created, the customer is kept and a
 *  retry creates only the vehicle — never a second customer.
 *
 *  Left out because nothing can serve them, recorded in WAVE-0: the company
 *  VAT number (no customer column holds one), «Check in now» (the check-in
 *  stage opens an existing job card and accepts no customer or vehicle), and
 *  the visit count on the duplicate card (not on the customer row).
 *
 *  Phone: the shell's app bar titled «New customer», `PhoneBoard`'s `h1` over
 *  the form, and the save in a `BottomActionBar`. */
type Customer = RowOf<'customers'>
type Vehicle = RowOf<'vehicles'>

/** What the success panel reports: whose profile, and the car added to it. */
interface Saved {
  owner: Owner
  linked: boolean
  plate: string
  vin: string
}

const BACK_TO = '/customers'

export function NewCustomer() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const createCustomer = useCreate('customers')
  const createVehicle = useCreate('vehicles')

  const [type, setType] = useState<CustomerType>('individual')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [letters, setLetters] = useState('')
  const [digits, setDigits] = useState('')
  /** A foreign, diplomatic, temporary or custom plate, typed whole. */
  const [plateOther, setPlateOther] = useState(false)
  const [otherPlate, setOtherPlate] = useState('')
  const [vin, setVin] = useState('')
  const [makeModel, setMakeModel] = useState('')
  /** The VIN the advisor last pressed Decode for. */
  const [decodedFor, setDecodedFor] = useState('')
  /** The existing customer the vehicle joins, once the duplicate is resolved. */
  const [linkTo, setLinkTo] = useState<Owner | null>(null)
  /** The customer this page created, when the vehicle after it failed. */
  const [created, setCreated] = useState<Owner | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<Saved | null>(null)

  const canWrite = can('customers', 'c') && can('vehicles', 'c')

  const national = nationalMobile(phone)
  const phoneOk = /^5\d{8}$/.test(national)
  const lookup = useCollection(
    'customers',
    { q: national.slice(-4), pageSize: MAX_PAGE_SIZE },
    { enabled: canWrite && phoneOk && !created },
  )
  /* Once this page has created the customer, the list holds that row too, so
   * the check would find the customer it just made. */
  const matches: Owner[] =
    phoneOk && !created
      ? (lookup.data ?? [])
          .filter((row: Customer) => nationalMobile(row.phone ?? '') === national)
          .map((row: Customer) => ({
            id: rowId(row),
            name: row.name,
            phone: row.phone,
            vehicles: derived(row.vehicles),
          }))
      : []
  const checking = phoneOk && !created && lookup.isFetching && !lookup.data
  const lookupFailed = phoneOk && !created && lookup.isError
  /** The lookup answered and nobody has this number: a new profile. */
  const empty = phoneOk && !created && !checking && !lookupFailed && matches.length === 0

  const saudiPlate = `${letters.trim()} ${digits.trim()}`
  const plate = plateOther ? otherPlate.trim() : (normalizeSaudiPlate(saudiPlate) ?? saudiPlate)
  const plateOk = plateOther ? plate.length >= 3 && plate.length <= 16 : isSaudiPlate(saudiPlate)
  /* Said once both halves are there; until then the plate is only incomplete. */
  const plateRefused = !plateOther && !plateOk && letters.replace(/\s/g, '').length >= 3 && Boolean(digits.trim())
  const vinCheck = checkVin(vin)
  const normalVin = normalizeVin(vin)
  const decoded = useMemo(
    () => (decodedFor && decodedFor === normalVin ? decodeVin(normalVin) : null),
    [decodedFor, normalVin],
  )

  const owner = linkTo ?? created
  /* A found duplicate is resolved before the name is asked for: adding the
   * vehicle to that profile needs no new name. */
  const why = !owner && !name.trim() && matches.length === 0
    ? 'Enter a name'
    : !phoneOk
      ? 'Mobile incomplete'
      : checking
        ? 'Checking the mobile number…'
        : lookupFailed
          ? 'The mobile number could not be checked'
          : matches.length > 0 && !linkTo
            ? 'Resolve the duplicate'
            : !plateOk
              ? plateRefused
                ? PLATE_FORMAT_REFUSAL
                : 'Complete the plate'
              : !makeModel.trim()
                ? 'Enter the make and model'
                : vinCheck.status === 'format'
                  ? /[IOQ]/.test(normalVin)
                    ? 'A VIN never contains the letters I, O or Q.'
                    : 'A VIN has exactly 17 characters.'
                  : vinCheck.status === 'mismatch'
                    ? 'Check the VIN'
                    : ''
  const blocked = Boolean(why) || pending

  const onPhone = (value: string) => {
    setPhone(value)
    setLinkTo(null)
  }

  const onDecode = () => {
    if (vinCheck.status === 'empty' || vinCheck.status === 'format') return
    setDecodedFor(normalVin)
    const make = decodeVin(normalVin).make
    if (make && !makeModel.trim()) setMakeModel(make)
  }

  const save = async () => {
    if (blocked) return
    setPending(true)
    setError(null)
    try {
      let target = owner
      if (!target) {
        const body = customerCreate.safeParse({ name: name.trim(), phone: storedMobile(national), type })
        if (!body.success) throw new Error(zodIssueMessage(body.error.issues[0], language) ?? t('The customer could not be saved.'))
        const row = await createCustomer.mutateAsync({ input: asPatch<Customer>(body.data) })
        target = { id: rowId(row), name: row.name ?? body.data.name }
        setCreated(target)
      }
      const vehicle = vehicleCreate.safeParse({
        plate,
        ...(plateOther ? { plateOther } : {}),
        makeModel: makeModel.trim(),
        ownerName: target.name,
        ...(target.id ? { customerId: target.id } : {}),
        ...(normalVin ? { vin: normalVin } : {}),
      })
      if (!vehicle.success) throw new Error(zodIssueMessage(vehicle.error.issues[0], language) ?? t('The vehicle could not be saved.'))
      await createVehicle.mutateAsync({ input: asPatch<Vehicle>(vehicle.data) })
      setSaved({ owner: target, linked: Boolean(linkTo), plate, vin: normalVin })
    } catch (cause) {
      /* A refusal (`RepositoryError`) or a contract issue: either way the
       * message is the user's, shown beside the save. */
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setPending(false)
    }
  }

  const profileHref = (who: Owner) => `/customer-detail?id=${encodeURIComponent(who.id ?? who.name)}`

  const whyLine = why ? (
    <span className="text-[13px] text-orange-ink">{t(why)}</span>
  ) : null

  const saveButton = (
    <Button
      size="lg"
      onClick={() => void save()}
      disabled={blocked}
      loading={pending}
      className={isMobile ? 'min-h-[52px] w-full' : undefined}
    >
      {pending ? t('Saving...') : linkTo ? t('Add to profile') : t('Save customer and vehicle')}
    </Button>
  )

  const customerSection = (
    <Section n={1} title="Customer">
      {created ? (
        <p className="m-0 flex items-start gap-2 text-sm text-blue-ink">
          <Icon name="Check" size={16} className="mt-0.5 flex-shrink-0" />
          <span>
            {t('Customer saved. Only the vehicle is left to save.')} <strong>{created.name}</strong>
          </span>
        </p>
      ) : (
        <>
          <TypePicker value={type} onChange={setType} disabled={pending || Boolean(linkTo)} />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-heading">
              {t('Full name')}
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                disabled={pending || Boolean(linkTo)}
                className={cn(INPUT, 'text-[15px]')}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-heading">
              <span>
                {t('Mobile')}{' '}
                <span className="text-xs font-normal text-muted">{t('We check for duplicates automatically')}</span>
              </span>
              <span dir="ltr" className="flex gap-2">
                <span className="flex h-12 items-center rounded-lg border border-border bg-chip px-3 font-mono font-semibold text-heading">
                  +966
                </span>
                <input
                  value={phone}
                  onChange={(e) => onPhone(e.target.value)}
                  inputMode="numeric"
                  autoComplete="tel-national"
                  disabled={pending}
                  aria-invalid={national.length > 0 && !national.startsWith('5') ? true : undefined}
                  className={cn(
                    INPUT,
                    'min-w-0 flex-1 text-start font-mono',
                    national.length > 0 && !national.startsWith('5') && INVALID,
                  )}
                />
              </span>
            </label>
          </div>
          {checking ? <Loading inline label="Checking the mobile number…" /> : null}
          {lookupFailed ? (
            <ErrorState
              title={t('The mobile number could not be checked')}
              description={lookup.error?.message}
              onRetry={() => void lookup.refetch()}
            />
          ) : null}
          {empty ? (
            <span className="flex items-center gap-2 text-[13px] text-muted">
              <Icon name="UserPlus" size={15} className="flex-shrink-0" />
              {t('No customer has this number. A new profile will be created.')}
            </span>
          ) : null}
          {matches.length > 0 ? (
            <DuplicatePanel
              matches={matches}
              chosen={linkTo}
              onChoose={setLinkTo}
              hrefOf={profileHref}
              disabled={pending}
            />
          ) : null}
        </>
      )}
    </Section>
  )

  const vinMessage =
    vinCheck.status === 'format' && /[IOQ]/.test(normalVin)
      ? t('A VIN never contains the letters I, O or Q.')
      : vinCheck.status === 'mismatch'
        ? t("The VIN's check digit does not match. One character is misread or mistyped.")
        : vinCheck.status === 'unverified'
          ? t('This VIN carries no check digit; compare it with the vehicle.')
          : `${normalVin.length} / 17`
  const vinBad = (vinCheck.status === 'format' && normalVin.length >= 17) || /[IOQ]/.test(normalVin) || vinCheck.status === 'mismatch'

  const vehicleSection = (
    <Section n={2} title="Vehicle">
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-heading">
          {t('Plate')}{' '}
          {plateOther ? null : <span className="text-xs font-normal text-muted">{t('Letters, then digits')}</span>}
        </span>
        {plateOther ? (
          <input
            value={otherPlate}
            onChange={(e) => setOtherPlate(e.target.value)}
            aria-label={t('Plate')}
            aria-describedby="new-customer-plate-format"
            maxLength={16}
            disabled={pending}
            className={cn(INPUT, 'max-w-[360px] text-center font-mono text-lg font-semibold')}
          />
        ) : (
          <span className="flex max-w-[360px] gap-2">
            <input
              value={letters}
              onChange={(e) => setLetters(e.target.value)}
              aria-label={t('Plate letters')}
              aria-describedby="new-customer-plate-format"
              disabled={pending}
              className={cn(INPUT, 'min-w-0 flex-1 text-center text-lg font-semibold tracking-[0.2em]')}
            />
            <input
              value={digits}
              onChange={(e) => setDigits(e.target.value)}
              aria-label={t('Plate digits')}
              aria-describedby="new-customer-plate-format"
              inputMode="numeric"
              dir="ltr"
              disabled={pending}
              className={cn(INPUT, 'min-w-0 flex-1 text-center font-mono text-lg font-semibold')}
            />
          </span>
        )}
        <span id="new-customer-plate-format" className="text-xs text-muted">
          {t(plateOther ? 'As written on the plate, 3 to 16 characters.' : PLATE_FORMAT_HINT)}
        </span>
        <OtherPlateChoice id="new-customer-plate-other" checked={plateOther} onChange={setPlateOther} disabled={pending} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="new-customer-vin" className="text-sm font-semibold text-heading">
          {t('VIN')}{' '}
          <span className="text-xs font-normal text-muted">{t('Optional. 17 characters, from the windscreen.')}</span>
        </label>
        <span className="flex gap-2">
          <input
            id="new-customer-vin"
            value={vin}
            onChange={(e) => {
              setVin(e.target.value)
              setDecodedFor('')
            }}
            dir="ltr"
            autoCapitalize="characters"
            disabled={pending}
            aria-invalid={vinBad || undefined}
            className={cn(INPUT, 'min-w-0 flex-1 text-start font-mono tracking-[0.04em]', vinBad && INVALID)}
          />
          <Button
            variant="secondary"
            size="lg"
            onClick={onDecode}
            disabled={pending || vinCheck.status === 'empty' || vinCheck.status === 'format'}
          >
            <Icon name="ScanLine" size={16} />
            {t('Decode')}
          </Button>
        </span>
        <span className={cn('text-xs', vinBad ? 'text-orange-ink' : 'text-muted')}>{vinMessage}</span>
      </div>
      {decoded ? <DecodedPanel decoded={decoded} /> : null}
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-heading">
        <span>
          {t('Make & Model')}{' '}
          <span className="text-xs font-normal text-muted">{t('The VIN names the maker; type the model.')}</span>
        </span>
        <input
          value={makeModel}
          onChange={(e) => setMakeModel(e.target.value)}
          disabled={pending}
          className={cn(INPUT, 'text-[15px]')}
        />
      </label>
    </Section>
  )

  const errorLine = error ? (
    <p role="alert" className="m-0 flex items-start gap-2 rounded-lg border border-orange-tint-border bg-orange-tint p-3 text-sm text-orange-ink">
      <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
      <span>{error}</span>
    </p>
  ) : null

  const done = saved ? (
    <SuccessState>
      <Card className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-salis-blue text-white">
          <Icon name="Check" size={32} />
        </span>
        <h2 className="m-0 text-xl font-bold text-heading">
          {saved.linked ? `${t('Vehicle added to the profile of')} ${saved.owner.name}` : t('Customer created')}
        </h2>
        <span className="text-sm text-muted">
          {t('Plate')}{' '}
          <span dir="ltr" className="font-mono">
            {saved.plate}
          </span>
          {saved.vin ? (
            <>
              {' · '}
              {t('VIN')}{' '}
              <span dir="ltr" className="font-mono">
                {saved.vin}
              </span>
            </>
          ) : null}
        </span>
        <span className="mt-2 flex flex-wrap justify-center gap-2">
          <Link to={profileHref(saved.owner)} className={LINK_PRIMARY}>
            {t('Open profile')}
          </Link>
          <Link to={BACK_TO} className={LINK_SECONDARY}>
            {t('All customers')}
          </Link>
        </span>
      </Card>
    </SuccessState>
  ) : null

  const locked = !canWrite ? (
    <Card className="flex items-center gap-2 p-5 text-sm text-muted">
      <Icon name="Lock" size={16} className="flex-shrink-0" />
      {t('Your role cannot register customers and vehicles.')}
    </Card>
  ) : null

  const body = locked ?? done ?? (
    <>
      <NoWritesNotice />
      {customerSection}
      {vehicleSection}
      {errorLine}
    </>
  )

  if (isMobile) {
    return (
      <>
        <PhoneBoard
          title="New customer"
          subtitle="New customer & vehicle"
          actionBar={
            locked || done ? undefined : (
              <div className="flex flex-col gap-1.5">
                {whyLine}
                {saveButton}
              </div>
            )
          }
        >
          {body}
        </PhoneBoard>
      </>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <nav aria-label={t('Breadcrumb')} className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <Link to={BACK_TO} className="text-muted no-underline hover:text-salis-blue">
          {t('Customers')}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="font-semibold text-heading">
          {t('New customer')}
        </span>
      </nav>
      <div className="flex max-w-[880px] flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{t('New customer')}</h1>
          <span className="text-[15px] text-muted">{t('New customer & vehicle')}</span>
        </div>
        <Stack>{body}</Stack>
        {locked || done ? null : (
          <div className="flex flex-wrap items-center justify-end gap-3">
            {whyLine}
            <Link to={BACK_TO} className={LINK_SECONDARY}>
              {t('Cancel')}
            </Link>
            {saveButton}
          </div>
        )}
      </div>
    </div>
  )
}

function Stack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>
}

/** The board's 48px field: line border on the raised surface, blue focus. */
const INPUT =
  'h-12 rounded-lg border border-border bg-card px-3 font-normal text-heading focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright disabled:cursor-not-allowed disabled:opacity-60'
/** The board's invalid field: a 2px Action Orange border. */
const INVALID = 'border-2 border-salis-orange'
