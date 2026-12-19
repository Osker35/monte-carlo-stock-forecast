// Monte Carlo price forecast: data parsing, fitting and simulation.
// Pure functions, no DOM, so they can be tested with node.

// Parse a CSV of prices. Accepts Yahoo Finance downloads (Date,Open,High,Low,Close,Adj Close,Volume)
// or any file whose first column is a date and that has a close/price column.
function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return [];
  const split = l => l.split(/[,;\t]/).map(s => s.trim().replace(/^"|"$/g, ''));
  let head = split(lines[0]);
  const hasHeader = !/^\d/.test(head[0]) || isNaN(parseFloat(head[head.length - 1]));
  let col = -1;
  if (hasHeader) {
    const h = head.map(s => s.toLowerCase());
    col = h.findIndex(s => /adj.*close/.test(s));
    if (col < 0) col = h.findIndex(s => /close|price|last/.test(s));
  }
  const rows = [];
  for (const l of lines.slice(hasHeader ? 1 : 0)) {
    const c = split(l);
    let ci = col;
    if (ci < 0) { ci = c.length - 1; while (ci > 0 && isNaN(parseFloat(c[ci]))) ci--; }
    const p = parseFloat(String(c[ci]).replace(/[$\s]/g, ''));
    const d = c[0];
    if (!d || !isFinite(p) || p <= 0) continue;
    rows.push({ d, p });
  }
  rows.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  return rows;
}

// Small seeded random generator so a run can be repeated.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand) {
  let u = 0;
  while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

// Log returns and their average (drift) and standard deviation (volatility) per step.
function fit(prices) {
  const r = [];
  for (let i = 1; i < prices.length; i++) r.push(Math.log(prices[i] / prices[i - 1]));
  const n = r.length;
  const mu = r.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(r.reduce((a, b) => a + (b - mu) ** 2, 0) / Math.max(1, n - 1));
  return { r, mu, sd };
}

function quantile(sorted, q) {
  const i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

// Simulate future price paths.
// method "gbm": each step's log return is drawn from a normal curve with the fitted drift and volatility.
// method "bootstrap": each step replays a randomly picked real past return.
function simulate(prices, { steps, paths, method = 'gbm', seed = 1 }) {
  const { r, mu, sd } = fit(prices);
  const rand = mulberry32(seed);
  const s0 = prices[prices.length - 1];
  const all = [];
  for (let k = 0; k < paths; k++) {
    const p = new Float64Array(steps + 1);
    p[0] = s0;
    let x = s0;
    for (let t = 1; t <= steps; t++) {
      const step = method === 'bootstrap' ? r[Math.floor(rand() * r.length)] : mu + sd * gaussian(rand);
      x *= Math.exp(step);
      p[t] = x;
    }
    all.push(p);
  }
  const mean = new Float64Array(steps + 1), p5 = new Float64Array(steps + 1),
    p50 = new Float64Array(steps + 1), p95 = new Float64Array(steps + 1);
  const col = new Float64Array(paths);
  for (let t = 0; t <= steps; t++) {
    let s = 0;
    for (let k = 0; k < paths; k++) { col[k] = all[k][t]; s += col[k]; }
    mean[t] = s / paths;
    col.sort();
    p5[t] = quantile(col, 0.05); p50[t] = quantile(col, 0.5); p95[t] = quantile(col, 0.95);
  }
  let up = 0;
  for (const p of all) if (p[steps] > s0) up++;
  return { paths: all, mean, p5, p50, p95, mu, sd, s0, pUp: up / paths };
}

if (typeof module !== 'undefined') module.exports = { parseCSV, mulberry32, gaussian, fit, quantile, simulate };
