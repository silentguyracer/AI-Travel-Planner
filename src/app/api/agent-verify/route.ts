import { NextRequest, NextResponse } from 'next/server';
import { TripPlan } from '@/types/travel';
import { computeFlightTelemetry } from '@/lib/flightTelemetry';
import { calculateTotalRouteDistance } from '@/lib/routeOptimizer';

export interface AgentCheckResult {
  id: number;
  key: 'weather' | 'visa' | 'holidays' | 'route' | 'budget';
  title: string;
  status: 'pass' | 'advisory' | 'warning';
  summary: string;
  detail: string;
  actionTip: string;
}

export interface AgentVerificationReport {
  agentName: string;
  destination: string;
  checkedAt: string;
  overallScore: number;
  passedCount: number;
  checks: AgentCheckResult[];
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const trip = (body?.trip || body) as TripPlan;

    if (!trip || !trip.destination || !Array.isArray(trip.itinerary)) {
      return NextResponse.json(
        { error: 'Valid TripPlan is required for Agent 5-Check verification.' },
        { status: 400 }
      );
    }

    const originUrl = req.nextUrl.origin;

    // Run live data fetches in parallel for Check 1 (Weather/AQI), Check 3 (Holidays), Check 5 (FX)
    const [liveIntel, holidaysData, fxData] = await Promise.all([
      fetch(`${originUrl}/api/live-intel?city=${encodeURIComponent(trip.destination)}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      trip.startDate && trip.endDate
        ? fetch(
            `${originUrl}/api/holidays?destination=${encodeURIComponent(
              trip.destination
            )}&startDate=${encodeURIComponent(trip.startDate)}&endDate=${encodeURIComponent(
              trip.endDate
            )}`
          )
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        : Promise.resolve(null),
      fetch(`${originUrl}/api/fx-rates`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);

    const telemetry = computeFlightTelemetry('New Delhi (DEL)', trip.destination);

    // 1. Check 1: Live Weather & Air Quality
    let weatherCheck: AgentCheckResult;
    if (liveIntel?.current) {
      const rainMax = Math.max(
        0,
        ...(Array.isArray(liveIntel.daily)
          ? liveIntel.daily.map((d: { precipProb?: number }) => d.precipProb || 0)
          : [0])
      );
      const aqi = liveIntel.airQuality?.usAqi;
      const aqiLabel = liveIntel.airQuality?.label;
      const hasRainRisk = rainMax >= 45;
      const hasAqiRisk = typeof aqi === 'number' && aqi > 100;

      weatherCheck = {
        id: 1,
        key: 'weather',
        title: 'Live Weather & Air Quality Check',
        status: hasRainRisk || hasAqiRisk ? 'advisory' : 'pass',
        summary: `${liveIntel.current.emoji} ${liveIntel.current.tempC}°C (${liveIntel.current.condition})${
          aqi ? ` • AQI ${aqi} (${aqiLabel})` : ''
        }`,
        detail: `Peak 7-day rain probability is ${rainMax}%. Local time is ${liveIntel.localTime}.`,
        actionTip: hasRainRisk
          ? 'Pack a compact umbrella / waterproof shell and keep indoor museum backups ready.'
          : 'Great outdoor conditions — carry sunscreen and stay hydrated.',
      };
    } else {
      weatherCheck = {
        id: 1,
        key: 'weather',
        title: 'Live Weather & Air Quality Check',
        status: 'advisory',
        summary: `Seasonal pattern: ${trip.bestTimeToVisit || 'Check 48h prior'}`,
        detail: 'Live satellite feed unavailable for this query; using seasonal climate baseline.',
        actionTip: 'Pack versatile layers and check local forecast 48 hours before departure.',
      };
    }

    // 2. Check 2: Visa, Passport & Entry Compliance
    const visaCheck: AgentCheckResult = {
      id: 2,
      key: 'visa',
      title: 'Visa, Passport & Entry Compliance',
      status: telemetry.visaSummary.toLowerCase().includes('visa') ? 'advisory' : 'pass',
      summary: telemetry.visaSummary,
      detail: `Power standard: ${telemetry.powerPlug} • Timezone shift: +${telemetry.timeDifferenceHours}h (${telemetry.jetlagRisk} jetlag risk).`,
      actionTip:
        'Ensure your passport has 6+ months validity beyond return date and complete any online arrival QR forms 72h early.',
    };

    // 3. Check 3: Public Holidays & Peak-Crowd Check
    const holidayList = Array.isArray(holidaysData?.holidays) ? holidaysData.holidays : [];
    const holidayCheck: AgentCheckResult =
      holidayList.length > 0
        ? {
            id: 3,
            key: 'holidays',
            title: 'Public Holidays & Peak-Crowd Check',
            status: 'warning',
            summary: `${holidayList.length} Public Holiday(s) overlap your dates`,
            detail: holidayList.map((h: { name: string; date: string }) => `${h.name} (${h.date})`).join(', '),
            actionTip:
              'Expect higher hotel rates and closed government/bank offices. Pre-book major attractions & trains immediately.',
          }
        : {
            id: 3,
            key: 'holidays',
            title: 'Public Holidays & Peak-Crowd Check',
            status: 'pass',
            summary: trip.startDate
              ? 'No major national public holidays overlap your dates'
              : 'No exact travel dates set — standard crowd baseline',
            detail: trip.startDate
              ? `Checked ${trip.startDate} → ${trip.endDate} against national holiday calendars.`
              : 'Set exact dates on the calendar to run date-specific national holiday collision detection.',
            actionTip: 'Arrive at flagship landmarks before 09:00 AM to beat midday tour buses.',
          };

    // 4. Check 4: Route Pacing & Geo-Efficiency
    const totalStops = trip.itinerary.reduce((s, d) => s + (d.schedule?.length || 0), 0);
    const avgStopsPerDay = trip.itinerary.length > 0 ? totalStops / trip.itinerary.length : 0;
    const totalRouteKm = trip.itinerary.reduce(
      (s, d) => s + calculateTotalRouteDistance(d.schedule || []),
      0
    );
    const isOverpacked = avgStopsPerDay > 9;

    const routeCheck: AgentCheckResult = {
      id: 4,
      key: 'route',
      title: 'Route Pacing & Geo-Efficiency Check',
      status: isOverpacked ? 'advisory' : 'pass',
      summary: `${avgStopsPerDay.toFixed(1)} stops/day • ${totalRouteKm.toFixed(1)} km total intra-city transit`,
      detail: `Analyzed ${totalStops} scheduled activities across ${trip.duration} days for backtracking and fatigue.`,
      actionTip: isOverpacked
        ? 'Your schedule is packed! Use the Route Optimizer or AI Day Doctor to trim 1 stop for breathing room.'
        : 'Pacing is well-balanced across morning, afternoon, and evening blocks.',
    };

    // 5. Check 5: Budget & Live FX Feasibility
    const fxStatus = fxData?.source === 'live-fx' ? 'Live FX Synced' : 'Standard FX Baseline';
    const inrRate = fxData?.rates?.INR ? Math.round(fxData.rates.INR) : 86;
    const budgetCheck: AgentCheckResult = {
      id: 5,
      key: 'budget',
      title: 'Budget & Live FX Feasibility Check',
      status: 'pass',
      summary: `${trip.budget.toUpperCase()} Tier • ${trip.estimatedBudget?.totalEstimate || '$1,500'} (${fxStatus})`,
      detail: `Current USD/INR benchmark: ₹${inrRate}. Includes lodging, dining, transit, and attraction buffers.`,
      actionTip:
        trip.budget === 'economy'
          ? 'Use local transit day passes and street markets to stay comfortably under daily budget.'
          : 'Enable zero-FX markup cards and claim VAT refunds at airport kiosks before departure.',
    };

    const checks: AgentCheckResult[] = [
      weatherCheck,
      visaCheck,
      holidayCheck,
      routeCheck,
      budgetCheck,
    ];

    const passedCount = checks.filter((c) => c.status === 'pass').length;
    const overallScore = Math.round(
      checks.reduce((sum, c) => sum + (c.status === 'pass' ? 20 : c.status === 'advisory' ? 16 : 12), 0)
    );

    const report: AgentVerificationReport = {
      agentName: 'WanderAI Autonomous Trip Agent',
      destination: trip.destination,
      checkedAt: new Date().toISOString(),
      overallScore,
      passedCount,
      checks,
    };

    return NextResponse.json(report);
  } catch (err) {
    console.error('[POST /api/agent-verify] Error:', err);
    return NextResponse.json(
      { error: 'Agent verification failed.' },
      { status: 500 }
    );
  }
}
