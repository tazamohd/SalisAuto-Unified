import { useState } from 'react'
import { z } from 'zod'
import { serviceCatalogCreate } from '@contract'
import { BoardPage } from '@/components/shell/BoardPage'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Modal, useModal } from '@/components/ui/Modal'
import { Money, formatHalalas } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import type { ServiceCatalogRow } from '@/data/repository'
import { MAX_PAGE_SIZE, RepositoryError, useCollection, useCreate, useDelete, useUpdate } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { typedHalalas } from '../finance/money'
import { asPatch, NoWritesNotice, rowId, serverFieldError } from '../registry/writes'
import { DurationText } from './BookingPageLayout'

/** Services & prices — the list a booking picks from, with the time each
 *  service takes and what it costs before VAT.
 *
 *  There is no board for it: BookAppointment.dc.html draws durations and an
 *  estimated price without saying where they are set. It is reached from the
 *  settings hub, whose board draws a "Price list" card.
 *
 *  A booking keeps the price it was made at, so an edit here changes the next
 *  booking and none already made. Editing needs `settings:e`, which the server
 *  asks for as well; everyone else who can open settings reads the list. */
const serviceForm = z
  .object({
    label: z.string().trim().min(1, 'Enter the service name.').max(120),
    labelAr: z.string().trim().max(120),
    durationMins: z
      .string()
      .trim()
      .refine((text) => text === '' || (/^\d{1,4}$/.test(text) && Number(text) >= 5 && Number(text) <= 1440), {
        message: 'Enter a time from 5 to 1440 minutes, or leave it empty.',
      }),
    priceHalalas: z
      .string()
      .trim()
      .refine((text) => text === '' || typedHalalas(text) !== null, {
        message: 'Enter an amount such as 450 or 450.00, or leave it empty.',
      }),
  })
  .transform((values) => ({
    label: values.label,
    labelAr: values.labelAr || null,
    durationMins: values.durationMins === '' ? null : Number(values.durationMins),
    priceHalalas: values.priceHalalas === '' ? null : typedHalalas(values.priceHalalas),
  }))
  .pipe(serviceCatalogCreate as unknown as z.ZodType<z.output<typeof serviceCatalogCreate>, any>)

