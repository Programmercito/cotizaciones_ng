import {
  Component,
  OnDestroy,
  HostListener,
  ElementRef,
  ViewChild,
  ViewEncapsulation,
  inject,
  signal,
  computed,
  ChangeDetectionStrategy,
  effect,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { CotizacionService, CotizacionResult } from './services/cotizacion.service';
import { Cotizacion } from './models/cotizacion.model';
import { RecomendacionesComponent } from './components/recomendaciones.component';
import { RecomendacionesOtrosComponent } from './components/recomendaciones-otros/recomendaciones-otros.component';
import { TodosIntroComponent } from './components/todos-intro/todos-intro.component';
import { UsdQuoteCardComponent } from './components/usd-quote-card/usd-quote-card.component';
import { ReferenceQuoteCardComponent } from './components/reference-quote-card/reference-quote-card.component';
import { QuoteDetails, QuoteDetailsModalComponent } from './components/quote-details-modal/quote-details-modal.component';
import { BgParticlesComponent } from './components/bg-particles/bg-particles.component';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
  Legend
);

export interface CurrencyConfig {
  key: string;
  label: string;
  exchange: string;
  sellColor: string;
  buyColor: string;
  sellRgb: string;
  buyRgb: string;
  accentColor: string;
}

function parseLocalDate(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!match) return null;
  const [, year, month, day] = match;
  return new Date(+year, +month - 1, +day);
}

/**
 * Computes a strictly positive starting value for the count-up animation.
 * Returns 0 for non-finite, zero or negative targets so the caller can bail out.
 * The returned start is always less than `target` and greater than 0.
 */
export function computeCountUpStart(target: number, randomFactor = Math.random()): number {
  if (!Number.isFinite(target) || target <= 0) return 0;
  // Between 10 % and 80 % of the target so the animation clearly counts up.
  const factor = 0.1 + randomFactor * 0.7;
  // Add a small positive floor, but never exceed half the target.
  const minStart = Math.min(0.01, target * 0.25);
  const start = target * factor;
  return Math.max(minStart, start);
}

/** Keeps an animated value from ever dipping below 0. */
export function clampPositive(value: number): number {
  return Math.max(0, value);
}

export type DailyChangeDirection = 'up' | 'down' | 'flat';

export interface DailyChange {
  amount: number;
  direction: DailyChangeDirection;
}

export function calculateDailyChange(data: Cotizacion[], compareWithPreviousDayAverage = false): DailyChange {
  const quotes = data
    .filter((quote) => quote.cotizacion > 0 && /^\d{4}-\d{2}-\d{2}/.test(quote.datetime))
    .sort((first, second) => first.datetime.localeCompare(second.datetime));

  if (!quotes.length) return { amount: 0, direction: 'flat' };

  const currentDay = quotes[quotes.length - 1].datetime.slice(0, 10);
  const previousQuotes = quotes.filter((quote) => quote.datetime.slice(0, 10) < currentDay);
  if (!previousQuotes.length) return { amount: 0, direction: 'flat' };

  const previousDay = previousQuotes[previousQuotes.length - 1].datetime.slice(0, 10);
  const previousDayQuotes = previousQuotes.filter((quote) => quote.datetime.slice(0, 10) === previousDay);
  const currentValue = quotes[quotes.length - 1].cotizacion;
  const referenceValue = compareWithPreviousDayAverage
    ? previousDayQuotes.reduce((total, quote) => total + quote.cotizacion, 0) / previousDayQuotes.length
    : previousDayQuotes[previousDayQuotes.length - 1].cotizacion;
  const amount = Number((currentValue - referenceValue).toFixed(6));

  return {
    amount,
    direction: amount > 0 ? 'up' : amount < 0 ? 'down' : 'flat',
  };
}

