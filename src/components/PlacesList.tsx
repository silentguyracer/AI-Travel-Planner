'use client';

import React, { useState } from 'react';
import { PlaceToVisit } from '@/types/travel';
import { Star, MapPin, ExternalLink, Compass, Clock, Tag, Heart, Sparkles, Train, Lightbulb, Hourglass, Camera, Radio, Plus, Check, Loader2 } from 'lucide-react';
import ActivityPhoto from './ActivityPhoto';
import type { NearbyPlaceItem } from '@/app/api/nearby-places/route';

interface PlacesListProps {
  places: PlaceToVisit[];
  destinationName: string;
  centerCoordinates?: { lat: number; lng: number };
  totalDays?: number;
  onSelectPlace?: (coords: { lat: number; lng: number; title: string }) => void;
  onAddPlaceToDay?: (place: NearbyPlaceItem, dayNumber: number) => void;
}

export default function PlacesList({
  places,
  destinationName,
  centerCoordinates,
  totalDays = 5,
  onSelectPlace,
  onAddPlaceToDay,
}: PlacesListProps) {
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlaceItem[]>([]);
  const [scanningNearby, setScanningNearby] = useState<boolean>(false);
  const [hasScannedNearby, setHasScannedNearby] = useState<boolean>(false);
  const [selectedAddDay, setSelectedAddDay] = useState<number>(1);
  const [addedPageIds, setAddedPageIds] = useState<Record<number, boolean>>({});

  const handleScanNearby = async () => {
    if (!centerCoordinates) return;
    setScanningNearby(true);
    try {
      const res = await fetch(
        `/api/nearby-places?lat=${centerCoordinates.lat}&lng=${centerCoordinates.lng}`
      );
      if (res.ok) {
        const data = await res.json();
        setNearbyPlaces(Array.isArray(data?.places) ? data.places : []);
        setHasScannedNearby(true);
      }
    } finally {
      setScanningNearby(false);
    }
  };

  const toggleFavorite = (name: string) => {
    setFavorites((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const categories = ['all', ...Array.from(new Set(places.map((p) => p.category)))];

  const filtered = filterCategory === 'all'
    ? places
    : places.filter((p) => p.category === filterCategory);

  const getCategoryBadgeClass = (cat: PlaceToVisit['category']) => {
    switch (cat) {
      case 'museum':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'nature':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'landmark':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'shopping':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'historical':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6 animate-slide-up-fade">
      {/* Header & Category Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
            <span>Top Places & Attractions</span>
            <span className="text-xs bg-indigo-50 text-indigo-700 font-bold px-2.5 py-0.5 rounded-full border border-indigo-200">
              {places.length} curated
            </span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-500">
            Curated sightseeing spots, cultural landmarks, and hidden gems in {destinationName}
          </p>
        </div>

        {/* Filter Pills + Live 10km Geo Scanner */}
        <div className="flex items-center gap-2 flex-wrap">
          {centerCoordinates && (
            <button
              type="button"
              onClick={() => void handleScanNearby()}
              disabled={scanningNearby}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              {scanningNearby ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Radio className="w-3.5 h-3.5 text-emerald-300" />
              )}
              <span>{hasScannedNearby ? 'Re-scan 10km Geo' : 'Scan 10km Nearby (Live Geo)'}</span>
            </button>
          )}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold capitalize transition-all shrink-0 ${
                filterCategory === cat
                  ? 'bg-indigo-600 text-white shadow-xs scale-105'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
          </div>
        </div>
      </div>

      {/* Live 10km Nearby Wikipedia Geosearch Results */}
      {hasScannedNearby && (
        <div className="bg-slate-900 text-white rounded-3xl p-5 sm:p-6 border border-indigo-500/30 shadow-xl space-y-4 animate-in fade-in duration-300">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-black uppercase tracking-wider text-indigo-300">
                  Live Geo-Radar • 10km Radius around {destinationName}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Real geocoded landmarks discovered via Wikipedia Geosearch — inject any stop into your itinerary
              </p>
            </div>

            {onAddPlaceToDay && (
              <div className="flex items-center gap-2 text-xs bg-white/5 px-3 py-1.5 rounded-xl border border-white/10">
                <span className="text-slate-400 font-bold">Add to:</span>
                <select
                  value={selectedAddDay}
                  onChange={(e) => setSelectedAddDay(Number(e.target.value))}
                  className="bg-slate-900 text-white font-bold outline-none cursor-pointer"
                >
                  {Array.from({ length: totalDays }).map((_, i) => (
                    <option key={i + 1} value={i + 1}>
                      Day {i + 1}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {nearbyPlaces.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              No additional nearby landmarks returned for these coordinates.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {nearbyPlaces.map((np) => {
                const isAdded = Boolean(addedPageIds[np.pageId]);
                return (
                  <div
                    key={np.pageId}
                    className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/10 flex flex-col justify-between gap-3 hover:border-indigo-400/50 transition-all"
                  >
                    <div className="flex items-start gap-3">
                      {np.thumbnail ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={np.thumbnail}
                          alt={np.title}
                          className="w-14 h-14 rounded-xl object-cover shrink-0 border border-white/15"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
                          <MapPin className="w-5 h-5 text-indigo-300" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h4 className="font-bold text-sm text-white truncate">{np.title}</h4>
                        <span className="text-[10px] font-mono font-bold text-emerald-300">
                          {np.distanceKm} km away
                        </span>
                        <p className="text-[11px] text-slate-400 line-clamp-2 mt-1 leading-snug">
                          {np.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <div className="flex items-center gap-2">
                        {onSelectPlace && (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectPlace({ lat: np.lat, lng: np.lng, title: np.title })
                            }
                            className="text-[11px] font-bold text-sky-300 hover:text-sky-200 flex items-center gap-1 cursor-pointer"
                          >
                            <Compass className="w-3 h-3" /> Map
                          </button>
                        )}
                        <a
                          href={np.wikiUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-bold text-slate-400 hover:text-white flex items-center gap-0.5"
                        >
                          Wiki <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>

                      {onAddPlaceToDay && (
                        <button
                          type="button"
                          disabled={isAdded}
                          onClick={() => {
                            onAddPlaceToDay(np, selectedAddDay);
                            setAddedPageIds((prev) => ({ ...prev, [np.pageId]: true }));
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                            isAdded
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <Check className="w-3 h-3" /> Added to Day {selectedAddDay}
                            </>
                          ) : (
                            <>
                              <Plus className="w-3 h-3" /> Add to Day {selectedAddDay}
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Grid of Places */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((place, idx) => {
          const isFav = !!favorites[place.name];
          return (
            <div
              key={idx}
              style={{ animationDelay: `${Math.min(idx * 75, 450)}ms` }}
              className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm card-hover-lift hover:border-indigo-300 transition-all flex flex-col justify-between group animate-slide-up-fade relative overflow-hidden"
            >
              <div>
                {/* Real Landmark Photo */}
                <div className="w-full h-44 rounded-2xl overflow-hidden mb-3 relative">
                  <ActivityPhoto
                    locationName={place.name}
                    activityName={place.name}
                    destination={destinationName}
                    category="landmark"
                    coordinates={place.coordinates}
                    className="w-full h-full"
                  />
                </div>

                {/* Category, Rating, Price & Favorite button */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${getCategoryBadgeClass(
                      place.category
                    )}`}
                  >
                    {place.category}
                  </span>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 text-xs font-bold text-amber-500 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/60 shadow-xs">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      <span>{place.rating}</span>
                    </div>
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                      {place.price}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(place.name)}
                      className={`p-1.5 rounded-full transition-all ${
                        isFav
                          ? 'text-rose-500 bg-rose-50 scale-110'
                          : 'text-slate-400 hover:text-rose-500 hover:bg-slate-100'
                      }`}
                      title={isFav ? 'Remove from favorites' : 'Add to favorites'}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Title & Description */}
                <h4 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors flex items-center gap-1.5">
                  <span>{place.name}</span>
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                </h4>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {place.description}
                </p>

                {/* Detailed Travel Intel Strip */}
                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {place.bestTimeToVisit && (
                      <div className="flex items-center gap-1.5 bg-slate-50 p-2 rounded-xl border border-slate-100">
                        <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span className="truncate">
                          <strong className="text-slate-800">Best Time:</strong> {place.bestTimeToVisit}
                        </span>
                      </div>
                    )}

                    {place.durationRecommended && (
                      <div className="flex items-center gap-1.5 bg-slate-50 p-2 rounded-xl border border-slate-100">
                        <Hourglass className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="truncate">
                          <strong className="text-slate-800">Duration:</strong> {place.durationRecommended}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {place.openingHours && (
                      <div className="flex items-center gap-1.5 bg-slate-50 p-2 rounded-xl border border-slate-100">
                        <Clock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="truncate">
                          <strong className="text-slate-800">Hours:</strong> {place.openingHours}
                        </span>
                      </div>
                    )}

                    {place.nearestTransit && (
                      <div className="flex items-center gap-1.5 bg-slate-50 p-2 rounded-xl border border-slate-100">
                        <Train className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <span className="truncate">
                          <strong className="text-slate-800">Transit:</strong> {place.nearestTransit}
                        </span>
                      </div>
                    )}
                  </div>

                  {place.insiderSecret && (
                    <div className="p-2.5 bg-amber-50/80 border border-amber-200/70 rounded-xl text-amber-900 flex items-start gap-2 text-xs">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-bold">Insider Secret:</strong> {place.insiderSecret}
                      </div>
                    </div>
                  )}
                </div>

                {/* Tags */}
                {place.tags && place.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {place.tags.map((tag, tIdx) => (
                      <span
                        key={tIdx}
                        className="text-[10px] font-medium bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 px-2 py-0.5 rounded-md flex items-center gap-1 transition-colors"
                      >
                        <Tag className="w-2.5 h-2.5 text-slate-400" />
                        <span>{tag}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom Actions */}
              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                {onSelectPlace && (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectPlace({
                        lat: place.coordinates.lat,
                        lng: place.coordinates.lng,
                        title: place.name,
                      })
                    }
                    className="font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95"
                  >
                    <Compass className="w-3.5 h-3.5 group-hover:rotate-45 transition-transform duration-300" />
                    <span>Show on Map</span>
                  </button>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <a
                    href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${place.name} ${destinationName}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-lg flex items-center gap-1 transition-all"
                    title="Search Google Images"
                  >
                    <Camera className="w-3 h-3 text-blue-600" />
                    <span>Photos</span>
                  </a>

                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${place.name} ${place.address || destinationName}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-500 hover:text-indigo-600 font-medium flex items-center gap-1 transition-all"
                  >
                    <span>Google Maps</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
