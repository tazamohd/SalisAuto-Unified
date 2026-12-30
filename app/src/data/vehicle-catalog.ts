/** The vehicle brands a Saudi workshop sees, each with the series it sells.
 *
 *  Built in, not fetched: a service advisor opening a job card at the counter
 *  must not wait on a network call to name a Camry. The list is the brands
 *  with a dealer presence in the Kingdom (Japanese, Korean, American, German
 *  and the Chinese marques that now take a fifth of new sales), ordered by how
 *  often a workshop meets them, then alphabetically.
 *
 *  **Logos.** `icon` names the brand's mark in `simple-icons` (CC0 paths; the
 *  marks themselves remain their owners' trademarks and are rendered in a
 *  single colour, as that library intends). A brand with no mark there —
 *  Lexus, GMC, Mercedes-Benz, Land Rover and most Chinese marques, which the
 *  library declines for trademark reasons — gets a lettermark instead, drawn
 *  by `BrandMark`. Nothing here draws a logo by hand: an approximate marque is
 *  worse than an honest monogram.
 *
 *  **Series** is the model line (Camry, Patrol, 3 Series); the trim or engine
 *  code (2.5 GLE, 350, Limited) is the free-text "model" beside it. A series
 *  not listed here is still accepted — the field is a combobox, not a gate —
 *  so a new line sells before the list catches up.
 *
 *  The brand names are the English spellings; the Arabic transliterations live
 *  in `ar-supplement.ts` under the same keys so `t()` finds them. Series names
 *  stay Latin, as model codes do in the parts catalogue. */
import type { SimpleIcon } from 'simple-icons'
import {
  siAstonmartin,
  siAudi,
  siBentley,
  siBmw,
  siCadillac,
  siChevrolet,
  siChrysler,
  siCitroen,
  siDacia,
  siFerrari,
  siFiat,
  siFord,
  siHonda,
  siHyundai,
  siInfiniti,
  siJeep,
  siKia,
  siLada,
  siLamborghini,
  siLucid,
  siMaserati,
  siMazda,
  siMclaren,
  siMg,
  siMini,
  siMitsubishi,
  siNissan,
  siOpel,
  siPeugeot,
  siPolestar,
  siPorsche,
  siRam,
  siRenault,
  siRollsroyce,
  siSeat,
  siSkoda,
  siSubaru,
  siSuzuki,
  siTesla,
  siToyota,
  siVolkswagen,
  siVolvo,
} from 'simple-icons'

export interface VehicleBrand {
  /** Stable key, never shown. */
  id: string
  /** The English name — what is stored on the job card and shown (through `t()`). */
  name: string
  /** The brand's mark, when `simple-icons` carries one. */
  icon?: SimpleIcon
  /** Up to three letters for the lettermark when there is no icon. */
  monogram: string
  series: readonly string[]
}

const brand = (
  id: string,
  name: string,
  monogram: string,
  series: readonly string[],
  icon?: SimpleIcon
): VehicleBrand => ({ id, name, monogram, series, icon })

