import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CURRENCIES, convertAmount, parseUsdAmount } from './currency.ts';

/** Extracts the numeric value from a formatted amount, ignoring grouping. */
function numericValue(formatted: string): number {
  return Number(formatted.replace(/[^0-9.-]/g, ''));
}

describe('CURRENCIES', () => {
  it('defines a positive rate and a symbol for every currency', () => {
    for (const config of Object.values(CURRENCIES)) {
      assert.ok(config.rateToUSD > 0, `${config.code} rate must be positive`);
      assert.ok(config.symbol.length > 0, `${config.code} must have a symbol`);
      assert.ok(config.name.length > 0, `${config.code} must have a name`);
    }
  });

  it('uses USD as the base currency', () => {
    assert.equal(CURRENCIES.USD.rateToUSD, 1);
  });
});

describe('convertAmount', () => {
  it('leaves USD amounts unchanged apart from formatting', () => {
    const formatted = convertAmount(250, 'USD');
    assert.ok(formatted.startsWith('$'));
    assert.equal(numericValue(formatted), 250);
  });

  it('converts using the configured rate', () => {
    const formatted = convertAmount(100, 'EUR');
    assert.ok(formatted.startsWith('€'));
    assert.equal(numericValue(formatted), Math.round(100 * CURRENCIES.EUR.rateToUSD));
  });

  it('converts to INR for Indian travellers', () => {
    const formatted = convertAmount(100, 'INR');
    assert.ok(formatted.startsWith('₹'));
    assert.equal(numericValue(formatted), Math.round(100 * CURRENCIES.INR.rateToUSD));
  });

  it('rounds JPY to whole yen with no decimal places', () => {
    const formatted = convertAmount(100, 'JPY');
    assert.ok(formatted.startsWith('¥'));
    assert.ok(!formatted.includes('.'), 'JPY amounts should not show decimals');
    assert.equal(numericValue(formatted), Math.round(100 * CURRENCIES.JPY.rateToUSD));
  });

  it('handles a zero amount', () => {
    assert.equal(numericValue(convertAmount(0, 'GBP')), 0);
  });
});

describe('parseUsdAmount', () => {
  it('parses a plain number', () => {
    assert.equal(parseUsdAmount('1200'), 1200);
  });

  it('parses amounts with currency symbols and grouping commas', () => {
    assert.equal(parseUsdAmount('$1,250.50'), 1250.5);
    assert.equal(parseUsdAmount('₹84,200'), 84200);
  });

  it('parses the first number in surrounding text', () => {
    assert.equal(parseUsdAmount('Budget: 300 USD per day'), 300);
  });

  it('returns 0 for empty or number-free input', () => {
    assert.equal(parseUsdAmount(''), 0);
    assert.equal(parseUsdAmount('no numbers here'), 0);
  });
});
