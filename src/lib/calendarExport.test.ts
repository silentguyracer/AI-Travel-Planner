import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { TripPlan } from '../types/travel.ts';
import { generateGoogleCalendarUrl, generateICS } from './calendarExport.ts';

function makeTrip(overrides: Record<string, unknown> = {}): TripPlan {
  return {
    id: 'trip-1',
    destination: 'Kyoto',
    country: 'Japan',
    duration: 2,
    budget: 'moderate',
    companion: 'couple',
    summary: 'Temples, gardens and great food.',
    highlights: [],
    estimatedBudget: {
      flightsOrTransport: '$400',
      accommodation: '$300',
      foodAndDrinks: '$200',
      activitiesAndSightseeing: '$100',
      totalEstimate: '$1,000',
      currency: 'USD',
    },
    itinerary: [
      {
        day: 1,
        title: 'Old Kyoto',
        theme: 'Temples',
        walkingDistance: '8 km',
        schedule: [
          {
            timeSlot: 'Morning',
            time: '08:00 AM',
            activity: 'Fushimi Inari Shrine',
            locationName: 'Fushimi Ward',
            description: 'Walk through the torii gates.',
            cost: 'Free',
            tip: 'Arrive before 8 AM to beat crowds.',
          },
          {
            timeSlot: 'Afternoon',
            time: '12:30 PM',
            activity: 'Nishiki Market lunch',
            locationName: 'Nakagyo Ward',
            description: 'Graze the food stalls.',
            cost: '$20',
            tip: 'Bring cash.',
          },
        ],
        diningRecommendation: { lunch: 'Nishiki Market', dinner: 'Pontocho Alley' },
      },
      {
        day: 2,
        title: 'Arashiyama',
        theme: 'Nature',
        walkingDistance: '6 km',
        schedule: [
          {
            timeSlot: 'Morning',
            time: '09:00 AM',
            activity: 'Bamboo Grove',
            locationName: 'Arashiyama',
            description: 'Walk the bamboo path.',
            cost: 'Free',
            tip: 'Go early.',
          },
        ],
        diningRecommendation: { lunch: 'Arashiyama', dinner: 'Gion' },
      },
    ],
    placesToVisit: [],
    restaurants: [],
    ...overrides,
  } as unknown as TripPlan;
}

const START = new Date(2027, 5, 15, 12, 0, 0);

function eventTimes(ics: string): { start: Date; end: Date }[] {
  const starts = [...ics.matchAll(/DTSTART:(\d{8}T\d{6}Z)/g)].map((m) => m[1]);
  const ends = [...ics.matchAll(/DTEND:(\d{8}T\d{6}Z)/g)].map((m) => m[1]);
  const parse = (s: string) =>
    new Date(
      Date.UTC(
        Number(s.slice(0, 4)),
        Number(s.slice(4, 6)) - 1,
        Number(s.slice(6, 8)),
        Number(s.slice(9, 11)),
        Number(s.slice(11, 13)),
        Number(s.slice(13, 15))
      )
    );
  return starts.map((s, i) => ({ start: parse(s), end: parse(ends[i]) }));
}

