import { Chart, registerables } from 'chart.js';
import { animatedPrice, buildStats, calculatorRate, calculatorResult, startPolling } from './quotes.js';
import { startParticles } from './particles.js';

Chart.register(...registerables);

const currencies = [
  { key: 'usd oficial', id: 'oficial', label: 'USD Oficial', source: 'BCB', sell: '#8b5cf6', buy: '#f59e0b', sellRgb: '139, 92, 246', buyRgb: '245, 158, 11', digits: 2 },
  { key: 'USDT', id: 'usdt', label: 'USDT', source: 'Binance P2P', sell: '#6366f1', buy: '#ec4899', sellRgb: '99, 102, 241', buyRgb: '236, 72, 153', digits: 2 },
  { key: 'oro', id: 'oro', label: 'Oro', source: 'BCB', sell: '#f59e0b', buy: '#d97706', sellRgb: '245, 158, 11', buyRgb: '217, 119, 6', digits: 2 },
  { key: 'plata', id: 'plata', label: 'Plata', source: 'BCB', sell: '#94a3b8', buy: '#64748b', sellRgb: '148, 163, 184', buyRgb: '100, 116, 139', digits: 4 },
  { key: 'eur', id: 'euro', label: 'Euro', source: 'BCB', sell: '#3b82f6', buy: '#2563eb', sellRgb: '59, 130, 246', buyRgb: '37, 99, 235', digits: 4 },
  { key: 'ufv', id: 'ufv', label: 'UFV', source: 'BCB', sell: '#14b8a6', buy: '#0d9488', sellRgb: '20, 184, 166', buyRgb: '13, 148, 136', digits: 4 },
];
const $ = (selector) => document.querySelector(selector);
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const format = (number, digits = 2) => Number(number).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const state = { data: [], tab: pathTab(), theme: localStorage.getItem('theme') === 'light' ? 'light' : 'dark', currency: 'oficial', mode: 'usdToBob', side: 'venta', amount: 100, charts: [] };
let animationFrame;
let chartTimer;

function pathTab() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  return ['/usd', '/otros', '/calculadora'].includes(path) ? path : '/';
}

function dataFor(currency) {
  return state.data.filter((quote) => quote.moneda === currency.key);
}

function latest(id) {
  return dataFor(currencies.find((currency) => currency.id === id)).at(-1);
}

function renderCard(currency) {
  const data = dataFor(currency);
  const quote = data.at(-1);
  if (!quote) return '';
  const stats = buildStats(data, currency.id === 'usdt');
  const { amount, direction } = stats.dailyChange;
  const isUsd = currency.id === 'oficial' || currency.id === 'usdt';
  const usdt = latest('usdt');
  const official = latest('oficial');
  const usdtBuy = usdt && (usdt.purchase > 0 ? usdt.purchase : usdt.cotizacion);
  const highlight = official && usdt && (currency.id === 'usdt' ? usdtBuy < official.cotizacion : currency.id === 'oficial' && official.cotizacion < usdtBuy);
  const unit = escape(quote.moneda_dest || 'BOB');
  const icon = {
    oficial: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
    usdt: '<path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>',
    oro: '<circle cx="12" cy="12" r="10"/><path d="M8 12h8M12 8v8"/>',
    plata: '<circle cx="12" cy="12" r="10"/><path d="M9 12h6"/>',
    euro: '<path d="M6 10h9M6 14h7M17.5 5.5A7.5 7.5 0 0 0 10 4C6.134 4 3 7.582 3 12s3.134 8 7 8a7.5 7.5 0 0 0 7.5-1.5"/>',
    ufv: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M12 10v4M10 12h4"/>',
  }[currency.id];
  const price = (label, value, kind) => `<div class="currency-card__price-block${isUsd ? '' : ' currency-card__price-block--full'}"><span class="currency-card__price-label">${label}</span><span class="currency-card__price-value currency-card__price-value--${kind} price-animated" data-price="${value}" data-digits="${currency.digits}">${format(value, currency.digits)}</span><span class="currency-card__price-unit">${unit}</span></div>`;
  const stat = (label, value, kind, symbol) => `<div class="currency-card__stat"><span class="currency-card__stat-icon currency-card__stat-icon--${kind}">${symbol}</span><span class="currency-card__stat-label">${label}</span><span class="currency-card__stat-value">${value}</span></div>`;
  return `<article class="currency-card currency-card--${currency.id} glass-panel animate-in${highlight ? ' currency-card--highlight' : ''}" style="--delay: ${currencies.indexOf(currency) + 3}">
    <div class="currency-card__glow"></div><div class="currency-card__header"><div class="currency-card__icon currency-card__icon--${currency.id}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${icon}</svg></div>
    <div class="currency-card__title"><span class="currency-card__name">${currency.label}</span></div><div class="currency-card__variation-chip currency-card__variation-chip--${direction}"><svg class="currency-card__variation-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="${direction === 'up' ? 'M5 17 17 5M9 5h8v8' : direction === 'down' ? 'm5 7 12 12M17 11v8H9' : 'M5 12h14'}"/></svg>${amount > 0 ? '+' : ''}${format(amount, currency.digits)} ${unit}</div></div>
    <div class="currency-card__prices">${isUsd ? `${price('Compra', quote.purchase, 'buy')}<div class="currency-card__divider"></div>` : ''}${price(isUsd ? 'Venta' : 'Compra / Venta', quote.cotizacion, 'sell')}</div>
    <div class="currency-card__info"><span class="currency-card__info-source">${currency.source}</span><span class="currency-card__info-time">${escape(quote.datetime)}</span></div>
    <div class="currency-card__footer">${stat('Máx', format(stats.maxSell, currency.digits), 'up', '▲')}${stat('Mín', format(stats.minSell, currency.digits), 'down', '▼')}${stat('Reg', stats.count, 'neutral', '●')}</div></article>`;
}

