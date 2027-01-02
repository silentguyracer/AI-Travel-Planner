import type { LiveIntelResponse } from '@/app/api/live-intel/route';
import type { WikiIntelResponse } from '@/app/api/wiki-intel/route';
import type { FxRatesResponse } from '@/app/api/fx-rates/route';
import type { HolidaysResponse } from '@/app/api/holidays/route';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const liveCache = new Map<string, CacheEntry<LiveIntelResponse>>();
const wikiCache = new Map<string, CacheEntry<WikiIntelResponse>>();
const citiesCache = new Map<string, CacheEntry<unknown[]>>();
const holidaysCache = new Map<string, CacheEntry<HolidaysResponse>>();
let fxCacheEntry: CacheEntry<FxRatesResponse> | null = null;

const pendingLive = new Map<string, Promise<LiveIntelResponse | null>>();
const pendingWiki = new Map<string, Promise<WikiIntelResponse | null>>();
const pendingCities = new Map<string, Promise<unknown[]>>();
const pendingHolidays = new Map<string, Promise<HolidaysResponse | null>>();
let pendingFx: Promise<FxRatesResponse | null> | null = null;

const LIVE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const WIKI_TTL_MS = 60 * 60 * 1000; // 60 minutes
const CITIES_TTL_MS = 15 * 60 * 1000; // 15 minutes

function normalizeKey(city: string): string {
  return city.trim().toLowerCase();
}

export async function fetchLiveIntelCached(city: string): Promise<LiveIntelResponse | null> {
  const key = normalizeKey(city);
  if (key.length < 2) return null;

  const cached = liveCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const inflight = pendingLive.get(key);
  if (inflight) return inflight;

  const promise = fetch(`/api/live-intel?city=${encodeURIComponent(city.trim())}`)
    .then((res) => (res.ok ? (res.json() as Promise<LiveIntelResponse>) : null))
    .then((data) => {
      if (data && data.source === 'open-meteo-live') {
        liveCache.set(key, { data, expiresAt: Date.now() + LIVE_TTL_MS });
        return data;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      pendingLive.delete(key);
    });

  pendingLive.set(key, promise);
  return promise;
}

export async function fetchWikiIntelCached(city: string): Promise<WikiIntelResponse | null> {
  const key = normalizeKey(city.split(',')[0]);
  if (key.length < 2) return null;

  const cached = wikiCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const inflight = pendingWiki.get(key);
  if (inflight) return inflight;

  const promise = fetch(`/api/wiki-intel?city=${encodeURIComponent(city.trim())}`)
    .then((res) => (res.ok ? (res.json() as Promise<WikiIntelResponse>) : null))
    .then((data) => {
      if (data && data.extract) {
        wikiCache.set(key, { data, expiresAt: Date.now() + WIKI_TTL_MS });
        return data;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      pendingWiki.delete(key);
    });

  pendingWiki.set(key, promise);
  return promise;
}

export async function fetchCitiesCached<T = unknown>(query: string): Promise<T[]> {
  const key = normalizeKey(query);
  if (key.length < 2) return [];

  const cached = citiesCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data as T[];
  }

  const inflight = pendingCities.get(key);
  if (inflight) return inflight as Promise<T[]>;

  const promise = fetch(`/api/cities?q=${encodeURIComponent(query.trim())}`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const list = Array.isArray(data?.cities) ? data.cities : [];
      // Only cache a well-formed response; an HTTP error or malformed
      // payload must not blank this query for the whole TTL.
      if (Array.isArray(data?.cities)) {
        citiesCache.set(key, { data: list, expiresAt: Date.now() + CITIES_TTL_MS });
      }
      return list;
    })
    .catch(() => [])
    .finally(() => {
      pendingCities.delete(key);
    });

  pendingCities.set(key, promise);
  return promise as Promise<T[]>;
}

export async function fetchFxRatesCached(): Promise<FxRatesResponse | null> {
  if (fxCacheEntry && fxCacheEntry.expiresAt > Date.now()) {
    return fxCacheEntry.data;
  }
  if (pendingFx) return pendingFx;

  pendingFx = fetch('/api/fx-rates')
    .then((res) => (res.ok ? (res.json() as Promise<FxRatesResponse>) : null))
    .then((data) => {
      if (data && data.rates) {
        fxCacheEntry = { data, expiresAt: Date.now() + 30 * 60 * 1000 };
        return data;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      pendingFx = null;
    });

  return pendingFx;
}

export async function fetchHolidaysCached(
  destination: string,
  startDate: string,
  endDate: string
): Promise<HolidaysResponse | null> {
  if (!destination || !startDate || !endDate) return null;
  const key = `${normalizeKey(destination)}|${startDate}|${endDate}`;

  const cached = holidaysCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const inflight = pendingHolidays.get(key);
  if (inflight) return inflight;

  const promise = fetch(
    `/api/holidays?destination=${encodeURIComponent(destination)}&startDate=${encodeURIComponent(
      startDate
    )}&endDate=${encodeURIComponent(endDate)}`
  )
    .then((res) => (res.ok ? (res.json() as Promise<HolidaysResponse>) : null))
    .then((data) => {
      if (data) {
        holidaysCache.set(key, { data, expiresAt: Date.now() + 60 * 60 * 1000 });
        return data;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      pendingHolidays.delete(key);
    });

  pendingHolidays.set(key, promise);
  return promise;
}