export const VEHICLE_BRANDS: readonly VehicleBrand[] = [
  // ── Japanese ──────────────────────────────────────────────────────────────
  brand('toyota', 'Toyota', 'T', [
    'Camry', 'Corolla', 'Corolla Cross', 'Yaris', 'Avalon', 'Crown', 'Land Cruiser',
    'Land Cruiser Prado', 'Fortuner', 'Hilux', 'RAV4', 'Highlander', 'Sequoia', 'Tundra',
    'Rush', 'Raize', 'Urban Cruiser', 'Innova', 'Veloz', 'Hiace', 'Granvia', 'Coaster',
    'C-HR', 'GR86', 'Supra', 'bZ4X',
  ], siToyota),
  brand('lexus', 'Lexus', 'LX', [
    'ES', 'IS', 'LS', 'GS', 'RC', 'LC', 'UX', 'NX', 'RX', 'TX', 'GX', 'LX', 'LM',
  ]),
  brand('nissan', 'Nissan', 'N', [
    'Patrol', 'Sunny', 'Altima', 'Maxima', 'Sentra', 'Kicks', 'Juke', 'Qashqai', 'X-Trail',
    'Murano', 'Pathfinder', 'Armada', 'Navara', 'Urvan', 'Z', 'GT-R',
  ], siNissan),
  brand('infiniti', 'Infiniti', 'IN', ['Q50', 'Q60', 'QX50', 'QX55', 'QX60', 'QX80'], siInfiniti),
  brand('honda', 'Honda', 'H', ['City', 'Civic', 'Accord', 'HR-V', 'ZR-V', 'CR-V', 'Pilot', 'Odyssey'], siHonda),
  brand('mazda', 'Mazda', 'M', [
    'Mazda2', 'Mazda3', 'Mazda6', 'CX-3', 'CX-30', 'CX-5', 'CX-60', 'CX-9', 'CX-90', 'MX-5', 'BT-50',
  ], siMazda),
  brand('mitsubishi', 'Mitsubishi', 'MI', [
    'Attrage', 'Mirage', 'Lancer', 'ASX', 'Eclipse Cross', 'Outlander', 'Xpander', 'Pajero',
    'Montero Sport', 'L200',
  ], siMitsubishi),
  brand('suzuki', 'Suzuki', 'S', [
    'Swift', 'Dzire', 'Baleno', 'Ciaz', 'Celerio', 'Ignis', 'Fronx', 'Ertiga', 'Vitara',
    'Grand Vitara', 'Jimny', 'Carry', 'Eeco',
  ], siSuzuki),
  brand('isuzu', 'Isuzu', 'IS', ['D-Max', 'MU-X', 'NPR', 'NQR', 'FTR']),
  brand('subaru', 'Subaru', 'SU', [
    'Impreza', 'WRX', 'Legacy', 'Outback', 'Forester', 'XV', 'Crosstrek', 'BRZ', 'Ascent',
  ], siSubaru),
  brand('daihatsu', 'Daihatsu', 'D', ['Sirion', 'Terios', 'Gran Max']),
  brand('hino', 'Hino', 'HN', ['300', '500', '700']),

  // ── Korean ────────────────────────────────────────────────────────────────
  brand('hyundai', 'Hyundai', 'HY', [
    'Accent', 'Elantra', 'Sonata', 'Azera', 'Grand i10', 'i10', 'Venue', 'Creta', 'Kona',
    'Tucson', 'Santa Fe', 'Palisade', 'Staria', 'H-1', 'Ioniq 5', 'Ioniq 6',
  ], siHyundai),
  brand('kia', 'Kia', 'K', [
    'Picanto', 'Pegas', 'Rio', 'Cerato', 'K5', 'K8', 'Soul', 'Sonet', 'Seltos', 'Sportage',
    'Sorento', 'Telluride', 'Carnival', 'Stinger', 'Niro', 'EV6', 'EV9',
  ], siKia),
  brand('genesis', 'Genesis', 'G', ['G70', 'G80', 'G90', 'GV60', 'GV70', 'GV80']),

  // ── American ──────────────────────────────────────────────────────────────
  brand('ford', 'Ford', 'F', [
    'Figo', 'Fusion', 'Taurus', 'Mustang', 'Escape', 'Territory', 'Edge', 'Explorer',
    'Expedition', 'Bronco', 'Everest', 'Ranger', 'F-150', 'F-250', 'F-350', 'Transit',
  ], siFord),
  brand('chevrolet', 'Chevrolet', 'CH', [
    'Spark', 'Aveo', 'Malibu', 'Impala', 'Camaro', 'Corvette', 'Groove', 'Trax', 'Equinox',
    'Captiva', 'Blazer', 'Trailblazer', 'Traverse', 'Tahoe', 'Suburban', 'Silverado',
  ], siChevrolet),
  brand('gmc', 'GMC', 'GMC', ['Terrain', 'Acadia', 'Yukon', 'Yukon XL', 'Sierra', 'Canyon', 'Savana', 'Hummer EV']),
  brand('cadillac', 'Cadillac', 'CA', ['CT4', 'CT5', 'CT6', 'XT4', 'XT5', 'XT6', 'Escalade', 'Lyriq'], siCadillac),
  brand('dodge', 'Dodge', 'DO', ['Charger', 'Challenger', 'Durango', 'Journey', 'Neon']),
  brand('jeep', 'Jeep', 'J', [
    'Wrangler', 'Gladiator', 'Grand Cherokee', 'Cherokee', 'Compass', 'Renegade', 'Wagoneer',
    'Grand Wagoneer',
  ], siJeep),
  brand('chrysler', 'Chrysler', 'CR', ['300', 'Pacifica', 'Voyager'], siChrysler),
  brand('ram', 'Ram', 'R', ['1500', '2500', '3500'], siRam),
  brand('lincoln', 'Lincoln', 'L', ['Corsair', 'Nautilus', 'Aviator', 'Navigator', 'MKZ', 'Continental']),
  brand('tesla', 'Tesla', 'TE', ['Model 3', 'Model Y', 'Model S', 'Model X', 'Cybertruck'], siTesla),
  brand('lucid', 'Lucid', 'LU', ['Air', 'Gravity'], siLucid),

  // ── German ────────────────────────────────────────────────────────────────
  brand('mercedes-benz', 'Mercedes-Benz', 'MB', [
    'A-Class', 'C-Class', 'E-Class', 'S-Class', 'CLA', 'CLS', 'GLA', 'GLB', 'GLC', 'GLE', 'GLS',
    'G-Class', 'EQE', 'EQS', 'AMG GT', 'Maybach S-Class', 'V-Class', 'Vito', 'Sprinter',
  ]),
  brand('bmw', 'BMW', 'BMW', [
    '1 Series', '2 Series', '3 Series', '4 Series', '5 Series', '7 Series', '8 Series',
    'X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7', 'XM', 'Z4', 'i4', 'i5', 'i7', 'iX', 'iX1', 'iX3',
  ], siBmw),
  brand('audi', 'Audi', 'A', [
    'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'Q2', 'Q3', 'Q5', 'Q7', 'Q8', 'Q4 e-tron', 'Q8 e-tron',
    'e-tron GT', 'RS 6', 'RS Q8', 'TT', 'R8',
  ], siAudi),
  brand('volkswagen', 'Volkswagen', 'VW', [
    'Polo', 'Golf', 'Jetta', 'Passat', 'Arteon', 'T-Roc', 'Tiguan', 'Touareg', 'Teramont',
    'ID.4', 'ID.6', 'Amarok', 'Transporter',
  ], siVolkswagen),
  brand('porsche', 'Porsche', 'P', ['911', '718 Boxster', '718 Cayman', 'Panamera', 'Macan', 'Cayenne', 'Taycan'], siPorsche),
  brand('mini', 'Mini', 'MN', ['Cooper', 'Clubman', 'Countryman'], siMini),
  brand('opel', 'Opel', 'O', ['Corsa', 'Astra', 'Insignia', 'Crossland', 'Grandland', 'Mokka'], siOpel),

  // ── British ───────────────────────────────────────────────────────────────
  brand('land-rover', 'Land Rover', 'LR', [
    'Defender', 'Discovery', 'Discovery Sport', 'Range Rover', 'Range Rover Sport',
    'Range Rover Velar', 'Range Rover Evoque',
  ]),
  brand('jaguar', 'Jaguar', 'JA', ['XE', 'XF', 'XJ', 'F-Type', 'E-Pace', 'F-Pace', 'I-Pace']),
  brand('bentley', 'Bentley', 'B', ['Continental GT', 'Flying Spur', 'Bentayga', 'Mulsanne'], siBentley),
  brand('rolls-royce', 'Rolls-Royce', 'RR', ['Phantom', 'Ghost', 'Wraith', 'Dawn', 'Cullinan', 'Spectre'], siRollsroyce),
  brand('aston-martin', 'Aston Martin', 'AM', ['Vantage', 'DB11', 'DB12', 'DBS', 'DBX'], siAstonmartin),
  brand('mclaren', 'McLaren', 'MC', ['GT', 'Artura', '720S', '750S'], siMclaren),

  // ── Italian ───────────────────────────────────────────────────────────────
  brand('ferrari', 'Ferrari', 'FE', [
    'Roma', 'Portofino', '296 GTB', 'SF90 Stradale', 'F8 Tributo', '812 Superfast', 'Purosangue',
  ], siFerrari),
  brand('lamborghini', 'Lamborghini', 'LB', ['Huracán', 'Aventador', 'Revuelto', 'Urus'], siLamborghini),
  brand('maserati', 'Maserati', 'MA', ['Ghibli', 'Quattroporte', 'Levante', 'Grecale', 'MC20', 'GranTurismo'], siMaserati),
  brand('alfa-romeo', 'Alfa Romeo', 'AR', ['Giulia', 'Stelvio', 'Tonale']),
  brand('fiat', 'Fiat', 'FI', ['500', '500X', 'Tipo', 'Doblò', 'Ducato'], siFiat),

  // ── Other European ────────────────────────────────────────────────────────
  brand('volvo', 'Volvo', 'V', ['S60', 'S90', 'V60', 'V90', 'XC40', 'XC60', 'XC90', 'C40', 'EX30', 'EX90'], siVolvo),
  brand('polestar', 'Polestar', 'PS', ['2', '3', '4'], siPolestar),
  brand('peugeot', 'Peugeot', 'PE', [
    '208', '2008', '301', '308', '3008', '408', '5008', 'Landtrek', 'Partner', 'Expert', 'Boxer',
  ], siPeugeot),
  brand('renault', 'Renault', 'RE', [
    'Symbol', 'Megane', 'Talisman', 'Duster', 'Captur', 'Arkana', 'Kadjar', 'Koleos', 'Dokker', 'Master',
  ], siRenault),
  brand('citroen', 'Citroën', 'CI', ['C3', 'C4', 'C5 Aircross', 'Berlingo'], siCitroen),
  brand('skoda', 'Škoda', 'SK', ['Fabia', 'Octavia', 'Superb', 'Kamiq', 'Karoq', 'Kodiaq'], siSkoda),
  brand('seat', 'SEAT', 'SE', ['Ibiza', 'Leon', 'Arona', 'Ateca', 'Tarraco'], siSeat),
  brand('cupra', 'Cupra', 'CU', ['Formentor', 'Leon', 'Ateca', 'Born']),
  brand('dacia', 'Dacia', 'DA', ['Duster', 'Sandero', 'Logan', 'Jogger'], siDacia),
  brand('lada', 'Lada', 'LA', ['Granta', 'Vesta', 'Niva'], siLada),

  // ── Chinese ───────────────────────────────────────────────────────────────
  brand('changan', 'Changan', 'CN', [
    'Alsvin', 'Eado', 'CS35 Plus', 'CS55 Plus', 'CS75 Plus', 'CS85', 'CS95', 'UNI-T', 'UNI-K',
    'UNI-V', 'Hunter',
  ]),
  brand('geely', 'Geely', 'GE', [
    'Emgrand', 'Coolray', 'Azkarra', 'Okavango', 'Tugella', 'Monjaro', 'Starray', 'Preface',
    'Geometry C',
  ]),
  brand('chery', 'Chery', 'CY', ['Arrizo 5', 'Arrizo 6', 'Arrizo 8', 'Tiggo 2', 'Tiggo 4 Pro', 'Tiggo 7 Pro', 'Tiggo 8 Pro']),
  brand('exeed', 'Exeed', 'EX', ['LX', 'TXL', 'VX', 'RX']),
  brand('jetour', 'Jetour', 'JT', ['X70', 'X70 Plus', 'X90 Plus', 'Dashing', 'T2']),
  brand('mg', 'MG', 'MG', [
    'MG3', 'MG5', 'MG6', 'MG GT', 'ZS', 'HS', 'RX5', 'RX8', 'MG4', 'Marvel R', 'One', 'Whale',
  ], siMg),
  brand('haval', 'Haval', 'HV', ['Jolion', 'H6', 'H9', 'Dargo']),
  brand('gwm', 'GWM', 'GWM', ['Poer', 'Wingle 5', 'Wingle 7', 'Tank 300', 'Tank 500']),
  brand('byd', 'BYD', 'BYD', [
    'Atto 3', 'Dolphin', 'Seal', 'Han', 'Tang', 'Song Plus', 'Sealion 6', 'Sealion 7', 'Leopard 5',
  ]),
  brand('hongqi', 'Hongqi', 'HQ', ['H5', 'H9', 'HS5', 'HS7', 'E-HS9']),
  brand('gac', 'GAC', 'GAC', ['GA4', 'GA6', 'GA8', 'GS3', 'GS4', 'GS8', 'Empow', 'Emzoom', 'Emkoo', 'M8']),
  brand('dongfeng', 'Dongfeng', 'DF', ['Shine', 'Rich 6', 'Glory 580', 'Forthing T5']),
  brand('jac', 'JAC', 'JAC', ['J7', 'JS4', 'JS6', 'T8', 'Sunray']),
  brand('baic', 'BAIC', 'BA', ['BJ40', 'BJ60', 'X55', 'U5']),

  // ── Commercial ────────────────────────────────────────────────────────────
  brand('iveco', 'Iveco', 'IV', ['Daily', 'Eurocargo', 'S-Way']),
  brand('man', 'MAN', 'MAN', ['TGE', 'TGL', 'TGM', 'TGS', 'TGX']),
  brand('scania', 'Scania', 'SC', ['P-series', 'G-series', 'R-series', 'S-series']),
  brand('daf', 'DAF', 'DAF', ['LF', 'CF', 'XF', 'XG']),

  /** Everything else — a brand the list does not carry yet. The series is
   *  then whatever the advisor types. */
  brand('other', 'Other brand', '?', []),
]

