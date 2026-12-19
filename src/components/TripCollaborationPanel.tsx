'use client';

import React, { useState, useEffect } from 'react';
import { TripPlan } from '@/types/travel';
import { fetchLiveIntelCached, fetchHolidaysCached } from '@/lib/intelCache';
import { syncTripToBackend, getCachedShareCode } from '@/lib/storage';
import type { LiveIntelResponse } from '@/app/api/live-intel/route';
import type { HolidayMatch } from '@/app/api/holidays/route';
import {
  Cloud,
  Heart,
  Eye,
  StickyNote,
  Check,
  Sparkles,
  Umbrella,
  Sun,
  Calendar,
  Save,
  Loader2
} from 'lucide-react';

interface TripCollaborationPanelProps {
  trip: TripPlan;
}

export default function TripCollaborationPanel({ trip }: TripCollaborationPanelProps) {
  const [liveWeather, setLiveWeather] = useState<LiveIntelResponse | null>(null);
  const [holidays, setHolidays] = useState<HolidayMatch[]>([]);
  const [shareCode, setShareCode] = useState<string | null>(() => getCachedShareCode(trip.id));
  const [views, setViews] = useState<number>(1);
  const [likes, setLikes] = useState<number>(0);
  const [hasLiked, setHasLiked] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');
  const [showNotes, setShowNotes] = useState<boolean>(false);
  const [savingNotes, setSavingNotes] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  // Fetch live weather, holidays, and backend metadata
  useEffect(() => {
    let active = true;

    fetchLiveIntelCached(trip.destination).then((w) => {
      if (active && w) setLiveWeather(w);
    });

    if (trip.startDate && trip.endDate) {
      fetchHolidaysCached(trip.destination, trip.startDate, trip.endDate).then((res) => {
        if (active && res?.holidays) setHolidays(res.holidays);
      });
    }

    fetch(`/api/trips/${encodeURIComponent(trip.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.record) {
          setShareCode(data.record.shareCode);
          setViews(data.record.views || 1);
          setLikes(data.record.likes || 0);
          if (typeof data.record.notes === 'string') {
            setNotes(data.record.notes);
          }
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [trip.id, trip.destination, trip.startDate, trip.endDate]);

  const handleLike = async () => {
    if (hasLiked) return;
    setHasLiked(true);
    setLikes((l) => l + 1);

    // Ensure trip exists in backend first
    if (!shareCode) {
      const code = await syncTripToBackend(trip);
      if (code) setShareCode(code);
    }

    fetch(`/api/trips/${encodeURIComponent(trip.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'like' }),
    }).catch(() => {});
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      if (!shareCode) {
        const code = await syncTripToBackend(trip);
        if (code) setShareCode(code);
      }
      const res = await fetch(`/api/trips/${encodeURIComponent(trip.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      });
      if (res.ok) {
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2000);
      }
    } finally {
      setSavingNotes(false);
    }
  };

  // Derive weather-synced smart packing alert
  const rainMax = liveWeather?.daily?.reduce((m, d) => Math.max(m, d.precipProb), 0) ?? 0;
  const uvMax = liveWeather?.daily?.reduce((m, d) => Math.max(m, d.uvIndexMax), 0) ?? 0;

  return (
    <div className="bg-slate-900 text-white rounded-3xl p-4 sm:p-5 border border-slate-800 shadow-lg space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Live Weather & Smart Readiness Badges */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
            <Cloud className="w-3.5 h-3.5" />
            <span>{shareCode ? `Cloud Synced • ${shareCode}` : 'Ready to Sync'}</span>
          </span>

          {liveWeather && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-200 border border-sky-500/30 font-semibold">
              <span>{liveWeather.current.emoji}</span>
              <span>
                {liveWeather.current.tempC}°C · {liveWeather.localTime}
              </span>
            </span>
          )}

          {rainMax >= 45 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 font-semibold">
              <Umbrella className="w-3.5 h-3.5 text-sky-300" />
              <span>Rain Alert ({rainMax}%) — Pack Umbrella</span>
            </span>
          )}

          {uvMax >= 7 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-200 border border-amber-500/30 font-semibold">
              <Sun className="w-3.5 h-3.5 text-amber-300" />
              <span>High UV ({uvMax}) — Pack SPF 50+</span>
            </span>
          )}

          {holidays.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-200 border border-rose-500/30 font-semibold">
              <Calendar className="w-3.5 h-3.5 text-rose-300" />
              <span>Holiday: {holidays[0].name}</span>
            </span>
          )}
        </div>

        {/* Right: Views, Like & Cloud Notes Toggle */}
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/5 border border-white/10 text-slate-300 font-semibold">
            <Eye className="w-3.5 h-3.5 text-slate-400" />
            <span>{views}</span>
          </span>

          <button
            type="button"
            onClick={() => void handleLike()}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border font-bold transition-all cursor-pointer ${
              hasLiked
                ? 'bg-rose-500/25 border-rose-400/40 text-rose-200'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${hasLiked ? 'fill-rose-400 text-rose-400' : 'text-rose-400'}`} />
            <span>{likes}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNotes(!showNotes)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border font-bold transition-all cursor-pointer ${
              showNotes
                ? 'bg-indigo-600 text-white border-indigo-500'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-indigo-200'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>Cloud Notes</span>
          </button>
        </div>
      </div>

      {/* Expandable Shared Cloud Trip Scratchpad */}
      {showNotes && (
        <div className="pt-3 border-t border-white/10 space-y-2.5 animate-in fade-in duration-200">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-indigo-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Shared Cloud Trip Notes (PNRs, hotel check-in, booking refs — synced to backend)
            </span>
            {savedNotice && (
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Saved to Cloud!
              </span>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Flight JL-005 PNR: X9K2P • Hotel Check-in: 2:00 PM • JR Pass pickup at Haneda Terminal 3..."
              className="flex-1 p-3 rounded-2xl bg-slate-950/70 border border-white/15 text-xs sm:text-sm text-white placeholder:text-slate-500 outline-none focus:border-indigo-400 resize-none"
            />
            <button
              type="button"
              onClick={() => void handleSaveNotes()}
              disabled={savingNotes}
              className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              {savingNotes ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Notes</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
