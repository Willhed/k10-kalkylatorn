import { describe, it, expect } from 'vitest';
import { AR_VARDEN, UTDELNINGSAR, UTDELNINGSAR_VAL, DEKLARATIONSAR, K10_BLANKETTER, arsvarden } from './constants.js';

describe('årsvärden', () => {
  it.each(UTDELNINGSAR_VAL)('har alla värden ifyllda för utdelningsåret %i', (ar) => {
    // Faller om ett år läggs till innan t.ex. statslåneräntan är fastställd
    const varden = AR_VARDEN[ar];
    expect(varden, `AR_VARDEN saknar ${ar}`).toBeDefined();
    expect(varden.ibb).toBeGreaterThan(0);
    expect(varden.slr, `Statslåneräntan för ${ar} är inte ifylld`).toBeTypeOf('number');
  });

  it('har förvalt utdelningsår och deklarationsår bland de valbara åren', () => {
    // Knappen från steg 3 till jämförelsen ställer panelen på deklarationsåret
    expect(UTDELNINGSAR_VAL).toContain(UTDELNINGSAR);
    expect(UTDELNINGSAR_VAL).toContain(DEKLARATIONSAR);
  });

  it('har K10-blankettens värden för deklarationsåret', () => {
    // Fältkoder och blankettblock kommer från Skatteverkets SKV 269 för året
    const k10 = K10_BLANKETTER[DEKLARATIONSAR];
    expect(k10, `K10_BLANKETTER saknar ${DEKLARATIONSAR}`).toBeDefined();
    expect(k10.blankettblock).toBe(`K10-${DEKLARATIONSAR}P4`);
    // Taket är 90 × IBB för inkomståret, som är nästa års IBB-värde i AR_VARDEN
    expect(k10.takTjanstUtdelning).toBe(90 * AR_VARDEN[DEKLARATIONSAR + 1].ibb);
  });

  it('ger Skatteverkets belopp för 2026 och 2027', () => {
    expect(arsvarden(2026)).toMatchObject({ loneAr: 2025, ibb: 322_400 / 4 });
    expect(arsvarden(2026).rantaProcent).toBeCloseTo(0.1155, 10);
    expect(arsvarden(2027)).toMatchObject({ loneAr: 2026, ibb: 333_600 / 4 });
    expect(arsvarden(2027).rantaProcent).toBeCloseTo(0.1188, 10);
  });
});
