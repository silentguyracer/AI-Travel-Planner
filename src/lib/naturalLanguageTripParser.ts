import type { BudgetTier, CompanionType, TravelStyle } from '@/types/travel';
import { WORLD_CITIES_DATABASE } from './worldCities.ts';

export interface ParsedNaturalTrip {
  destination: string;
  multiCityStops?: { city: string; days: number }[];
  duration?: number;
  budget?: BudgetTier;
  companion?: CompanionType;
  styles: TravelStyle[];
  specificInterests: string;
  summaryBadges: string[];
}

export function parseNaturalLanguageTrip(input: string): ParsedNaturalTrip {
  const text = input.trim();
  const lower = text.toLowerCase();
  const badges: string[] = [];

  // 1. Extract duration ("7 days", "2 weeks", "weekend", "10d")
  let duration: number | undefined;
  const weekMatch = lower.match(/(\d+)\s*(?:weeks?|wks?)/);
  const dayMatch = lower.match(/(\d+)\s*(?:days?|nights?|d\b)/);
  if (weekMatch) {
    duration = Math.min(30, Math.max(1, parseInt(weekMatch[1], 10) * 7));
  } else if (dayMatch) {
    duration = Math.min(30, Math.max(1, parseInt(dayMatch[1], 10)));
  } else if (lower.includes('weekend')) {
    duration = 3;
  }
  if (duration) badges.push(`⏱️ ${duration} Days`);

  // 2. Extract Budget Tier
  let budget: BudgetTier | undefined;
  if (/(luxury|5-star|five star|vip|splurge|boujee|resort|high-end|expensive)/.test(lower)) {
    budget = 'luxury';
    badges.push('💎 Luxury');
  } else if (/(budget|cheap|backpack|hostel|economy|affordable|shoestring|student)/.test(lower)) {
    budget = 'economy';
    badges.push('🎒 Economy');
  } else if (/(moderate|mid-range|midrange|balanced|comfort|standard)/.test(lower)) {
    budget = 'moderate';
    badges.push('✨ Moderate');
  }

  // 3. Extract Companion Type
  let companion: CompanionType | undefined;
  if (/(family|kids|children|parents|toddler|stroller)/.test(lower)) {
    companion = 'family';
    badges.push('👨‍👩‍👧 Family');
  } else if (/(couple|honeymoon|romantic|partner|wife|husband|girlfriend|boyfriend|2 people|two people|anniversary)/.test(lower)) {
    companion = 'couple';
    badges.push('💑 Couple');
  } else if (/(friends|squad|group|boys|girls|crew|bachelor)/.test(lower)) {
    companion = 'friends';
    badges.push('👥 Friends');
  } else if (/(solo|alone|myself|single traveler)/.test(lower)) {
    companion = 'solo';
    badges.push('🚶 Solo');
  }

  // 4. Extract Travel Styles
  const styles: TravelStyle[] = [];
  const styleRules: { style: TravelStyle; regex: RegExp; label: string }[] = [
    { style: 'cultural', regex: /(cultur|museum|temple|shrine|history|historic|palace|heritage|art|architecture)/, label: '🏛️ Cultural' },
    { style: 'foodie', regex: /(food|ramen|sushi|eat|dining|street food|cafe|coffee|wine|bistro|culinary|restaurant|pizza|pasta|taco)/, label: '🍜 Foodie' },
    { style: 'adventure', regex: /(adventure|hike|hiking|trek|surf|ski|climb|kayak|thrill|zip|dive)/, label: '🧗 Adventure' },
    { style: 'relaxed', regex: /(relax|spa|wellness|chill|beach|slow|resort|massage|unwind)/, label: '🧘 Relaxed' },
    { style: 'nature', regex: /(nature|waterfall|mountain|alps|lake|forest|park|wildlife|island|scenic)/, label: '🌲 Nature' },
    { style: 'shopping', regex: /(shop|shopping|mall|boutique|market|fashion|anime|souvenir)/, label: '🛍️ Shopping' },
    { style: 'nightlife', regex: /(nightlife|club|bar|pub|speakeasy|rooftop|party|jazz|live music)/, label: '🍸 Nightlife' },
    { style: 'photography', regex: /(photo|photography|camera|sunset|sunrise|instagram|viewpoint|aesthetic)/, label: '📸 Photo' },
  ];

  for (const rule of styleRules) {
    if (rule.regex.test(lower)) {
      styles.push(rule.style);
      badges.push(rule.label);
    }
  }
  if (styles.length === 0) {
    styles.push('cultural', 'foodie');
  }

  // 5. Extract Cities from WORLD_CITIES_DATABASE (supports multi-city!)
  const matchedCities: { city: string; index: number }[] = [];
  for (const c of WORLD_CITIES_DATABASE) {
    const cityLower = c.name.toLowerCase();
    // Word boundary match so "Rome" doesn't match "romance"
    const escaped = cityLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    const m = regex.exec(text);
    if (m && !matchedCities.some((mc) => mc.city.toLowerCase().startsWith(cityLower))) {
      matchedCities.push({ city: `${c.name}, ${c.country}`, index: m.index });
    }
  }

  // Sort by appearance order in the prompt
  matchedCities.sort((a, b) => a.index - b.index);

  let destination = '';
  let multiCityStops: { city: string; days: number }[] | undefined;

  if (matchedCities.length >= 2) {
    const capped = matchedCities.slice(0, 4);
    const totalDays = duration || capped.length * 2;
    const baseDays = Math.max(1, Math.floor(totalDays / capped.length));
    let remainder = Math.max(0, totalDays - baseDays * capped.length);

    multiCityStops = capped.map((m) => {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder--;
      return { city: m.city, days: baseDays + extra };
    });
    destination = capped[0].city;
    badges.unshift(`🗺️ ${capped.map((c) => c.city.split(',')[0]).join(' → ')}`);
  } else if (matchedCities.length === 1) {
    destination = matchedCities[0].city;
    badges.unshift(`📍 ${destination}`);
  } else {
    // Fallback: try "in <City>" or "to <City>"
    const locMatch = text.match(/(?:in|to|visit|for)\s+([A-Z][a-zA-Z\s]{2,25})/);
    if (locMatch) {
      destination = locMatch[1].trim();
      badges.unshift(`📍 ${destination}`);
    }
  }

  return {
    destination,
    multiCityStops,
    duration,
    budget,
    companion,
    styles,
    specificInterests: text,
    summaryBadges: badges.slice(0, 6),
  };
}
