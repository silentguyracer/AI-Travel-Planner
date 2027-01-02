import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ItineraryActivity } from '../types/travel.ts';
import { computeTransitBetweenStops } from './transitMatrix.ts';

function activity(
  name: string,
  lat?: number,
  lng?: number,
  locationName: string = name
): ItineraryActivity {
  return {
    timeSlot: 'Morning',
    time: '09:00 AM',
    activity: name,
    locationName,
    description: '',
    cost: 'Free',
    tip: '',
    ...(lat !== undefined && lng !== undefined ? { coordinates: { lat, lng } } : {}),
  };
}

// At the equator one degree of latitude is ~111.195 km, so a latitude
// offset of km / 111.195 places two stops roughly `km` apart.
function stopsKmApart(km: number): [ItineraryActivity, ItineraryActivity] {
  return [activity('Start', 0, 0), activity('End', km / 111.195, 0)];
}

describe('computeTransitBetweenStops', () => {
  it('falls back to a 1.2 km walk when either stop has no coordinates', () => {
    const step = computeTransitBetweenStops(
      activity('Hotel', 0, 0),
      activity('Museum'),
      'Kyoto'
    );
    assert.equal(step.distanceKm, 1.2);
    assert.equal(step.mode, 'walk');
    assert.equal(step.estimatedMinutes, 17); // round(1.2 * 14)
    assert.equal(step.summary, 'Scenic 1200m walk through urban neighborhood');
    assert.equal(step.fromActivity, 'Hotel');
    assert.equal(step.toActivity, 'Museum');
  });

  it('reports a zero-distance walk for identical coordinates', () => {
    const step = computeTransitBetweenStops(
      activity('A', 35.0116, 135.7681),
      activity('B', 35.0116, 135.7681),
      'Kyoto'
    );
    assert.equal(step.distanceKm, 0);
    assert.equal(step.mode, 'walk');
    assert.equal(step.estimatedMinutes, 0);
    assert.equal(step.summary, 'Scenic 0m walk through urban neighborhood');
  });

  it('uses the scenic-walk summary and walking pace for short hops', () => {
    const [a, b] = stopsKmApart(0.5);
    const step = computeTransitBetweenStops(a, b, 'Testville');
    assert.equal(step.mode, 'walk');
    assert.equal(step.distanceKm, 0.5);
    assert.equal(step.estimatedMinutes, 7); // round(0.5 * 14)
    assert.equal(step.summary, 'Scenic 500m walk through urban neighborhood');
    assert.match(step.navigationUrl, /travelmode=walking$/);
  });

  it('offers the pleasant-walk summary in the 1.5-2.5 km band', () => {
    const [a, b] = stopsKmApart(2);
    const step = computeTransitBetweenStops(a, b, 'Testville');
    assert.equal(step.mode, 'walk');
    assert.equal(step.distanceKm, 2);
    assert.equal(step.summary, 'Pleasant walk or quick 5-min taxi / bus');
    assert.match(step.navigationUrl, /travelmode=walking$/);
  });

  it('switches to metro above 2.5 km with its own time estimate', () => {
    const [a, b] = stopsKmApart(6);
    const step = computeTransitBetweenStops(a, b, 'Testville');
    assert.equal(step.mode, 'metro');
    assert.equal(step.distanceKm, 6);
    assert.equal(step.estimatedMinutes, 23); // round(8 + 6 * 2.5)
    assert.equal(step.summary, 'Direct urban subway / train connection (~23 mins)');
    assert.match(step.navigationUrl, /travelmode=transit$/);
  });

  it('switches to regional transit above 12 km', () => {
    const [a, b] = stopsKmApart(20);
    const step = computeTransitBetweenStops(a, b, 'Testville');
    assert.equal(step.mode, 'transit');
    assert.equal(step.distanceKm, 20);
    assert.equal(step.estimatedMinutes, 55); // round(15 + 20 * 2)
    assert.equal(step.summary, 'Express regional train or express shuttle');
    assert.match(step.navigationUrl, /travelmode=transit$/);
  });

  it('applies the mode thresholds on either side of each boundary', () => {
    const modeAt = (km: number) => {
      const [a, b] = stopsKmApart(km);
      return computeTransitBetweenStops(a, b, 'Testville').mode;
    };
    assert.equal(modeAt(2.4), 'walk');
    assert.equal(modeAt(2.6), 'metro');
    assert.equal(modeAt(11.9), 'metro');
    assert.equal(modeAt(12.1), 'transit');
  });

  it('rounds the reported distance to two decimal places', () => {
    // One degree of latitude is ~111.195 km, reported as 111.19 km.
    const step = computeTransitBetweenStops(
      activity('South', 0, 0),
      activity('North', 1, 0),
      'Testville'
    );
    assert.equal(step.distanceKm, 111.19);
    assert.equal(step.mode, 'transit');
  });

  it('falls back to the activity name when locationName is empty', () => {
    const step = computeTransitBetweenStops(
      activity('Sunrise hike', 0, 0, ''),
      activity('Breakfast', 0, 0.01, ''),
      'Manali'
    );
    assert.equal(step.fromActivity, 'Sunrise hike');
    assert.equal(step.toActivity, 'Breakfast');
    assert.ok(step.navigationUrl.includes(encodeURIComponent('Sunrise hike Manali')));
    assert.ok(step.navigationUrl.includes(encodeURIComponent('Breakfast Manali')));
  });

  it('builds an encoded Google Maps directions URL from both stops', () => {
    const step = computeTransitBetweenStops(
      activity('Visit', 0, 0, 'Café & Bakery'),
      activity('Visit', 0, 0.05, 'Old Town'),
      'New Delhi'
    );
    const url = new URL(step.navigationUrl);
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/dir/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('origin'), 'Café & Bakery New Delhi');
    assert.equal(url.searchParams.get('destination'), 'Old Town New Delhi');
    assert.equal(url.searchParams.get('travelmode'), 'transit'); // ~5.56 km -> metro
  });
});
