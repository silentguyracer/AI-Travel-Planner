'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  X,
  Compass,
  Sparkles,
  Moon,
  Sun,
  Bookmark,
  HelpCircle,
  Key,
  MapPin,
  ArrowRight,
  Plane,
  Calendar,
  DollarSign,
  ShieldAlert,
  Globe,
  Bot,
  FileText,
  Command
} from 'lucide-react';
import { WORLD_CITIES_DATABASE } from '@/lib/worldCities';
import { playPop, playChime } from '@/lib/interactiveAudio';

export interface CommandPaletteAction {
  id: string;
  label: string;
  subtitle: string;
  category: 'Quick Action' | 'Trip Module' | 'World City';
  badge?: string;
  icon: React.ReactNode;
  onExecute: () => void;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenSavedTrips: () => void;
  onOpenTour: () => void;
  onSelectSample: (sampleId: string) => void;
  onPickCity?: (cityDisplay: string) => void;
  isTripActive: boolean;
  onSelectTripTab?: (tabId: string) => void;
  onExportMarkdown?: () => void;
}

const TRIP_MODULE_COMMANDS: { id: string; label: string; subtitle: string; badge?: string }[] = [
  { id: 'itinerary', label: 'Day-by-Day Itinerary', subtitle: 'Chronological schedule & AI Day Doctor', badge: 'CORE' },
  { id: 'calendar', label: 'Visual Travel Calendar', subtitle: 'Month grid, Gantt timeline & Google Calendar sync', badge: 'SYNC' },
  { id: 'globe', label: '3D Flight Path Globe', subtitle: 'WebGL rotating globe & Great Circle trajectory', badge: '3D' },
  { id: 'hopper', label: 'ML Flight Fare Predictor', subtitle: '30-day fare curve & Wait-vs-Buy verdict', badge: 'ML' },
  { id: 'radar', label: 'Flight Radar Cockpit HUD', subtitle: 'Live telemetry & 5-step terminal wayfinder', badge: 'LIVE' },
  { id: 'map', label: 'Interactive Map & Routes', subtitle: 'Geocoded markers & walking polylines' },
  { id: 'weather', label: 'Live Satellite Weather', subtitle: 'Real-time Open-Meteo 7-day forecast & UV index', badge: 'LIVE' },
  { id: 'copilot', label: 'AI Voice Copilot HUD', subtitle: 'Autonomous voice-guided travel assistant', badge: 'VOICE' },
  { id: 'tetris', label: '3D Suitcase Tetris', subtitle: 'Luggage packing & center-of-gravity physics', badge: '3D' },
  { id: 'expenses', label: 'Group Expense Splitter', subtitle: 'Debt minimization & WhatsApp settlements', badge: 'SPLIT' },
  { id: 'safety', label: 'Safety & Scam Radar', subtitle: 'Emergency dialer & tourist scam alerts', badge: 'RADAR' },
  { id: 'translator', label: 'Voice & Allergy Cards', subtitle: 'Speech synthesis & dietary flashcards' },
  { id: 'trains', label: 'High-Speed Rail Planner', subtitle: 'Shinkansen, TGV & Eurail routes' },
  { id: 'nomad', label: 'Digital Nomad Hub', subtitle: 'Wi-Fi benchmarks & coworking cafes' },
  { id: 'crowd', label: 'Crowd Density Radar', subtitle: 'Hourly foot-traffic heatmaps' },
  { id: 'golden', label: 'Golden Hour Photo Radar', subtitle: 'Solar ephemeris & best photo windows' },
  { id: 'vat', label: 'Tax-Free VAT Refund', subtitle: 'Airport tax refund calculator' },
  { id: 'visa', label: 'Visa & Entry Advisor', subtitle: 'Passport validity & digital declaration rules' },
];