function animatePrices() {
  cancelAnimationFrame(animationFrame);
  const prices = [...document.querySelectorAll('[data-price]')].map((element) => {
    const target = Number(element.dataset.price);
    return { element, target, start: target * (0.1 + Math.random() * 0.7), digits: Number(element.dataset.digits) };
  });
  const start = performance.now();
  function frame(now) {
    const progress = Math.max(0, Math.min((now - start) / 1000, 1));
    for (const price of prices) price.element.textContent = format(animatedPrice(price.target, price.start, now - start), price.digits);
    if (progress < 1) animationFrame = requestAnimationFrame(frame);
  }
  animationFrame = requestAnimationFrame(frame);
}

function renderStats(group, container) {
  const entries = group;
  const usd = group[0].id === 'oficial';
  const rows = [
    ['spread', (currency, stats) => [`Spread ${currency.id === 'oficial' ? 'Oficial' : currency.label}`, format(stats.spread), latest(currency.id)?.moneda_dest || 'BOB']],
    ['avg', (currency, stats) => [`Promedio ${usd ? 'Venta ' : ''}${currency.id === 'oficial' ? 'Ofi' : currency.label}`, format(stats.avgSell), latest(currency.id)?.moneda_dest || 'BOB']],
    ['range', (currency, stats) => [`Rango ${usd ? 'Compra ' : ''}${currency.id === 'oficial' ? 'Ofi' : currency.label}`, `${format(usd ? stats.minBuy : stats.minSell)} → ${format(usd ? stats.maxBuy : stats.maxSell)}`, '']],
    ['count', (currency, stats) => [`Registros ${currency.id === 'oficial' ? 'Ofi' : currency.label}`, stats.count, '']],
  ];
  const icons = {
    spread: '<path d="M7 17l9.2-9.2M17 17V7H7"/>',
    avg: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    range: '<path d="M17 7l-10 10M7 7h10v10"/>',
    count: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  };
  const colors = { oficial: 'violet', usdt: 'indigo', oro: 'amber', plata: '', euro: 'indigo', ufv: 'teal' };
  container.innerHTML = `<div class="stats-section animate-in" style="--delay: 6"><h2 class="stats-section__title">${usd ? 'Estadísticas del Mercado' : 'Estadísticas: Oro, Plata, Euro &amp; UFV'}</h2><div class="stats-grid">${rows.map(([kind, values]) => `<div class="stats-row stats-row--${kind}">${entries.map((currency) => {
    const [label, value, unit] = values(currency, buildStats(dataFor(currency), currency.id === 'usdt'));
    const color = colors[currency.id] ? ` stat-card__icon--${colors[currency.id]}` : '';
    return `<div class="stat-card glass-panel stat-card--${kind}"><div class="stat-card__icon${color}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${icons[kind]}</svg></div><div class="stat-card__content"><span class="stat-card__label">${label}</span><span class="stat-card__value${kind === 'range' ? ' stat-card__value--range' : ''}">${value} <small>${escape(unit)}</small></span></div></div>`;
  }).join('')}</div>`).join('')}</div></div>`;
}

