import { NextRequest, NextResponse } from 'next/server';

export interface LiveIntelResponse {
  city: string;
  country?: string;
  lat: number;
  lng: number;
  timezone: string;
  localTime: string;
  current: {
    tempC: number;
    feelsLikeC: number;
    humidity: number;
    windKmh: number;
    weatherCode: number;
    condition: string;
    emoji: string;
    isDay: boolean;
  };
  airQuality?: {
    usAqi: number;
    label: 'Good' | 'Moderate' | 'Sensitive' | 'Unhealthy';
  };
  daily: {
    date: string;
    tempMaxC: number;
    tempMinC: number;
    precipProb: number;
    uvIndexMax: number;
    sunrise: string;
    sunset: string;
    weatherCode: number;
    condition: string;
    emoji: string;
  }[];
  source: 'open-meteo-live' | 'fallback';
}

function decodeWmoCode(code: number): { condition: string; emoji: string } {
  if (code === 0) return { condition: 'Clear Sky', emoji: '☀️' };
  if (code === 1 || code === 2) return { condition: 'Partly Cloudy', emoji: '⛅' };
  if (code === 3) return { condition: 'Overcast', emoji: '☁️' };
  if (code === 45 || code === 48) return { condition: 'Foggy', emoji: '🌫️' };
  if (code >= 51 && code <= 57) return { condition: 'Light Drizzle', emoji: '🌦️' };
  if (code >= 61 && code <= 67) return { condition: 'Rain', emoji: '🌧️' };
  if (code >= 71 && code <= 77) return { condition: 'Snow', emoji: '❄️' };
  if (code >= 80 && code <= 82) return { condition: 'Rain Showers', emoji: '🌦️' };
  if (code >= 85 && code <= 86) return { condition: 'Snow Showers', emoji: '🌨️' };
  if (code >= 95) return { condition: 'Thunderstorm', emoji: '⛈️' };
  return { condition: 'Pleasant', emoji: '🌤️' };
}

function formatLocalTime(timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hour12: true,
    }).format(new Date());
  } catch {
    return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get('city')?.trim() || '';
  const latParam = searchParams.get('lat');
  const lngParam = searchParams.get('lng');

  if (!query && (!latParam || !lngParam)) {
    return NextResponse.json({ error: 'Provide city or lat/lng' }, { status: 400 });
  }

  try {
    let lat = latParam ? parseFloat(latParam) : 0;
    let lng = lngParam ? parseFloat(lngParam) : 0;
    let resolvedCity = query.split(',')[0].trim();
    let resolvedCountry = query.split(',')[1]?.trim();

    // 1. Geocode city if lat/lng not provided
    if (!latParam || !lngParam) {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        resolvedCity
      )}&count=1&language=en&format=json`;
      const geoRes = await fetch(geoUrl, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(4000),
      });
      if (geoRes.ok) {
        const geoData = await geoRes.json();
        const first = geoData?.results?.[0];
        if (first) {
          lat = first.latitude;
          lng = first.longitude;
          resolvedCity = first.name || resolvedCity;
          resolvedCountry = first.country || resolvedCountry;
        }
      }
    }

    if (!lat && !lng) {
      return NextResponse.json({ error: 'Location not found' }, { status: 404 });
    }

    // 2. Fetch live weather + air quality in parallel from Open-Meteo
    const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max&timezone=auto&forecast_days=7`;
    const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}&current=us_aqi`;

    const [weatherRes, aqiRes] = await Promise.all([
      fetch(forecastUrl, {
        next: { revalidate: 900 },
        signal: AbortSignal.timeout(4500),
      }),
      fetch(aqiUrl, {
        next: { revalidate: 1800 },
        signal: AbortSignal.timeout(3500),
      }).catch(() => null),
    ]);

    if (!weatherRes.ok) {
      throw new Error(`Open-Meteo weather failed: ${weatherRes.status}`);
    }

    let airQuality: LiveIntelResponse['airQuality'];
    if (aqiRes && aqiRes.ok) {
      const aqiData = await aqiRes.json().catch(() => null);
      const rawAqi = aqiData?.current?.us_aqi;
      if (typeof rawAqi === 'number') {
        const usAqi = Math.round(rawAqi);
        const label =
          usAqi <= 50 ? 'Good' : usAqi <= 100 ? 'Moderate' : usAqi <= 150 ? 'Sensitive' : 'Unhealthy';
        airQuality = { usAqi, label };
      }
    }

    const w = await weatherRes.json();
    const cur = w.current || {};
    const curDecoded = decodeWmoCode(Number(cur.weather_code ?? 1));
    const timezone = w.timezone || 'UTC';

    const dailyDates: string[] = w.daily?.time || [];
    const daily = dailyDates.map((dateStr: string, idx: number) => {
      const code = Number(w.daily?.weather_code?.[idx] ?? 1);
      const dec = decodeWmoCode(code);
      return {
        date: dateStr,
        tempMaxC: Math.round(Number(w.daily?.temperature_2m_max?.[idx] ?? 24)),
        tempMinC: Math.round(Number(w.daily?.temperature_2m_min?.[idx] ?? 16)),
        precipProb: Math.round(Number(w.daily?.precipitation_probability_max?.[idx] ?? 10)),
        uvIndexMax: Math.round(Number(w.daily?.uv_index_max?.[idx] ?? 5)),
        sunrise: (w.daily?.sunrise?.[idx] || '').split('T')[1] || '06:15',
        sunset: (w.daily?.sunset?.[idx] || '').split('T')[1] || '18:30',
        weatherCode: code,
        condition: dec.condition,
        emoji: dec.emoji,
      };
    });

    const payload: LiveIntelResponse = {
      city: resolvedCity,
      country: resolvedCountry,
      lat,
      lng,
      timezone,
      localTime: formatLocalTime(timezone),
      current: {
        tempC: Math.round(Number(cur.temperature_2m ?? 22)),
        feelsLikeC: Math.round(Number(cur.apparent_temperature ?? 22)),
        humidity: Math.round(Number(cur.relative_humidity_2m ?? 55)),
        windKmh: Math.round(Number(cur.wind_speed_10m ?? 12)),
        weatherCode: Number(cur.weather_code ?? 1),
        condition: curDecoded.condition,
        emoji: curDecoded.emoji,
        isDay: Boolean(cur.is_day ?? 1),
      },
      airQuality,
      daily,
      source: 'open-meteo-live',
    };

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1800',
      },
    });
  } catch (err) {
    console.warn('[live-intel] Open-Meteo error:', err);
    return NextResponse.json(
      { error: 'Unable to fetch live telemetry right now' },
      { status: 502 }
    );
  }
}
