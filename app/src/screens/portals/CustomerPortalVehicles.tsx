import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { useState } from 'react'
import { PlateTag } from '@/components/ui/PlateTag'
import { Link } from 'react-router'
import { useIsMobile } from '@/lib/useMediaQuery'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import {
  MobileCard,
  MobileCardHeader,
  MobileCardRow,
  MobileList,
  MobilePageHeader,
} from '@/components/shell/MobileShell'
import { z } from 'zod'
import { BrandMark } from '@/components/ui/BrandMark'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import {
  Field,
  Form,
  FormErrorSummary,
  PlateField,
  ServerValidationError,
  useUnsavedChangesGuard,
  useZodForm,
} from '@/components/ui/Form'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { isLive, RepositoryError } from '@/data/repository'
import { useCollection, useCreate, type RowOf } from '@/data/useCollection'
import { vehicleBrandByName } from '@/data/vehicle-catalog'
import { checkPlate } from '@/lib/plate'
import { normalizeVin, vinAcceptable } from '@/lib/vin'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { VehicleFields, vehicleFormFields, vehiclePayload } from '@/screens/workshop/VehicleFields'
import { VinAutofill } from '@/screens/workshop/VinAutofill'
import { VehicleStatusBadge } from '@/screens/registry/badges'
import type { VehicleRow } from './portal-data'

/** My Vehicles — the customer adds the car they will book for.
 *
 *  Reads `vehicles` under the self scope (the server returns the customer's
 *  own rows and nothing else) and creates through the ordinary collection
 *  route. The link to the customer is the server's: `selfColumns` writes
 *  `customerId` from the principal and `r_self` refuses anything else, so a
 *  customer cannot file a car under someone else however the body is shaped.
 *  The same brand / series / model / year fields and the same VIN autofill
 *  the counter uses, so the garage and the customer describe a car the same
 *  way. No edit or delete here: the garage corrects a plate or a VIN, since
 *  its job cards and invoices hang off them.
 *
 *  Phone: the compact title block, the garage as a stack of cards, and
 *  «Add Vehicle» in the action bar at the foot — the same cars, the same
 *  states and the same actions as the wide page. */
const vehicleFields = z.object({
  plate: z.string().trim().min(3, 'Enter the plate.').max(16),
  plateOther: z.boolean(),
  vin: z
    .string()
    .optional()
    .refine((value) => !value || normalizeVin(value).length === 0 || normalizeVin(value).length === 17, {
      message: 'A VIN is 17 characters.',
    })
    .refine((value) => !value || vinAcceptable(value), {
      message: "The VIN's check digit does not match. One character is misread or mistyped.",
    }),
  ...vehicleFormFields,
  mileageKm: z
    .string()
    .trim()
    .regex(/^\d{0,7}$/, 'Enter the odometer reading in whole kilometres.')
    .transform((value) => (value ? Number(value) : 0)),
})

const vehicleForm = checkPlate(vehicleFields, 'plate')

type VehicleFormValues = z.input<typeof vehicleForm>

type VehicleRecord = VehicleRow & {
  vehicleBrand?: string | null
  vehicleYear?: number | null
  vin?: string | null
}

export function CustomerPortalVehicles() {
  return (
    <CustomerOwnPortal>
      <CustomerPortalVehiclesRecords />
    </CustomerOwnPortal>
  )
}

