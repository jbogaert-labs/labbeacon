// Staat een eigenschap er twee keer, met en zonder -webkit-, dan komt -webkit- eerst. Andersom gooit de minifier van
// Vite 8 (Lightning CSS) de standaard weg: "backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px)" werd in de
// build alleen "-webkit-backdrop-filter", en Chrome en Firefox kennen die niet. De vervaging achter elke kaart was dan
// weg zonder dat een test het zag.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const SRC = fileURLToPath(new URL('..', import.meta.url))

function bestanden(dir, uit = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) bestanden(p, uit)
    else if (/\.(css|svelte)$/.test(f)) uit.push(p)
  }
  return uit
}

// De stijlregels van een bestand, zonder commentaar: van een .svelte-bestand alleen wat tussen <style> staat.
export function stijl(naam, tekst) {
  const css = naam.endsWith('.svelte') ? [...tekst.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n') : tekst
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

// Elke eigenschap die na haar eigen standaardvorm nog eens met een voorvoegsel komt: [eigenschap, blok].
export function verkeerdeVolgorde(css) {
  const fout = []
  for (const blok of css.matchAll(/\{([^{}]*)\}/g)) {
    const namen = [...blok[1].matchAll(/(?:^|;)\s*(-(?:webkit|moz|ms)-)?([a-z-]+)\s*:/g)].map((m) => [m[1] ?? '', m[2]])
    namen.forEach(([voor, naam], i) => {
      if (voor && namen.slice(0, i).some(([v, n]) => !v && n === naam)) fout.push([voor + naam, blok[1].trim()])
    })
  }
  return fout
}

test('de controle zelf ziet de verkeerde volgorde, ook achter commentaar', () => {
  assert.deepEqual(verkeerdeVolgorde('.a { backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px) }').map((f) => f[0]),
    ['-webkit-backdrop-filter'])
  assert.deepEqual(verkeerdeVolgorde('.a { -webkit-backdrop-filter: blur(2px); backdrop-filter: blur(2px) }'), [])
  assert.deepEqual(verkeerdeVolgorde(stijl('x.svelte', '<p>hoi</p><style>.a { /* uitleg; */ mask: none;\n -webkit-mask: none }</style>'))
    .map((f) => f[0]), ['-webkit-mask'])
  // Alleen met voorvoegsel (geen standaardvorm ernaast) is geen fout.
  assert.deepEqual(verkeerdeVolgorde('.a { -webkit-tap-highlight-color: transparent; color: red }'), [])
})

test('-webkit- staat altijd voor de standaardeigenschap', () => {
  const fout = []
  for (const f of bestanden(SRC)) {
    for (const [naam, blok] of verkeerdeVolgorde(stijl(f, readFileSync(f, 'utf8')))) {
      fout.push(`${relative(SRC, f)}: ${naam} staat na de standaardeigenschap in { ${blok.slice(0, 120)} }`)
    }
  }
  assert.deepEqual(fout, [])
})
