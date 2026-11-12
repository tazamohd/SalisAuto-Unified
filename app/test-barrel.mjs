import fs from 'node:fs'

const s = fs.readFileSync('src/screens/domains/emerging.ts', 'utf8')
const BARE_FORM = /['"]?([\w.-]+?)['"]?\s*:\s*(?:\w+\()?\s*([A-Z]\w*)\s*\)?\s*[,}]/g
let m
while ((m = BARE_FORM.exec(s)) !== null) {
  console.log('Match:', JSON.stringify(m[1]), '->', JSON.stringify(m[2]))
}
