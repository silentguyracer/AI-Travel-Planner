import { TripPlan } from '@/types/travel';

const SAVED_TRIPS_KEY = 'wanderai_saved_trips';
const USER_SETTINGS_KEY = 'wanderai_user_settings';
const SHARE_CODES_KEY = 'wanderai_share_codes';

export interface UserSettings {
  openaiApiKey?: string;
  googleMapsApiKey?: string;
  preferredCurrency?: string;
}

export interface BackendTripSummary {
  id: string;
  shareCode: string;
  destination: string;
  country: string;
  duration: number;
  budget: string;
  trip: TripPlan;
  views: number;
  likes: number;
  createdAt: string;
  updatedAt: string;
}

export function getSavedTrips(): TripPlan[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SAVED_TRIPS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (error) {
    console.error('Failed to load saved trips from localStorage', error);
    return [];
  }
}

export function getCachedShareCode(tripId: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SHARE_CODES_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    return map[tripId] || null;
  } catch {
    return null;
  }
}

function setCachedShareCode(tripId: string, shareCode: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(SHARE_CODES_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[tripId] = shareCode;
    localStorage.setItem(SHARE_CODES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export async function syncTripToBackend(trip: TripPlan): Promise<string | null> {
  try {
    const res = await fetch('/api/trips', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trip }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const shareCode = data?.record?.shareCode as string | undefined;
    if (shareCode) {
      setCachedShareCode(trip.id, shareCode);
      return shareCode;
    }
  } catch {
    // Backend unavailable — localStorage still persists
  }
  return null;
}

export async function fetchBackendTrips(): Promise<BackendTripSummary[]> {
  try {
    const res = await fetch('/api/trips');
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.trips) ? data.trips : [];
  } catch {
    return [];
  }
}

export async function fetchBackendTripByIdOrCode(idOrCode: string): Promise<TripPlan | null> {
  try {
    const res = await fetch(`/api/trips/${encodeURIComponent(idOrCode)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return (data?.record?.trip as TripPlan) || null;
  } catch {
    return null;
  }
}

export function saveTrip(trip: TripPlan): void {
  if (typeof window === 'undefined') return;
  try {
    const trips = getSavedTrips();
    const existingIndex = trips.findIndex((t) => t.id === trip.id);
    if (existingIndex >= 0) {
      trips[existingIndex] = trip;
    } else {
      trips.unshift(trip);
    }
    localStorage.setItem(SAVED_TRIPS_KEY, JSON.stringify(trips));
    // Fire-and-forget backend database sync
    void syncTripToBackend(trip);
  } catch (error) {
    console.error('Failed to save trip to localStorage', error);
  }
}

export function deleteSavedTrip(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trips = getSavedTrips().filter((t) => t.id !== id);
    localStorage.setItem(SAVED_TRIPS_KEY, JSON.stringify(trips));
    // Fire-and-forget backend delete
    void fetch(`/api/trips/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  } catch (error) {
    console.error('Failed to delete trip from localStorage', error);
  }
}

export function isTripSaved(id: string): boolean {
  if (typeof window === 'undefined') return false;
  return getSavedTrips().some((t) => t.id === id);
}

export function getUserSettings(): UserSettings {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(USER_SETTINGS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (error) {
    console.error('Failed to load user settings', error);
    return {};
  }
}

export function saveUserSettings(settings: UserSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(USER_SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('Failed to save user settings', error);
  }
}

export function exportTripToJson(trip: TripPlan): void {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(trip, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `${trip.destination.toLowerCase().replace(/[^a-z0-9]/g, '_')}_trip_plan.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}
