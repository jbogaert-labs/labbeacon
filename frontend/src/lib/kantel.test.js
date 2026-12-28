import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kantel, BEREIK } from './kantel.js'

// Een venster van 640 x 500 op een scherm van 1400 x 900, 54 px van boven.
const past = { boxW: 640, boxH: 500, boxTop: 54, viewW: 1400, viewH: 900, scroll: 0 }

test('kantel: een venster dat op het scherm past, kantelt rond zijn eigen midden', () => {
  assert.deepEqual(kantel({ ...past, x: 0.5, y: -0.5 }),
    { transform: `perspective(1400px) rotateY(${0.5 * BEREIK}deg) rotateX(${0.5 * BEREIK}deg)`, origin: '' })
  assert.deepEqual(kantel({ ...past, x: 0, y: 0 }), { transform: 'perspective(1400px) rotateY(0deg) rotateX(0deg)', origin: '' })
})

test('kantel: een schermvullend venster kantelt niet', () => {
  // gsm: het venster is even breed als de laag eromheen.
  assert.equal(kantel({ x: 0.3, y: 0.2, boxW: 393, boxH: 5000, boxTop: 0, viewW: 393, viewH: 852, scroll: 0 }), null)
  // een korte vraag blijft op de gsm een kaart met rand: die mag wel.
  assert.notEqual(kantel({ x: 0.3, y: 0.2, boxW: 369, boxH: 200, boxTop: 110, viewW: 393, viewH: 852, scroll: 0 }), null)
})

// De diepte van een punt op afstand d (px) van het draaipunt, bij een rotatie van `graden`.
const diepte = (d, graden) => d * Math.sin(graden * Math.PI / 180)
const hoek = (r) => Number(/rotateX\((-?[\d.e-]+)deg\)/.exec(r.transform)[1])

test('kantel: een hoog venster kantelt minder en rond het midden van wat je ziet', () => {
  // Het noodplan: 5000 px hoog, 2000 px naar beneden gescrold.
  const lang = { boxW: 860, boxH: 5000, boxTop: 54, viewW: 1400, viewH: 900, scroll: 2000 }
  const r = kantel({ ...lang, x: 0, y: -0.5 })
  // Het draaipunt ligt op het midden van het scherm, gemeten vanaf de bovenkant van het venster.
  assert.equal(r.origin, `50% ${2000 + 450 - 54}px`)
  assert.equal(hoek(r), 0.5 * BEREIK * 900 / 5000)
  // Het verste eind (bijna 5000 px verder) komt daardoor nooit merkbaar dichterbij dan de rand van een venster dat op
  // het scherm past: de diepte blijft onder schermhoogte x volle hoek (in radialen), hoe lang het venster ook is.
  const max = 900 * (0.5 * BEREIK * Math.PI / 180)
  for (const boxH of [901, 1924, 5000, 40000]) {
    for (const scroll of [0, boxH / 2, boxH - 900]) {
      const k = kantel({ ...lang, boxH, scroll, x: 0.5, y: 0.5 })
      assert.ok(Math.abs(diepte(boxH, hoek(k))) <= max + 1e-9, `boxH ${boxH}`)
    }
  }
})

test('kantel: net op de grens verandert er niets', () => {
  // Precies schermhoog: nog rond het eigen midden, op volle hoek.
  const r = kantel({ ...past, boxH: 900, x: 0, y: 0.5 })
  assert.equal(r.origin, '')
  assert.equal(hoek(r), -0.5 * BEREIK)
})