const BY_ID = new Map(VEHICLE_BRANDS.map((entry) => [entry.id, entry]))
const BY_NAME = new Map(VEHICLE_BRANDS.map((entry) => [entry.name.toLowerCase(), entry]))

export function vehicleBrandById(id: string | null | undefined): VehicleBrand | undefined {
  return id ? BY_ID.get(id) : undefined
}

/** The brand whose name a stored value carries — `"Mercedes-Benz"` and
 *  `"mercedes-benz"` both find it, so a card saved from the catalogue reopens
 *  on the same entry. */
export function vehicleBrandByName(name: string | null | undefined): VehicleBrand | undefined {
  if (!name) return undefined
  return BY_NAME.get(name.trim().toLowerCase()) ?? BY_ID.get(name.trim().toLowerCase())
}

export interface VehicleParts {
  brand: string
  series: string
  model: string
  year: number | null
}

/** The one line the board, the search and every print shows, from its parts:
 *  `"Toyota Camry 2.5 GLE 2022"`. Empty parts are left out rather than leaving
 *  double spaces. */
export function composeVehicleLabel(parts: VehicleParts): string {
  return [parts.brand, parts.series, parts.model, parts.year ? String(parts.year) : '']
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ')
}

/** Best-effort reading of a label written before the parts were recorded —
 *  `"Toyota Camry 2022"` → Toyota / Camry / 2022 — so an old card's edit form
 *  opens with the brand picked rather than empty. Only a brand the catalogue
 *  names is recognised; anything unrecognised stays in `model` so nothing the
 *  advisor wrote is lost. A number that is itself one of the brand's models
 *  (`"Peugeot 2008"`) is the model, not the year. */
