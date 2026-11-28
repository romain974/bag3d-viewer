# 3D BAG Viewer

Vul een postcode en huisnummer in en bekijk het gebouw in 3D. De vorm komt rechtstreeks uit de
officiële **BAG** en **3D BAG** van het Kadaster en de TU Delft.

Eén HTML-pagina, geen build, geen server, geen account.

**Live:** https://romain974.github.io/bag3d-viewer/

## Wat het doet

1. Je vult een postcode en huisnummer in.
2. De [PDOK Locatieserver](https://www.pdok.nl/) zoekt het officiële adres op.
3. De [3D BAG API](https://api.3dbag.nl/) levert het pand als CityJSON.
4. De LOD2.2-vlakken worden getrianguleerd en met [three.js](https://threejs.org/) getekend.

Je kunt het model draaien, zoomen en verschuiven.

## Wat het niet doet

Dit is een viewer, geen meetmodule. Er worden geen oppervlaktes, hellingen, hoogtes of andere
gegevens berekend of getoond. De module geeft alleen posities en kleuren terug — precies wat een
renderer nodig heeft.

## Bestanden

| Bestand | Wat het is |
| --- | --- |
| `index.html` | De hele pagina: invoer, three.js-scene, opmaak. |
| `bag3d.mjs` | De data-laag: adres opzoeken, pand ophalen, vlakken trianguleren. Geen afhankelijkheden. |
| `test.mjs` | Controleert de keten tegen de echte API's met vier adressen. |

`bag3d.mjs` krijgt de triangulatiefunctie mee als parameter, zodat hetzelfde bestand in de browser
(earcut van een CDN) en in Node (earcut uit `node_modules`) werkt.

## Zelf draaien

```bash
npm install
npm test        # controleert vier adressen tegen de echte API's
npm run serve   # serveert de pagina op localhost
```

Of open `index.html` via een eigen webserver. Rechtstreeks vanaf het bestandssysteem werkt niet:
ES-modules en de API's hebben een `http(s)`-origin nodig.

## Bronnen en licentie

- **BAG** — Kadaster, Basisregistratie Adressen en Gebouwen.
- **3D BAG** — Kadaster en TU Delft, gebouwen in LoD 2.2, onder
  [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **PDOK Locatieserver** — adresopzoeking.

Bij hergebruik van de data is naamsvermelding verplicht: *Kadaster (BAG) & 3D BAG (TU Delft), CC-BY 4.0*.

De code in deze repository staat onder de [MIT-licentie](LICENSE).

## Verder rekenen

Deze viewer toont alleen de vorm van een gebouw. Wil je de oppervlakte, de helling en de kosten van
een dak weten, met de ISDE-subsidie erbij? Dat doet de gratis 3D-dakscan op
**[dakberekenen.nl](https://dakberekenen.nl/)**.