function renderCharts(group, container) {
  const entries = group.filter((currency) => dataFor(currency).length);
  container.innerHTML = entries.map((currency) => `<div class="chart-container chart-container--${currency.id} glass-panel"><div class="chart-container__header"><div><h2><span class="chart-container__dot chart-container__dot--${currency.id}"></span>${currency.id === 'usdt' ? 'USDT Binance P2P' : currency.label}</h2><p class="chart-container__range">${currency.id === 'oficial' || currency.id === 'usdt' ? 'Compra &amp; Venta · ' : ''}${dataFor(currency).length} ${currency.id === 'usdt' ? 'registros' : 'puntos'}</p></div><span class="chart-container__badge chart-container__badge--${currency.id}">${currency.id === 'usdt' ? 'En vivo' : 'BCB'}</span></div><div class="chart-container__body"><canvas data-chart="${currency.id}"></canvas></div></div>`).join('');
  for (const currency of entries) {
    const canvas = container.querySelector(`[data-chart="${currency.id}"]`);
    const data = dataFor(currency);
    const dark = state.theme === 'dark';
    const context = canvas.getContext('2d');
    const gradient = (rgb, alpha) => {
      const fill = context.createLinearGradient(0, 0, 0, canvas.parentElement.clientHeight || 300);
      fill.addColorStop(0, `rgba(${rgb},${alpha})`);
      fill.addColorStop(1, `rgba(${rgb},0)`);
      return fill;
    };
    const dataset = (label, key, color, rgb) => ({
      label, data: data.map((quote) => key === 'purchase' && quote[key] <= 0 ? null : quote[key]),
      borderColor: color, backgroundColor: gradient(rgb, dark ? 0.2 : 0.3), borderWidth: 2.5,
      pointRadius: data.length > 50 ? 0 : 3, pointHoverRadius: 6, fill: true, tension: 0.4, spanGaps: true,
    });
    const datasets = [];
    if (data.some((quote) => quote.purchase > 0)) datasets.push(dataset('Compra', 'purchase', currency.buy, currency.buyRgb));
    datasets.push(dataset('Venta', 'cotizacion', currency.sell, currency.sellRgb));
    state.charts.push(new Chart(context, {
      type: 'line',
      data: { labels: data.map((quote) => {
        const date = new Date(quote.datetime.replace(' ', 'T'));
        return currency.id === 'usdt' ? date.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) : date.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' });
      }), datasets },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { color: dark ? '#94a3b8' : '#64748b', usePointStyle: true, pointStyle: 'circle', padding: 16 } },
          tooltip: { callbacks: { title: (items) => data[items[0].dataIndex]?.datetime || '', label: (item) => `${item.dataset.label}: ${data[item.dataIndex]?.moneda_dest || 'BOB'} ${(item.parsed.y ?? 0).toFixed(2)}` } },
        },
        scales: {
          x: { border: { display: false }, grid: { color: dark ? 'rgba(148,163,184,0.04)' : 'rgba(0,0,0,0.06)' }, ticks: { color: dark ? '#475569' : '#64748b', maxRotation: 45 } },
          y: { border: { display: false }, grid: { color: dark ? 'rgba(148,163,184,0.05)' : 'rgba(0,0,0,0.04)' }, ticks: { color: dark ? '#475569' : '#64748b' } },
        },
      },
    }));
  }
}