export function parseVehicleLabel(label: string | null | undefined): VehicleParts {
  const text = (label ?? '').trim()
  if (!text) return { brand: '', series: '', model: '', year: null }
  const lower = text.toLowerCase()
  // Longest brand name first, so "Land Rover" wins over a hypothetical "Land".
  const brand = [...VEHICLE_BRANDS]
    .filter((entry) => entry.id !== 'other')
    .sort((a, b) => b.name.length - a.name.length)
    .find((entry) => lower === entry.name.toLowerCase() || lower.startsWith(`${entry.name.toLowerCase()} `))
  let rest = brand ? text.slice(brand.name.length).trim() : text
  let year: number | null = null
  const trailingYear = brand?.series.includes(rest) ? null : /\s?(19[5-9]\d|20\d\d)$/.exec(rest)
  if (trailingYear) {
    year = Number(trailingYear[1])
    rest = rest.slice(0, trailingYear.index).trim()
  }
  let series = ''
  if (brand) {
    const restLower = rest.toLowerCase()
    const hit = [...brand.series]
      .sort((a, b) => b.length - a.length)
      .find((entry) => restLower === entry.toLowerCase() || restLower.startsWith(`${entry.toLowerCase()} `))
    if (hit) {
      series = hit
      rest = rest.slice(hit.length).trim()
    }
  }
  return { brand: brand?.name ?? '', series, model: rest, year }
}
