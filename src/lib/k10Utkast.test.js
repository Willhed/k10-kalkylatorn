import { describe, it, expect } from 'vitest';
import { lasUtkast, sparaUtkast, rensaUtkast } from './k10Utkast.js';

const minne = () => {
  const data = new Map();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};

const UTKAST = {
  aktierAgda: 500,
  aktierTotalt: 1_000,
  lonesumma: 2_000_000,
  egenLon: 600_000,
  omkostnadsbelopp: 100_000,
  sparatUtrymme: 50_000,
  utdelning: 200_000,
  narstaendeTjanst: 40_000,
  orgnr: '556000-0100',
  villkorOk: true,
  ovrigaBolag: [{ namn: 'Bygg AB', andel: 60 }],
  dotterforetag: [{ orgnr: '165560000100', loner: 300_000, andel: 80, loneuttag: true }],
};

describe('k10Utkast', () => {
  it('ger tillbaka det som sparades', () => {
    const lagring = minne();
    sparaUtkast(UTKAST, lagring);
    expect(lasUtkast(lagring)).toEqual(UTKAST);
  });

  it('sparar aldrig personnummer eller namn', () => {
    const lagring = minne();
    sparaUtkast({
      ...UTKAST,
      personnummer: '19121212-1212',
      namn: 'Test Testsson',
      // Personnummer skrivet i fel fält
      orgnr: '121212-1212',
      dotterforetag: [{ ...UTKAST.dotterforetag[0], orgnr: '19121212-1212' }],
    }, lagring);
    const sparat = [...lagring.data.values()].join();
    expect(sparat).not.toContain('1212');
    expect(sparat).not.toContain('Testsson');
  });

  it('ger tomma fält för saknad eller trasig data', () => {
    const lagring = minne();
    const tomt = rensaUtkast(null);
    expect(lasUtkast(lagring)).toEqual(tomt);
    expect(lasUtkast(null)).toEqual(tomt);
    lagring.getItem = () => '{trasig';
    expect(lasUtkast(lagring)).toEqual(tomt);
    expect(rensaUtkast({ lonesumma: '5', egenLon: -1, ovrigaBolag: [null, { andel: 900 }] })).toEqual({
      ...tomt,
      ovrigaBolag: [{ namn: '', andel: 100 }],
    });
  });

  it('klarar att lagringen är spärrad', () => {
    const lagring = { getItem: () => { throw new Error(); }, setItem: () => { throw new Error(); } };
    expect(() => sparaUtkast(UTKAST, lagring)).not.toThrow();
    expect(lasUtkast(lagring)).toEqual(rensaUtkast(null));
  });
});
