// Design: project/workshop-flow/NewCustomer.dc.html
import { Suspense, lazy, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  VEHICLE_YEAR_MIN,
  asciiDigits,
  customerCreate,
  decodeVin,
  partnerUpdate,
  plateKey,
  vehicleCreate,
  vehicleYearMax,
  type CustomerType,
} from '@contract'
import { isSaudiPlate, normalizeSaudiPlate, PLATE_FORMAT_HINT, PLATE_FORMAT_REFUSAL } from '@contract/rules/plates'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { OtherPlateChoice } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { ErrorState, Loading, SuccessState } from '@/components/ui/States'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { MAX_PAGE_SIZE, RepositoryError, useCollection, useCreate, useUpdate, type RowOf } from '@/data/useCollection'
import { composeVehicleLabel, parseVehicleLabel } from '@/data/vehicle-catalog'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { checkVin, normalizeVin } from '@/lib/vin'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { usePartnerFieldAccess } from './partner-access'
import { NoWritesNotice, asPatch, repositoryMessage, rowId } from './writes'
import { zodIssueMessage } from '@/lib/errorMessage'
import {
  DecodedPanel,
  DuplicatePanel,
  LINK_PRIMARY,
  LINK_SECONDARY,
  OnFilePanel,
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
 *  number, the customers collection is searched for it on the server, which
 *  compares the numbers themselves, however either was spaced. A number is
 *  unique per garage (`customers_org_phone_idx`), so two people cannot share
 *  one: the vehicle joins the existing profile, or the person gives a number
 *  of their own. Staff who see one branch are not shown another branch's
 *  customer; the server still refuses the number, and the page says why.
 *
 *  THE CAR is looked up too, by plate and by VIN, before anything is saved, so
 *  a car already on file does not leave a customer behind without one.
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
 *  A company's VAT number is kept on the customer's partner record, where new
 *  invoices take it from. It is saved after the customer and does not hold up
 *  the vehicle: if it is refused, the page says so and where to add it.
 *
 *  «Check in now» opens the new job card form with the customer and the car
 *  already chosen, for a role that may open job cards.
 *
 *  Phone: the shell's app bar titled «New customer», `PhoneBoard`'s `h1` over
 *  the form, and the save in a `BottomActionBar`. */
type Customer = RowOf<'customers'>
type Vehicle = RowOf<'vehicles'>

/** What the success panel reports: whose profile, and the car added to it. */
interface Saved {
  owner: Owner
  linked: boolean
  vehicleId?: string
  label: string
  plate: string
  vin: string
  /** Why the company VAT number was not kept, when it was not. */
  vatError?: string
}

const BACK_TO = '/customers'

/* Opened only from the success panel, so it is fetched then. */
const JobCardForm = lazy(async () => ({ default: (await import('@/screens/workshop/JobCardForm')).JobCardForm }))

/** Saudi VAT numbers as the partner record checks them. */
const companyVat = partnerUpdate.pick({ vatNumber: true })

/** The typed make and model with the year, as the one line the boards show,
 *  and its parts when the typing names a maker the catalogue knows. A lone number
 *  after the maker that differs from the year given is the model («BMW 2002»). */
export function vehicleNaming(typed: string, year: string) {
  const read = parseVehicleLabel(typed)
  const numberIsModel = !!read.brand && !read.series && !read.model && !!read.year && !!year && Number(year) !== read.year
  const parts = numberIsModel ? { ...read, model: String(read.year), year: null } : read
  const chosen = year ? Number(year) : parts.year
  const makeModel = composeVehicleLabel({ ...parts, year: chosen }) || typed.trim()
  if (!parts.brand || parts.model.length > 60) return { makeModel, ...(chosen ? { vehicleYear: chosen } : {}) }
  return {
    makeModel,
    vehicleBrand: parts.brand,
    vehicleSeries: parts.series || null,
    vehicleModel: parts.model || null,
    ...(chosen ? { vehicleYear: chosen } : {}),
  }
}

export function NewCustomer() {
  const { t, language, rtl } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const createCustomer = useCreate('customers')
  const createVehicle = useCreate('vehicles')
  const updatePartner = useUpdate('partners')
  const setsVat = usePartnerFieldAccess().sets('registration')
  const phoneInput = useRef<HTMLInputElement>(null)

  const [type, setType] = useState<CustomerType>('individual')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [vat, setVat] = useState('')
  const [letters, setLetters] = useState('')
  const [digits, setDigits] = useState('')
  /** A foreign, diplomatic, temporary or custom plate, typed whole. */
  const [plateOther, setPlateOther] = useState(false)
  const [otherPlate, setOtherPlate] = useState('')
  const [vin, setVin] = useState('')
  const [makeModel, setMakeModel] = useState('')
  const [year, setYear] = useState('')
  /** The VIN the advisor last pressed Decode for. */
  const [decodedFor, setDecodedFor] = useState('')
  /** The existing customer the vehicle joins, once the duplicate is resolved. */
  const [linkTo, setLinkTo] = useState<Owner | null>(null)
  /** The number belongs to somebody else than the person at the counter. */
  const [otherPerson, setOtherPerson] = useState(false)
  /** The customer this page created, when the vehicle after it failed. */
  const [created, setCreated] = useState<Owner | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<Saved | null>(null)
  const [checkingIn, setCheckingIn] = useState(false)
  /** Why the VAT number was refused, kept while the vehicle is retried. */
  const [vatRefused, setVatRefused] = useState<string>()

  const canWrite = can('customers', 'c') && can('vehicles', 'c')

  const national = nationalMobile(phone)
  const phoneOk = /^5\d{8}$/.test(national)
  const lookup = useCollection(
    'customers',
    { q: storedMobile(national), pageSize: MAX_PAGE_SIZE },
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
  const vinWhole = vinCheck.status !== 'empty' && vinCheck.status !== 'format'
  const plateLookup = useCollection('vehicles', { q: plate, pageSize: MAX_PAGE_SIZE }, { enabled: canWrite && plateOk && !saved })
  const vinLookup = useCollection('vehicles', { q: normalVin, pageSize: MAX_PAGE_SIZE }, { enabled: canWrite && vinWhole && !saved })
  const samePlate = plateOk
    ? (plateLookup.data ?? []).find((row: Vehicle) => plateKey(row.plate) === plateKey(plate))
    : undefined
  const sameVin = vinWhole
    ? (vinLookup.data ?? []).find((row: Vehicle) => row.vin && normalizeVin(row.vin) === normalVin)
    : undefined
  /* A lookup that failed holds nothing up: the server refuses the car itself. */
  const checkingCar =
    (plateOk && plateLookup.isFetching && !plateLookup.data) || (vinWhole && vinLookup.isFetching && !vinLookup.data)
  const yearOk = !year || (/^\d{4}$/.test(year) && Number(year) >= VEHICLE_YEAR_MIN && Number(year) <= vehicleYearMax())
  const decoded = useMemo(
    () => (decodedFor && decodedFor === normalVin ? decodeVin(normalVin) : null),
    [decodedFor, normalVin],
  )

  const owner = linkTo ?? created
  const asksVat = type === 'fleet' && setsVat && !linkTo
  const vatBody = asksVat && vat.trim() ? companyVat.safeParse({ vatNumber: vat.trim() }) : null
  const vatBad = vatBody !== null && !vatBody.success
  /* A found duplicate is resolved before the name is asked for: adding the
   * vehicle to that profile needs no new name. */
  const why = (() => {
    if (!owner && !name.trim() && matches.length === 0) return 'Enter a name'
    if (!phoneOk) return 'Mobile incomplete'
    if (checking) return 'Checking the mobile number…'
    if (lookupFailed) return 'The mobile number could not be checked'
    if (matches.length > 0 && !linkTo) return otherPerson ? 'Enter this person’s own mobile number' : 'Resolve the duplicate'
    if (vatBad && !owner) return 'Check the VAT number'
    if (!plateOk) return plateRefused ? PLATE_FORMAT_REFUSAL : 'Complete the plate'
    if (samePlate || sameVin) return 'This vehicle is already registered'
    if (!makeModel.trim()) return 'Enter the make and model'
    if (!yearOk) return 'Check the model year'
    if (vinCheck.status === 'format') {
      return /[IOQ]/.test(normalVin) ? 'A VIN never contains the letters I, O or Q.' : 'A VIN has exactly 17 characters.'
    }
    if (vinCheck.status === 'mismatch') return 'Check the VIN'
    return checkingCar ? 'Checking the vehicle…' : ''
  })()
  const blocked = Boolean(why) || pending

  const onPhone = (value: string) => {
    setPhone(value)
    setLinkTo(null)
    setOtherPerson(false)
  }

  const onDecode = () => {
    if (vinCheck.status === 'empty' || vinCheck.status === 'format') return
    setDecodedFor(normalVin)
    const read = decodeVin(normalVin)
    if (read.make && !makeModel.trim()) setMakeModel(read.make)
    if (read.modelYear !== null && !year) setYear(String(read.modelYear))
  }

  /** Undefined once kept; otherwise why it was not. */
  const saveVat = async (partnerId: string | null | undefined, patch: { vatNumber?: string | null }) => {
    if (!partnerId) return t('The customer’s accounting record could not be found.')
    try {
      await updatePartner.mutateAsync({ id: partnerId, patch: asPatch<RowOf<'partners'>>(patch) })
      return undefined
    } catch (cause) {
      return repositoryMessage(cause, t, rtl) ?? String(cause)
    }
  }

  const save = async () => {
    if (blocked) return
    setPending(true)
    setError(null)
    let vatError = vatRefused
    try {
      let target = owner
      if (!target) {
        const body = customerCreate.safeParse({ name: name.trim(), phone: storedMobile(national), type })
        if (!body.success) throw new Error(zodIssueMessage(body.error.issues[0], language) ?? t('The customer could not be saved.'))
        const row = await createCustomer.mutateAsync({ input: asPatch<Customer>(body.data) }).catch((cause: unknown) => {
          /* The page saw nobody with this number and the server did: they are
           * on file where this member of staff cannot look. */
          if (cause instanceof RepositoryError && cause.code === 'conflict' && cause.field === 'phone') {
            throw new Error(t('A customer you cannot see already has this mobile number, perhaps at another branch. Ask a manager to find their profile.'))
          }
          throw cause
        })
        target = { id: rowId(row), name: row.name ?? body.data.name }
        setCreated(target)
        if (vatBody?.success) {
          vatError = await saveVat(row.partnerId, vatBody.data)
          setVatRefused(vatError)
        }
      }
      const naming = vehicleNaming(makeModel, year)
      const vehicle = vehicleCreate.safeParse({
        plate,
        ...(plateOther ? { plateOther } : {}),
        ...naming,
        ownerName: target.name,
        ...(target.id ? { customerId: target.id } : {}),
        ...(normalVin ? { vin: normalVin } : {}),
      })
      if (!vehicle.success) throw new Error(zodIssueMessage(vehicle.error.issues[0], language) ?? t('The vehicle could not be saved.'))
      const car = await createVehicle.mutateAsync({ input: asPatch<Vehicle>(vehicle.data) })
      setSaved({
        owner: target,
        linked: Boolean(linkTo),
        vehicleId: rowId(car),
        label: naming.makeModel,
        plate,
        vin: normalVin,
        vatError,
      })
    } catch (cause) {
      /* A refusal (`RepositoryError`) or a contract issue: either way the
       * message is the user's, shown beside the save. */
      setError(repositoryMessage(cause, t, rtl) ?? (cause instanceof Error ? cause.message : String(cause)))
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
                  ref={phoneInput}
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
            {asksVat ? (
              <label className="flex flex-col gap-1.5 text-sm font-semibold text-heading">
                <span>
                  {t('Company VAT number')}{' '}
                  <span className="text-xs font-normal text-muted">{t('Optional. Printed on their invoices.')}</span>
                </span>
                <input
                  value={vat}
                  onChange={(e) => setVat(e.target.value)}
                  dir="ltr"
                  inputMode="numeric"
                  placeholder="3XXXXXXXXXXXXX3"
                  disabled={pending}
                  aria-invalid={vatBad || undefined}
                  aria-describedby="new-customer-vat-format"
                  className={cn(INPUT, 'text-start font-mono', vatBad && INVALID)}
                />
                <span id="new-customer-vat-format" className={cn('text-xs font-normal', vatBad ? 'text-orange-ink' : 'text-muted')}>
                  {t('15 digits, starting and ending with 3.')}
                </span>
              </label>
            ) : null}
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
              {t('No customer you can see has this number. A new profile will be created.')}
            </span>
          ) : null}
          {matches.length > 0 ? (
            <DuplicatePanel
              matches={matches}
              chosen={linkTo}
              other={otherPerson}
              onChoose={(who) => {
                setLinkTo(who)
                setOtherPerson(false)
              }}
              onOther={() => {
                setOtherPerson(true)
                phoneInput.current?.focus()
                phoneInput.current?.select()
              }}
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
      {samePlate ? <OnFilePanel vehicle={onFile(samePlate)} what="plate" /> : null}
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
      {sameVin && rowId(sameVin) !== rowId(samePlate) ? <OnFilePanel vehicle={onFile(sameVin)} what="vin" /> : null}
      {decoded ? <DecodedPanel decoded={decoded} /> : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_160px]">
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-heading">
          <span>
            {t('Make & Model')}{' '}
            <span className="text-xs font-normal text-muted">{t('The VIN names the maker; type the model.')}</span>
          </span>
          <input
            value={makeModel}
            onChange={(e) => setMakeModel(e.target.value)}
            maxLength={110}
            disabled={pending}
            className={cn(INPUT, 'text-[15px]')}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-heading">
          <span>
            {t('Model year')} <span className="text-xs font-normal text-muted">{t('Optional')}</span>
          </span>
          <input
            value={year}
            onChange={(e) => setYear(asciiDigits(e.target.value).trim())}
            dir="ltr"
            inputMode="numeric"
            maxLength={4}
            disabled={pending}
            aria-invalid={(year.length === 4 && !yearOk) || undefined}
            className={cn(INPUT, 'min-w-0 text-start font-mono', year.length === 4 && !yearOk && INVALID)}
          />
        </label>
      </div>
    </Section>
  )

  const errorLine = error ? (
    <p role="alert" className="m-0 flex items-start gap-2 rounded-lg border border-orange-tint-border bg-orange-tint p-3 text-sm text-orange-ink">
      <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
      <span>{error}</span>
    </p>
  ) : null

  const mayCheckIn = can('jobcards', 'c')
  const done = saved ? (
    <SuccessState>
      <Card className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-salis-blue text-white">
          <Icon name="Check" size={32} />
        </span>
        <h2 className="m-0 text-xl font-bold text-heading">
          {saved.linked ? `${t('Vehicle added to the profile of')} ${saved.owner.name}` : t('Customer created')}
        </h2>
        <span className="text-sm font-semibold text-heading" dir="auto">
          {saved.label}
        </span>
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
        {saved.vatError ? (
          <p role="alert" className="m-0 flex max-w-[52ch] items-start gap-2 text-start text-sm text-orange-ink">
            <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
            <span>
              {t('The VAT number was not saved. Add it under Accounting on the customer’s profile.')} {saved.vatError}
            </span>
          </p>
        ) : null}
        <span className="mt-2 flex flex-wrap justify-center gap-2">
          <Link to={profileHref(saved.owner)} className={mayCheckIn ? LINK_SECONDARY : LINK_PRIMARY}>
            {t('Open profile')}
          </Link>
          {mayCheckIn ? (
            <Button onClick={() => setCheckingIn(true)}>{t('Check in now')}</Button>
          ) : (
            <Link to={BACK_TO} className={LINK_SECONDARY}>
              {t('All customers')}
            </Link>
          )}
        </span>
      </Card>
      {checkingIn ? (
        <Suspense fallback={<Loading inline />}>
          <JobCardForm
            open
            onClose={() => setCheckingIn(false)}
            prefill={{
              customerName: saved.owner.name,
              customerId: saved.owner.id,
              vehicleId: saved.vehicleId,
              vehicleLabel: saved.label,
            }}
          />
        </Suspense>
      ) : null}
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
          <span className="text-[15px] text-muted">{`${t('New customer & vehicle')} · ${t('takes less than a minute')}`}</span>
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

const onFile = (row: Vehicle) => ({ id: rowId(row), plate: row.plate, make: row.make, owner: row.owner })

/** The board's 48px field: line border on the raised surface, blue focus. */
const INPUT =
  'h-12 rounded-lg border border-border bg-card px-3 font-normal text-heading focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright disabled:cursor-not-allowed disabled:opacity-60'
/** The board's invalid field: a 2px Action Orange border. */
const INVALID = 'border-2 border-salis-orange'
