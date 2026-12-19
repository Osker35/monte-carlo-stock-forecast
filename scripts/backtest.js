// Rolling out-of-sample backtest behind Table 1 and Table 2.
// Usage: node scripts/backtest.js   (after python scripts/fetch_data.py)
const fs = require('fs');
const path = require('path');
const S = require('../sim.js');

const root = path.join(__dirname, '..');
const LOOKBACK = 252, STRIDE = 10, PATHS = 2000;
const out = {};

const autocorr = (a, lag) => {
  const m = a.reduce((s, x) => s + x, 0) / a.length;
  let num = 0, den = 0;
  for (let i = 0; i < a.length; i++) { den += (a[i] - m) ** 2; if (i >= lag) num += (a[i] - m) * (a[i - lag] - m); }
  return num / den;
};

for (const ticker of ['NVDA', 'KO']) {
  const rows = S.parseCSV(fs.readFileSync(path.join(root, 'data', ticker + '.csv'), 'utf8'));
  const p = rows.map(r => r.p);
  const { r, mu, sd } = S.fit(p);
  const n = r.length;
  const res = {
    rows: rows.length, start: rows[0].d, end: rows[rows.length - 1].d,
    annDrift: mu * 252, annVol: sd * Math.sqrt(252),
    skew: r.reduce((a, x) => a + ((x - mu) / sd) ** 3, 0) / n,
    kurt: r.reduce((a, x) => a + ((x - mu) / sd) ** 4, 0) / n - 3,
    ac1: autocorr(r, 1), ac1sq: autocorr(r.map(x => (x - mu) ** 2), 1),
    tails4: r.filter(x => Math.abs(x - mu) > 4 * sd).length,
    tails4Normal: n * 6.334e-5, // P(|Z| > 4) under a normal distribution
    bt: {}
  };
  for (const method of ['gbm', 'bootstrap']) for (const H of [21, 63]) {
    let inside = 0, cnt = 0, pathIn = 0, pathN = 0, below = 0, above = 0, eAvg = 0, eNaive = 0;
    for (let o = LOOKBACK; o + H < p.length; o += STRIDE) {
      const s = S.simulate(p.slice(o - LOOKBACK, o + 1), { steps: H, paths: PATHS, seed: o, method });
      const a = p[o + H];
      cnt++;
      if (a < s.p5[H]) below++; else if (a > s.p95[H]) above++; else inside++;
      for (let t = 1; t <= H; t++) { pathN++; if (p[o + t] >= s.p5[t] && p[o + t] <= s.p95[t]) pathIn++; }
      eAvg += Math.log(a / s.mean[H]) ** 2;
      eNaive += Math.log(a / p[o]) ** 2;
    }
    res.bt[method + H] = {
      n: cnt, coverage: inside / cnt, below: below / cnt, above: above / cnt,
      pathCoverage: pathIn / pathN, rmseAvg: Math.sqrt(eAvg / cnt), rmseNaive: Math.sqrt(eNaive / cnt)
    };
  }
  out[ticker] = res;
  console.log(ticker, Object.fromEntries(Object.entries(res.bt).map(([k, v]) => [k, (v.coverage * 100).toFixed(1) + '%'])));
}
fs.mkdirSync(path.join(root, 'results'), { recursive: true });
fs.writeFileSync(path.join(root, 'results', 'backtest.json'), JSON.stringify(out, null, 1) + '\n');
console.log('Wrote results/backtest.json');
