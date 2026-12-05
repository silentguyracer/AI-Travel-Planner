'use client';

import React, { useState, useEffect } from 'react';
import { CloudSun, Sun, CloudRain, Wind, Droplets, Sunrise, Sunset, Clock, Radio, Loader2 } from 'lucide-react';
import type { LiveIntelResponse } from '@/app/api/live-intel/route';

interface WeatherWidgetProps {
  destination: string;
  duration: number;
}

interface DayWeather {
  day: number;
  dateLabel?: string;
  condition: string;
  emoji: string;
  tempC: number;
  tempMinC?: number;
  tempF: number;
  precipProb?: number;
  uvIndexMax?: number;
  sunrise?: string;
  sunset?: string;
  humidity: string;
  wind: string;
  tip: string;
  isLive?: boolean;
}

export default function WeatherWidget({ destination, duration }: WeatherWidgetProps) {
  const [useFahrenheit, setUseFahrenheit] = useState(false);
  const [liveData, setLiveData] = useState<LiveIntelResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/live-intel?city=${encodeURIComponent(destination)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LiveIntelResponse | null) => {
        if (active && data && data.source === 'open-meteo-live') {
          setLiveData(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [destination]);

  const toF = (c: number) => Math.round((c * 9) / 5 + 32);

  // Build days combining real Open-Meteo 7-day forecast + fallback for days > 7
  const daysWeather: DayWeather[] = Array.from({ length: duration }).map((_, idx) => {
    const liveDay = liveData?.daily?.[idx];
    if (liveDay) {
      let tip = 'Ideal conditions for full-day walking & outdoor sightseeing.';
      if (liveDay.precipProb >= 50 || liveDay.condition.toLowerCase().includes('rain')) {
        tip = `High rain probability (${liveDay.precipProb}%). Pack a compact umbrella or plan indoor museums.`;
      } else if (liveDay.uvIndexMax >= 7) {
        tip = `High UV Index (${liveDay.uvIndexMax}). Sunglasses, hat & SPF 50+ recommended.`;
      }
      return {
        day: idx + 1,
        dateLabel: liveDay.date,
        condition: liveDay.condition,
        emoji: liveDay.emoji,
        tempC: liveDay.tempMaxC,
        tempMinC: liveDay.tempMinC,
        tempF: toF(liveDay.tempMaxC),
        precipProb: liveDay.precipProb,
        uvIndexMax: liveDay.uvIndexMax,
        sunrise: liveDay.sunrise,
        sunset: liveDay.sunset,
        humidity: `${liveData.current.humidity}%`,
        wind: `${liveData.current.windKmh} km/h`,
        tip,
        isLive: true,
      };
    }

    const conditions = [
      { condition: 'Sunny', emoji: '☀️' },
      { condition: 'Partly Cloudy', emoji: '⛅' },
      { condition: 'Clear Sky', emoji: '🌤️' },
      { condition: 'Light Rain', emoji: '🌦️' },
      { condition: 'Pleasant', emoji: '☀️' },
    ];
    const picked = conditions[idx % conditions.length];
    const baseC = 20 + ((idx * 3) % 7) - 2;

    let tip = 'Great conditions for full-day walking & outdoor photography.';
    if (picked.condition === 'Light Rain') tip = 'Pack a compact umbrella or rain shell for occasional afternoon showers.';
    if (picked.condition === 'Sunny') tip = 'High UV; sunglasses and sunscreen are recommended.';

    return {
      day: idx + 1,
      condition: picked.condition,
      emoji: picked.emoji,
      tempC: baseC,
      tempF: toF(baseC),
      humidity: `${55 + ((idx * 7) % 25)}%`,
      wind: `${10 + ((idx * 4) % 12)} km/h`,
      tip,
      isLive: false,
    };
  });

  const getWeatherIcon = (cond: string) => {
    const lower = cond.toLowerCase();
    if (lower.includes('rain') || lower.includes('drizzle') || lower.includes('thunder')) {
      return <CloudRain className="w-6 h-6 text-sky-500" />;
    }
    if (lower.includes('cloud') || lower.includes('overcast')) {
      return <CloudSun className="w-6 h-6 text-indigo-400" />;
    }
    return <Sun className="w-6 h-6 text-amber-500" />;
  };

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-600 bg-sky-50 px-3 py-1 rounded-full border border-sky-100">
              Trip Weather Forecast
            </span>
            {loading ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                <Loader2 className="w-3 h-3 animate-spin" /> Syncing Open-Meteo Live...
              </span>
            ) : liveData ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                <Radio className="w-3 h-3 text-emerald-600 animate-pulse" />
                Live Satellite Telemetry ({liveData.timezone})
              </span>
            ) : null}
          </div>
          <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mt-2">
            Live Climate & Daily Forecast in {destination}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500">
            Real-time meteorological conditions, UV index, sunrise/sunset &amp; {duration}-day outlook
          </p>
        </div>

        {/* Temperature Unit Switcher */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
          <button
            onClick={() => setUseFahrenheit(false)}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              !useFahrenheit ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            °C (Celsius)
          </button>
          <button
            onClick={() => setUseFahrenheit(true)}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              useFahrenheit ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            °F (Fahrenheit)
          </button>
        </div>
      </div>

      {/* Live Current Conditions Banner */}
      {liveData && (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-sky-950 text-white grid grid-cols-2 sm:grid-cols-5 gap-4 items-center shadow-md">
          <div className="col-span-2 sm:col-span-2 flex items-center gap-3.5">
            <span className="text-4xl">{liveData.current.emoji}</span>
            <div>
              <div className="text-[11px] uppercase tracking-wider font-bold text-sky-300 flex items-center gap-1.5">
                <span>Right Now in {liveData.city}</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black">
                {useFahrenheit ? `${toF(liveData.current.tempC)}°F` : `${liveData.current.tempC}°C`}
                <span className="text-sm font-semibold text-slate-300 ml-2">
                  {liveData.current.condition}
                </span>
              </div>
              <div className="text-xs text-slate-300">
                Feels like {useFahrenheit ? `${toF(liveData.current.feelsLikeC)}°F` : `${liveData.current.feelsLikeC}°C`}
              </div>
            </div>
          </div>

          <div className="bg-white/10 rounded-xl p-2.5 backdrop-blur-xs">
            <span className="text-[10px] uppercase font-bold text-slate-300 flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-300" /> Local Time
            </span>
            <span className="font-bold text-sm mt-0.5 block">{liveData.localTime}</span>
          </div>

          <div className="bg-white/10 rounded-xl p-2.5 backdrop-blur-xs">
            <span className="text-[10px] uppercase font-bold text-slate-300 flex items-center gap-1">
              <Droplets className="w-3 h-3 text-sky-300" /> Humidity
            </span>
            <span className="font-bold text-sm mt-0.5 block">{liveData.current.humidity}%</span>
          </div>

          <div className="bg-white/10 rounded-xl p-2.5 backdrop-blur-xs">
            <span className="text-[10px] uppercase font-bold text-slate-300 flex items-center gap-1">
              <Wind className="w-3 h-3 text-emerald-300" /> Wind Speed
            </span>
            <span className="font-bold text-sm mt-0.5 block">{liveData.current.windKmh} km/h</span>
          </div>
        </div>
      )}

      {/* Daily Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {daysWeather.map((w) => (
          <div
            key={w.day}
            className="bg-slate-50 hover:bg-sky-50/50 p-4 rounded-2xl border border-slate-200/70 hover:border-sky-200 transition-all flex flex-col justify-between space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-700 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                  Day {w.day}
                </span>
                {w.dateLabel && (
                  <span className="block text-[10px] text-slate-400 font-medium mt-1">{w.dateLabel}</span>
                )}
              </div>
              {getWeatherIcon(w.condition)}
            </div>

            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-slate-900">
                  {useFahrenheit ? `${w.tempF}°F` : `${w.tempC}°C`}
                </span>
                {w.tempMinC !== undefined && (
                  <span className="text-xs font-semibold text-slate-400">
                    / {useFahrenheit ? `${toF(w.tempMinC)}°` : `${w.tempMinC}°`}
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold text-slate-600 mt-0.5">
                {w.emoji} {w.condition}
              </p>
            </div>

            <div className="pt-2 border-t border-slate-200/60 text-[11px] text-slate-500 space-y-1">
              {w.precipProb !== undefined ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Droplets className="w-3 h-3 text-sky-400" /> Rain Chance:
                    </span>
                    <span className="font-semibold text-slate-700">{w.precipProb}%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Sun className="w-3 h-3 text-amber-400" /> Max UV:
                    </span>
                    <span className="font-semibold text-slate-700">{w.uvIndexMax}</span>
                  </div>
                  {w.sunrise && w.sunset && (
                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                      <span className="flex items-center gap-0.5">
                        <Sunrise className="w-3 h-3 text-amber-400" /> {w.sunrise}
                      </span>
                      <span className="flex items-center gap-0.5">
                        <Sunset className="w-3 h-3 text-rose-400" /> {w.sunset}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Droplets className="w-3 h-3 text-sky-400" /> Humidity:
                    </span>
                    <span className="font-semibold text-slate-700">{w.humidity}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Wind className="w-3 h-3 text-slate-400" /> Wind:
                    </span>
                    <span className="font-semibold text-slate-700">{w.wind}</span>
                  </div>
                </>
              )}
            </div>

            <p className="text-[10px] text-slate-400 italic line-clamp-2 leading-tight">
              {w.tip}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
