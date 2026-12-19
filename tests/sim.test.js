// Checks the simulator against known closed-form results. Run: node tests/sim.test.js
const assert = require('assert');
const S = require('../sim.js');

// CSV parsing: Yahoo format picks Adj Close and sorts by date.
const yahoo = 'Date,Open,High,Low,Close,Adj Close,Volume\n2024-01-03,10,11,9,10.5,10.2,100\n2024-01-02,9,10,8,9.5,9.1,100\n';
assert.deepStrictEqual(S.parseCSV(yahoo), [{ d: '2024-01-02', p: 9.1 }, { d: '2024-01-03', p: 10.2 }]);
assert.deepStrictEqual(S.parseCSV('2024-01-02,5\n2024-01-03,6').map(r => r.p), [5, 6]);
assert.deepStrictEqual(S.parseCSV('date,close\n2024-01-02,"$5"\n').map(r => r.p), [5]);

// Synthetic GBM history with known drift and volatility.
const rand = S.mulberry32(7);
const prices = [100];
for (let i = 0; i < 5000; i++) prices.push(prices[i] * Math.exp(0.0004 + 0.015 * S.gaussian(rand)));
const { mu, sd } = S.fit(prices);

const T = 60;
const res = S.simulate(prices, { steps: T, paths: 20000, seed: 3 });

// Mean of a log-normal: S0 * exp((mu + sigma^2 / 2) T). Median: S0 * exp(mu T).
const expectedMean = res.s0 * Math.exp((mu + sd ** 2 / 2) * T);
assert(Math.abs(res.mean[T] / expectedMean - 1) < 0.01, 'mean path matches closed form');
assert(Math.abs(res.p50[T] / (res.s0 * Math.exp(mu * T)) - 1) < 0.01, 'median matches closed form');

// The 5-95 band holds 90% of simulated end prices.
const inside = res.paths.filter(p => p[T] >= res.p5[T] && p[T] <= res.p95[T]).length / res.paths.length;
assert(Math.abs(inside - 0.9) < 0.005, 'band holds 90% of paths');

// Bootstrap gives the same mean within noise.
const boot = S.simulate(prices, { steps: T, paths: 20000, seed: 3, method: 'bootstrap' });
assert(Math.abs(boot.mean[T] / expectedMean - 1) < 0.02, 'bootstrap mean');

// Same seed, same result.
assert.strictEqual(S.simulate(prices, { steps: 5, paths: 10, seed: 9 }).mean[5], S.simulate(prices, { steps: 5, paths: 10, seed: 9 }).mean[5]);

console.log('All tests passed');