export default function CommandPaletteModal({
  isOpen,
  onClose,
  theme,
  onToggleTheme,
  onOpenSettings,
  onOpenSavedTrips,
  onOpenTour,
  onSelectSample,
  onPickCity,
  isTripActive,
  onSelectTripTab,
  onExportMarkdown,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const allItems: CommandPaletteAction[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items: CommandPaletteAction[] = [];

    // 1. Quick Actions
    items.push({
      id: 'act-theme',
      label: theme === 'dark' ? 'Switch to Clean Light Mode' : 'Switch to Deep-Space Dark Mode',
      subtitle: 'Toggle UI theme across the entire platform',
      category: 'Quick Action',
      badge: 'THEME',
      icon: theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-400" />,
      onExecute: () => {
        onToggleTheme();
        onClose();
      },
    });

    if (isTripActive && onExportMarkdown) {
      items.push({
        id: 'act-export-md',
        label: 'Export Trip as Markdown Brief (.md)',
        subtitle: 'Download clean Notion / Obsidian / Docs travel brief',
        category: 'Quick Action',
        badge: 'EXPORT',
        icon: <FileText className="w-4 h-4 text-emerald-400" />,
        onExecute: () => {
          onExportMarkdown();
          onClose();
        },
      });
    }

    items.push(
      {
        id: 'act-sample-tokyo',
        label: 'Load Demo: Tokyo 5-Day Expedition',
        subtitle: 'Instant pre-loaded 5-day Tokyo itinerary with all 34 modules',
        category: 'Quick Action',
        badge: 'DEMO',
        icon: <Sparkles className="w-4 h-4 text-rose-400" />,
        onExecute: () => {
          onSelectSample('sample-tokyo-5d');
          onClose();
        },
      },
      {
        id: 'act-sample-paris',
        label: 'Load Demo: Paris 4-Day Romance & Art',
        subtitle: 'Instant pre-loaded 4-day Paris itinerary',
        category: 'Quick Action',
        badge: 'DEMO',
        icon: <Sparkles className="w-4 h-4 text-amber-400" />,
        onExecute: () => {
          onSelectSample('sample-paris-4d');
          onClose();
        },
      },
      {
        id: 'act-saved',
        label: 'Open Saved Trips Library',
        subtitle: 'Browse and reload your locally saved itineraries',
        category: 'Quick Action',
        icon: <Bookmark className="w-4 h-4 text-indigo-400" />,
        onExecute: () => {
          onOpenSavedTrips();
          onClose();
        },
      },
      {
        id: 'act-tour',
        label: 'Launch 1-Minute Visual Tour',
        subtitle: 'Interactive walkthrough of WanderAI features',
        category: 'Quick Action',
        icon: <HelpCircle className="w-4 h-4 text-sky-400" />,
        onExecute: () => {
          onOpenTour();
          onClose();
        },
      },
      {
        id: 'act-keys',
        label: 'Configure Optional API Keys',
        subtitle: 'Connect OpenAI / Groq or Google Maps API key',
        category: 'Quick Action',
        icon: <Key className="w-4 h-4 text-slate-400" />,
        onExecute: () => {
          onOpenSettings();
          onClose();
        },
      }
    );

    // 2. Trip Modules (when a trip is active)
    if (isTripActive && onSelectTripTab) {
      TRIP_MODULE_COMMANDS.forEach((mod) => {
        items.push({
          id: `mod-${mod.id}`,
          label: mod.label,
          subtitle: mod.subtitle,
          category: 'Trip Module',
          badge: mod.badge,
          icon: <Compass className="w-4 h-4 text-indigo-400" />,
          onExecute: () => {
            onSelectTripTab(mod.id);
            onClose();
          },
        });
      });
    }

    // 3. World Cities (filtered when query >= 1 or top 6)
    const matchingCities = WORLD_CITIES_DATABASE.filter((c) => {
      if (!q) return false;
      return (
        c.name.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        (c.highlight && c.highlight.toLowerCase().includes(q))
      );
    }).slice(0, 8);

    matchingCities.forEach((c) => {
      items.push({
        id: `city-${c.name}-${c.country}`,
        label: `${c.flag || '📍'} Plan Trip to ${c.name}, ${c.country}`,
        subtitle: c.highlight || `${c.continent} • Instant geocoded destination`,
        category: 'World City',
        badge: c.continent.toUpperCase(),
        icon: <MapPin className="w-4 h-4 text-emerald-400" />,
        onExecute: () => {
          if (onPickCity) {
            onPickCity(`${c.name}, ${c.country}`);
          }
          onClose();
        },
      });
    });

    if (!q) return items.slice(0, 12);

    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [
    query,
    theme,
    isTripActive,
    onToggleTheme,
    onClose,
    onExportMarkdown,
    onSelectSample,
    onOpenSavedTrips,
    onOpenTour,
    onOpenSettings,
    onSelectTripTab,
    onPickCity,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, Math.max(allItems.length - 1, 0)));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter' && allItems[selectedIndex]) {
        e.preventDefault();
        playChime();
        allItems[selectedIndex].onExecute();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, allItems, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#0e0e28]/95 border border-white/15 rounded-3xl shadow-2xl overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="p-4 border-b border-white/10 flex items-center gap-3 bg-white/[0.03]">
          <Search className="w-5 h-5 text-indigo-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isTripActive
                ? 'Jump to any of 34 modules, search 248+ cities, or run commands...'
                : 'Search 248+ world cities, load demos, or run quick commands...'
            }
            className="w-full bg-transparent text-sm sm:text-base font-semibold text-white placeholder:text-slate-500 outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-bold text-slate-400 bg-white/5 border border-white/10 rounded-lg">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {allItems.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-sm">
              No matching commands, modules, or cities for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            allItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    playPop();
                    item.onExecute();
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600/30 border border-indigo-500/50 shadow-sm'
                      : 'border border-transparent hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-white truncate flex items-center gap-2">
                        <span>{item.label}</span>
                        {item.badge && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{item.subtitle}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-semibold text-slate-500 hidden sm:inline">
                      {item.category}
                    </span>
                    <ArrowRight className={`w-3.5 h-3.5 ${isSelected ? 'text-indigo-300' : 'text-slate-600'}`} />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 bg-white/[0.02] border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white/5 border border-white/10 rounded text-[10px] font-mono">↑↓</kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white/5 border border-white/10 rounded text-[10px] font-mono">↵</kbd>
              Execute
            </span>
          </div>
          <span className="flex items-center gap-1 text-indigo-300 font-semibold">
            <Command className="w-3 h-3" /> WanderAI Spotlight
          </span>
        </div>
      </div>
    </div>
  );
}