function CustomerPortalVehiclesRecords() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const vehicles = useCollection('vehicles')
  const [adding, setAdding] = useState(false)
  const rows = (vehicles.data ?? []) as readonly VehicleRecord[]
  const mayAdd = isLive && can('vehicles', 'c')

  /* The phone composition: the same garage, the same states and the same
   * actions, laid out for a thumb rather than a column — the page header
   * becomes the compact title block, the list becomes a stack of cards, and
   * «Add Vehicle» moves out of the header into the action bar at the foot.
   * The read-only notice, the loading card, the empty card and the error
   * state are the desktop ones, unchanged. */
  if (isMobile) {
    return (
      <>
        <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
          <Link
            to="/customer-portal"
            aria-label={t('Back to Home')}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-heading no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
          >
            <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={20} />
          </Link>

          <MobilePageHeader icon="Car" title="My Vehicles" />

          {!isLive ? (
            <ReadOnlyNotice
              message={t('This build has no API configured, so a vehicle cannot be saved. Set VITE_API_URL to add one.')}
            />
          ) : null}

          {vehicles.isLoading ? (
            <Card className="p-6">
              <Loading label="Loading vehicles..." />
            </Card>
          ) : vehicles.isError ? (
            <ErrorState description={vehicles.error?.message} onRetry={() => void vehicles.refetch()} />
          ) : rows.length === 0 ? (
            <Card className="p-5">
              <EmptyState
                icon="Car"
                title={t('No vehicles on file')}
                description={t('Add your car once, and every booking starts from it.')}
              />
            </Card>
          ) : (
            <MobileList>
              {rows.map((vehicle, index) => (
                <MobileCard key={vehicle._id ?? `${vehicle.plate}-${index}`}>
                  <MobileCardHeader
                    title={vehicle.make}
                    trailing={<VehicleStatusBadge value={vehicle.status} />}
                  />
                  <MobileCardRow label="Plate">
                    <PlateTag plate={vehicle.plate} />
                  </MobileCardRow>
                  {vehicle.mileage ? (
                    <MobileCardRow label="Odometer">
                      <span dir="ltr">{vehicle.mileage}</span>
                    </MobileCardRow>
                  ) : null}
                </MobileCard>
              ))}
            </MobileList>
          )}

          {rows.length > 0 ? (
            <Link to="/customer-portal/booking" className="font-action text-[13px] font-medium">
              {t('Book Appointment')}
            </Link>
          ) : null}
        </div>

        {mayAdd ? (
          <BottomActionBar>
            <Button size="lg" className="flex-1" onClick={() => setAdding(true)}>
              <Icon name="Plus" size={16} />
              {t('Add Vehicle')}
            </Button>
          </BottomActionBar>
        ) : null}

        {adding ? <AddVehicleModal open onClose={() => setAdding(false)} /> : null}
      </>
    )
  }

  return (
    <div className="flex max-w-[720px] animate-fade-up motion-reduce:animate-none flex-col gap-4">
      <div className="flex items-center gap-2.5">
        <Link to="/customer-portal" aria-label={t('Back to Home')} className="flex text-muted no-underline hover:no-underline">
          <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={20} />
        </Link>
        <h1 className="flex-1 font-display text-[17px] font-extrabold text-heading">{t('My Vehicles')}</h1>
        {mayAdd ? (
          <Button size="sm" onClick={() => setAdding(true)}>
            <Icon name="Plus" size={14} />
            {t('Add Vehicle')}
          </Button>
        ) : null}
      </div>

      {!isLive ? (
        <ReadOnlyNotice
          message={t('This build has no API configured, so a vehicle cannot be saved. Set VITE_API_URL to add one.')}
        />
      ) : null}

      {vehicles.isLoading ? (
        <Card className="p-6">
          <Loading label="Loading vehicles..." />
        </Card>
      ) : vehicles.isError ? (
        <ErrorState description={vehicles.error?.message} onRetry={() => void vehicles.refetch()} />
      ) : rows.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon="Car"
            title={t('No vehicles on file')}
            description={t('Add your car once, and every booking starts from it.')}
            action={
              mayAdd ? (
                <Button size="sm" onClick={() => setAdding(true)}>
                  <Icon name="Plus" size={14} />
                  {t('Add Vehicle')}
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {rows.map((vehicle, index) => {
            const brand = vehicleBrandByName(vehicle.vehicleBrand) ?? vehicleBrandByName(vehicle.make.split(' ')[0])
            return (
              <li key={vehicle._id ?? `${vehicle.plate}-${index}`}>
                <Card className="flex items-center gap-3 p-3.5">
                  <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-tint-blue text-salis-blue">
                    {brand ? <BrandMark brand={brand} size={24} /> : <Icon name="Car" size={20} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-heading">{vehicle.make}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                      <PlateTag plate={vehicle.plate} />
                      {vehicle.mileage ? <span dir="ltr">{vehicle.mileage}</span> : null}
                    </p>
                  </div>
                  <VehicleStatusBadge value={vehicle.status} />
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      {rows.length > 0 ? (
        <Link to="/customer-portal/booking" className="font-action text-[13px] font-medium">
          {t('Book Appointment')}
        </Link>
      ) : null}

      {adding ? <AddVehicleModal open onClose={() => setAdding(false)} /> : null}
    </div>
  )
}

function AddVehicleModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const create = useCreate('vehicles')

  const form = useZodForm({
    schema: vehicleForm,
    initial: {
      plate: '',
      plateOther: false,
      vin: '',
      vehicleBrand: '',
      vehicleSeries: '',
      vehicleModel: '',
      vehicleYear: '',
      mileageKm: '',
    } satisfies VehicleFormValues,
    async onSubmit(values) {
      const { vehicleBrand, vehicleSeries, vehicleModel, vehicleYear, vin, plate, plateOther, mileageKm } = values
      const vehicle = vehiclePayload({ vehicleBrand, vehicleSeries, vehicleModel, vehicleYear })
      const normalisedVin = vin ? normalizeVin(vin) : ''
      const input = {
        plate: plate.toUpperCase(),
        ...(plateOther ? { plateOther } : {}),
        /* `makeModel` is the vehicle record's one-line label — the same line
         * the job card and the booking carry as `vehicleLabel`. */
        makeModel: vehicle.vehicleLabel,
        vehicleBrand: vehicle.vehicleBrand,
        vehicleSeries: vehicle.vehicleSeries,
        vehicleModel: vehicle.vehicleModel,
        vehicleYear: vehicle.vehicleYear,
        mileageKm,
        ...(normalisedVin ? { vin: normalisedVin } : {}),
      } as unknown as Partial<RowOf<'vehicles'>>
      try {
        await create.mutateAsync({ input })
      } catch (cause) {
        if (cause instanceof RepositoryError) {
          if (cause.field) throw new ServerValidationError({ [cause.field]: cause.message })
          throw new Error(cause.message)
        }
        throw cause
      }
      toast.show({ title: t('Vehicle added'), description: vehicle.vehicleLabel })
      form.reset()
      onClose()
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(open && form.dirty)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    form.reset()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon="Car"
      title="Add Vehicle"
      description="Your garage sees the same details when you book."
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? (
              t('Saving...')
            ) : (
              <>
                <Icon name="Plus" size={16} />
                {t('Add Vehicle')}
              </>
            )}
          </Button>
        </>
      }
    >
      <Form form={form}>
        <FormErrorSummary />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PlateField required />
          <VinAutofill />
        </div>
        <VehicleFields />
        <Field name="mileageKm" label="Odometer" kind="number" unit="km" hint="Optional. The reading on the dash today." />
        <button type="submit" className="sr-only" tabIndex={-1}>
          {t('Add Vehicle')}
        </button>
      </Form>
    </Modal>
  )
}
