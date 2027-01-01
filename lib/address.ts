// Nederland vraagt straat en huisnummer apart; Mollie, de ordermail en het pakketlabel krijgen één regel.
// Gedeeld door de afrekenpagina en functions/api/checkout.ts.

/** Staat ditzelfde huisnummer al achter de straat (automatisch ingevuld door de browser)? Dan straat en nummer los. */
function split(street: string, nr: string) {
  const num = nr.match(/^\d+/)?.[0];
  // shortcut: in een straat die zelf op een getal eindigt ("Karveel 12" in Lelystad) valt precies huisnummer 12 weg; los op zodra dat echt voorkomt.
  const m = num && street.match(new RegExp(`^(.*[^\\s,])[\\s,]+(${num}(?!\\d)[\\s/-]*[a-z]{0,3}[\\s/-]*\\d{0,4})$`, "i"));
  return m ? { name: m[1], number: m[2] } : null;
}

/** "Kerkstraat" + "12 A-3" → "Kerkstraat 12 A-3", nooit dubbel. Het langste nummer wint, zodat een toevoeging blijft. */
export function fullStreet(street: string, nr: string) {
  const found = split(street, nr);
  return `${found?.name ?? street} ${found && /^\d+$/.test(nr) ? found.number : nr}`.trim();
}

/** De straat zonder het huisnummer dat al in het eigen veld staat; een toevoeging die alleen hier staat blijft. */
export function streetOnly(street: string, nr: string) {
  const found = split(street, nr);
  const key = (s: string) => s.replace(/[\s/-]/g, "").toLowerCase();
  return found && key(nr).startsWith(key(found.number)) ? found.name : street;
}
