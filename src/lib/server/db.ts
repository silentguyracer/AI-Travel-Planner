import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { TripPlan } from '@/types/travel';

export interface StoredTripRecord {
  id: string;
  shareCode: string;
  destination: string;
  country: string;
  duration: number;
  budget: string;
  trip: TripPlan;
  notes?: string;
  views: number;
  likes: number;
  createdAt: string;
  updatedAt: string;
}

interface DatabaseSchema {
  version: number;
  trips: StoredTripRecord[];
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'wanderai-db.json');

// Simple in-process write mutex to serialize disk writes safely
let writeChain: Promise<unknown> = Promise.resolve();

function generateShareCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'WDR-';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

async function ensureDbFile(): Promise<DatabaseSchema> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (parsed && Array.isArray(parsed.trips)) {
      return parsed;
    }
  } catch {
    // Initialize fresh DB if missing or invalid
  }
  const initial: DatabaseSchema = { version: 1, trips: [] };
  await fs.writeFile(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
  return initial;
}

async function writeDb(db: DatabaseSchema): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  await fs.rename(tmpFile, DB_FILE);
}

function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeChain.then(fn, fn);
  writeChain = next.catch(() => {});
  return next;
}

export async function listTrips(filters?: {
  q?: string;
  budget?: string;
}): Promise<StoredTripRecord[]> {
  const db = await ensureDbFile();
  let results = [...db.trips];

  if (filters?.q) {
    const q = filters.q.trim().toLowerCase();
    results = results.filter(
      (r) =>
        r.destination.toLowerCase().includes(q) ||
        r.country.toLowerCase().includes(q) ||
        r.shareCode.toLowerCase().includes(q)
    );
  }

  if (filters?.budget && filters.budget !== 'all') {
    results = results.filter((r) => r.budget.toLowerCase() === filters.budget!.toLowerCase());
  }

  return results.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getTripByIdOrCode(idOrCode: string): Promise<StoredTripRecord | null> {
  const db = await ensureDbFile();
  const needle = idOrCode.trim();
  const found = db.trips.find(
    (t) => t.id === needle || t.shareCode.toUpperCase() === needle.toUpperCase()
  );
  return found || null;
}

export async function upsertTrip(
  trip: TripPlan,
  notes?: string
): Promise<StoredTripRecord> {
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const now = new Date().toISOString();
    const existingIdx = db.trips.findIndex((t) => t.id === trip.id);

    if (existingIdx >= 0) {
      const existing = db.trips[existingIdx];
      const updated: StoredTripRecord = {
        ...existing,
        destination: trip.destination,
        country: trip.country,
        duration: trip.duration,
        budget: trip.budget,
        trip,
        notes: notes !== undefined ? notes : existing.notes,
        updatedAt: now,
      };
      db.trips[existingIdx] = updated;
      await writeDb(db);
      return updated;
    }

    const created: StoredTripRecord = {
      id: trip.id,
      shareCode: generateShareCode(),
      destination: trip.destination,
      country: trip.country,
      duration: trip.duration,
      budget: trip.budget,
      trip,
      notes,
      views: 1,
      likes: 0,
      createdAt: trip.createdAt || now,
      updatedAt: now,
    };

    db.trips.unshift(created);
    await writeDb(db);
    return created;
  });
}

export async function updateTripByIdOrCode(
  idOrCode: string,
  patch: {
    trip?: TripPlan;
    notes?: string;
    incrementViews?: boolean;
    incrementLikes?: boolean;
  }
): Promise<StoredTripRecord | null> {
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const needle = idOrCode.trim();
    const idx = db.trips.findIndex(
      (t) => t.id === needle || t.shareCode.toUpperCase() === needle.toUpperCase()
    );
    if (idx === -1) return null;

    const current = db.trips[idx];
    const updated: StoredTripRecord = {
      ...current,
      trip: patch.trip || current.trip,
      destination: patch.trip?.destination || current.destination,
      country: patch.trip?.country || current.country,
      duration: patch.trip?.duration || current.duration,
      budget: patch.trip?.budget || current.budget,
      notes: patch.notes !== undefined ? patch.notes : current.notes,
      views: patch.incrementViews ? current.views + 1 : current.views,
      likes: patch.incrementLikes ? current.likes + 1 : current.likes,
      updatedAt: new Date().toISOString(),
    };

    db.trips[idx] = updated;
    await writeDb(db);
    return updated;
  });
}

export async function deleteTripByIdOrCode(idOrCode: string): Promise<boolean> {
  return withWriteLock(async () => {
    const db = await ensureDbFile();
    const needle = idOrCode.trim();
    const before = db.trips.length;
    db.trips = db.trips.filter(
      (t) => t.id !== needle && t.shareCode.toUpperCase() !== needle.toUpperCase()
    );
    if (db.trips.length === before) return false;
    await writeDb(db);
    return true;
  });
}

export async function getDbStats(): Promise<{ totalTrips: number }> {
  const db = await ensureDbFile();
  return { totalTrips: db.trips.length };
}
