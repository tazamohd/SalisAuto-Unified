import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import {
  Field,
  Form,
  FormErrorSummary,
  ServerValidationError,
  useUnsavedChangesGuard,
  useZodForm,
} from '@/components/ui/Form'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError, type BranchRow } from '@/data/repository'
import { useUpdate } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { refusalText } from '@/lib/refusal-text'

/** A branch's address and pin — what puts it on the public directory.
 *
 *  Coordinates are typed in decimal degrees (what a map shows in its address
 *  bar) and sent as the integer micro-degrees the API stores; both or neither,
 *  which the contract also insists on. Clearing both takes the branch off the
 *  map. Name and city are here too so the card the customer sees is right. */
const DECIMAL = /^-?\d{1,3}(\.\d{1,6})?$/

const branchForm = z
  .object({
    name: z.string().trim().min(1, 'Enter the branch name.').max(200),
    nameAr: z.string().trim().max(200),
    city: z.string().trim().max(120),
    address: z.string().trim().max(300),
    phone: z.string().trim().max(32),
    lat: z.string().trim().refine((value) => value === '' || (DECIMAL.test(value) && Math.abs(Number(value)) <= 90), {
      message: 'Latitude is a decimal between -90 and 90.',
    }),
    lng: z.string().trim().refine((value) => value === '' || (DECIMAL.test(value) && Math.abs(Number(value)) <= 180), {
      message: 'Longitude is a decimal between -180 and 180.',
    }),
  })
  .refine((value) => (value.lat === '') === (value.lng === ''), {
    message: 'A pin needs both a latitude and a longitude.',
    path: ['lng'],
  })

type BranchFormValues = z.input<typeof branchForm>

const micro = (value: string) => (value === '' ? null : Math.round(Number(value) * 1_000_000))
const decimal = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value / 1_000_000))

export function BranchForm({ open, onClose, branch }: { open: boolean; onClose: () => void; branch: BranchRow }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const update = useUpdate('branches')

  const form = useZodForm({
    schema: branchForm,
    initial: {
      name: branch.name,
      nameAr: branch.nameAr ?? '',
      city: branch.city ?? '',
      address: branch.address ?? '',
      phone: branch.phone ?? '',
      lat: decimal(branch.latMicro),
      lng: decimal(branch.lngMicro),
    } satisfies BranchFormValues,
    async onSubmit(values) {
      const patch = {
        name: values.name,
        nameAr: values.nameAr || null,
        city: values.city || null,
        address: values.address || null,
        phone: values.phone || null,
        latMicro: micro(values.lat),
        lngMicro: micro(values.lng),
      } as unknown as Partial<BranchRow>
      const id = branch._id
      if (!id) throw new Error('This record has no id, so it cannot be saved.')
      try {
        await update.mutateAsync({
          id,
          patch,
          options: branch._version === undefined ? undefined : { version: branch._version },
        })
      } catch (cause) {
        if (cause instanceof RepositoryError) {
          if (cause.field) throw new ServerValidationError({ [cause.field === 'lngMicro' ? 'lng' : cause.field === 'latMicro' ? 'lat' : cause.field]: cause.message })
          throw new Error(refusalText(cause, t, rtl))
        }
        throw cause
      }
      toast.show({ title: t('Branch updated'), description: values.name })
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

  const pinned = form.values.lat !== '' && form.values.lng !== ''

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon="MapPin"
      title="Edit Branch"
      description="The address and pin put this branch on the public Find a Garage map."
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
                <Icon name="Check" size={16} />
                {t('Save Changes')}
              </>
            )}
          </Button>
        </>
      }
    >
      <Form form={form}>
        <FormErrorSummary />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field name="name" label="Branch Name" required />
          <Field name="nameAr" label="Arabic Name" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field name="city" label="City" placeholder={t('Riyadh')} />
          <Field name="phone" label="Phone" kind="phone" placeholder="+966 11 XXX XXXX" />
        </div>
        <Field name="address" label="Address" kind="textarea" rows={2} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field name="lat" label="Latitude" placeholder="24.7136" hint="Decimal degrees, from the map." />
          <Field name="lng" label="Longitude" placeholder="46.6753" />
        </div>
        <p className="flex items-center gap-1.5 text-[11px] text-muted">
          <Icon name={pinned ? 'MapPin' : 'Map'} size={12} className="flex-shrink-0" />
          {pinned
            ? t('Listed on the public Find a Garage map.')
            : t('Not on the map yet — add the pin so customers can find this branch.')}
        </p>
        <button type="submit" className="sr-only" tabIndex={-1}>
          {t('Save Changes')}
        </button>
      </Form>
    </Modal>
  )
}
