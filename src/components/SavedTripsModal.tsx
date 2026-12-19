'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { TripPlan } from '@/types/travel';
import {
  deleteSavedTrip,
  exportTripToJson,
  fetchBackendTrips,
  getCachedShareCode,
  syncTripToBackend,
  saveTrip,
  BackendTripSummary,
} from '@/lib/storage';
import {
  Bookmark,
  Calendar,
  DollarSign,
  Trash2,
  Download,
  ExternalLink,
  X,
  Compass,
  Share2,
  Search,
  Check,
  Cloud,
  Eye,
  Copy
} from 'lucide-react';

interface SavedTripsModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedTrips: TripPlan[];
  onSelectTrip: (trip: TripPlan) => void;
  onRefreshList: () => void;
}

export default function SavedTripsModal({
  isOpen,
  onClose,
  savedTrips,
  onSelectTrip,
  onRefreshList,
}: SavedTripsModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [backendRecords, setBackendRecords] = useState<BackendTripSummary[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSearchQuery('');
    setConfirmDeleteId(null);
    fetchBackendTrips().then((records) => {
      if (records.length > 0) setBackendRecords(records);
    });
  }, [isOpen]);

  const mergedTrips = useMemo(() => {
    const map = new Map<
      string,
      { trip: TripPlan; shareCode?: string; views?: number; isCloud: boolean }
    >();

    for (const r of backendRecords) {
      map.set(r.id, {
        trip: r.trip,
        shareCode: r.shareCode,
        views: r.views,
        isCloud: true,
      });
    }

    for (const t of savedTrips) {
      const existing = map.get(t.id);
      if (existing) {
        map.set(t.id, { ...existing, trip: t });
      } else {
        const cachedCode = getCachedShareCode(t.id) || undefined;
        map.set(t.id, { trip: t, shareCode: cachedCode, isCloud: Boolean(cachedCode) });
      }
    }

    const q = searchQuery.trim().toLowerCase();
    const list = Array.from(map.values());
    if (!q) return list;

    return list.filter(
      ({ trip, shareCode }) =>
        trip.destination.toLowerCase().includes(q) ||
        trip.country.toLowerCase().includes(q) ||
        (shareCode && shareCode.toLowerCase().includes(q))
    );
  }, [savedTrips, backendRecords, searchQuery]);

  if (!isOpen) return null;

  const handleShare = async (trip: TripPlan, existingCode?: string) => {
    let code = existingCode || getCachedShareCode(trip.id);
    if (!code) {
      code = await syncTripToBackend(trip);
    }
    const shareUrl =
      code && typeof window !== 'undefined'
        ? `${window.location.origin}/?code=${code}`
        : `Check out my ${trip.duration}-day travel plan for ${trip.destination}!`;

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl).catch(() => {});
      setCopiedId(trip.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="bg-[#0e0e28] rounded-3xl max-w-2xl w-full max-h-[85vh] shadow-2xl border border-white/15 flex flex-col overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-5 border-b border-white/10 bg-white/[0.03] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-500/20 rounded-xl text-indigo-400 border border-indigo-500/30">
              <Bookmark className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-white">My Saved Trips</h3>
              <p className="text-xs text-slate-400">
                {mergedTrips.length} {mergedTrips.length === 1 ? 'itinerary' : 'itineraries'} synced across Browser &amp; Cloud Backend
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Bar */}
        {mergedTrips.length > 0 && (
          <div className="px-6 py-3 border-b border-white/10 bg-white/[0.02] flex items-center gap-2.5">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter saved trips by city, country, or share code (WDR-...)..."
              className="w-full bg-transparent text-xs sm:text-sm text-white placeholder:text-slate-500 outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="text-xs text-slate-400 hover:text-white font-semibold cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        )}

        {/* List of Saved Trips */}
        <div className="p-6 overflow-y-auto space-y-3.5 flex-1">
          {mergedTrips.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-3">
              <div className="w-14 h-14 bg-indigo-500/15 text-indigo-400 rounded-2xl flex items-center justify-center mx-auto border border-indigo-500/30">
                <Compass className="w-7 h-7" />
              </div>
              <h4 className="font-bold text-white text-base">
                {searchQuery ? 'No matching saved trips' : 'No Saved Trips Yet'}
              </h4>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                {searchQuery
                  ? `No saved trip matched "${searchQuery}".`
                  : 'Plan a new itinerary and click "Save Trip" to bookmark it here with a short cloud share link.'}
              </p>
            </div>
          ) : (
            mergedTrips.map(({ trip, shareCode, views, isCloud }) => (
              <div
                key={trip.id}
                className="bg-white/[0.04] hover:bg-white/[0.08] rounded-2xl p-4 sm:p-5 border border-white/10 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-300 bg-indigo-500/20 px-2.5 py-0.5 rounded-full border border-indigo-500/30">
                      {trip.country || 'Global'}
                    </span>
                    {isCloud && shareCode && (
                      <span className="text-[10px] font-mono font-bold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                        <Cloud className="w-3 h-3" /> {shareCode}
                      </span>
                    )}
                    {typeof views === 'number' && views > 0 && (
                      <span className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Eye className="w-3 h-3" /> {views}
                      </span>
                    )}
                  </div>

                  <h4 className="text-base sm:text-lg font-bold text-white group-hover:text-indigo-300 transition-colors truncate">
                    {trip.destination}
                  </h4>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1 font-semibold text-slate-300">
                      <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                      {trip.duration} Days
                    </span>
                    <span className="flex items-center gap-1 capitalize font-semibold text-slate-300">
                      <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                      {trip.budget}
                    </span>
                    <span>• {trip.placesToVisit?.length || 0} sights</span>
                    <span>• {trip.restaurants?.length || 0} dining</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <button
                    onClick={() => {
                      onSelectTrip(trip);
                      onClose();
                    }}
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Open Plan</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => {
                      const cloned: TripPlan = {
                        ...trip,
                        id: `trip-${Date.now()}`,
                        destination: `${trip.destination} (Copy)`,
                        createdAt: new Date().toISOString(),
                      };
                      saveTrip(cloned);
                      onRefreshList();
                      fetchBackendTrips().then((records) => {
                        if (records.length > 0) setBackendRecords(records);
                      });
                    }}
                    title="Duplicate Trip"
                    className="p-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl border border-white/10 transition-colors cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => exportTripToJson(trip)}
                    title="Export JSON"
                    className="p-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl border border-white/10 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleShare(trip, shareCode)}
                    title="Copy Short Share Link"
                    className="p-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl border border-white/10 transition-colors cursor-pointer flex items-center gap-1"
                  >
                    {copiedId === trip.id ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Share2 className="w-4 h-4" />
                    )}
                  </button>

                  {confirmDeleteId === trip.id ? (
                    <button
                      onClick={() => {
                        deleteSavedTrip(trip.id);
                        setBackendRecords((prev) => prev.filter((r) => r.id !== trip.id));
                        setConfirmDeleteId(null);
                        onRefreshList();
                      }}
                      className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      Confirm?
                    </button>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteId(trip.id)}
                      title="Delete Saved Trip"
                      className="p-2 bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 rounded-xl border border-white/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-white/[0.02] border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
          <span>Synced with localStorage &amp; Backend Database</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
