import { NextRequest, NextResponse } from 'next/server';

export interface WikiIntelResponse {
  title: string;
  description?: string;
  extract: string;
  thumbnail?: string;
  pageUrl?: string;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawCity = searchParams.get('city')?.trim() || '';
  if (!rawCity) {
    return NextResponse.json({ error: 'city is required' }, { status: 400 });
  }

  const cityName = rawCity.split(',')[0].trim();

  try {
    const wikiUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cityName)}`;
    const res = await fetch(wikiUrl, {
      headers: {
        'User-Agent': 'WanderAI-TravelPlanner/1.0 (https://github.com/silentguyracer/AI-Travel-Planner)',
      },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const data = await res.json();
    if (!data?.extract || data?.type === 'disambiguation') {
      return NextResponse.json({ error: 'No summary available' }, { status: 404 });
    }

    const payload: WikiIntelResponse = {
      title: data.title || cityName,
      description: data.description,
      extract: data.extract,
      thumbnail: data.thumbnail?.source,
      pageUrl: data.content_urls?.desktop?.page,
    };

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Wiki fetch failed' }, { status: 502 });
  }
}
