import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { AppComponent, calculateDailyChange, computeCountUpStart, clampPositive } from './app.component';
import { routes } from './app.routes';
import { CotizacionService } from './services/cotizacion.service';

const cotizacionServiceMock = {
  cotizaciones$: of({ data: [], error: false }),
};

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter(routes), { provide: CotizacionService, useValue: cotizacionServiceMock }],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render header title', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Cotizaciones');
  });

  it('syncs the active section with hash-router navigation', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/usd');
    expect(app.activeTab()).toBe('usd');

    await router.navigateByUrl('/calculadora');
    expect(app.activeTab()).toBe('calculadora');
    fixture.destroy();
  });

  it('uses the root route for the Todos section', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/');

    expect(router.url).toBe('/');
    expect(fixture.componentInstance.activeTab()).toBe('todo');
    fixture.destroy();
  });

  it('navigates when a section button is pressed', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const usdButton = fixture.nativeElement.querySelectorAll('.section-tab')[1] as HTMLButtonElement;

    usdButton.click();
    await fixture.whenStable();

    expect(router.url).toBe('/usd');
    fixture.destroy();
  });

  it('opens and closes quote details from parent-owned state', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    const quote = { moneda: 'oro', cotizacion: 100, purchase: 0, datetime: '2026-09-10 10:00:00', exchange: 'BCB' };
    const stats = { maxSell: 110, minSell: 90, maxBuy: 0, minBuy: 0, count: 3, dailyChange: { amount: 0.1234, direction: 'up' as const }, avgSell: 100, avgBuy: 0, spread: 0, lastUpdate: quote.datetime };

    app.openQuoteDetails('Oro', 'BCB', quote, stats, '1.4-4', false);
    expect(app.selectedQuote()?.label).toBe('Oro');
    expect(app.selectedQuote()?.hasBuySell).toBeFalse();

    app.closeQuoteDetails();
    expect(app.selectedQuote()).toBeNull();
  });

  it('closes quote details when Escape is handled', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    const quote = { moneda: 'USDT', cotizacion: 7.2, purchase: 7.1, datetime: '2026-09-10 10:00:00', exchange: 'Binance P2P' };
    const stats = { maxSell: 7.3, minSell: 7, maxBuy: 7.2, minBuy: 6.9, count: 2, dailyChange: { amount: -0.1, direction: 'down' as const }, avgSell: 7.1, avgBuy: 7, spread: 0.1, lastUpdate: quote.datetime };

    app.openQuoteDetails('USDT', 'Binance P2P', quote, stats, '1.2-2', true);
    app.closeQuoteDetailsOnEscape();

    expect(app.selectedQuote()).toBeNull();
  });

  it('calculates spread as the user buy price minus the sell price', () => {
    const app = TestBed.createComponent(AppComponent).componentInstance;
    app.allCotizaciones.set([
      { moneda: 'usd oficial', cotizacion: 12.11, purchase: 12.21, datetime: '2026-10-30', exchange: 'BCB' },
      { moneda: 'USDT', cotizacion: 12, purchase: 11.96, datetime: '2026-10-30 23:00:00', exchange: 'binancep2p' },
    ]);

    expect(app.statsOficial().spread).toBeCloseTo(0.10);
    expect(app.statsUsdt().spread).toBeCloseTo(-0.04);

    app.allCotizaciones.set([
      { moneda: 'USDT', cotizacion: 11.96, purchase: 12, datetime: '2026-10-30 23:00:00', exchange: 'binancep2p' },
    ]);
    expect(app.statsUsdt().spread).toBeCloseTo(0.04);
  });

  it('sets USD count-up starting values before switching to the USD tab', () => {
    const app = TestBed.createComponent(AppComponent).componentInstance;
    app.allCotizaciones.set([
      { moneda: 'usd oficial', cotizacion: 6.96, purchase: 6.86, datetime: '2026-10-30', exchange: 'BCB' },
      { moneda: 'USDT', cotizacion: 7.1, purchase: 7, datetime: '2026-10-30 23:00:00', exchange: 'binancep2p' },
    ]);

    app.setTab('usd');

    expect(app.animOfiBuy()).toBeGreaterThan(0);
    expect(app.animOfiSell()).toBeGreaterThan(0);
    expect(app.animUsdtBuy()).toBeGreaterThan(0);
    expect(app.animUsdtSell()).toBeGreaterThan(0);
  });

  it('sets reference-currency count-up values before switching to the metals tab', () => {
    const app = TestBed.createComponent(AppComponent).componentInstance;
    app.allCotizaciones.set([
      { moneda: 'oro', cotizacion: 4155.71, purchase: 4155.71, datetime: '2026-10-30', exchange: 'BCB' },
      { moneda: 'plata', cotizacion: 64.9028, purchase: 64.9028, datetime: '2026-10-30', exchange: 'BCB' },
      { moneda: 'eur', cotizacion: 7.87257, purchase: 7.87257, datetime: '2026-10-30', exchange: 'BCB' },
      { moneda: 'ufv', cotizacion: 3.28624, purchase: 3.28624, datetime: '2026-10-30', exchange: 'BCB' },
    ]);

    app.setTab('metales');

    expect(app.animOroSell()).toBeGreaterThan(0);
    expect(app.animPlataSell()).toBeGreaterThan(0);
    expect(app.animEuroSell()).toBeGreaterThan(0);
    expect(app.animUfvSell()).toBeGreaterThan(0);
  });

  it('waits for the USD count-up before rendering charts and keeps all points', fakeAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    (app as any).isTouchDevice = false;
    app.allCotizaciones.set(Array.from({ length: 900 }, (_, index) => ({
      moneda: 'USDT',
      cotizacion: 10 + index / 100,
      purchase: 9.9 + index / 100,
      datetime: new Date(2026, 0, 1, 0, index).toISOString(),
      exchange: 'binancep2p',
    })));
    app.loading.set(false);

    const order: string[] = [];
    let finishCountUp!: () => void;
    spyOn(app as any, 'runAnimations').and.callFake((_tab: string, onComplete: () => void) => {
      order.push('count-up-started');
      finishCountUp = () => {
        order.push('count-up-finished');
        onComplete();
      };
    });
    const buildChart = (app as any).buildCurrencyChart.bind(app);
    spyOn(app as any, 'buildCurrencyChart').and.callFake((...args: unknown[]) => {
      order.push('chart');
      return buildChart(...args);
    });
    app.setTab('usd');

    fixture.detectChanges();
    tick(0);

    expect(order).toEqual(['count-up-started']);
    expect(fixture.nativeElement.querySelector('.chart-container')).toBeNull();

    finishCountUp();
    fixture.detectChanges();
    tick(0);

    expect(order).toEqual(['count-up-started', 'count-up-finished', 'chart', 'chart']);
    const chart = (app as any).charts.usdt;
    expect(chart.data.labels.length).toBe(900);
    fixture.destroy();
  }));

  it('starts the USD count-up before rebuilding its charts', fakeAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    fixture.detectChanges();
    tick(0);

    app.allCotizaciones.set([
      { moneda: 'usd oficial', cotizacion: 6.96, purchase: 6.86, datetime: '2026-10-30', exchange: 'BCB' },
      { moneda: 'USDT', cotizacion: 7.1, purchase: 7, datetime: '2026-10-30 23:00:00', exchange: 'binancep2p' },
    ]);
    const order: string[] = [];
    spyOn(app as any, 'buildCurrencyChart').and.callFake(() => order.push('chart'));
    let finishCountUp!: () => void;
    spyOn(app as any, 'runAnimations').and.callFake((_tab: string, onComplete: () => void) => {
      order.push('animation');
      finishCountUp = onComplete;
    });

    app.setTab('usd');
    expect(app.animOfiSell()).toBeGreaterThan(0);
    expect(order).toEqual([]);

    fixture.detectChanges();
    tick(0);

    expect(order).toEqual(['animation']);
    finishCountUp();
    fixture.detectChanges();
    tick(0);
    expect(order).toEqual(['animation', 'chart', 'chart']);
    fixture.destroy();
  }));

  it('keeps information links available while loading and after an error', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;

    app.loading.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[href="/privacy-policy.html"]')).not.toBeNull();

    app.loading.set(false);
    app.error.set('Error al cargar las cotizaciones.');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[href="/contact.html"]')).not.toBeNull();
  });
});

