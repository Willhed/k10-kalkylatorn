// Gemensam hantering av sifferfält: användaren skriver fritt, värdet tolkas,
// begränsas och formateras när fältet lämnas.

export function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

const MULTIPLAR = { mkr: 1e6, mnkr: 1e6, miljon: 1e6, miljoner: 1e6, tkr: 1e3, tusen: 1e3 };

/**
 * Tolka ett tal som användaren har skrivit. Klarar mellanslag, punkt och komma som
 * tusentalsavgränsare, decimaler, "kr", "%", "tkr" och "mkr".
 *
 * Ett ensamt skiljetecken följt av exakt tre siffror är tvetydigt: "1.500" är 1 500 i ett
 * beloppsfält men 1,5 i ett procentfält och i "1.500 mkr".
 *
 * @param {string} str
 * @param {object} [val]
 * @param {boolean} [val.decimaltal] - Fältet tar decimaler, t.ex. procent
 * @returns {number} NaN om texten inte går att tolka
 */
export function parseNumber(str, { decimaltal = false } = {}) {
  const match = str
    .toLowerCase()
    .replace(/\s/g, '')
    .match(/^(\d[\d.,]*?)(mkr|mnkr|miljoner|miljon|tkr|tusen|kronor|kr|sek|:-|%)?$/);
  if (!match) return NaN;
  const [, tal, enhet] = match;
  const faktor = MULTIPLAR[enhet] ?? 1;

  let normaliserat;
  if (/^\d+$/.test(tal)) {
    normaliserat = tal;
  } else if (/^\d+[.,]\d+$/.test(tal)) {
    const tusental = /^[1-9]\d{0,2}[.,]\d{3}$/.test(tal) && !decimaltal && faktor !== 1e6;
    normaliserat = tal.replace(/[.,]/, tusental ? '' : '.');
  } else if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(tal)) {
    normaliserat = tal.replaceAll('.', '').replace(',', '.');
  } else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(tal)) {
    normaliserat = tal.replaceAll(',', '');
  } else {
    return NaN;
  }
  return Number(normaliserat) * faktor;
}

export function roundTo(val, decimals) {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

export function handleBlur(e, min, max, setter, formatter, decimals = 0) {
  const val = parseNumber(e.target.value, { decimaltal: decimals > 0 });
  if (isNaN(val)) {
    aterstall(e);
    return;
  }
  const clamped = clamp(roundTo(val, decimals), min, max);
  setter(clamped);
  e.target.value = formatter(clamped);
}

// Gick texten inte att tolka visas det senaste giltiga värdet igen, så att fältet
// alltid visar det som beräkningen använder
export function aterstall(e) {
  e.target.value = e.target.dataset.senaste ?? '';
}

export function handleFocus(e) {
  e.target.dataset.senaste = e.target.value;
  e.target.select();
}

export function handleKeydown(e) {
  if (e.key === 'Enter') {
    e.target.blur();
  }
}
