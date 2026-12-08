import { NextRequest, NextResponse } from 'next/server';
import {
  getTripByIdOrCode,
  updateTripByIdOrCode,
  deleteTripByIdOrCode,
} from '@/lib/server/db';
import { TripPlan } from '@/types/travel';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_req: NextRequest, context: RouteParams) {
  try {
    const { id } = await context.params;
    const record = await getTripByIdOrCode(id);
    if (!record) {
      return NextResponse.json({ error: 'Trip not found.' }, { status: 404 });
    }

    // Increment view count asynchronously
    const updated = await updateTripByIdOrCode(id, { incrementViews: true });
    return NextResponse.json({ record: updated || record });
  } catch (err) {
    console.error('[GET /api/trips/[id]] Error:', err);
    return NextResponse.json({ error: 'Failed to fetch trip.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, context: RouteParams) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const updated = await updateTripByIdOrCode(id, {
      trip: body?.trip as TripPlan | undefined,
      notes: typeof body?.notes === 'string' ? body.notes : undefined,
      incrementLikes: body?.action === 'like',
    });

    if (!updated) {
      return NextResponse.json({ error: 'Trip not found.' }, { status: 404 });
    }

    return NextResponse.json({ record: updated });
  } catch (err) {
    console.error('[PATCH /api/trips/[id]] Error:', err);
    return NextResponse.json({ error: 'Failed to update trip.' }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, context: RouteParams) {
  try {
    const { id } = await context.params;
    const deleted = await deleteTripByIdOrCode(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Trip not found.' }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    console.error('[DELETE /api/trips/[id]] Error:', err);
    return NextResponse.json({ error: 'Failed to delete trip.' }, { status: 500 });
  }
}
