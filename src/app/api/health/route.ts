import { NextResponse } from 'next/server';
import { getDbStats } from '@/lib/server/db';

export async function GET() {
  try {
    const dbStats = await getDbStats();
    const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());
    const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim());
    const hasGoogleMaps = Boolean(
      process.env.GOOGLE_MAPS_API_KEY?.trim() ||
        process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()
    );

    return NextResponse.json({
      status: 'ok',
      service: 'WanderAI Travel Operating System Backend',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      database: {
        engine: 'json-atomic-store',
        totalTrips: dbStats.totalTrips,
      },
      providers: {
        ai: hasGroq ? 'groq' : hasOpenAI ? 'openai' : 'offline-heuristic',
        maps: hasGoogleMaps ? 'google-maps' : 'leaflet-gis-fallback',
        weather: 'open-meteo-live',
        fx: 'open-er-api',
        holidays: 'nager-date-api',
      },
    });
  } catch (err) {
    console.error('[GET /api/health] Error:', err);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}
