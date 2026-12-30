/** Adding a branch (CAP-PLATFORM).
 *
 *  The Branches screen had an "Add Branch" button that was disabled and did
 *  nothing, because the API could not do it: the generic collection router
 *  owned `POST /branches`, stamped the new row with the caller's own branch
 *  and gated creation on a grant no operating role holds, so the owner's POST
 *  was refused. The server now answers that POST properly
 *  (`server/src/routes/branches.ts`), and this is the form that asks.
 *
 *  **The same fields the edit form has.** A branch's address, phone and pin
 *  are what puts it on the public Find a Garage map, and a branch created
 *  without them is a name in a list. So the form is the edit form's shape,
 *  with the same contract behind it: both or neither of the coordinates, and
 *  the server's own refusal — which names the field — lands on the field it
 *  names.
 *
 *  **What it does not send.** `orgId`, `branchId` and `isMain` are the
 *  server's: the branch belongs to the organization the reader is signed in
 *  to, it belongs to itself, and whether it is the main branch is the
 *  server's decision. Sending one of them is refused with a 400 that names
 *  it, so the form never sends any.
 */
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
import { useCreate } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Decimal degrees, as a map's address bar shows them. */
const DECIMAL = /^-?\d{1,3}(\.\d{1,6})?$/

const branchCreateForm = z
  .object({
    name: z.string().trim().min(1, 'Enter the branch name.').max(200),
    nameAr: z.string().trim().max(200),
    city: z.string().trim().max(120),
    address: z.string().trim().max(300),
    phone: z.string().trim().max(32),
    lat: z
      .string()
      .trim()
      .refine((value) => value === '' || (DECIMAL.test(value) && Math.abs(Number(value)) <= 90), {
        message: 'Latitude is a decimal between -90 and 90.',
      }),
    lng: z
      .string()
      .trim()
      .refine((value) => value === '' || (DECIMAL.test(value) && Math.abs(Number(value)) <= 180), {
        message: 'Longitude is a decimal between -180 and 180.',
      }),
  })
  .refine((value) => (value.lat === '') === (value.lng === ''), {
    message: 'A pin needs both a latitude and a longitude.',
    path: ['lng'],
  })

type BranchCreateValues = z.input<typeof branchCreateForm>

/** Decimal degrees → the integer micro-degrees the API stores. */
const micro = (value: string): number | null => (value === '' ? null : Math.round(Number(value) * 1_000_000))

export function BranchCreateForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const create = useCreate('branches')

  const form = useZodForm({
    schema: branchCreateForm,
    initial: {
      name: '',
      nameAr: '',
      city: '',
      address: '',
      phone: '',
      lat: '',
      lng: '',
    } satisfies BranchCreateValues,
    async onSubmit(values) {
      /* An empty field is "not given", not "a blank value" — the edit form
       * sends null for a cleared field, and a create must not read
       * differently. The server treats a missing key and an empty string
       * alike, and stores nothing for either. */
      const input = {
        name: values.name,
        nameAr: values.nameAr || undefined,
        city: values.city || undefined,
        address: values.address || undefined,
        phone: values.phone || undefined,
        latMicro: micro(values.lat) ?? undefined,
        lngMicro: micro(values.lng) ?? undefined,
      } as unknown as Partial<BranchRow>
      try {
        await create.mutateAsync({ input })
      } catch (cause) {
        if (cause instanceof RepositoryError) {
          /* The server names the field it refused; the form's field is the
           * same field under its own name. */
          if (cause.field) {
            const field =
              cause.field === 'lngMicro' ? 'lng' : cause.field === 'latMicro' ? 'lat' : cause.field
            throw new ServerValidationError({ [field]: cause.message })
          }
          throw new Error(cause.message)
        }
        throw cause
      }
      toast.show({ title: t('Branch created'), description: values.name })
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
      title="Add Branch"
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
                {t('Create Branch')}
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
          {t('Create Branch')}
        </button>
      </Form>
    </Modal>
  )
}
