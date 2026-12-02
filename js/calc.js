// ETF overlap: how much of two holdings lists are the same stocks. Pure math, no DOM: unit-tested in Node.
// Weights are percents. Each list is rescaled to sum to 100 first, so top-10 lists compare fairly.

/** Parse "ticker, weight" lines (comma, tab or semicolon separated). Header and bad lines are skipped; repeats add up. */
export function parseHoldings(text) {
  const byTicker = new Map();
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const cells = line.split(/[,\t;]/).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cells.length < 2) continue;
    const ticker = cells[0].toUpperCase();
    const weight = Number(cells[1].replace(/[%\s]/g, ''));
    if (!ticker || !Number.isFinite(weight) || weight <= 0) continue;
    byTicker.set(ticker, (byTicker.get(ticker) ?? 0) + weight);
  }
  return [...byTicker].map(([ticker, weight]) => ({ ticker, weight }));
}

/** Rescale weights so they sum to 100. Empty or zero-weight input gives an empty list. */
export function normalize(list) {
  const total = list.reduce((s, h) => s + h.weight, 0);
  if (!(total > 0)) return [];
  return list.map((h) => ({ ticker: h.ticker, weight: (h.weight / total) * 100 }));
}

const byWeight = (x, y) => y.weight - x.weight || x.ticker.localeCompare(y.ticker);

/**
 * Compare two funds. overlap = sum over common tickers of min(wA, wB), as a fraction (0.65 = 65%).
 * shared = share of fund A's holdings that also appear in fund B (count based, as a fraction).
 */
export function compare(listA, listB) {
  const A = normalize(listA);
  const B = normalize(listB);
  const wB = new Map(B.map((h) => [h.ticker, h.weight]));
  const common = A.filter((h) => wB.has(h.ticker))
    .map((h) => ({ ticker: h.ticker, wA: h.weight, wB: wB.get(h.ticker), min: Math.min(h.weight, wB.get(h.ticker)) }))
    .sort((x, y) => y.min - x.min || x.ticker.localeCompare(y.ticker));
  const inA = new Set(A.map((h) => h.ticker));
  return {
    overlap: common.reduce((s, c) => s + c.min, 0) / 100,
    shared: A.length ? common.length / A.length : 0,
    common,
    uniqueA: A.filter((h) => !wB.has(h.ticker)).sort(byWeight),
    uniqueB: B.filter((h) => !inA.has(h.ticker)).sort(byWeight),
  };
}

/**
 * Combined exposure when splitA percent of the money is in fund A and the rest in fund B.
 * Returns every ticker in either fund with its share of the combined portfolio (sums to 100).
 */
export function blend(listA, listB, splitA) {
  const s = Math.min(100, Math.max(0, splitA ?? 50)) / 100;
  const weights = new Map();
  for (const h of normalize(listA)) weights.set(h.ticker, (weights.get(h.ticker) ?? 0) + s * h.weight);
  for (const h of normalize(listB)) weights.set(h.ticker, (weights.get(h.ticker) ?? 0) + (1 - s) * h.weight);
  return [...weights].map(([ticker, weight]) => ({ ticker, weight })).sort(byWeight);
}
