// Hoe ver een venster meekantelt met de muis (fx.js, startTilt). Los van de DOM, zodat het te testen is.
//
// x en y: de muis, van -0.5 (links, boven) tot 0.5 (rechts, onder). boxW, boxH en boxTop: het venster zoals het in de
// laag eromheen staat, zonder transform (offsetWidth, scrollHeight, offsetTop). viewW, viewH en scroll: die laag zelf
// (clientWidth, clientHeight, scrollTop). Geeft null als het venster niet kantelt.

// Graden van de ene rand van het scherm tot de andere.
export const BEREIK = 3

export function kantel({ x, y, boxW, boxH, boxTop, viewW, viewH, scroll }) {
  // Schermvullend (gsm, smal browservenster): er is geen ruimte rond het venster, kantelen duwt het alleen uit beeld.
  if (boxW >= viewW) return null
  // Past het venster op het scherm, dan kantelt het rond zijn eigen midden. Een hoger venster (een lang formulier, het
  // noodplan) kantelt naar verhouding minder, en rond het midden van wat je ziet: anders zwaait het andere eind tot
  // tientallen pixels mee met de muis en schuift de tekst onder je ogen weg.
  const hoog = boxH > viewH
  const k = BEREIK * (hoog ? viewH / boxH : 1)
  return {
    transform: `perspective(1400px) rotateY(${x * k}deg) rotateX(${-y * k}deg)`,
    origin: hoog ? `50% ${scroll + viewH / 2 - boxTop}px` : '',
  }
}
