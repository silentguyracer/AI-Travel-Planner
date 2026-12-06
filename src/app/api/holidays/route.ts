import { NextRequest, NextResponse } from 'next/server';

export interface HolidayMatch {
  date: string;
  localName: string;
  name: string;
}

export interface HolidaysResponse {
  countryCode: string;
  holidays: HolidayMatch[];
}

const COUNTRY_TO_ISO: Record<string, string> = {
  japan: 'JP',
  tokyo: 'JP',
  kyoto: 'JP',
  osaka: 'JP',
  france: 'FR',
  paris: 'FR',
  nice: 'FR',
  italy: 'IT',
  rome: 'IT',
  milan: 'IT',
  venice: 'IT',
  florence: 'IT',
  spain: 'ES',
  barcelona: 'ES',
  madrid: 'ES',
  germany: 'DE',
  berlin: 'DE',
  munich: 'DE',
  switzerland: 'CH',
  interlaken: 'CH',
  zurich: 'CH',
  uk: 'GB',
  'united kingdom': 'GB',
  london: 'GB',
  edinburgh: 'GB',
  usa: 'US',
  'united states': 'US',
  'new york': 'US',
  'san francisco': 'US',
  'los angeles': 'US',
  canada: 'CA',
  toronto: 'CA',
  vancouver: 'CA',
  australia: 'AU',
  sydney: 'AU',
  melbourne: 'AU',
  indonesia: 'ID',
  bali: 'ID',
  singapore: 'SG',
  greece: 'GR',
  santorini: 'GR',
  athens: 'GR',
  netherlands: 'NL',
  amsterdam: 'NL',
  austria: 'AT',
  vienna: 'AT',
  portugal: 'PT',
  lisbon: 'PT',
  thailand: 'TH',
  bangkok: 'TH',
  korea: 'KR',
  seoul: 'KR',
  turkey: 'TR',
  istanbul: 'TR',
  egypt: 'EG',
  cairo: 'EG',
  morocco: 'MA',
  marrakech: 'MA',
  brazil: 'BR',
  mexico: 'MX',
  india: 'IN',
  delhi: 'IN',
  mumbai: 'IN',
  jaipur: 'IN',
  udaipur: 'IN',
  goa: 'IN',
  uae: 'AE',
  dubai: 'AE',
};

function resolveCountryCode(destination: string): string | null {
  const lower = destination.toLowerCase();
  for (const [key, code] of Object.entries(COUNTRY_TO_ISO)) {
    if (lower.includes(key)) return code;
  }
  return null;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const destination = searchParams.get('destination')?.trim() || '';
  const startDate = searchParams.get('startDate')?.trim() || '';
  const endDate = searchParams.get('endDate')?.trim() || '';

  if (!destination || !startDate || !endDate) {
    return NextResponse.json({ countryCode: '', holidays: [] } satisfies HolidaysResponse);
  }

  const countryCode = resolveCountryCode(destination);
  if (!countryCode) {
    return NextResponse.json({ countryCode: '', holidays: [] } satisfies HolidaysResponse);
  }

  const startYear = parseInt(startDate.slice(0, 4), 10);
  const endYear = parseInt(endDate.slice(0, 4), 10);
  if (isNaN(startYear) || isNaN(endYear)) {
    return NextResponse.json({ countryCode, holidays: [] } satisfies HolidaysResponse);
  }

  const years = startYear === endYear ? [startYear] : [startYear, endYear];

  try {
    const responses = await Promise.all(
      years.map((yr) =>
        fetch(`https://date.nager.at/api/v3/PublicHolidays/${yr}/${countryCode}`, {
          next: { revalidate: 86400 },
          signal: AbortSignal.timeout(3500),
        })
          .then((r) => (r.ok ? (r.json() as Promise<HolidayMatch[]>) : []))
          .catch(() => [] as HolidayMatch[])
      )
    );

    const allHolidays = responses.flat();
    const overlapping = allHolidays.filter(
      (h) => h.date && h.date >= startDate && h.date <= endDate
    );

    // Deduplicate by date+name
    const seen = new Set<string>();
    const unique = overlapping.filter((h) => {
      const k = `${h.date}-${h.name}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    return NextResponse.json(
      { countryCode, holidays: unique } satisfies HolidaysResponse,
      {
        headers: {
          'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
        },
      }
    );
  } catch {
    return NextResponse.json({ countryCode, holidays: [] } satisfies HolidaysResponse);
  }
}
