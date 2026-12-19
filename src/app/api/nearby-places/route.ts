import { NextRequest, NextResponse } from 'next/server';

export interface NearbyPlaceItem {
  pageId: number;
  title: string;
  description: string;
  lat: number;
  lng: number;
  distanceKm: number;
  thumbnail?: string;
  wikiUrl: string;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get('lat') || '');
  const lng = parseFloat(searchParams.get('lng') || '');

  if (isNaN(lat) || isNaN(lng)) {
    return NextResponse.json({ error: 'Valid lat and lng are required' }, { status: 400 });
  }

  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${lat}|${lng}&ggsradius=10000&ggslimit=12&prop=coordinates|pageimages|extracts&pithumbsize=600&exintro=1&explaintext=1&exsentences=2&format=json`;

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'WanderAI-TravelPlanner/1.0 (https://github.com/silentguyracer/AI-Travel-Planner)',
      },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) {
      throw new Error(`Wiki geosearch failed: ${res.status}`);
    }

    const data = await res.json();
    const pagesObj = data?.query?.pages || {};

    interface WikiPage {
      pageid: number;
      title: string;
      extract?: string;
      thumbnail?: { source: string };
      coordinates?: { lat: number; lon: number }[];
    }

    const places: NearbyPlaceItem[] = Object.values(pagesObj as Record<string, WikiPage>)
      .filter((p) => p.title && p.coordinates && p.coordinates.length > 0)
      .map((p) => {
        const pLat = p.coordinates![0].lat;
        const pLng = p.coordinates![0].lon;
        return {
          pageId: p.pageid,
          title: p.title,
          description:
            p.extract?.trim() || `Notable landmark near your destination (${lat.toFixed(2)}, ${lng.toFixed(2)}).`,
          lat: pLat,
          lng: pLng,
          distanceKm: haversineKm(lat, lng, pLat, pLng),
          thumbnail: p.thumbnail?.source,
          wikiUrl: `https://en.wikipedia.org/?curid=${p.pageid}`,
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);

    return NextResponse.json(
      { places, total: places.length },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
        },
      }
    );
  } catch (err) {
    console.warn('[nearby-places] Error:', err);
    return NextResponse.json({ places: [], total: 0 });
  }
}
