import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHoldings, compare, blend } from '../js/calc.js';

const near = (a, b, tol = 0.0001) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);
const weightOf = (list, ticker) => list.find((h) => h.ticker === ticker).weight;

const fundA = [{ ticker: 'AAPL', weight: 50 }, { ticker: 'MSFT', weight: 30 }, { ticker: 'NVDA', weight: 20 }];
const fundB = [{ ticker: 'AAPL', weight: 40 }, { ticker: 'GOOG', weight: 35 }, { ticker: 'MSFT', weight: 25 }];

test('identical holdings overlap 100%', () => {
  const r = compare(fundA, fundA);
  near(r.overlap, 1);
  near(r.shared, 1);
  assert.deepEqual(r.uniqueA, []);
  assert.deepEqual(r.uniqueB, []);
});

test('no common tickers overlap 0%', () => {
  const r = compare([{ ticker: 'AAPL', weight: 60 }, { ticker: 'MSFT', weight: 40 }], [{ ticker: 'NVDA', weight: 50 }, { ticker: 'TSLA', weight: 50 }]);
  assert.equal(r.overlap, 0);
  assert.equal(r.shared, 0);
  assert.deepEqual(r.common, []);
});

test('overlap is the sum of the smaller weight: min(50,40) + min(30,25) = 65%, and 2 of 3 of A is shared', () => {
  const r = compare(fundA, fundB);
  near(r.overlap, 0.65);
  near(r.shared, 2 / 3);
  assert.deepEqual(r.common.map((c) => c.ticker), ['AAPL', 'MSFT']);
  assert.deepEqual(r.uniqueA.map((h) => h.ticker), ['NVDA']);
  assert.deepEqual(r.uniqueB.map((h) => h.ticker), ['GOOG']);
  assert.equal(r.uniqueB[0].weight, 35);
});

test('lists that only add to 50 are rescaled to 100 first, so the overlap is the same 65%', () => {
  // 25 + 15 + 10 = 50, rescaled gives 50 / 30 / 20.
  const half = [{ ticker: 'AAPL', weight: 25 }, { ticker: 'MSFT', weight: 15 }, { ticker: 'NVDA', weight: 10 }];
  near(compare(half, fundB).overlap, 0.65);
});

test('50/50 blend: AAPL 0.5 x 50 + 0.5 x 40 = 45, MSFT 27.5, NVDA 10, GOOG 17.5, summing to 100', () => {
  const b = blend(fundA, fundB, 50);
  near(weightOf(b, 'AAPL'), 45);
  near(weightOf(b, 'MSFT'), 27.5);
  near(weightOf(b, 'NVDA'), 10);
  near(weightOf(b, 'GOOG'), 17.5);
  near(b.reduce((s, h) => s + h.weight, 0), 100);
});

test('parser reads header, percent signs, tabs and semicolons, skips junk, and adds repeated tickers', () => {
  const parsed = parseHoldings('Ticker,Weight\nAAPL,50%\nmsft\t30\nbad line\nNVDA; 20\nAAPL,5');
  assert.deepEqual(parsed, [{ ticker: 'AAPL', weight: 55 }, { ticker: 'MSFT', weight: 30 }, { ticker: 'NVDA', weight: 20 }]);
  assert.deepEqual(parseHoldings(''), []);
});

test('realistic top-10 lists: S&P 500 fund vs Nasdaq-100 fund overlap 92.41%', () => {
  // A sums to 37.3, B to 48.7. Nine of A's ten are in B (Berkshire is not in B).
  // Smaller normalized weight for each shared stock, e.g. NVDA min(7.4/37.3, 9.1/48.7) = 18.69%.
  const spx = [['NVDA', 7.4], ['AAPL', 6.6], ['MSFT', 6.4], ['AMZN', 3.9], ['GOOGL', 2.2], ['GOOG', 1.8], ['META', 2.8], ['AVGO', 2.6], ['TSLA', 2.0], ['BRK.B', 1.6]]
    .map(([ticker, weight]) => ({ ticker, weight }));
  const ndx = [['NVDA', 9.1], ['MSFT', 8.3], ['AAPL', 7.9], ['AMZN', 5.2], ['AVGO', 4.1], ['META', 3.8], ['TSLA', 3.3], ['GOOGL', 2.6], ['GOOG', 2.4], ['COST', 2.0]]
    .map(([ticker, weight]) => ({ ticker, weight }));
  const r = compare(spx, ndx);
  near(r.overlap, 0.9241, 0.0002);
  near(r.shared, 0.9);
  assert.deepEqual(r.uniqueA.map((h) => h.ticker), ['BRK.B']);
});
