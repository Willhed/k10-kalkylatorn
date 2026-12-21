import { describe, it, expect } from 'vitest';
import { parseNumber } from './numberInput.js';

describe('parseNumber', () => {
  it.each([
    ['1500000', 1_500_000],
    ['1 500 000 kr', 1_500_000],
    ['1\u00a0500\u00a0000\u00a0kr', 1_500_000],
    ['1.500.000', 1_500_000],
    ['1,500,000', 1_500_000],
    ['1.500.000,50', 1_500_000.5],
    ['1,500,000.50', 1_500_000.5],
    ['1.000', 1_000],
    ['1500,50', 1_500.5],
    ['0,500', 0.5],
    ['1,5 mkr', 1_500_000],
    ['1.500 mkr', 1_500_000],
    ['2 miljoner', 2_000_000],
    ['750 tkr', 750_000],
    ['1.500 tkr', 1_500_000],
    ['500:-', 500],
  ])('tolkar beloppet %s', (text, varde) => {
    expect(parseNumber(text)).toBe(varde);
  });

  it.each([['33,25 %', 33.25], ['33.333', 33.333], ['25', 25]])('tolkar procenttalet %s', (text, varde) => {
    expect(parseNumber(text, { decimaltal: true })).toBe(varde);
  });

  it.each(['', 'abc', '-5', '1.50.000', '1,5 x', '12abc'])('avvisar "%s"', (text) => {
    expect(parseNumber(text)).toBeNaN();
  });
});
