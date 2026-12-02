// UI wiring for ETF Overlap Checker.
import { $, readForm, onInput, pct, num, kpis, table, ready } from './ui.js';
import { barChart } from './chart.js';
import { parseHoldings, compare, blend } from './calc.js';

const sumWeights = (list) => list.reduce((s, h) => s + h.weight, 0) / 100;

function render() {
  const x = readForm($('#inputs'));
  const A = parseHoldings(x.a);
  const B = parseHoldings(x.b);

  if (!A.length || !B.length) {
    kpis($('#kpis'), [{ label: 'Weight overlap', value: 'n/a', tone: '' }]);
    $('#verdict').textContent = 'Paste a holdings list with a ticker and a weight on each line, for both funds.';
    table($('#table'), ['Ticker', 'Fund A', 'Fund B', 'Shared weight'], [], { num: [1, 2, 3] });
    table($('#unique'), ['Only in fund A', 'Weight', 'Only in fund B', 'Weight'], [], { num: [1, 3] });
    table($('#blend'), ['Ticker', 'Combined weight'], [], { num: [1] });
    return;
  }

  const r = compare(A, B);
  const count = r.common.length + r.uniqueA.length;

  kpis($('#kpis'), [
    { label: 'Weight overlap', value: pct(r.overlap, 1), tone: 'main' },
    { label: 'Holdings shared', value: `${num(r.common.length)} of ${num(count)}` },
    { label: 'Only in fund A', value: pct(sumWeights(r.uniqueA), 1) },
    { label: 'Only in fund B', value: pct(sumWeights(r.uniqueB), 1) },
  ]);

  $('#verdict').textContent = r.overlap >= 0.7
    ? `Very high overlap. ${pct(r.overlap, 1)} of the money sits in the same stocks in both funds, so holding both mostly doubles one exposure.`
    : r.overlap >= 0.3
      ? `Moderate overlap. ${pct(r.overlap, 1)} of the weight is shared, and the rest adds genuinely different stocks.`
      : `Low overlap. Only ${pct(r.overlap, 1)} of the weight is shared, so the two funds hold largely different companies.`;

  barChart($('#chart'), {
    labels: r.common.map((c) => c.ticker),
    series: [
      { name: 'Fund A', data: r.common.map((c) => c.wA), color: 'var(--accent)' },
      { name: 'Fund B', data: r.common.map((c) => c.wB), color: '#94a3b8' },
    ],
    y: (v) => pct(v / 100, 1),
  });

  table($('#table'), ['Ticker', 'Fund A', 'Fund B', 'Shared weight'],
    r.common.map((c) => [c.ticker, pct(c.wA / 100, 2), pct(c.wB / 100, 2), pct(c.min / 100, 2)]),
    { num: [1, 2, 3] });

  const rows = Math.max(r.uniqueA.length, r.uniqueB.length, 1);
  const cell = (list, i, f) => (list[i] ? f(list[i]) : '');
  table($('#unique'), ['Only in fund A', 'Weight', 'Only in fund B', 'Weight'],
    Array.from({ length: Math.min(rows, 8) }, (_, i) => [
      cell(r.uniqueA, i, (h) => h.ticker), cell(r.uniqueA, i, (h) => pct(h.weight / 100, 2)),
      cell(r.uniqueB, i, (h) => h.ticker), cell(r.uniqueB, i, (h) => pct(h.weight / 100, 2)),
    ]),
    { num: [1, 3] });

  const split = Math.min(100, Math.max(0, x.split));
  const combined = blend(A, B, split);
  table($('#blend'), ['Ticker', `Combined weight at ${num(split, 0)}% in fund A`],
    combined.slice(0, 12).map((h) => [h.ticker, pct(h.weight / 100, 2)]),
    { num: [1] });
}

onInput($('#inputs'), render);
render();
ready();