describe('generateICS', () => {
  it('wraps events in a VCALENDAR with CRLF line endings', () => {
    const ics = generateICS(makeTrip(), START);
    assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0'));
    assert.ok(ics.endsWith('END:VCALENDAR'));
    assert.ok(ics.includes('PRODID:-//WanderAI//AI Travel Planner//EN'));
    assert.ok(ics.includes('X-WR-CALNAME:Kyoto - 2 Day Trip'));
    assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 3);
    assert.equal(ics.match(/END:VEVENT/g)?.length, 3);
    assert.ok(!/(?<!\r)\n/.test(ics), 'every newline is part of a CRLF');
  });

  it('emits stable UIDs, summaries and locations per activity', () => {
    const ics = generateICS(makeTrip(), START);
    assert.ok(ics.includes('UID:wanderai-trip-1-d1-a0@wanderai.app'));
    assert.ok(ics.includes('UID:wanderai-trip-1-d2-a0@wanderai.app'));
    assert.ok(ics.includes('SUMMARY:[Day 1] Fushimi Inari Shrine'));
    assert.ok(ics.includes('LOCATION:Fushimi Ward\\, Kyoto'));
    assert.ok(ics.includes('STATUS:CONFIRMED'));
  });

  it('schedules each event for two hours at the parsed activity time', () => {
    const events = eventTimes(generateICS(makeTrip(), START));
    for (const e of events) {
      assert.equal(e.end.getTime() - e.start.getTime(), 2 * 60 * 60 * 1000);
    }
    // 08:00 AM -> 12:30 PM on day 1 is 4.5 hours apart in any timezone.
    assert.equal(events[1].start.getTime() - events[0].start.getTime(), 4.5 * 60 * 60 * 1000);
    // Day 2 at 09:00 starts 25 hours after day 1 at 08:00.
    assert.equal(events[2].start.getTime() - events[0].start.getTime(), 25 * 60 * 60 * 1000);
  });

  it('falls back to the time-slot hour when the time string is unparseable', () => {
    const trip = makeTrip();
    trip.itinerary[0].schedule[0].time = 'after breakfast';
    trip.itinerary[0].schedule[1].time = 'whenever';
    const events = eventTimes(generateICS(trip, START));
    // Morning slot = 09:00, Afternoon slot = 13:00.
    assert.equal(events[1].start.getTime() - events[0].start.getTime(), 4 * 60 * 60 * 1000);
  });

  it('escapes commas, semicolons, backslashes and newlines', () => {
    const trip = makeTrip({ destination: 'Kyoto; West, Japan' });
    trip.itinerary[0].schedule[0].description = 'Line one\nLine two; bring a \\ map, please';
    const ics = generateICS(trip, START);
    assert.ok(ics.includes('X-WR-CALNAME:Kyoto\\; West\\, Japan - 2 Day Trip'));
    assert.ok(ics.includes('Line one\\nLine two\\; bring a \\\\ map\\, please'));
  });

  it('produces a valid empty calendar for a trip with no itinerary', () => {
    const ics = generateICS(makeTrip({ itinerary: [] }), START);
    assert.ok(ics.startsWith('BEGIN:VCALENDAR'));
    assert.ok(ics.endsWith('END:VCALENDAR'));
    assert.ok(!ics.includes('BEGIN:VEVENT'));
  });
});

describe('generateGoogleCalendarUrl', () => {
  it('builds a template URL with a two-hour default duration', () => {
    const url = generateGoogleCalendarUrl({
      title: 'Fushimi Inari',
      details: 'Torii gates',
      location: 'Kyoto',
      startDate: new Date(Date.UTC(2027, 5, 15, 8, 0, 0)),
    });
    const parsed = new URL(url);
    assert.equal(parsed.origin + parsed.pathname, 'https://calendar.google.com/calendar/render');
    assert.equal(parsed.searchParams.get('action'), 'TEMPLATE');
    assert.equal(parsed.searchParams.get('text'), 'Fushimi Inari');
    assert.equal(parsed.searchParams.get('dates'), '20270615T080000Z/20270615T100000Z');
    assert.equal(parsed.searchParams.get('details'), 'Torii gates');
    assert.equal(parsed.searchParams.get('location'), 'Kyoto');
  });

  it('honours a custom duration across midnight and encodes parameters', () => {
    const url = generateGoogleCalendarUrl({
      title: 'Night market & ramen',
      details: 'Eat everything',
      location: 'Nishiki, Kyoto',
      startDate: new Date(Date.UTC(2027, 5, 15, 23, 30, 0)),
      durationHours: 3,
    });
    const parsed = new URL(url);
    assert.equal(parsed.searchParams.get('dates'), '20270615T233000Z/20270616T023000Z');
    assert.equal(parsed.searchParams.get('text'), 'Night market & ramen');
    assert.equal(parsed.searchParams.get('location'), 'Nishiki, Kyoto');
  });
});
