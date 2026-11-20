/** MM-11 merge: move `appointmentSeriesCreate` below `appointmentCreate`.
 *
 *  The series schema is derived from `appointmentCreate` and sat *above* it,
 *  which is a temporal-dead-zone error at import time, not a type error
 *  alone: the module threw `ReferenceError: Cannot access 'appointmentCreate'
 *  before its initialization` when anything imported it. The block moves down
 *  unchanged — same fields, same comments, same order among themselves.
 */
import fs from 'node:fs'

const file = process.argv[2]
const lines = fs.readFileSync(file, 'utf8').split('\n')

const start = lines.findIndex((l) => l.startsWith('/** `POST /appointment-series` — one booking, to be repeated.'))
if (start < 0) throw new Error('series block start not found')
const endLine = lines.findIndex((l, i) => i > start && l.startsWith('export type AppointmentSeriesCreate'))
if (endLine < 0) throw new Error('series block end not found')

const block = lines.slice(start, endLine + 1)

/* Where `appointmentCreate` ends. */
const createStart = lines.findIndex((l) => l.startsWith('export const appointmentCreate = z.object({'))
if (createStart < 0) throw new Error('appointmentCreate not found')
const createEnd = lines.findIndex((l, i) => i > createStart && l.trim() === '})')
if (createEnd < 0) throw new Error('appointmentCreate end not found')

const rest = [...lines.slice(0, start), ...lines.slice(endLine + 1)]
const insertAt = rest.findIndex((l) => l.startsWith('export const appointmentUpdate = appointmentCreate.partial()'))
if (insertAt < 0) throw new Error('insertion point not found')

const out = [...rest.slice(0, insertAt), ...block, '', ...rest.slice(insertAt)]
fs.writeFileSync(file, out.join('\n'))
console.log('moved the series block below appointmentCreate (' + block.length + ' lines)')
