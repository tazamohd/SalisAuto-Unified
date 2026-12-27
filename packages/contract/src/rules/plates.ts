/** The format of a Saudi plate, once, for the screens and the server.
 *
 *  An ordinary Saudi plate is one to four digits and three letters. It is read
 *  in either order, with or without spaces, in Latin or Arabic letters and
 *  digits, and only 17 letters are ever printed on one: those whose Arabic and
 *  Latin forms cannot be taken for another.
 *
 *  A plate that passes has one written form, `ABJ 1234`, whatever it was typed
 *  as, and that is what the server stores. The database decides whether two
 *  plates are the same car on `plate_key` (`drizzle/0185`), which keeps Arabic
 *  letters and the typed order as they are, so without one written form
 *  `ABJ 1234`, `ابح ١٢٣٤` and `1234 ABJ` would be three cars.
 *
 *  Foreign, diplomatic, temporary and custom plates do not follow the format.
 *  They are entered as "Other plate", which asks only what `primitives.plate`
 *  asks: a real car is never turned away. */
import { plateKey } from '../primitives'

/** The 17 letters, each Arabic letter with the Latin one printed beside it. */
export const SAUDI_PLATE_LETTERS = [
  ['ا', 'A'],
  ['ب', 'B'],
  ['ح', 'J'],
  ['د', 'D'],
  ['ر', 'R'],
  ['س', 'S'],
  ['ص', 'X'],
  ['ط', 'T'],
  ['ع', 'E'],
  ['ق', 'G'],
  ['ك', 'K'],
  ['ل', 'L'],
  ['م', 'Z'],
  ['ن', 'N'],
  ['ه', 'H'],
  ['و', 'U'],
  ['ى', 'V'],
] as const satisfies readonly (readonly [string, string])[]

/** How two of them are also typed: alef with its hamza, as the plate itself
 *  shows it, and yeh with its dots. The same letters, not further ones. */
const ALSO_TYPED: Readonly<Record<string, string>> = { 'أ': 'ا', 'ي': 'ى' }

const LATIN_OF = new Map<string, string>(SAUDI_PLATE_LETTERS.map(([arabic, latin]) => [arabic, latin]))
const ARABIC_OF = new Map<string, string>(SAUDI_PLATE_LETTERS.map(([arabic, latin]) => [latin, arabic]))

/** Direction marks and zero-width spaces: nobody sees them, but a plate copied
 *  from a chat or a right-to-left page often carries them. */
const INVISIBLE_MARKS = /[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g

/** `ABJ 1234`, whatever way an ordinary Saudi plate was typed, or null when the
 *  text is not one. Spacing and the separators `plateKey` ignores do not count. */
export function normalizeSaudiPlate(value: string): string | null {
  const text = [...(plateKey(value.replace(INVISIBLE_MARKS, '')) ?? '')]
    .map((char) => LATIN_OF.get(ALSO_TYPED[char] ?? char) ?? char)
    .join('')
  const match = /^(?:([A-Z]{3})(\d{1,4})|(\d{1,4})([A-Z]{3}))$/.exec(text)
  if (!match) return null
  const letters = (match[1] ?? match[4]) as string
  const digits = (match[2] ?? match[3]) as string
  return [...letters].every((letter) => ARABIC_OF.has(letter)) ? `${letters} ${digits}` : null
}

export function isSaudiPlate(value: string): boolean {
  return normalizeSaudiPlate(value) !== null
}

/** Every `plate_key` an ordinary Saudi plate may already be stored under: a
 *  plate saved before it had one written form keeps the alphabet and the order
 *  it was typed in. Empty for a plate that does not follow the format. */
export function saudiPlateKeys(value: string): string[] {
  const written = normalizeSaudiPlate(value)
  if (!written) return []
  const [latin, digits] = written.split(' ') as [string, string]
  let spellings = ['']
  for (const letter of latin) {
    const arabic = ARABIC_OF.get(letter) as string
    const forms = [arabic, ...Object.keys(ALSO_TYPED).filter((typed) => ALSO_TYPED[typed] === arabic)]
    spellings = spellings.flatMap((start) => forms.map((form) => start + form))
  }
  return [latin, ...spellings].flatMap((letters) => [`${letters}${digits}`, `${digits}${letters}`])
}

/** Shown beside the box, and said when a plate is refused. English source
 *  strings: the app's catalogue carries the Arabic, and the server sends both. */
export const PLATE_FORMAT_HINT = 'Saudi plate: 3 letters and 1 to 4 digits, for example ABJ 1234.'
export const PLATE_FORMAT_REFUSAL =
  'This is not a Saudi plate. It needs 3 of the letters A B D E G H J K L N R S T U V X Z, or their Arabic forms, and 1 to 4 digits, like ABJ 1234. If the car has another kind of plate, choose Other plate.'
export const PLATE_FORMAT_REFUSAL_AR =
  'هذه ليست لوحة سعودية. تحتاج إلى 3 من الحروف أ ب ح د ر س ص ط ع ق ك ل م ن هـ و ى، أو ما يقابلها باللاتينية، و1 إلى 4 أرقام، مثل ABJ 1234. إن كانت للسيارة لوحة من نوع آخر فاختر «لوحة أخرى».'

/** Whether a new or changed plate may be saved. `saved` is the plate the record
 *  already carries: an old plate is never re-judged while it stays the same. */
export function plateAccepted(value: string, options: { other?: boolean; saved?: string | null } = {}): boolean {
  if (options.other || isSaudiPlate(value)) return true
  return Boolean(options.saved) && plateKey(options.saved as string) === plateKey(value)
}