describe('computeCountUpStart', () => {
  it('should return 0 for zero, negative, or non-finite targets', () => {
    expect(computeCountUpStart(0)).toBe(0);
    expect(computeCountUpStart(-5)).toBe(0);
    expect(computeCountUpStart(-0.01)).toBe(0);
    expect(computeCountUpStart(NaN)).toBe(0);
    expect(computeCountUpStart(Infinity)).toBe(0);
    expect(computeCountUpStart(-Infinity)).toBe(0);
  });

  it('should always return a positive number strictly below the target', () => {
    const targets = [0.001, 0.1, 1, 6.9, 100, 1234.56];
    for (const target of targets) {
      for (let i = 0; i < 100; i++) {
        const start = computeCountUpStart(target);
        expect(start).toBeGreaterThan(0);
        expect(start).toBeLessThan(target);
      }
    }
  });

  it('should scale between 10% and 80% of the target when there is room', () => {
    // For large targets the 0.01 floor should not interfere.
    expect(computeCountUpStart(100, 0)).toBeCloseTo(10);
    expect(computeCountUpStart(100, 1)).toBeCloseTo(80);
    expect(computeCountUpStart(100, 0.5)).toBeCloseTo(45);
  });

  it('should never produce a negative start even with extreme inputs', () => {
    const badTargets = [-1e9, -1, -1e-9, 0, NaN, Infinity, -Infinity];
    for (const target of badTargets) {
      const start = computeCountUpStart(target);
      expect(start).toBe(0);
    }
  });
});

describe('clampPositive', () => {
  it('should leave positive values unchanged', () => {
    expect(clampPositive(1)).toBe(1);
    expect(clampPositive(0.01)).toBe(0.01);
    expect(clampPositive(999)).toBe(999);
  });

  it('should clamp negative values and zero to 0', () => {
    expect(clampPositive(-1)).toBe(0);
    expect(clampPositive(-0.001)).toBe(0);
    expect(clampPositive(0)).toBe(0);
  });
});

describe('calculateDailyChange', () => {
  const quote = (datetime: string, cotizacion: number) => ({
    moneda: 'USDT', cotizacion, purchase: 0, datetime, exchange: 'test',
  });

  it('compares the latest value with the previous day close for regular currencies', () => {
    const change = calculateDailyChange([
      quote('2026-04-22 09:00:00', 6.90),
      quote('2026-04-22 18:00:00', 7.00),
      quote('2026-04-23 10:00:00', 7.15),
    ]);

    expect(change).toEqual({ amount: 0.15, direction: 'up' });
  });

  it('compares USDT with the previous day average', () => {
    const change = calculateDailyChange([
      quote('2026-04-22 09:00:00', 9.40),
      quote('2026-04-22 18:00:00', 9.60),
      quote('2026-04-23 10:00:00', 9.70),
    ], true);

    expect(change.amount).toBeCloseTo(0.20);
    expect(change.direction).toBe('up');
  });

  it('returns a neutral change when there is no previous day', () => {
    expect(calculateDailyChange([quote('2026-04-23 10:00:00', 9.70)])).toEqual({ amount: 0, direction: 'flat' });
  });
});