function ServiceModal({ service, onClose }: { service: ServiceCatalogRow | null; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const create = useCreate('serviceCatalog')
  const update = useUpdate('serviceCatalog')

  const form = useZodForm({
    schema: serviceForm,
    initial: {
      label: service?.label ?? '',
      labelAr: service?.labelAr ?? '',
      durationMins: service?.durationMins == null ? '' : String(service.durationMins),
      priceHalalas: service?.priceHalalas == null ? '' : formatHalalas(service.priceHalalas, { bare: true }),
    } satisfies z.input<typeof serviceForm>,
    async onSubmit(values) {
      try {
        if (service) {
          const id = rowId(service)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<ServiceCatalogRow>(values) })
        } else {
          await create.mutateAsync({ input: asPatch<ServiceCatalogRow>(values) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      toast.show({ title: t(service ? 'Service updated' : 'Service added'), description: values.label })
      onClose()
    },
  })
  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending || !(await confirmDiscard())) return
    onClose()
  }

  return (
    <Modal
      open
      onClose={() => void close()}
      variant="crud"
      icon={service ? 'Pencil' : 'Plus'}
      title={t(service ? 'Edit service' : 'Add service')}
      dismissible={!form.pending}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Save')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="label" label="Name in English" required placeholder={t('Brake check')} />
        <Field name="labelAr" label="Name in Arabic" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field name="durationMins" label="Time it takes" kind="number" unit="min" min={5} />
          <Field name="priceHalalas" label="Price before VAT" kind="currency" />
        </div>
        <p className="m-0 text-xs text-muted">
          {t('Bookings already made keep the time and price they were made at.')}
        </p>
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Save')}
        </button>
      </Form>
    </Modal>
  )
}

export function BookingServices() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const { confirm } = useModal()
  const list = useCollection('serviceCatalog', { pageSize: MAX_PAGE_SIZE })
  const remove = useDelete('serviceCatalog')
  const mayEdit = can('settings', 'e')
  /* `null` adds one; a row edits it; undefined is closed. */
  const [editing, setEditing] = useState<ServiceCatalogRow | null | undefined>(undefined)
  const services = (list.data ?? []) as readonly ServiceCatalogRow[]

  const add = mayEdit ? (
    <Button onClick={() => setEditing(null)}>
      <Icon name="Plus" size={18} />
      {t('Add service')}
    </Button>
  ) : undefined

  const takeOff = async (service: ServiceCatalogRow) => {
    const id = rowId(service)
    if (!id) return
    const agreed = await confirm({
      title: t('Take this service off the list?'),
      description: `${service.label}. ${t('It can no longer be booked. Bookings that have it keep it.')}`,
      icon: 'Trash2',
      confirmLabel: t('Take off the list'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    try {
      await remove.mutateAsync({ id })
      toast.show({ title: t('Service taken off the list'), description: service.label })
    } catch (cause) {
      toast.show({
        title: t('Delete failed'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }

  return (
    <BoardPage
      crumbs={[{ label: 'Settings', to: '/settings' }]}
      backTo="/settings"
      title="Services & prices"
      subtitle="What a booking can pick, how long each takes and its price before VAT"
      actions={add}
      actionBar={add}
    >
      {list.isLoading ? (
        <Card>
          <Loading label={t('Loading services…')} />
        </Card>
      ) : list.isError ? (
        <Card>
          <ErrorState
            title={t('Could not load the services')}
            description={list.error?.message}
            onRetry={() => void list.refetch()}
          />
        </Card>
      ) : services.length === 0 ? (
        <Card>
          <EmptyState
            icon="Wrench"
            title={t('No services yet')}
            description={t('Until you add one, the booking form takes a service typed by hand, with no price.')}
          />
        </Card>
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-2" aria-label={t('Services')}>
          {services.map((service) => {
            /* The other language's name, when there are two. */
            const name = rtl ? (service.labelAr ?? t(service.label)) : service.label
            const other = rtl ? service.label : service.labelAr
            return (
              <li key={rowId(service) ?? service.label}>
                <Card className="flex h-full flex-wrap items-center gap-x-4 gap-y-3 p-4">
                  <Icon name={service.icon} size={20} className="flex-shrink-0 text-muted" />
                  <div className="min-w-0 flex-[1_1_160px]">
                    <p className="m-0 text-sm font-semibold text-heading">
                      {name}
                    </p>
                    {other && other !== name ? (
                      <p lang={rtl ? 'en' : 'ar'} className="m-0 text-xs text-muted">
                        {other}
                      </p>
                    ) : null}
                    <p className="m-0 mt-1 text-xs text-muted">
                      {service.durationMins === null ? t('No time set') : <DurationText minutes={service.durationMins} />}
                      {' · '}
                      {service.priceHalalas === null ? (
                        t('No price set')
                      ) : (
                        <Money halalas={service.priceHalalas} className="font-semibold text-heading" />
                      )}
                    </p>
                  </div>
                  {mayEdit ? (
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        onClick={() => setEditing(service)}
                        aria-label={`${t('Edit')} · ${service.label}`}
                      >
                        <Icon name="Pencil" size={16} />
                        {t('Edit')}
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => void takeOff(service)}
                        disabled={remove.isPending}
                        aria-label={`${t('Take off the list')} · ${service.label}`}
                      >
                        <Icon name="Trash2" size={16} />
                      </Button>
                    </div>
                  ) : null}
                </Card>
              </li>
            )
          })}
        </ul>
      )}
      {editing !== undefined ? (
        <ServiceModal key={editing?._id ?? 'new'} service={editing} onClose={() => setEditing(undefined)} />
      ) : null}
    </BoardPage>
  )
}
