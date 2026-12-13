export function dailyChange(data, previousDayAverage = false) {
  const quotes = data
    .filter((quote) => quote.cotizacion > 0 && /^\d{4}-\d{2}-\d{2}/.test(quote.datetime))
    .slice()
    .sort((a, b) => a.datetime.localeCompare(b.datetime));
  if (!quotes.length) return { amount: 0, direction: 'flat' };
  const last = quotes.at(-1);
  const previous = quotes.filter((quote) => quote.datetime.slice(0, 10) < last.datetime.slice(0, 10));
  if (!previous.length) return { amount: 0, direction: 'flat' };
  const previousDay = previous.at(-1).datetime.slice(0, 10);
  const day = previous.filter((quote) => quote.datetime.slice(0, 10) === previousDay);
  const reference = previousDayAverage
    ? day.reduce((sum, quote) => sum + quote.cotizacion, 0) / day.length
    : day.at(-1).cotizacion;
  const amount = Number((last.cotizacion - reference).toFixed(6));
  return { amount, direction: amount > 0 ? 'up' : amount < 0 ? 'down' : 'flat' };
}

export function buildStats(data, previousDayAverage = false) {
  const sells = data.map((quote) => quote.cotizacion).filter((value) => value > 0);
  const buys = data.map((quote) => quote.purchase).filter((value) => value > 0);
  const last = data.at(-1);
  const average = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
  return {
    maxSell: sells.length ? Math.max(...sells) : 0,
    minSell: sells.length ? Math.min(...sells) : 0,
    maxBuy: buys.length ? Math.max(...buys) : 0,
    minBuy: buys.length ? Math.min(...buys) : 0,
    avgSell: average(sells),
    avgBuy: average(buys),
    spread: last?.cotizacion > 0 && last.purchase > 0 ? last.purchase - last.cotizacion : 0,
    count: data.length,
    dailyChange: dailyChange(data, previousDayAverage),
  };
}

export function calculatorRate(quote, side) {
  if (!quote) return 0;
  return side === 'compra' && quote.purchase > 0 ? quote.purchase : quote.cotizacion;
}

export function calculatorResult(amount, rate, mode) {
  if (!amount || !rate) return 0;
  return mode === 'usdToBob' ? amount * rate : amount / rate;
}

export function animatedPrice(target, start, elapsed, duration = 1000) {
  if (!Number.isFinite(target) || target <= 0) return 0;
  const progress = Math.max(0, Math.min(elapsed / duration, 1));
  return Math.max(0, start + (target - start) * (1 - (1 - progress) ** 3));
}

export async function fetchQuotes(signal) {
  const response = await fetch(`/data.json?date=${Date.now()}`, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data) || data.some((quote) =>
    !quote || typeof quote.moneda !== 'string' || typeof quote.datetime !== 'string' ||
    !Number.isFinite(quote.cotizacion) || !Number.isFinite(quote.purchase) ||
    (quote.moneda_dest != null && typeof quote.moneda_dest !== 'string')
  )) throw new Error('Formato de cotizaciones inválido');
  return data;
}

export function startPolling(onResult) {
  let controller;
  let retryTimer;
  const load = () => {
    controller?.abort();
    clearTimeout(retryTimer);
    controller = new AbortController();
    const signal = controller.signal;
    let attempts = 0;
    const attempt = async () => {
      try {
        const data = await fetchQuotes(signal);
        if (!signal.aborted) onResult({ data, error: false });
      } catch (error) {
        if (signal.aborted) return;
        if (attempts++ < 5) retryTimer = setTimeout(attempt, 10_000);
        else {
          console.error('Error al cargar las cotizaciones:', error);
          onResult({ data: null, error: true });
        }
      }
    };
    void attempt();
  };
  load();
  const interval = setInterval(load, 60_000);
  return () => {
    clearInterval(interval);
    clearTimeout(retryTimer);
    controller?.abort();
  };
}
