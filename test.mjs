/**
 * Controleert de keten tegen de echte API's: adres -> pand -> driehoeken.
 * Draait dezelfde functies als de pagina, dus een groene test betekent dat de
 * viewer werkt.
 *
 * Er worden bewust geen afmetingen gecontroleerd of geprint: deze module toont
 * een gebouw, hij meet het niet.
 *
 * Gebruik: npm test
 */
import earcut from 'earcut'
import { bouwGeometrie, haalPand, zoekAdres } from './bag3d.mjs'

const ADRESSEN = [
  { postcode: '3813KT', huisnummer: '8' },
  { postcode: '3524TR', huisnummer: '12' },
  { postcode: '2012EK', huisnummer: '18' },
  { postcode: '3511LX', huisnummer: '12' }
]

let gefaald = 0

for (const { postcode, huisnummer } of ADRESSEN) {
  const adres = await zoekAdres(postcode, huisnummer)
  if (!adres) {
    console.log(`FOUT  ${postcode} ${huisnummer}: adres niet gevonden`)
    gefaald++
    continue
  }

  const pand = await haalPand(adres.x, adres.y)
  if (!pand) {
    console.log(`FOUT  ${postcode} ${huisnummer}: geen 3D-model`)
    gefaald++
    continue
  }

  const info = bouwGeometrie(pand.feature, pand.transform, earcut)
  if (!info) {
    console.log(`FOUT  ${postcode} ${huisnummer}: geen LOD2-geometrie`)
    gefaald++
    continue
  }

  const punten = info.posities.length / 3
  const problemen = []
  if (punten < 24) problemen.push('te weinig punten')
  if (punten % 3 !== 0) problemen.push('geen hele driehoeken')
  if (info.kleuren.length !== info.posities.length) problemen.push('kleuren tellen niet mee')
  if (info.posities.some((v) => !Number.isFinite(v))) problemen.push('niet-eindige coördinaten')
  if (!pand.eigenGevonden) problemen.push('adrespunt valt in geen enkel pand')

  console.log(
    `${problemen.length ? 'FOUT ' : 'OK   '} ${postcode} ${huisnummer} ` +
    `${adres.naam.slice(0, 38).padEnd(40)}` +
    (problemen.length ? `-> ${problemen.join(', ')}` : '-> gebouw getekend')
  )
  gefaald += problemen.length ? 1 : 0
}

console.log()
console.log(
  gefaald
    ? `${gefaald} van ${ADRESSEN.length} adressen gefaald`
    : `Alle ${ADRESSEN.length} adressen leveren een gebouw op`
)
process.exit(gefaald ? 1 : 0)
