// Steg 3 sparas i sessionStorage så att uppgifterna finns kvar när sidan laddas om.
// Lagringen stannar i webbläsarfliken och försvinner när den stängs.
//
// Personnummer och namn sparas aldrig. Organisationsnummer sparas bara när de är giltiga,
// så att ett personnummer i fel fält inte följer med.
import { DEKLARATIONSAR } from './constants.js';
import { normaliseraOrgnr } from './k10.js';

// Året ingår i nyckeln: uppgifterna gäller bara det årets K10
const NYCKEL = `k10-utkast-${DEKLARATIONSAR}`;

const BELOPP = ['aktierAgda', 'aktierTotalt', 'lonesumma', 'egenLon', 'omkostnadsbelopp', 'sparatUtrymme', 'utdelning', 'narstaendeTjanst'];

const belopp = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
const andel = (v) => (Number.isFinite(v) && v > 0 && v <= 100 ? v : 100);
const text = (v) => (typeof v === 'string' ? v : '');
const orgnr = (v) => (normaliseraOrgnr(text(v)) ? v : '');
const lista = (v) => (Array.isArray(v) ? v.filter((rad) => rad && typeof rad === 'object') : []);

/**
 * Behåll bara kända fält med rimliga värden. Används både när utkastet sparas och när det
 * läses, så att inget annat hamnar i lagringen och trasig data inte når beräkningen.
 */
export function rensaUtkast(u) {
  const kalla = u && typeof u === 'object' ? u : {};
  return {
    ...Object.fromEntries(BELOPP.map((falt) => [falt, belopp(kalla[falt])])),
    orgnr: orgnr(kalla.orgnr),
    villkorOk: kalla.villkorOk === true,
    ovrigaBolag: lista(kalla.ovrigaBolag).map((b) => ({ namn: text(b.namn), andel: andel(b.andel) })),
    dotterforetag: lista(kalla.dotterforetag).map((d) => ({
      orgnr: orgnr(d.orgnr),
      loner: belopp(d.loner),
      andel: andel(d.andel),
      loneuttag: d.loneuttag === true,
    })),
  };
}

// Lagringen kan vara avstängd i webbläsaren; då fungerar steg 3 ändå, men utan att minnas
const sessionLagring = () => {
  try {
    return globalThis.window?.sessionStorage ?? null;
  } catch {
    return null;
  }
};

export function lasUtkast(lagring = sessionLagring()) {
  try {
    return rensaUtkast(JSON.parse(lagring?.getItem(NYCKEL) ?? 'null'));
  } catch {
    return rensaUtkast(null);
  }
}

export function sparaUtkast(utkast, lagring = sessionLagring()) {
  try {
    lagring?.setItem(NYCKEL, JSON.stringify(rensaUtkast(utkast)));
  } catch {
    // Full eller spärrad lagring: uppgifterna finns kvar på sidan tills den laddas om
  }
}