function isToday(date: Date): boolean {
  const today = new Date();
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

export const CURRENCIES: CurrencyConfig[] = [
  {
    key: 'usd oficial',
    label: 'USD Oficial',
    exchange: 'BCB',
    sellColor: '#8b5cf6',
    buyColor: '#f59e0b',
    sellRgb: '139, 92, 246',
    buyRgb: '245, 158, 11',
    accentColor: '#a78bfa',
  },
  {
    key: 'USDT',
    label: 'USDT Binance P2P',
    exchange: 'Binance P2P',
    sellColor: '#6366f1',
    buyColor: '#ec4899',
    sellRgb: '99, 102, 241',
    buyRgb: '236, 72, 153',
    accentColor: '#818cf8',
  },
  {
    key: 'oro',
    label: 'Oro',
    exchange: 'BCB',
    sellColor: '#f59e0b',
    buyColor: '#d97706',
    sellRgb: '245, 158, 11',
    buyRgb: '217, 119, 6',
    accentColor: '#fbbf24',
  },
  {
    key: 'plata',
    label: 'Plata',
    exchange: 'BCB',
    sellColor: '#94a3b8',
    buyColor: '#64748b',
    sellRgb: '148, 163, 184',
    buyRgb: '100, 116, 139',
    accentColor: '#cbd5e1',
  },
  {
    key: 'eur',
    label: 'Euro',
    exchange: 'BCB',
    sellColor: '#3b82f6',
    buyColor: '#2563eb',
    sellRgb: '59, 130, 246',
    buyRgb: '37, 99, 235',
    accentColor: '#60a5fa',
  },
  {
    key: 'ufv',
    label: 'UFV',
    exchange: 'BCB',
    sellColor: '#14b8a6',
    buyColor: '#0d9488',
    sellRgb: '20, 184, 166',
    buyRgb: '13, 148, 136',
    accentColor: '#2dd4bf',
  },
];

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RecomendacionesComponent, RecomendacionesOtrosComponent, TodosIntroComponent, UsdQuoteCardComponent, ReferenceQuoteCardComponent, QuoteDetailsModalComponent, BgParticlesComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class AppComponent implements OnDestroy {
  @ViewChild('chartOficial') chartOficialCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('chartUsdt') chartUsdtCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('chartOro') chartOroCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('chartPlata') chartPlataCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('chartEuro') chartEuroCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('chartUfv') chartUfvCanvas?: ElementRef<HTMLCanvasElement>;

  private readonly cotizacionService = inject(CotizacionService);
  private readonly router = inject(Router);
  private charts: Record<string, Chart | null> = { oficial: null, usdt: null, oro: null, plata: null, euro: null, ufv: null };

  private pollSub?: Subscription;
  private routerSub?: Subscription;

  readonly allCotizaciones = signal<Cotizacion[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly theme = signal<'light' | 'dark'>('dark');
  readonly activeTab = signal<'todo' | 'usd' | 'metales' | 'calculadora'>('todo');
  readonly calculatorCurrency = signal<'oficial' | 'usdt'>('oficial');
  readonly calculatorMode = signal<'usdToBob' | 'bobToUsd'>('usdToBob');
  readonly calculatorSide = signal<'compra' | 'venta'>('venta');
  readonly calculatorAmount = signal(100);
  readonly currentYear = new Date().getFullYear();
  readonly isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
  readonly currencies = CURRENCIES;
  readonly showScrollTop = signal(false);
  readonly selectedQuote = signal<QuoteDetails | null>(null);

  @HostListener('window:scroll')
  onWindowScroll(): void {
    this.showScrollTop.set(window.scrollY > 200);
  }

  @HostListener('document:keydown.escape')
  closeQuoteDetailsOnEscape(): void {
    this.closeQuoteDetails();
  }

  openQuoteDetails(label: string, source: string, quote: Cotizacion, stats: ReturnType<AppComponent['buildStats']>, priceFormat: string, hasBuySell: boolean): void {
    this.selectedQuote.set({
      label,
      source,
      quote,
      dailyChange: stats.dailyChange,
      maxSell: stats.maxSell,
      minSell: stats.minSell,
      count: stats.count,
      priceFormat,
      hasBuySell,
    });
  }

  closeQuoteDetails(): void {
    this.selectedQuote.set(null);
  }

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  setTab(tab: 'todo' | 'usd' | 'metales' | 'calculadora') {
    const sameTab = this.activeTab() === tab;
    this.animationRunId++;
    this.animationStartedFor = null;
    this.cancelAllCountUps();
    this.destroyCharts();
    this.chartsReady.set(false);
    this.prepareAnimations(tab);
    this.pendingAnimationTab = tab;
    this.activeTab.set(tab);
    if (sameTab) this.scheduleChartRebuild(tab);
  }

  navigateToTab(path: 'todos' | 'usd' | 'otros' | 'calculadora'): void {
    void this.router.navigateByUrl(path === 'todos' ? '/' : `/${path}`);
  }

  private tabFromUrl(url: string): 'todo' | 'usd' | 'metales' | 'calculadora' {
    const path = url.split('?')[0].replace(/^\/+/, '').split('/')[0];
    if (path === 'usd') return 'usd';
    if (path === 'otros') return 'metales';
    if (path === 'calculadora') return 'calculadora';
    return 'todo';
  }

  private rebuildVisibleCharts(tab: 'todo' | 'usd' | 'metales' | 'calculadora'): void {
    if (tab === 'usd' || tab === 'todo') {
      this.buildCurrencyChart('oficial', this.oficialData(), CURRENCIES[0], this.chartOficialCanvas);
      this.buildCurrencyChart('usdt', this.usdtData(), CURRENCIES[1], this.chartUsdtCanvas);
    }
    if (tab === 'metales' || tab === 'todo') {
      this.buildCurrencyChart('oro', this.oroData(), CURRENCIES[2], this.chartOroCanvas);
      this.buildCurrencyChart('plata', this.plataData(), CURRENCIES[3], this.chartPlataCanvas);
      this.buildCurrencyChart('euro', this.euroData(), CURRENCIES[4], this.chartEuroCanvas);
      this.buildCurrencyChart('ufv', this.ufvData(), CURRENCIES[5], this.chartUfvCanvas);
    }
  }

  private scheduleChartRebuild(tab: 'todo' | 'usd' | 'metales' | 'calculadora'): void {
    if (this.chartRebuildTimer !== undefined) window.clearTimeout(this.chartRebuildTimer);
    this.chartRebuildTimer = window.setTimeout(() => {
      this.chartRebuildTimer = undefined;
      if (this.pendingAnimationTab === tab) {
        if (this.animationStartedFor === tab) return;
        this.animationStartedFor = tab;
        const runId = this.animationRunId;
        this.runAnimations(tab, () => {
          if (runId !== this.animationRunId || this.pendingAnimationTab !== tab || this.activeTab() !== tab) return;
          this.pendingAnimationTab = null;
          this.animationStartedFor = null;
          this.chartsReady.set(true);
        });
      } else if (this.chartsReady() && this.activeTab() === tab) {
        this.rebuildVisibleCharts(tab);
      }
    }, 0);
  }

  private runAnimations(tab: 'todo' | 'usd' | 'metales' | 'calculadora', onComplete: () => void = () => {}): void {
    const animations: Array<{ target: number; signal: ReturnType<typeof signal<number>> }> = [];
    if (tab === 'usd' || tab === 'todo') {
      const ofi  = this.latestOficial();
      const usdt = this.latestUsdt();
      if (ofi)  { animations.push({ target: ofi.purchase, signal: this.animOfiBuy }, { target: ofi.cotizacion, signal: this.animOfiSell }); }
      if (usdt) { animations.push({ target: usdt.purchase, signal: this.animUsdtBuy }, { target: usdt.cotizacion, signal: this.animUsdtSell }); }
    }
    if (tab === 'metales' || tab === 'todo') {
      const oro   = this.latestOro();
      const plata = this.latestPlata();
      const euro  = this.latestEuro();
      const ufv   = this.latestUfv();
      if (oro)   { animations.push({ target: oro.cotizacion, signal: this.animOroSell }); }
      if (plata) { animations.push({ target: plata.cotizacion, signal: this.animPlataSell }); }
      if (euro)  { animations.push({ target: euro.cotizacion, signal: this.animEuroSell }); }
      if (ufv)   { animations.push({ target: ufv.cotizacion, signal: this.animUfvSell }); }
    }

    if (!animations.length) { onComplete(); return; }
    let remaining = animations.length;
    const finishOne = () => { if (--remaining === 0) onComplete(); };
    animations.forEach(({ target, signal }) => this.triggerCountUp(target, signal, 1000, finishOne));
  }

  private prepareAnimations(tab: 'todo' | 'usd' | 'metales' | 'calculadora'): void {
    if (tab === 'usd' || tab === 'todo') {
      const ofi = this.latestOficial();
      const usdt = this.latestUsdt();
      if (ofi) {
        this.prepareCountUp(ofi.purchase, this.animOfiBuy);
        this.prepareCountUp(ofi.cotizacion, this.animOfiSell);
      }
      if (usdt) {
        this.prepareCountUp(usdt.purchase, this.animUsdtBuy);
        this.prepareCountUp(usdt.cotizacion, this.animUsdtSell);
      }
    }
    if (tab === 'metales' || tab === 'todo') {
      const oro = this.latestOro();
      const plata = this.latestPlata();
      const euro = this.latestEuro();
      const ufv = this.latestUfv();
      if (oro) this.prepareCountUp(oro.cotizacion, this.animOroSell);
      if (plata) this.prepareCountUp(plata.cotizacion, this.animPlataSell);
      if (euro) this.prepareCountUp(euro.cotizacion, this.animEuroSell);
      if (ufv) this.prepareCountUp(ufv.cotizacion, this.animUfvSell);
    }
  }

  private prepareCountUp(target: number, sig: ReturnType<typeof signal<number>>): void {
    this.cancelCountUp(sig);
    sig.set(computeCountUpStart(target));
  }

  private cancelCountUp(sig: ReturnType<typeof signal<number>>): void {
    const timers = this.countUpMap.get(sig);
    timers?.forEach((timer) => cancelAnimationFrame(timer));
    this.countUpMap.delete(sig);
  }

  private cancelAllCountUps(): void {
    this.countUpMap.forEach((timers) => timers.forEach((timer) => cancelAnimationFrame(timer)));
    this.countUpMap.clear();
  }

  private destroyCharts(): void {
    Object.values(this.charts).forEach((chart) => chart?.destroy());
    this.charts = { oficial: null, usdt: null, oro: null, plata: null, euro: null, ufv: null };
  }

  readonly oficialData = computed(() =>
    this.allCotizaciones().filter((c) => c.moneda === 'usd oficial')
  );
  readonly usdtData = computed(() =>
    this.allCotizaciones().filter((c) => c.moneda === 'USDT')
  );
  readonly oroData = computed(() =>
    this.allCotizaciones().filter((c) => c.moneda === 'oro')
  );
  readonly plataData = computed(() =>
    this.allCotizaciones().filter((c) => c.moneda === 'plata')
  );
  readonly euroData = computed(() =>
    this.allCotizaciones().filter((c) => c.moneda === 'eur')
  );
  readonly ufvData = computed(() =>
    this.allCotizaciones().filter((c) => c.moneda === 'ufv')
  );

  readonly latestOficial = computed(() => { const d = this.oficialData(); return d.length ? d[d.length - 1] : null; });
  readonly latestUsdt = computed(() => { const d = this.usdtData(); return d.length ? d[d.length - 1] : null; });
  readonly latestOro = computed(() => { const d = this.oroData(); return d.length ? d[d.length - 1] : null; });
  readonly latestPlata = computed(() => { const d = this.plataData(); return d.length ? d[d.length - 1] : null; });
  readonly latestEuro = computed(() => { const d = this.euroData(); return d.length ? d[d.length - 1] : null; });
  readonly latestUfv = computed(() => { const d = this.ufvData(); return d.length ? d[d.length - 1] : null; });

  readonly statsOficial = computed(() => this.buildStats(this.oficialData()));
  readonly statsUsdt = computed(() => this.buildStats(this.usdtData(), true));
  readonly statsOro = computed(() => this.buildStats(this.oroData()));
  readonly statsPlata = computed(() => this.buildStats(this.plataData()));
  readonly statsEuro = computed(() => this.buildStats(this.euroData()));
  readonly statsUfv = computed(() => this.buildStats(this.ufvData()));

  // Animated price signals
  readonly animOfiBuy = signal(0);
  readonly animOfiSell = signal(0);
  readonly animUsdtBuy = signal(0);
  readonly animUsdtSell = signal(0);
  readonly animOroBuy = signal(0);
  readonly animOroSell = signal(0);
  readonly animPlataBuy = signal(0);
  readonly animPlataSell = signal(0);
  readonly animEuroBuy = signal(0);
  readonly animEuroSell = signal(0);
  readonly animUfvBuy = signal(0);
  readonly animUfvSell = signal(0);
  private countUpTimers: number[] = [];
  private countUpMap = new Map<object, number[]>();
  private pendingAnimationTab: 'todo' | 'usd' | 'metales' | 'calculadora' | null = null;
  private animationStartedFor: 'todo' | 'usd' | 'metales' | 'calculadora' | null = null;
  private animationRunId = 0;
  private chartRebuildTimer?: number;
  readonly chartsReady = signal(false);

  readonly cotizaciones = computed(() => this.allCotizaciones());

  private buildStats(data: Cotizacion[], usePreviousDayAverage = false) {
    if (!data.length) return { maxSell: 0, minSell: 0, maxBuy: 0, minBuy: 0, count: 0, dailyChange: { amount: 0, direction: 'flat' as const }, avgSell: 0, avgBuy: 0, spread: 0, lastUpdate: '' };
    const sells = data.map((c) => c.cotizacion).filter((v) => v > 0);
    const buys = data.map((c) => c.purchase).filter((v) => v > 0);
    const last = data[data.length - 1];
    const dailyChange = calculateDailyChange(data, usePreviousDayAverage);
    const avgSell = sells.length ? sells.reduce((a, b) => a + b, 0) / sells.length : 0;
    const avgBuy = buys.length ? buys.reduce((a, b) => a + b, 0) / buys.length : 0;
    const spread = (last.cotizacion > 0 && last.purchase > 0) ? last.purchase - last.cotizacion : 0;
    return {
      maxSell: sells.length ? Math.max(...sells) : 0,
      minSell: sells.length ? Math.min(...sells) : 0,
      maxBuy: buys.length ? Math.max(...buys) : 0,
      minBuy: buys.length ? Math.min(...buys) : 0,
      count: data.length,
      dailyChange,
      avgSell,
      avgBuy,
      spread,
      lastUpdate: last.datetime,
    };
  }

  constructor() {
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark';
    if (savedTheme) this.theme.set(savedTheme);
    this.applyTheme();

    this.routerSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.setTab(this.tabFromUrl(event.urlAfterRedirects)));

    this.pollSub = this.cotizacionService.cotizaciones$.subscribe({
      next: (result: CotizacionResult) => {
        if (result.error || result.data === null) {
          this.error.set('Error al cargar las cotizaciones. Reintentando...');
          this.loading.set(false);
        } else {
          this.allCotizaciones.set(result.data);
          this.error.set(null);
          const tab = this.activeTab();
          this.animationRunId++;
          this.animationStartedFor = null;
          this.cancelAllCountUps();
          this.chartsReady.set(false);
          this.prepareAnimations(tab);
          this.pendingAnimationTab = tab;
          this.loading.set(false);
        }
      },
    });

    effect(() => {
      this.allCotizaciones();
      const isLoading = this.loading();
      const tab = this.activeTab();
      const _ = this.theme();
      this.chartsReady();
      if (!isLoading) {
        this.scheduleChartRebuild(tab);
      }
    });

    // Theme changes update chart colors after the count-up gate permits chart rendering.
    effect(() => {
      const currentTheme = this.theme();
      localStorage.setItem('theme', currentTheme);
      this.applyTheme();
    });
  }

  ngOnDestroy(): void {
    this.pollSub?.unsubscribe();
    this.routerSub?.unsubscribe();
    if (this.chartRebuildTimer !== undefined) window.clearTimeout(this.chartRebuildTimer);
    this.countUpTimers.forEach((t) => cancelAnimationFrame(t));
    this.cancelAllCountUps();
    this.destroyCharts();
  }

  toggleTheme(): void {
    this.theme.set(this.theme() === 'dark' ? 'light' : 'dark');
  }

  private triggerCountUp(target: number, sig: ReturnType<typeof signal<number>>, duration: number, onComplete: () => void = () => {}): void {
    if (!Number.isFinite(target) || target <= 0) {
      this.cancelCountUp(sig);
      sig.set(0);
      onComplete();
      return;
    }

    this.cancelCountUp(sig);
    const timers: number[] = [];
    this.countUpMap.set(sig, timers);

    // Reuse the pre-rendered random start; otherwise create one when the
    // current value is already at or beyond the target.
    const current = sig();
    const start = current > 0 && current < target ? current : computeCountUpStart(target);
    sig.set(start);

    const startTime = performance.now();
    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      sig.set(clampPositive(start + (target - start) * eased));
      if (progress < 1) {
        timers.push(requestAnimationFrame(animate));
      } else {
        sig.set(target);
        this.countUpMap.delete(sig);
        onComplete();
      }
    };
    timers.push(requestAnimationFrame(animate));
  }

  /** true when USDT buy price < USD Oficial sell price */
  readonly usdtCheaper = computed(() => {
    const usdt = this.latestUsdt();
    const oficial = this.latestOficial();
    if (!usdt || !oficial) return false;
    const usdtBuy = usdt.purchase > 0 ? usdt.purchase : usdt.cotizacion;
    return usdtBuy < oficial.cotizacion;
  });

  /** true when USD Oficial sell price < USDT buy price */
  readonly oficialCheaper = computed(() => {
    const usdt = this.latestUsdt();
    const oficial = this.latestOficial();
    if (!usdt || !oficial) return false;
    const usdtBuy = usdt.purchase > 0 ? usdt.purchase : usdt.cotizacion;
    return oficial.cotizacion < usdtBuy;
  });

  readonly calculatorQuote = computed(() => {
    const kind = this.calculatorCurrency();
    if (kind === 'oficial') return this.latestOficial();
    return this.latestUsdt();
  });

  readonly calculatorRate = computed(() => {
    const quote = this.calculatorQuote();
    if (!quote) return 0;
    return this.calculatorSide() === 'compra'
      ? (quote.purchase > 0 ? quote.purchase : quote.cotizacion)
      : quote.cotizacion;
  });

  readonly calculatorResult = computed(() => {
    const amount = this.calculatorAmount();
    const rate = this.calculatorRate();
    if (!amount || !rate) return 0;
    return this.calculatorMode() === 'usdToBob'
      ? amount * rate
      : amount / rate;
  });

  readonly calculatorLabel = computed(() => {
    const kind = this.calculatorCurrency();
    const side = this.calculatorSide();
    const base = kind === 'oficial' ? 'USD Oficial' : 'USDT';
    return `${base} · ${side === 'compra' ? 'compra' : 'venta'}`;
  });

  readonly calculatorHint = computed(() => {
    const rate = this.calculatorRate();
    const mode = this.calculatorMode();
    const quote = this.calculatorQuote();
    if (!quote || !rate) return 'Seleccioná una cotización disponible para ver el cálculo.';
    const from = mode === 'usdToBob' ? 'USD → BOB' : 'BOB → USD';
    return `${from} usando tasa ${this.calculatorSide()} de ${quote.moneda} (${rate.toFixed(2)} BOB por USD).`;
  });

  normalizeCalculatorAmount(value: string): number {
    const normalized = (value || '').replace(/,/g, '.').trim();
    const parsed = Number.parseFloat(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  readonly shareText = computed(() => {
    const ofi = this.latestOficial();
    const usdt = this.latestUsdt();
    let t = 'Cotizaciones Bolivia\n';
    t += '----------------------------\n';
    if (ofi) {
      t += `USD Oficial (BCB)\n`;
      t += `  Compra: ${ofi.purchase.toFixed(2)} BOB\n`;
      t += `  Venta: ${ofi.cotizacion.toFixed(2)} BOB\n\n`;
    }
    if (usdt) {
      t += `USDT (Binance P2P)\n`;
      t += `  Venta: ${usdt.cotizacion.toFixed(2)} BOB\n`;
      if (usdt.purchase > 0) t += `  Compra: ${usdt.purchase.toFixed(2)} BOB\n`;
      t += `\n`;
    }
    const oro = this.latestOro();
    const plata = this.latestPlata();
    const euro = this.latestEuro();
    const ufv = this.latestUfv();
    if (oro) {
      t += `Oro (BCB)\n`;
      t += `  Compra/Venta: ${oro.cotizacion.toFixed(2)} ${oro.moneda_dest || 'BOB'}\n\n`;
    }
    if (plata) {
      t += `Plata (BCB)\n`;
      t += `  Compra/Venta: ${plata.cotizacion.toFixed(2)} ${plata.moneda_dest || 'BOB'}\n\n`;
    }
    if (euro) {
      t += `Euro (BCB)\n`;
      t += `  Compra/Venta: ${euro.cotizacion.toFixed(2)} ${euro.moneda_dest || 'BOB'}\n\n`;
    }
    if (ufv) {
      t += `UFV (BCB)\n`;
      t += `  Compra/Venta: ${ufv.cotizacion.toFixed(2)} ${ufv.moneda_dest || 'BOB'}\n\n`;
    }
    t += '----------------------------\n';
    t += 'Datos en tiempo real';
    return t;
  });

  readonly shareUrl = computed(() => window.location.href);

  shareWhatsApp(): void {
    const msg = `${this.shareText()}\n\nVer mas: ${this.shareUrl()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  }

  shareTelegram(): void {
    window.open(`https://t.me/share/url?url=${encodeURIComponent(this.shareUrl())}&text=${encodeURIComponent(this.shareText())}`, '_blank');
  }

  private applyTheme(): void {
    const t = this.theme();
    document.documentElement.classList.remove('theme-light', 'theme-dark');
    document.documentElement.classList.add(`theme-${t}`);
    document.body.classList.remove('theme-light', 'theme-dark');
    document.body.classList.add(`theme-${t}`);
  }

  private buildCurrencyChart(
    key: string,
    data: Cotizacion[],
    cfg: CurrencyConfig,
    canvasRef?: ElementRef<HTMLCanvasElement>
  ): void {
    if (!canvasRef) return;
    if (this.charts[key]) this.charts[key]!.destroy();
    if (!data.length) { this.charts[key] = null; return; }
    const chartData = data;

    const isDark = this.theme() === 'dark';
    const canvas = canvasRef.nativeElement;
    const parent = canvas.parentElement;
    const rect = canvas.getBoundingClientRect();
    const cssWidth = Math.max(rect.width, canvas.offsetWidth, parent?.offsetWidth ?? 0);
    const cssHeight = Math.max(rect.height, canvas.offsetHeight, parent?.offsetHeight ?? 0);
    const width = Math.floor(cssWidth > 0 ? cssWidth : 800);
    const height = Math.floor(cssHeight > 0 ? cssHeight : 300);
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d')!;
    const h = height;

    const labels = chartData.map((c) => {
      const d = new Date(c.datetime);
      return key === 'usdt'
        ? d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
        : d.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' });
    });

    const sellVals = chartData.map((c) => c.cotizacion);
    const buyVals = chartData.map((c) => c.purchase);
    const hasBuy = buyVals.some((v) => v > 0);

    const sellGrad = ctx.createLinearGradient(0, 0, 0, h);
    sellGrad.addColorStop(0, `rgba(${cfg.sellRgb}, ${isDark ? 0.25 : 0.35})`);
    sellGrad.addColorStop(1, `rgba(${cfg.sellRgb}, 0)`);

    const buyGrad = ctx.createLinearGradient(0, 0, 0, h);
    buyGrad.addColorStop(0, `rgba(${cfg.buyRgb}, ${isDark ? 0.15 : 0.2})`);
    buyGrad.addColorStop(1, `rgba(${cfg.buyRgb}, 0)`);

    const datasets: any[] = [];

    if (hasBuy) {
      datasets.push({
        label: 'Compra',
        data: buyVals.map((v) => v > 0 ? v : null),
        borderColor: cfg.buyColor,
        backgroundColor: buyGrad,
        borderWidth: 2.5,
        pointRadius: chartData.length > 50 ? 0 : 3,
        pointHoverRadius: 6,
        pointBackgroundColor: cfg.buyColor,
        pointBorderColor: isDark ? 'rgba(15,15,30,0.8)' : 'rgba(255,255,255,0.8)',
        pointBorderWidth: 2,
        fill: true,
        tension: 0.4,
        spanGaps: true,
      });
    }

    datasets.push({
      label: 'Venta',
      data: sellVals,
      borderColor: cfg.sellColor,
      backgroundColor: sellGrad,
      borderWidth: 2.5,
      pointRadius: chartData.length > 50 ? 0 : 3,
      pointHoverRadius: 6,
      pointBackgroundColor: cfg.sellColor,
      pointBorderColor: isDark ? 'rgba(15,15,30,0.8)' : 'rgba(255,255,255,0.8)',
      pointBorderWidth: 2,
      fill: true,
      tension: 0.4,
    });

    this.charts[key] = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        devicePixelRatio: this.isTouchDevice ? Math.min(window.devicePixelRatio || 1, 2) : window.devicePixelRatio,
        animation: false,
        plugins: {
          legend: {
            display: true,
            position: 'top',
            align: 'end',
            labels: {
              color: isDark ? '#94a3b8' : '#64748b',
              font: { size: 11, weight: 600 },
              usePointStyle: true,
              pointStyle: 'circle',
              padding: 16,
            },
          },
          tooltip: {
            backgroundColor: isDark ? 'rgba(15,15,30,0.92)' : 'rgba(255,255,255,0.95)',
            titleColor: isDark ? '#c7d2fe' : '#1e293b',
            bodyColor: isDark ? '#e0e7ff' : '#475569',
            titleFont: { size: 11, weight: 'normal' },
            bodyFont: { size: 13, weight: 'bold' },
            padding: { top: 10, bottom: 10, left: 14, right: 14 },
            cornerRadius: 12,
            borderColor: isDark ? 'rgba(99,102,241,0.2)' : 'rgba(99,102,241,0.3)',
            borderWidth: 1,
            callbacks: {
              title: (items) => chartData[items[0].dataIndex]?.datetime ?? '',
              label: (item) => `${item.dataset.label}: ${chartData[item.dataIndex]?.moneda_dest || 'BOB'} ${(item.parsed.y ?? 0).toFixed(2)}`,
            },
          },
        },
        scales: {
          x: {
            border: { display: false },
            grid: { color: isDark ? 'rgba(148,163,184,0.04)' : 'rgba(0,0,0,0.06)', drawTicks: false },
            ticks: { color: isDark ? '#475569' : '#64748b', font: { size: 10, weight: 500 }, padding: 8, maxRotation: 45 },
          },
          y: {
            border: { display: false },
            grid: { color: isDark ? 'rgba(148,163,184,0.05)' : 'rgba(0,0,0,0.04)', drawTicks: false },
            ticks: { color: isDark ? '#475569' : '#64748b', font: { size: 10, weight: 500 }, padding: 10 },
          },
        },
        interaction: { intersect: false, mode: 'index' },
      },
    });
  }
}
