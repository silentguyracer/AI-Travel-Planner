'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  X,
  RefreshCw,
  Database,
  Cpu,
  Cloud,
  Globe,
  DollarSign,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Server
} from 'lucide-react';

interface SystemStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface HealthData {
  status: string;
  service: string;
  uptimeSeconds: number;
  timestamp: string;
  database: {
    engine: string;
    totalTrips: number;
  };
  providers: {
    ai: string;
    maps: string;
    weather: string;
    fx: string;
    holidays: string;
  };
}

interface ProbeResult {
  name: string;
  endpoint: string;
  status: 'ok' | 'warn' | 'error';
  latencyMs: number;
  detail: string;
}

export default function SystemStatusModal({ isOpen, onClose }: SystemStatusModalProps) {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [probes, setProbes] = useState<ProbeResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const runDiagnostics = useCallback(async () => {
    setIsRunning(true);
    const endpoints = [
      { name: 'Backend Health & DB', endpoint: '/api/health' },
      { name: 'Trips Persistence API', endpoint: '/api/trips' },
      { name: 'Open-Meteo Weather', endpoint: '/api/live-intel?city=Tokyo' },
      { name: 'Live FX Exchange Rates', endpoint: '/api/fx-rates' },
    ];

    const results = await Promise.all(
      endpoints.map(async (ep) => {
        const start = performance.now();
        try {
          const res = await fetch(ep.endpoint);
          const latencyMs = Math.round(performance.now() - start);
          if (!res.ok) {
            return {
              name: ep.name,
              endpoint: ep.endpoint,
              status: 'warn' as const,
              latencyMs,
              detail: `HTTP ${res.status}`,
            };
          }
          const json = await res.json();
          if (ep.endpoint === '/api/health') {
            setHealth(json as HealthData);
          }
          return {
            name: ep.name,
            endpoint: ep.endpoint,
            status: 'ok' as const,
            latencyMs,
            detail:
              ep.endpoint === '/api/trips'
                ? `${json?.total ?? 0} stored trips`
                : ep.endpoint === '/api/fx-rates'
                ? `${json?.source || 'live'}`
                : '200 OK',
          };
        } catch {
          const latencyMs = Math.round(performance.now() - start);
          return {
            name: ep.name,
            endpoint: ep.endpoint,
            status: 'error' as const,
            latencyMs,
            detail: 'Unreachable',
          };
        }
      })
    );

    setProbes(results);
    setIsRunning(false);
  }, []);

  useEffect(() => {
    if (isOpen) {
      void runDiagnostics();
    }
  }, [isOpen, runDiagnostics]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#0e0e28] border border-white/15 rounded-3xl shadow-2xl overflow-hidden text-white flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-white/10 bg-white/[0.03] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base sm:text-lg text-white flex items-center gap-2">
                <span>System &amp; Backend Telemetry</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {health?.status === 'ok' ? '● ONLINE' : 'CHECKING'}
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Real-time diagnostics for AI engines, database &amp; live travel APIs
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void runDiagnostics()}
              disabled={isRunning}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-indigo-300 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
              <span>Re-probe</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Active Providers Grid */}
          {health && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5 text-indigo-400" /> AI Engine
                </span>
                <span className="font-black text-white text-sm block mt-1 uppercase">
                  {health.providers.ai}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                  <Database className="w-3.5 h-3.5 text-emerald-400" /> Backend DB
                </span>
                <span className="font-black text-white text-sm block mt-1">
                  {health.database.totalTrips} Saved Trips
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                  <Server className="w-3.5 h-3.5 text-sky-400" /> Server Uptime
                </span>
                <span className="font-black text-white text-sm block mt-1 font-mono">
                  {health.uptimeSeconds}s
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5 text-amber-400" /> Maps Layer
                </span>
                <span className="font-bold text-slate-200 block mt-1 truncate">
                  {health.providers.maps}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                  <Cloud className="w-3.5 h-3.5 text-sky-300" /> Weather
                </span>
                <span className="font-bold text-slate-200 block mt-1 truncate">
                  {health.providers.weather}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-300" /> FX &amp; Holidays
                </span>
                <span className="font-bold text-slate-200 block mt-1 truncate">
                  {health.providers.fx}
                </span>
              </div>
            </div>
          )}

          {/* Live Endpoint Latency Probes */}
          <div className="space-y-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Live Endpoint Latency Probes
            </h4>
            <div className="space-y-2">
              {probes.map((p) => (
                <div
                  key={p.endpoint}
                  className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {p.status === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{p.name}</div>
                      <div className="text-[11px] font-mono text-slate-400 truncate">{p.endpoint}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[11px] text-slate-300 font-semibold">{p.detail}</span>
                    <span className="px-2 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 font-mono font-bold text-[11px] border border-indigo-500/30">
                      {p.latencyMs}ms
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
