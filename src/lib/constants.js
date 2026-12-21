// Värden per utdelningsår (= beskattningsår). Gränsbeloppet räknas på
// föregående års inkomstbasbelopp (IBB) och statslåneräntan (SLR) den
// 30 november föregående år.
export const AR_VARDEN = {
  2026: { ibb: 80_600, slr: 0.0255 }, // IBB 2025, SLR 30 nov 2025
  2027: { ibb: 83_400, slr: 0.0288 }, // IBB 2026, SLR 30 nov 2026
};

// Panelen och steg 1-2 planerar utdelning, medan steg 3 deklarerar året som gått. Under
// våren är det två olika år, så de ställs in var för sig.
//
// Vid årsskiftet: lägg till det nya året i AR_VARDEN, UTDELNINGSAR_VAL och UTDELNINGSAR.
// När Skatteverket publicerat nästa års fältnamnstabell: uppdatera K10_BLANKETTER,
// fältkoderna i k10.js och DEKLARATIONSAR.
export const UTDELNINGSAR_VAL = [2026, 2027];
export const UTDELNINGSAR = 2027; // förvalt i panelen
export const DEKLARATIONSAR = 2026; // inkomståret som steg 3 gör K10 för

// Grundbelopp: 4 × IBB
export const GRUNDBELOPP_FACTOR = 4;

// Löneavdrag: 8 × IBB
export const LONEAVDRAG_FACTOR = 8;

// Lönebaserat utrymme: 50% av (löneunderlag - löneavdrag)
export const LONEBASERAT_PERCENTAGE = 0.50;

// Cap: max 50 × ägarens kontanta ersättning
export const LONEBASERAT_CAP_FACTOR = 50;

// Ränta på omkostnadsbelopp: (omkostnadsbelopp - 100 000) × (SLR + 9%)
export const RANTA_TILLAGG = 0.09;
export const OMKOSTNAD_TRÖSKEL = 100_000;

// Skattesatser
export const KAPITALSKATT = 0.20;           // 20% inom gränsbelopp
export const PROGRESSIV_SKATT_APPROX = 0.50; // ~50% över gränsbelopp (approximation)

// K10-blanketten per utdelningsår, enligt Skatteverkets fältnamnstabell
// (SKV 269, K10_SKV2110-39-04-26-01). Taket i p. 2.3 är 90 × IBB för utdelningsåret.
export const K10_BLANKETTER = {
  2026: { blankettblock: 'K10-2026P4', takTjanstUtdelning: 7_506_000 },
};
export const K10_BLANKETT = K10_BLANKETTER[DEKLARATIONSAR];

/**
 * Årsvärden för en utdelning eller K10 ett visst år.
 *
 * @param {number} ar - Utdelningsår (= inkomstår)
 * @returns {object} ar, loneAr (året före, vars löner räknas), ibb och rantaProcent
 */
export function arsvarden(ar) {
  const { ibb, slr } = AR_VARDEN[ar];
  return { ar, loneAr: ar - 1, ibb, rantaProcent: slr + RANTA_TILLAGG };
}
