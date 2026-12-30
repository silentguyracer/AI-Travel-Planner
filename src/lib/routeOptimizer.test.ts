import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ItineraryActivity } from '../types/travel.ts';
import {
  calculateHaversineDistance,
  calculateTotalRouteDistance,
  optimizeDayActivities,
} from './routeOptimizer.ts';

function activity(name: string, lat?: number, lng?: number): ItineraryActivity {
  return {
    timeSlot: 'Morning',
    time: '09:00 AM',
    activity: name,
    locationName: name,
    description: '',
    cost: 'Free',
    tip: '',
    ...(lat !== undefined && lng !== undefined ? { coordinates: { lat, lng } } : {}),
  };
}

describe('calculateHaversineDistance', () => {
  it('returns 0 for identical coordinates', () => {
    assert.equal(calculateHaversineDistance(35.0116, 135.7681, 35.0116, 135.7681), 0);
  });

  it('measures one degree of latitude as roughly 111 km', () => {
    const distance = calculateHaversineDistance(0, 0, 1, 0);
    assert.ok(Math.abs(distance - 111.19) < 0.5, `expected ~111.19 km, got ${distance}`);
  });

  it('is symmetric', () => {
    const forward = calculateHaversineDistance(28.6139, 77.209, 19.076, 72.8777);
    const backward = calculateHaversineDistance(19.076, 72.8777, 28.6139, 77.209);
    assert.ok(Math.abs(forward - backward) < 1e-9);
    // Delhi to Mumbai is roughly 1,150 km great-circle.
    assert.ok(forward > 1100 && forward < 1200, `expected ~1150 km, got ${forward}`);
  });
});

describe('calculateTotalRouteDistance', () => {
  it('returns 0 for empty and single-activity routes', () => {
    assert.equal(calculateTotalRouteDistance([]), 0);
    assert.equal(calculateTotalRouteDistance([activity('A', 0, 0)]), 0);
  });

  it('sums consecutive legs', () => {
    const route = [activity('A', 0, 0), activity('B', 0, 1), activity('C', 0, 2)];
    const expected =
      calculateHaversineDistance(0, 0, 0, 1) + calculateHaversineDistance(0, 1, 0, 2);
    assert.ok(Math.abs(calculateTotalRouteDistance(route) - expected) < 1e-9);
  });

  it('skips legs where an activity has no coordinates', () => {
    const route = [activity('A', 0, 0), activity('No coords'), activity('C', 0, 2)];
    assert.equal(calculateTotalRouteDistance(route), 0);
  });
});

describe('optimizeDayActivities', () => {
  it('leaves routes of two or fewer activities unchanged', () => {
    const route = [activity('A', 0, 0), activity('B', 0, 1)];
    const result = optimizeDayActivities(route);
    assert.deepEqual(
      result.optimizedOrder.map((a) => a.activity),
      ['A', 'B']
    );
    assert.equal(result.savedDistanceKm, 0);
    assert.equal(result.savedMinutesEstimate, 0);
    assert.equal(result.originalDistanceKm, result.optimizedDistanceKm);
  });

  it('reorders a zig-zag route into nearest-neighbour order', () => {
    const route = [
      activity('A', 0, 0),
      activity('C', 0, 0.03),
      activity('B', 0, 0.01),
      activity('D', 0, 0.02),
    ];
    const result = optimizeDayActivities(route);
    assert.deepEqual(
      result.optimizedOrder.map((a) => a.activity),
      ['A', 'B', 'D', 'C']
    );
    assert.ok(result.optimizedDistanceKm < result.originalDistanceKm);
    assert.ok(result.savedDistanceKm > 0);
    assert.equal(
      result.savedMinutesEstimate,
      Math.round(result.savedDistanceKm * 15)
    );
  });

  it('keeps every activity and reassigns time slots in order', () => {
    const route = [
      activity('A', 0, 0),
      activity('C', 0, 0.03),
      activity('B', 0, 0.01),
      activity('D', 0, 0.02),
      activity('E', 0, 0.04),
    ];
    const result = optimizeDayActivities(route);
    assert.equal(result.optimizedOrder.length, route.length);
    assert.deepEqual(
      [...result.optimizedOrder.map((a) => a.activity)].sort(),
      ['A', 'B', 'C', 'D', 'E']
    );
    assert.deepEqual(
      result.optimizedOrder.map((a) => a.timeSlot),
      ['Morning', 'Afternoon', 'Evening', 'Night', 'Night']
    );
  });

  it('reports no savings for an already-optimal route', () => {
    const route = [
      activity('A', 0, 0),
      activity('B', 0, 0.01),
      activity('C', 0, 0.02),
      activity('D', 0, 0.03),
    ];
    const result = optimizeDayActivities(route);
    assert.deepEqual(
      result.optimizedOrder.map((a) => a.activity),
      ['A', 'B', 'C', 'D']
    );
    assert.equal(result.savedDistanceKm, 0);
  });
});
