import { NextRequest, NextResponse } from 'next/server';
import { listTrips, upsertTrip } from '@/lib/server/db';
import { TripPlan } from '@/types/travel';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q') || undefined;
    const budget = searchParams.get('budget') || undefined;

    const records = await listTrips({ q, budget });

    return NextResponse.json({
      trips: records,
      total: records.length,
    });
  } catch (err) {
    console.error('[GET /api/trips] Error:', err);
    return NextResponse.json(
      { error: 'Failed to load trips from backend database.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const trip = (body?.trip || body) as TripPlan;
    const notes = typeof body?.notes === 'string' ? body.notes : undefined;

    if (!trip || !trip.id || !trip.destination || !Array.isArray(trip.itinerary)) {
      return NextResponse.json(
        { error: 'Invalid TripPlan payload. Required fields: id, destination, itinerary.' },
        { status: 400 }
      );
    }

    const saved = await upsertTrip(trip, notes);
    return NextResponse.json(
      {
        record: saved,
        message: 'Trip saved to backend database.',
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[POST /api/trips] Error:', err);
    return NextResponse.json(
      { error: 'Failed to save trip to backend database.' },
      { status: 500 }
    );
  }
}
