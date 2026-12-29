import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { TripPlan } from '../types/travel.ts';
import { decodeTripFromUrl, encodeTripToUrl } from './shareUrl.ts';

const sampleTrip = {
  id: 'trip-1',
  destination: 'Kyoto',
  days: [{ day: 1, title: 'Arrival in 京都' }],
  budget: 1200,
} as unknown as TripPlan;

describe('encodeTripToUrl / decodeTripFromUrl', () => {
  it('round-trips a trip plan', () => {
    const encoded = encodeTripToUrl(sampleTrip);
    assert.ok(encoded.length > 0);
    assert.deepEqual(decodeTripFromUrl(encoded), sampleTrip);
  });

  it('round-trips non-ASCII text', () => {
    const trip = { destination: 'Zürich — ₹ budget, 京都 itinerary' } as unknown as TripPlan;
    assert.deepEqual(decodeTripFromUrl(encodeTripToUrl(trip)), trip);
  });

  it('returns null for invalid input instead of throwing', () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      assert.equal(decodeTripFromUrl('not-valid-base64!!!'), null);
      assert.equal(decodeTripFromUrl(''), null);
    } finally {
      console.error = originalError;
    }
  });
});