function renderRecommendations() {
  const official = latest('oficial');
  const usdt = latest('usdt');
  if (!official || !usdt) { $('#recommendations').hidden = true; return; }
  const buy = usdt.purchase > 0 ? usdt.purchase : usdt.cotizacion;
  const sell = official.cotizacion;
  const winner = buy < sell ? 'usdt' : buy > sell ? 'oficial' : 'tie';
  const diff = Math.abs(buy - sell);
  $('[data-recommendation="official"]').textContent = `${format(sell)} BOB`;
  $('[data-recommendation="usdt"]').textContent = `${format(buy)} BOB`;
  $('[data-recommendation="winner"]').textContent = winner === 'usdt' ? 'USDT' : 'Precio venta USD oficial';
  const difference = $('[data-recommendation="difference"]');
  difference.className = `diff-card diff-card--${winner}`;
  difference.innerHTML = `<p class="diff-card__eyebrow">Diferencia</p><div class="diff-card__amount"><span class="diff-card__number">${format(diff)}</span> <span class="diff-card__currency">BOB</span></div><div class="diff-card__versus"><div class="diff-card__side${winner === 'oficial' ? ' diff-card__side--winner' : ''}"><span class="diff-card__side-label">USD oficial</span><span class="diff-card__side-val">${format(sell)}</span></div><span class="diff-card__vs">vs</span><div class="diff-card__side${winner === 'usdt' ? ' diff-card__side--winner' : ''}"><span class="diff-card__side-label">USDT</span><span class="diff-card__side-val">${format(buy)}</span></div></div><p class="diff-card__caption">${winner === 'tie' ? 'Precios empatados hoy' : `${winner === 'usdt' ? 'USDT' : 'USD oficial'} más barato por ${format(diff)} BOB/USD`}</p>`;
  const reason = winner === 'usdt' ? 'USDT está más barato, por eso conviene pagar con USDT.' : winner === 'oficial' ? 'El dólar oficial está más barato, por eso conviene pagar con precio venta USD oficial.' : 'Los precios están igualados; por seguridad se recomienda precio venta USD oficial.';
  $('[data-recommendation="reasons"]').innerHTML = [`Precio compra de USDT: ${format(buy)} BOB.`, `Precio venta USD oficial: ${format(sell)} BOB.`, reason].map((text) => `<li><span class="motivo-check">✓</span>${text}</li>`).join('');
}

function renderCalculator() {
  for (const name of ['currency', 'mode', 'side']) {
    document.querySelectorAll(`[data-calc-${name}]`).forEach((button) => button.classList.toggle('chip--active', button.dataset[`calc${name[0].toUpperCase()}${name.slice(1)}`] === state[name]));
  }
  const quote = latest(state.currency);
  const rate = calculatorRate(quote, state.side);
  const result = calculatorResult(state.amount, rate, state.mode);
  $('#calculator-label').textContent = `${state.currency === 'oficial' ? 'USD Oficial' : 'USDT'} · ${state.side}`;
  $('#calculator-side').textContent = `Tasa ${state.side}`;
  $('#calculator-rate').textContent = format(rate);
  $('#calculator-hint').textContent = quote && rate ? `${state.mode === 'usdToBob' ? 'USD → BOB' : 'BOB → USD'} usando tasa ${state.side} de ${quote.moneda} (${rate.toFixed(2)} BOB por USD).` : 'Seleccioná una cotización disponible para ver el cálculo.';
  $('#calculator-input').textContent = `${format(state.amount)} ${state.mode === 'usdToBob' ? 'USD' : 'BOB'}`;
  $('#calculator-result').textContent = `${format(result)} ${state.mode === 'usdToBob' ? 'BOB' : 'USD'}`;
}

