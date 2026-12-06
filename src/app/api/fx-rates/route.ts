import { NextResponse } from 'next/server';

export interface FxRatesResponse {
  base: 'USD';
  rates: Record<string, number>;
  updatedAt: string;
  source: 'live-fx' | 'fallback';
}

const FALLBACK_RATES: Record<string, number> = {
  USD: 1.0,
  INR: 86.0,
  EUR: 0.92,
  GBP: 0.79,
  AED: 3.67,
  JPY: 152.0,
  AUD: 1.53,
  CAD: 1.39,
  SGD: 1.34,
  CHF: 0.88,
};

export async function GET() {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      next: { revalidate: 21600 }, // 6 hours
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) {
      throw new Error(`FX API status ${res.status}`);
    }

    const data = await res.json();
    const r = data?.rates;
    if (!r || typeof r !== 'object') {
      throw new Error('Invalid FX payload');
    }

    const filtered: Record<string, number> = {};
    for (const code of Object.keys(FALLBACK_RATES)) {
      filtered[code] = typeof r[code] === 'number' ? r[code] : FALLBACK_RATES[code];
    }

    const payload: FxRatesResponse = {
      base: 'USD',
      rates: filtered,
      updatedAt: data.time_last_update_utc || new Date().toUTCString(),
      source: 'live-fx',
    };

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=43200',
      },
    });
  } catch {
    return NextResponse.json(
      {
        base: 'USD',
        rates: FALLBACK_RATES,
        updatedAt: new Date().toUTCString(),
        source: 'fallback',
      } satisfies FxRatesResponse,
      {
        headers: {
          'Cache-Control': 'public, s-maxage=1800',
        },
      }
    );
  }
}
