import { WRITERS } from '../src/writers/writers'
const a: any = WRITERS['appointments'].create
const sd = a.shape.scheduledDate
const c0 = sd._def.checks[0]
console.log('typeof value:', typeof c0.value)
console.log('ctor:', c0.value?.constructor?.name)
console.log('source:', c0.value?.source)
console.log('keys:', Object.keys(c0))
const customer: any = WRITERS['customers'].create
console.log('phone checks:', JSON.stringify(customer.shape.phone._def.checks?.map((x: any) => ({ k: x.kind, v: String(x.value?.source ?? x.value ?? '') }))))