function render() {
  clearTimeout(chartTimer);
  state.charts.forEach((chart) => chart.destroy());
  state.charts = [];
  document.querySelectorAll('[data-tab]').forEach((link) => {
    const active = link.dataset.tab === state.tab;
    link.classList.toggle('section-tab--active', active);
    if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });
  const usdVisible = state.tab === '/' || state.tab === '/usd';
  const othersVisible = state.tab === '/' || state.tab === '/otros';
  $('#usd-cards').innerHTML = usdVisible ? currencies.slice(0, 2).map(renderCard).join('') : '';
  $('#other-cards').innerHTML = othersVisible ? currencies.slice(2).map(renderCard).join('') : '';
  $('#calculator').hidden = state.tab !== '/calculadora';
  $('#intro').hidden = state.tab !== '/';
  $('#recommendations').hidden = state.tab !== '/usd';
  $('#other-recommendations').hidden = state.tab !== '/otros';
  $('#usd-charts').innerHTML = '';
  $('#other-charts').innerHTML = '';
  $('#usd-stats').innerHTML = '';
  $('#other-stats').innerHTML = '';
  if (state.tab === '/usd') {
    renderRecommendations();
    renderStats(currencies.slice(0, 2), $('#usd-stats'));
    chartTimer = setTimeout(() => renderCharts(currencies.slice(0, 2), $('#usd-charts')), 1000);
  } else if (state.tab === '/otros') {
    renderStats(currencies.slice(2), $('#other-stats'));
    chartTimer = setTimeout(() => renderCharts(currencies.slice(2), $('#other-charts')), 1000);
  } else if (state.tab === '/calculadora') renderCalculator();
  const usdt = latest('usdt');
  $('#last-update').textContent = usdt ? ` — USDT actualizado: ${usdt.datetime}` : '';
  animatePrices();
}

function applyTheme() {
  document.documentElement.classList.toggle('theme-dark', state.theme === 'dark');
  document.documentElement.classList.toggle('theme-light', state.theme === 'light');
  document.body.classList.toggle('theme-dark', state.theme === 'dark');
  document.body.classList.toggle('theme-light', state.theme === 'light');
  localStorage.setItem('theme', state.theme);
  const button = $('#theme-toggle');
  button.setAttribute('aria-label', state.theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
  button.innerHTML = state.theme === 'dark' ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="m12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>' : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
}

document.querySelectorAll('[data-tab]').forEach((link) => link.addEventListener('click', (event) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.pushState(null, '', link.href);
  state.tab = pathTab();
  render();
}));
window.addEventListener('popstate', () => { state.tab = pathTab(); render(); });
$('#theme-toggle').addEventListener('click', () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; applyTheme(); if (state.data.length) render(); });
document.querySelectorAll('[data-calc-currency], [data-calc-mode], [data-calc-side]').forEach((button) => button.addEventListener('click', () => {
  if (button.dataset.calcCurrency) state.currency = button.dataset.calcCurrency;
  if (button.dataset.calcMode) state.mode = button.dataset.calcMode;
  if (button.dataset.calcSide) state.side = button.dataset.calcSide;
  renderCalculator();
}));
$('#calculator-amount').addEventListener('input', (event) => {
  const amount = Number.parseFloat(event.target.value.replace(/,/g, '.').trim());
  state.amount = Number.isFinite(amount) ? amount : 0;
  renderCalculator();
});
window.addEventListener('scroll', () => $('#scroll-top').classList.toggle('scroll-top-btn--visible', window.scrollY > 200), { passive: true });
$('#scroll-top').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
document.querySelectorAll('[data-share]').forEach((button) => button.addEventListener('click', () => {
  let text = 'Cotizaciones Bolivia\n----------------------------\n';
  for (const currency of currencies) {
    const quote = latest(currency.id);
    if (!quote) continue;
    const unit = quote.moneda_dest || 'BOB';
    text += `${currency.label} (${currency.source})\n`;
    if (currency.id === 'oficial' || currency.id === 'usdt') {
      text += `  Compra: ${quote.purchase.toFixed(2)} ${unit}\n  Venta: ${quote.cotizacion.toFixed(2)} ${unit}\n\n`;
    } else text += `  Compra/Venta: ${quote.cotizacion.toFixed(2)} ${unit}\n\n`;
  }
  text += '----------------------------\nDatos en tiempo real';
  const url = button.dataset.share === 'whatsapp' ? `https://wa.me/?text=${encodeURIComponent(`${text}\n\nVer mas: ${location.href}`)}` : `https://t.me/share/url?url=${encodeURIComponent(location.href)}&text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}));
applyTheme();
startParticles($('#particles'), () => state.theme);
let rendered = false;
startPolling(({ data, error }) => {
  $('#loading').hidden = true;
  $('#error').hidden = !error;
  $('#content').hidden = error;
  if (error) return;
  const changed = JSON.stringify(state.data) !== JSON.stringify(data);
  state.data = data;
  if (changed || !rendered) {
    render();
    rendered = true;
  }
});
