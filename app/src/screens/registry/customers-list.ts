import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { CustomerRegisterFigures, CustomerRegisterView } from '@contract'
import { customerRegisterApi, type RegisterCustomer } from '@/data/repository/apis-customer-register'
import { formatCount, registerKey, useFixtureCount, useRegisterList } from './register-list'

/** Where the Customers list gets its rows and figures.
 *
 *  With a server: `GET /customer-register`, which searches plates as well as
 *  names and says what each customer owes, when they last came and what is due.
 *  In the demo build: the `customers` fixtures, which hold none of that, so the
 *  parts that need it are not drawn. */

/** The views the demo fixtures can answer: a type is on the row itself. */
const isType = (view: CustomerRegisterView): view is 'individual' | 'fleet' => view === 'individual' || view === 'fleet'

export function useCustomersList(view: CustomerRegisterView) {
  const filter = useMemo(() => (isType(view) ? { type: view } : undefined), [view])
  return useRegisterList<CustomerRegisterView, RegisterCustomer>(
    'customers',
    view,
    customerRegisterApi ? customerRegisterApi.list : null,
    filter,
  )
}

export interface CustomerFigures {
  /** How many customers each view holds, or null while unknown or not for this
   *  person to see. */
  counts: Record<CustomerRegisterView, string | null>
  /** The server's figures; null in the demo build and until they arrive. */
  live: CustomerRegisterFigures | null
  /** The figures could not be read. */
  failed: boolean
}

export function useCustomerFigures(): CustomerFigures {
  const figures = useQuery({
    queryKey: [...registerKey('customers'), 'figures'],
    queryFn: () => customerRegisterApi!.figures(),
    enabled: customerRegisterApi !== null,
  })
  const all = useFixtureCount('customers', !customerRegisterApi)
  const individual = useFixtureCount('customers', !customerRegisterApi, { type: 'individual' })
  const fleet = useFixtureCount('customers', !customerRegisterApi, { type: 'fleet' })

  if (!customerRegisterApi) {
    return { counts: { all, individual, fleet, due: null, balance: null }, live: null, failed: false }
  }
  const live = figures.data ?? null
  const count = (value: number | null | undefined) => (value == null ? null : formatCount(value))
  return {
    counts: {
      all: count(live?.customers),
      individual: count(live?.individuals),
      fleet: count(live?.corporate),
      due: count(live?.serviceDue),
      balance: count(live?.withBalance),
    },
    live,
    failed: figures.isError,
  }
}
