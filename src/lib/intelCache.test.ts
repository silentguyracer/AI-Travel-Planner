import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  fetchCitiesCached,
  fetchFxRatesCached,
  fetchHolidaysCached,
  fetchLiveIntelCached,
  fetchWikiIntelCached,
} from './intelCache.ts';

// The module-level caches persist for the life of the process, so every
// test uses its own city/query names to stay independent of the others.

const originalFetch = globalThis.fetch;

interface StubResponse {
  ok: boolean;
  json: () => Promise<unknown>;
}

function jsonResponse(body: unknown, ok = true): StubResponse {
  return { ok, json: async () => body };
}

/** Replaces global fetch with a recording stub; returns the requested URLs. */
function stubFetch(
  handler: (url: string) => StubResponse | Promise<StubResponse>
): string[] {
  const calls: string[] = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    return handler(url);
  }) as typeof fetch;
  return calls;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('intelCache input guards', () => {
  it('returns empty results for too-short queries without fetching', async () => {
    const calls = stubFetch(() => jsonResponse({}));
    assert.equal(await fetchLiveIntelCached(' a '), null);
    assert.equal(await fetchWikiIntelCached('x'), null);
    assert.deepEqual(await fetchCitiesCached('q'), []);
    assert.deepEqual(calls, []);
  });

  it('returns null for holidays when any argument is missing', async () => {
    const calls = stubFetch(() => jsonResponse({}));
    assert.equal(await fetchHolidaysCached('', '2027-01-01', '2027-01-05'), null);
    assert.equal(await fetchHolidaysCached('Japan', '', '2027-01-05'), null);
    assert.equal(await fetchHolidaysCached('Japan', '2027-01-01', ''), null);
    assert.deepEqual(calls, []);
  });
});

describe('fetchLiveIntelCached', () => {
  it('caches a live response under the normalised city name', async () => {
    const payload = { source: 'open-meteo-live', city: 'Lisbon', tempC: 18 };
    const calls = stubFetch(() => jsonResponse(payload));

    const first = await fetchLiveIntelCached(' Lisbon ');
    const second = await fetchLiveIntelCached('LISBON');

    assert.deepEqual(first, payload);
    assert.equal(second, first); // same cached object, no second fetch
    assert.deepEqual(calls, ['/api/live-intel?city=Lisbon']);
  });

  it('does not cache responses that are not from the live source', async () => {
    const calls = stubFetch(() =>
      jsonResponse({ source: 'fallback', city: 'Porto' })
    );
    assert.equal(await fetchLiveIntelCached('Porto'), null);
    assert.equal(await fetchLiveIntelCached('Porto'), null);
    assert.equal(calls.length, 2); // retried instead of serving the fallback
  });

  it('returns null on HTTP errors and network failures without caching', async () => {
    let attempt = 0;
    const calls = stubFetch(() => {
      attempt += 1;
      if (attempt === 1) return jsonResponse({}, false);
      throw new Error('network down');
    });
    assert.equal(await fetchLiveIntelCached('Braga'), null);
    assert.equal(await fetchLiveIntelCached('Braga'), null);
    assert.equal(calls.length, 2);
  });

  it('shares one in-flight request between concurrent callers', async () => {
    let resolveFetch: (res: StubResponse) => void = () => {};
    const calls = stubFetch(
      () => new Promise<StubResponse>((resolve) => (resolveFetch = resolve))
    );

    const first = fetchLiveIntelCached('Coimbra');
    const second = fetchLiveIntelCached(' coimbra ');
    assert.equal(calls.length, 1);

    const payload = { source: 'open-meteo-live', city: 'Coimbra' };
    resolveFetch(jsonResponse(payload));
    assert.deepEqual(await first, payload);
    assert.deepEqual(await second, payload);
    assert.equal(calls.length, 1);
  });
});

describe('fetchWikiIntelCached', () => {
  it('keys the cache on the city before the comma', async () => {
    const payload = { extract: 'Kyoto is a city in Japan.', title: 'Kyoto' };
    const calls = stubFetch(() => jsonResponse(payload));

    assert.deepEqual(await fetchWikiIntelCached('Kyoto, Japan'), payload);
    assert.deepEqual(await fetchWikiIntelCached('kyoto'), payload);
    assert.deepEqual(calls, ['/api/wiki-intel?city=Kyoto%2C%20Japan']);
  });

  it('returns null and does not cache when there is no extract', async () => {
    const calls = stubFetch(() => jsonResponse({ title: 'Nowhereville' }));
    assert.equal(await fetchWikiIntelCached('Nowhereville'), null);
    assert.equal(await fetchWikiIntelCached('Nowhereville'), null);
    assert.equal(calls.length, 2);
  });
});

describe('fetchCitiesCached', () => {
  it('returns and caches the city list under the normalised query', async () => {
    const cities = [{ name: 'San Marino' }, { name: 'San Jose' }];
    const calls = stubFetch(() => jsonResponse({ cities }));

    assert.deepEqual(await fetchCitiesCached(' San '), cities);
    assert.deepEqual(await fetchCitiesCached('san'), cities);
    assert.deepEqual(calls, ['/api/cities?q=San']);
  });

  it('returns an empty list for a malformed payload without caching it', async () => {
    let attempt = 0;
    const cities = [{ name: 'Zztop City' }];
    const calls = stubFetch(() => {
      attempt += 1;
      return attempt === 1
        ? jsonResponse({ unexpected: true })
        : jsonResponse({ cities });
    });
    assert.deepEqual(await fetchCitiesCached('zztop'), []);
    // The malformed response was not cached, so the retry reaches the API.
    assert.deepEqual(await fetchCitiesCached('zztop'), cities);
    assert.equal(calls.length, 2);
  });

  it('returns an empty list when the request fails', async () => {
    stubFetch(() => {
      throw new Error('network down');
    });
    assert.deepEqual(await fetchCitiesCached('failtown'), []);
  });
});

describe('fetchFxRatesCached', () => {
  it('retries after a response without rates, then caches the good one', async () => {
    let attempt = 0;
    const payload = { rates: { EUR: 0.92, INR: 83.1 }, base: 'USD' };
    const calls = stubFetch(() => {
      attempt += 1;
      return jsonResponse(attempt === 1 ? {} : payload);
    });

    assert.equal(await fetchFxRatesCached(), null);
    assert.deepEqual(await fetchFxRatesCached(), payload);
    assert.deepEqual(await fetchFxRatesCached(), payload);
    assert.deepEqual(calls, ['/api/fx-rates', '/api/fx-rates']);
  });
});

describe('fetchHolidaysCached', () => {
  it('caches per destination and date range, encoding the query', async () => {
    const payload = { holidays: [{ date: '2027-01-01', name: 'New Year' }] };
    const calls = stubFetch(() => jsonResponse(payload));

    assert.deepEqual(
      await fetchHolidaysCached('New Zealand', '2027-01-01', '2027-01-07'),
      payload
    );
    assert.deepEqual(
      await fetchHolidaysCached(' new zealand ', '2027-01-01', '2027-01-07'),
      payload
    );
    // A different date range is a different cache entry.
    assert.deepEqual(
      await fetchHolidaysCached('New Zealand', '2027-02-01', '2027-02-07'),
      payload
    );

    assert.deepEqual(calls, [
      '/api/holidays?destination=New%20Zealand&startDate=2027-01-01&endDate=2027-01-07',
      '/api/holidays?destination=New%20Zealand&startDate=2027-02-01&endDate=2027-02-07',
    ]);
  });
});
