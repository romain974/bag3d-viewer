/**
 * bag3d.mjs — adres opzoeken en een gebouw uit de 3D BAG omzetten naar
 * driehoeken.
 *
 * Dit bestand doet expres weinig: het haalt het pand op en zet de LOD2.2-vlakken
 * om in driehoeken, zodat je het gebouw kunt tekenen. Er wordt niets gemeten en
 * niets teruggerekend: geen oppervlaktes, geen hellingen, geen hoogtes, geen
 * aantallen.
 *
 * Geen afhankelijkheden: de triangulatiefunctie (earcut) wordt meegegeven, zodat
 * hetzelfde bestand in de browser en in Node werkt.
 */

const LOCATIESERVER = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1/free'
const BAG3D = 'https://api.3dbag.nl/collections/pand/items'

const KLEUR_DAK = [0xc2 / 255, 0x41 / 255, 0x0c / 255]
const KLEUR_GEVEL = [0xcb / 255, 0xd5 / 255, 0xe1 / 255]
const KLEUR_GROND = [0x94 / 255, 0xa3 / 255, 0xb8 / 255]

/** Postcode + huisnummer -> officieel adres met RD-coördinaten. */
export async function zoekAdres(postcode, huisnummer) {
  const q = encodeURIComponent(`postcode:${postcode} AND huisnummer:${huisnummer}`)
  const url = `${LOCATIESERVER}?q=${q}&fq=type:adres&rows=1&fl=weergavenaam,centroide_rd`
  const data = await (await fetch(url)).json()
  const doc = data?.response?.docs?.[0]
  if (!doc) return null
  const [x, y] = doc.centroide_rd.replace('POINT(', '').replace(')', '').split(' ').map(Number)
  return { naam: doc.weergavenaam, x, y }
}

/** Ligt een punt in een ring? (ray casting) */
export function inRing(x, y, punten) {
  let binnen = false
  for (let i = 0, j = punten.length - 1; i < punten.length; j = i++) {
    const [xi, yi] = punten[i]
    const [xj, yj] = punten[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) binnen = !binnen
  }
  return binnen
}

/** De ring van het grondvlak (LOD 0) van een pand, in RD-coördinaten. */
export function grondRing(feature, transform) {
  const bouw = Object.values(feature.CityObjects ?? {}).find((o) => o.type === 'Building')
  const grond = bouw?.geometry?.find((g) => String(g.lod) === '0')
  const ring = grond?.type === 'MultiSurface' ? grond.boundaries?.[0]?.[0] : grond?.boundaries?.[0]
  if (!Array.isArray(ring)) return []
  return ring.map((i) => [
    feature.vertices[i][0] * transform.scale[0] + transform.translate[0],
    feature.vertices[i][1] * transform.scale[1] + transform.translate[1]
  ])
}

/**
 * Het gebouw waar het adrespunt in valt. Zonder deze controle pak je de buurman
 * in plaats van het huis dat je zocht.
 */
export async function haalPand(x, y, straal = 40) {
  const bbox = [x - straal, y - straal, x + straal, y + straal].map((v) => v.toFixed(1)).join(',')
  const data = await (await fetch(`${BAG3D}?bbox=${bbox}&limit=100`)).json()
  const transform = data?.metadata?.transform
  const features = data?.features ?? []
  if (!transform || !features.length) return null

  const eigen = features.find((f) => inRing(x, y, grondRing(f, transform)))
  return { feature: eigen ?? features[0], transform, eigenGevonden: Boolean(eigen) }
}

/**
 * Een ring in een plat vlak leggen en trianguleren.
 *
 * Een dakvlak staat scheef in de ruimte, dus we laten de as weg die het meest
 * loodrecht op het vlak staat en trianguleren de overgebleven twee assen. Dat is
 * de standaardaanpak en werkt voor holle en bolle vlakken.
 *
 * @param earcut  de triangulatiefunctie (mapbox/earcut), meegegeven door de aanroeper
 */
export function trianguleer(ring, vertices, earcut) {
  const n = [0, 0, 0]
  for (let i = 0; i < ring.length; i++) {
    const a = vertices[ring[i]]
    const b = vertices[ring[(i + 1) % ring.length]]
    n[0] += (a[1] - b[1]) * (a[2] + b[2])
    n[1] += (a[2] - b[2]) * (a[0] + b[0])
    n[2] += (a[0] - b[0]) * (a[1] + b[1])
  }
  const assen = [Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])]
  const weg = assen.indexOf(Math.max(...assen))
  const over = [0, 1, 2].filter((i) => i !== weg)

  const plat = []
  for (const idx of ring) {
    const v = vertices[idx]
    plat.push(v[over[0]], v[over[1]])
  }
  return { driehoeken: earcut(plat, null, 2), normaal: n }
}

/**
 * De LOD2.2-vlakken van een pand omzetten naar driehoeken, klaar om te tekenen.
 *
 * Geeft alleen posities en kleuren terug — precies wat een renderer nodig heeft.
 */
export function bouwGeometrie(feature, transform, earcut) {
  const schaal = transform.scale
  const verschuif = transform.translate
  const rd = feature.vertices.map((v) => [
    v[0] * schaal[0] + verschuif[0],
    v[1] * schaal[1] + verschuif[1],
    v[2] * schaal[2] + verschuif[2]
  ])

  const middenX = (Math.min(...rd.map((v) => v[0])) + Math.max(...rd.map((v) => v[0]))) / 2
  const middenY = (Math.min(...rd.map((v) => v[1])) + Math.max(...rd.map((v) => v[1]))) / 2

  // Het LOD 0-grondvlak staat in de 3D BAG op een vast referentieniveau, niet op
  // het echte maaiveld. Gebruik je dat vlak als bodem, dan zweven de muren
  // erboven. b3_h_maaiveld geeft het werkelijke terreinniveau.
  const maaiveld = Number(
    Object.values(feature.CityObjects ?? {})
      .map((o) => o.attributes?.b3_h_maaiveld)
      .find((v) => Number.isFinite(Number(v)))
  )
  const bodem = Number.isFinite(maaiveld) ? maaiveld : Math.min(...rd.map((v) => v[2]))

  // RD is x = oost, y = noord, z = hoogte. In three.js is y de hoogte.
  const lokaal = rd.map((v) => [v[0] - middenX, v[2] - bodem, middenY - v[1]])

  const posities = []
  const kleuren = []

  for (const object of Object.values(feature.CityObjects ?? {})) {
    if (object.type !== 'Building' && object.type !== 'BuildingPart') continue
    for (const g of object.geometry ?? []) {
      if (String(g.lod) !== '2.2') continue
      const vlakken = g.type === 'Solid' ? g.boundaries?.[0] ?? [] : g.boundaries ?? []
      for (const vlak of vlakken) {
        const buitenring = vlak?.[0]
        if (!Array.isArray(buitenring) || buitenring.length < 3) continue
        const { driehoeken, normaal } = trianguleer(buitenring, lokaal, earcut)
        // Horizontaal vlak = dak of grond, rechtopstaand vlak = gevel.
        const horizontaal = Math.abs(normaal[1]) > Math.abs(normaal[0]) + Math.abs(normaal[2])
        const kleur = horizontaal ? (normaal[1] > 0 ? KLEUR_DAK : KLEUR_GROND) : KLEUR_GEVEL
        for (const idx of driehoeken) {
          const v = lokaal[buitenring[idx]]
          posities.push(v[0], v[1], v[2])
          kleuren.push(kleur[0], kleur[1], kleur[2])
        }
      }
    }
  }

  if (!posities.length) return null

  return { posities, kleuren }
}
