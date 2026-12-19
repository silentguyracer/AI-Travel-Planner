'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { TripPlan, ItineraryDay } from '@/types/travel';
import type { AgentVerificationReport, AgentCheckResult } from '@/app/api/agent-verify/route';
import { optimizeDayActivities } from '@/lib/routeOptimizer';
import { syncTripToBackend } from '@/lib/storage';
import {
  Bot,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Loader2,
  Zap,
  ArrowRight,
  Copy,
  Check
} from 'lucide-react';

interface TravelAgentPanelProps {
  trip: TripPlan;
  onJumpToTab?: (tabId: 'weather' | 'visa' | 'calendar' | 'budget' | 'map') => void;
  onUpdateItinerary?: (updated: ItineraryDay[]) => void;
}

export default function TravelAgentPanel({
  trip,
  onJumpToTab,
  onUpdateItinerary,
}: TravelAgentPanelProps) {
  const [report, setReport] = useState<AgentVerificationReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [agentActionNotice, setAgentActionNotice] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState<boolean>(false);

  const handleCopyReport = async () => {
    if (!report || !navigator.clipboard) return;
    const lines = [
      `🤖 **WanderAI Autonomous Trip Agent — 5-Check Report (${report.destination})**`,
      `Score: ${report.overallScore}/100 (${report.passedCount}/5 Passed)`,
      '',
      ...report.checks.map(
        (c) =>
          `- **Check #${c.id} [${c.status.toUpperCase()}] ${c.title}:** ${c.summary}\n  Tip: ${c.actionTip}`
      ),
    ];
    await navigator.clipboard.writeText(lines.join('\n')).catch(() => {});
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2000);
  };

  const handleAutoOptimizeAndSync = async () => {
    handleAutoOptimizeAllDays();
    const code = await syncTripToBackend(trip);
    if (code) {
      setAgentActionNotice((prev) => `${prev ? prev + ' • ' : ''}Cloud Synced (${code})`);
    }
    void runAgentChecks();
  };

  const handleAutoOptimizeAllDays = () => {
    if (!onUpdateItinerary) return;
    let totalSavedKm = 0;
    const optimizedDays = trip.itinerary.map((day) => {
      if (!day.schedule || day.schedule.length <= 2) return day;
      const res = optimizeDayActivities(day.schedule);
      totalSavedKm += res.savedDistanceKm;
      return {
        ...day,
        schedule: res.optimizedOrder,
      };
    });
    onUpdateItinerary(optimizedDays);
    setAgentActionNotice(
      totalSavedKm > 0.1
        ? `⚡ Agent optimized all ${trip.duration} days — saved ${totalSavedKm.toFixed(1)} km of transit!`
        : `✓ All ${trip.duration} days are already in optimal TSP order!`
    );
    setTimeout(() => setAgentActionNotice(null), 4000);
  };

  const renderCheckAction = (chk: AgentCheckResult) => {
    if (chk.key === 'route' && onUpdateItinerary) {
      return (
        <button
          type="button"
          onClick={handleAutoOptimizeAllDays}
          className="mt-1.5 w-full py-1.5 px-2.5 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-400/30 text-indigo-200 hover:text-white text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <Zap className="w-3 h-3 text-amber-300" />
          <span>Auto-Optimize All Days</span>
        </button>
      );
    }
    if (!onJumpToTab) return null;
    const tabMap: Record<AgentCheckResult['key'], { tab: 'weather' | 'visa' | 'calendar' | 'budget'; label: string }> = {
      weather: { tab: 'weather', label: 'View Live Forecast' },
      visa: { tab: 'visa', label: 'View Entry Rules' },
      holidays: { tab: 'calendar', label: 'Open Travel Calendar' },
      route: { tab: 'calendar', label: 'View Schedule' },
      budget: { tab: 'budget', label: 'Open Budget Blueprint' },
    };
    const target = tabMap[chk.key];
    return (
      <button
        type="button"
        onClick={() => onJumpToTab(target.tab)}
        className="mt-1.5 w-full py-1.5 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
      >
        <span>{target.label}</span>
        <ArrowRight className="w-3 h-3" />
      </button>
    );
  };

  const runAgentChecks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/agent-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trip }),
      });
      if (res.ok) {
        const data = (await res.json()) as AgentVerificationReport;
        setReport(data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [trip]);

  // Automatically run all 5 Agent Checks every time trip loads or changes
  useEffect(() => {
    void runAgentChecks();
  }, [runAgentChecks]);

  const getStatusBadge = (status: 'pass' | 'advisory' | 'warning') => {
    if (status === 'pass') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
          <CheckCircle2 className="w-3 h-3" /> PASS
        </span>
      );
    }
    if (status === 'warning') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-500/20 text-rose-300 border border-rose-500/30">
          <ShieldAlert className="w-3 h-3" /> ALERT
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
        <AlertTriangle className="w-3 h-3" /> ADVISORY
      </span>
    );
  };

  return (
    <div className="bg-gradient-to-br from-slate-900 via-[#10102c] to-indigo-950/90 text-white rounded-3xl p-5 sm:p-6 border border-indigo-500/30 shadow-xl space-y-4">
      {/* Agent Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-500 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            {loading ? (
              <Loader2 className="w-5 h-5 text-white animate-spin" />
            ) : (
              <Bot className="w-5 h-5 text-white" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-black text-sm sm:text-base text-white">
                WanderAI Autonomous Trip Agent
              </h3>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-500/25 text-indigo-200 border border-indigo-400/30">
                5 LIVE CHECKS EVERY TIME
              </span>
              {report && !loading && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Score: {report.overallScore}/100 ({report.passedCount}/5 Passed)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {loading
                ? `Running 5 live verification checks for ${trip.destination}...`
                : `Verified Weather/AQI, Visa Compliance, Holidays, Route Pacing & FX Budget for ${trip.destination}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onUpdateItinerary && (
            <button
              type="button"
              onClick={() => void handleAutoOptimizeAndSync()}
              disabled={loading}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md shadow-indigo-600/30 disabled:opacity-50"
              title="Optimize all days via TSP, sync to cloud & re-verify 5 checks"
            >
              <Zap className="w-3.5 h-3.5 text-amber-300" />
              <span>Optimize &amp; Sync</span>
            </button>
          )}

          {report && (
            <button
              type="button"
              onClick={() => void handleCopyReport()}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Copy 5-Check Audit Report as Markdown"
            >
              {copiedReport ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Copy Report</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => void runAgentChecks()}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-indigo-200 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Re-run 5 Checks</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition-colors cursor-pointer"
            title={isExpanded ? 'Collapse Agent Report' : 'Expand Agent Report'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 5 Checks Grid */}
      {isExpanded && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-1">
          {loading && !report
            ? Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-2xl bg-white/5 border border-white/10 animate-pulse space-y-2"
                >
                  <div className="h-3 w-16 bg-white/10 rounded" />
                  <div className="h-4 w-3/4 bg-white/10 rounded" />
                  <div className="h-3 w-full bg-white/5 rounded" />
                </div>
              ))
            : report?.checks.map((chk) => (
                <div
                  key={chk.id}
                  className="p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 transition-all flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-mono font-bold text-slate-400">
                        CHECK #{chk.id}
                      </span>
                      {getStatusBadge(chk.status)}
                    </div>
                    <h4 className="font-bold text-xs text-white leading-snug">{chk.title}</h4>
                    <p className="text-[11px] font-semibold text-indigo-200 leading-snug">
                      {chk.summary}
                    </p>
                    <p className="text-[10px] text-slate-400 leading-snug">{chk.detail}</p>
                  </div>

                  <div className="pt-2 border-t border-white/10 text-[10px] text-amber-200/90 space-y-1.5 leading-tight">
                    <div className="flex items-start gap-1">
                      <Sparkles className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />
                      <span>{chk.actionTip}</span>
                    </div>
                    {renderCheckAction(chk)}
                  </div>
                </div>
              ))}
        </div>
      )}

      {agentActionNotice && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-bold animate-in fade-in duration-200">
          {agentActionNotice}
        </div>
      )}
    </div>
  );
}
