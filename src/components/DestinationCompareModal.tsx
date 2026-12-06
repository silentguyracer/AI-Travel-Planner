'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Scale,
  Plane,
  Clock,
  Droplets,
  Wind,
  Sparkles,
  Check,
  Loader2,
  ArrowRight,
  Globe
} from 'lucide-react';
import { computeFlightTelemetry } from '@/lib/flightTelemetry';
import type { LiveIntelResponse } from '@/app/api/live-intel/route';
import { playPop, playChime } from '@/lib/interactiveAudio';

interface DestinationCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  originCity: string;
  initialCityA?: string;
  onSelectWinner: (city: string) => void;
}

const MATCHUP_PRESETS = [
  { label: '🗼 Tokyo vs 🌴 Bali', a: 'Tokyo, Japan', b: 'Bali, Indonesia' },
  { label: '🥐 Paris vs 🏛️ Rome', a: 'Paris, France', b: 'Rome, Italy' },
  { label: '🏙️ Dubai vs 🇸🇬 Singapore', a: 'Dubai, UAE', b: 'Singapore, Singapore' },
  { label: '🏔️ Interlaken vs 👑 Udaipur', a: 'Interlaken, Switzerland', b: 'Udaipur, India' },
];

export default function DestinationCompareModal({
  isOpen,
  onClose,
  originCity,
  initialCityA = 'Tokyo, Japan',
  onSelectWinner,
}: DestinationCompareModalProps) {
  const [cityA, setCityA] = useState(initialCityA || 'Tokyo, Japan');
  const [cityB, setCityB] = useState('Bali, Indonesia');
  const [liveA, setLiveA] = useState<LiveIntelResponse | null>(null);
  const [liveB, setLiveB] = useState<LiveIntelResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && initialCityA) {
      setCityA(initialCityA);
    }
  }, [isOpen, initialCityA]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const [resA, resB] = await Promise.all([
          cityA.trim().length >= 2
            ? fetch(`/api/live-intel?city=${encodeURIComponent(cityA.trim())}`).then((r) => (r.ok ? r.json() : null))
            : Promise.resolve(null),
          cityB.trim().length >= 2
            ? fetch(`/api/live-intel?city=${encodeURIComponent(cityB.trim())}`).then((r) => (r.ok ? r.json() : null))
            : Promise.resolve(null),
        ]);
        if (active) {
          setLiveA(resA?.source === 'open-meteo-live' ? resA : null);
          setLiveB(resB?.source === 'open-meteo-live' ? resB : null);
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, cityA, cityB]);

  if (!isOpen) return null;

  const telA = computeFlightTelemetry(originCity, cityA);
  const telB = computeFlightTelemetry(originCity, cityB);

  const cheaperFlight = telA.economyFareUsd <= telB.economyFareUsd ? 'A' : 'B';
  const shorterFlight = telA.distanceKm <= telB.distanceKm ? 'A' : 'B';

  const handleChoose = (city: string) => {
    playChime();
    onSelectWinner(city);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-[#0e0e28] border border-white/15 rounded-3xl shadow-2xl overflow-hidden text-white flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-sky-500 flex items-center justify-center shadow-md">
              <Scale className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-black text-base sm:text-lg text-white flex items-center gap-2">
                <span>Live Destination Face-Off</span>
                {loading && <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />}
              </h3>
              <p className="text-xs text-slate-400">
                Compare live weather, flight times from {originCity || 'Origin'}, fares &amp; visa rules side-by-side
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Preset Matchups */}
        <div className="px-5 py-3 border-b border-white/10 bg-white/[0.02] flex items-center gap-2 overflow-x-auto scrollbar-none">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 shrink-0">
            Popular Matchups:
          </span>
          {MATCHUP_PRESETS.map((m) => (
            <button
              key={m.label}
              type="button"
              onClick={() => {
                playPop();
                setCityA(m.a);
                setCityB(m.b);
              }}
              className="text-xs px-3 py-1 rounded-xl bg-white/5 hover:bg-indigo-500/20 border border-white/10 text-slate-200 font-bold shrink-0 cursor-pointer transition-colors"
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Comparison Grid */}
        <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { key: 'A', city: cityA, setCity: setCityA, live: liveA, tel: telA },
            { key: 'B', city: cityB, setCity: setCityB, live: liveB, tel: telB },
          ].map(({ key, city, setCity, live, tel }) => {
            const isCheaper = cheaperFlight === key;
            const isCloser = shorterFlight === key;
            return (
              <div
                key={key}
                className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  {/* City Input */}
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-indigo-300 block mb-1">
                      Contender {key}
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Type any city on Earth..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-white/15 text-sm font-bold text-white placeholder:text-slate-500 outline-none focus:border-indigo-500"
                    />
                  </div>

                  {/* Winner Badges */}
                  <div className="flex flex-wrap gap-1.5">
                    {isCheaper && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        💰 Better Flight Fare
                      </span>
                    )}
                    {isCloser && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30">
                        ⚡ Shorter Flight
                      </span>
                    )}
                  </div>

                  {/* Live Weather Card */}
                  <div className="p-3 rounded-xl bg-slate-900/70 border border-white/10">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1">
                        <Globe className="w-3 h-3" /> Live Satellite Weather
                      </span>
                      {live && (
                        <span className="text-[10px] font-mono text-slate-400">🕒 {live.localTime}</span>
                      )}
                    </div>
                    {live ? (
                      <div className="flex items-center justify-between mt-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-2xl">{live.current.emoji}</span>
                          <div>
                            <div className="text-lg font-black text-white">{live.current.tempC}°C</div>
                            <div className="text-[11px] text-slate-400">{live.current.condition}</div>
                          </div>
                        </div>
                        <div className="text-right text-[11px] text-slate-400 space-y-0.5">
                          <div className="flex items-center justify-end gap-1">
                            <Droplets className="w-3 h-3 text-sky-400" /> {live.current.humidity}%
                          </div>
                          <div className="flex items-center justify-end gap-1">
                            <Wind className="w-3 h-3 text-emerald-400" /> {live.current.windKmh} km/h
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 py-2">
                        {loading ? 'Fetching live Open-Meteo telemetry...' : 'Live weather unavailable for query'}
                      </div>
                    )}
                  </div>

                  {/* Flight & Logistics Metrics */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/5">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Flight Time</span>
                      <span className="font-bold text-white flex items-center gap-1 mt-0.5">
                        <Plane className="w-3.5 h-3.5 text-indigo-400" /> {tel.flightTimeFormatted}
                      </span>
                      <span className="text-[10px] text-slate-500">{tel.distanceKm.toLocaleString()} km</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/5">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Fare Benchmark</span>
                      <span className="font-bold text-emerald-400 block mt-0.5">
                        ${tel.economyFareUsd} – ${tel.businessFareUsd}
                      </span>
                      <span className="text-[10px] text-slate-500 truncate block">{tel.airlines[0]}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 col-span-2">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Visa &amp; Entry</span>
                      <span className="font-semibold text-indigo-200 block mt-0.5">{tel.visaSummary}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 col-span-2 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Jetlag &amp; Power</span>
                        <span className="font-semibold text-amber-300">
                          +{tel.timeDifferenceHours}h ({tel.jetlagRisk}) • {tel.powerPlug}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pick Winner CTA */}
                <button
                  type="button"
                  onClick={() => handleChoose(city)}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Plan Trip to {city.split(',')[0] || `City ${key}`}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
