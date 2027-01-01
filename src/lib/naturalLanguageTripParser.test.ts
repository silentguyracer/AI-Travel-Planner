import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseNaturalLanguageTrip } from './naturalLanguageTripParser.ts';

describe('parseNaturalLanguageTrip duration', () => {
  it('parses days, weeks and weekends', () => {
    assert.equal(parseNaturalLanguageTrip('5 days in Paris').duration, 5);
    assert.equal(parseNaturalLanguageTrip('2 weeks in Paris').duration, 14);
    assert.equal(parseNaturalLanguageTrip('a weekend in Kyoto').duration, 3);
    assert.equal(parseNaturalLanguageTrip('10d in Rome').duration, 10);
  });

  it('clamps duration to 30 days and leaves it unset when absent', () => {
    assert.equal(parseNaturalLanguageTrip('60 days in Paris').duration, 30);
    assert.equal(parseNaturalLanguageTrip('Paris please').duration, undefined);
  });
});

describe('parseNaturalLanguageTrip budget and companion', () => {
  it('detects budget tiers, luxury winning over economy keywords', () => {
    assert.equal(parseNaturalLanguageTrip('luxury resort trip').budget, 'luxury');
    assert.equal(parseNaturalLanguageTrip('cheap hostel backpacking').budget, 'economy');
    assert.equal(parseNaturalLanguageTrip('mid-range comfort').budget, 'moderate');
    assert.equal(parseNaturalLanguageTrip('luxury on a budget').budget, 'luxury');
    assert.equal(parseNaturalLanguageTrip('Paris').budget, undefined);
  });

  it('detects companion types', () => {
    assert.equal(parseNaturalLanguageTrip('family trip with kids').companion, 'family');
    assert.equal(parseNaturalLanguageTrip('romantic honeymoon').companion, 'couple');
    assert.equal(parseNaturalLanguageTrip('trip with friends').companion, 'friends');
    assert.equal(parseNaturalLanguageTrip('solo adventure').companion, 'solo');
  });
});

describe('parseNaturalLanguageTrip styles', () => {
  it('collects every matching style', () => {
    const parsed = parseNaturalLanguageTrip('museums, ramen and hiking');
    assert.deepEqual(parsed.styles, ['cultural', 'foodie', 'adventure']);
  });

  it('defaults to cultural and foodie when nothing matches', () => {
    assert.deepEqual(parseNaturalLanguageTrip('3 days in Paris').styles, ['cultural', 'foodie']);
  });
});

describe('parseNaturalLanguageTrip destinations', () => {
  it('resolves a single known city with its country', () => {
    const parsed = parseNaturalLanguageTrip('5 days in Kyoto');
    assert.equal(parsed.destination, 'Kyoto, Japan');
    assert.equal(parsed.multiCityStops, undefined);
    assert.ok(parsed.summaryBadges[0].includes('Kyoto, Japan'));
  });

  it('splits days across multiple cities in mention order, remainder first', () => {
    const parsed = parseNaturalLanguageTrip('7 days in Paris and Rome');
    assert.equal(parsed.destination, 'Paris, France');
    assert.deepEqual(parsed.multiCityStops, [
      { city: 'Paris, France', days: 4 },
      { city: 'Rome, Italy', days: 3 },
    ]);
    assert.ok(parsed.summaryBadges[0].includes('Paris → Rome'));
  });

  it('does not match a city name inside another word', () => {
    const parsed = parseNaturalLanguageTrip('a romantic getaway');
    assert.notEqual(parsed.destination, 'Rome, Italy');
    assert.equal(parsed.companion, 'couple');
  });

  it('falls back to a capitalised place after "to" for unknown cities', () => {
    assert.equal(parseNaturalLanguageTrip('trip to Atlantis').destination, 'Atlantis');
  });

  it('returns an empty destination and capped badges for empty input', () => {
    const parsed = parseNaturalLanguageTrip('   ');
    assert.equal(parsed.destination, '');
    assert.equal(parsed.duration, undefined);
    assert.ok(parsed.summaryBadges.length <= 6);
  });

  it('keeps the original text as specific interests and caps badges at six', () => {
    const input =
      'luxury family 7 days in Paris and Rome with museums ramen hiking spa beaches shopping nightlife photography';
    const parsed = parseNaturalLanguageTrip(input);
    assert.equal(parsed.specificInterests, input);
    assert.equal(parsed.summaryBadges.length, 6);
  });
});
