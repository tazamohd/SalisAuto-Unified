/** A Saudi plate no other test uses, for a card or a booking that has to say
 *  which vehicle it is for (audit W11) and tests something else. */
const LETTERS = 'ABDEGHJKLNRSTUVXZ'
let serial = Date.now() % 40_000_000

export function testPlate(): string {
  serial += 1
  const letters = Math.floor(serial / 9000)
  const pick = (place: number) => LETTERS[Math.floor(letters / 17 ** place) % 17]
  return `${pick(2)}${pick(1)}${pick(0)} ${1000 + (serial % 9000)}`
}
