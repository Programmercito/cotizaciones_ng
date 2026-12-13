import test from 'node:test';
import assert from 'node:assert/strict';
import { animatedPrice, buildStats, calculatorRate, calculatorResult, dailyChange, fetchQuotes, startPolling } from '../src/scripts/quotes.js';

const quote = (datetime, cotizacion, purchase = cotizacion) => ({ moneda: 'USDT', datetime, cotizacion, purchase });

test('daily change uses the latest prior day, with the USDT average when requested', () => {
  const data = [quote('2026-01-02 12:00', 11), quote('2026-01-01 09:00', 8), quote('2026-01-01 18:00', 10)];
  assert.deepEqual(dailyChange(data), { amount: 1, direction: 'up' });
  assert.deepEqual(dailyChange(data, true), { amount: 2, direction: 'up' });
  assert.deepEqual(dailyChange([data[0]]), { amount: 0, direction: 'flat' });
});

test('statistics and calculator preserve buy/sell semantics', () => {
  const data = [quote('2026-01-01', 10, 11), quote('2026-01-02', 12, 13)];
  const stats = buildStats(data);
  assert.equal(stats.spread, 1);
  assert.equal(stats.avgSell, 11);
  assert.equal(stats.minBuy, 11);
  assert.equal(calculatorRate(data[1], 'compra'), 13);
  assert.equal(calculatorRate(data[1], 'venta'), 12);
  assert.equal(calculatorRate(quote('2026-01-02', 12, 0), 'compra'), 12);
  assert.equal(calculatorResult(100, 12, 'usdToBob'), 1200);
  assert.equal(calculatorResult(1200, 12, 'bobToUsd'), 100);
  assert.equal(calculatorResult(100, 0, 'bobToUsd'), 0);
});

test('price animations never show negative or overshooting prices', () => {
  assert.equal(animatedPrice(12, 4, -500), 4);
  assert.equal(animatedPrice(12, 4, 1500), 12);
  assert.equal(animatedPrice(0, 0, 500), 0);
});

test('fetching rejects HTTP errors and malformed data', async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = async () => ({ ok: false, status: 503 });
  await assert.rejects(fetchQuotes(), /503/);
  globalThis.fetch = async () => ({ ok: true, json: async () => [{ moneda: 'USDT' }] });
  await assert.rejects(fetchQuotes(), /Formato/);
  globalThis.fetch = async () => ({ ok: true, json: async () => [quote('2026-01-01', 10)] });
  assert.equal((await fetchQuotes()).length, 1);
});

test('polling retries failures and recovers on the next interval', async (t) => {
  const originalFetch = globalThis.fetch;
  const originalError = console.error;
  t.after(() => { globalThis.fetch = originalFetch; console.error = originalError; });
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  let successful = false;
  let attempts = 0;
  globalThis.fetch = async () => {
    attempts++;
    return successful
      ? { ok: true, json: async () => [quote('2026-01-01', 10)] }
      : { ok: false, status: 503 };
  };
  console.error = () => {};
  const results = [];
  const stop = startPolling((result) => results.push(result));
  t.after(stop);
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  await flush();
  for (let i = 0; i < 5; i++) {
    t.mock.timers.tick(10_000);
    await flush();
  }
  assert.equal(attempts, 6);
  assert.deepEqual(results, [{ data: null, error: true }]);
  successful = true;
  t.mock.timers.tick(10_000);
  await flush();
  assert.equal(attempts, 7);
  assert.equal(results[1].data[0].cotizacion, 10);
  assert.equal(results[1].error, false);
});
