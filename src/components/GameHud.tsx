import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Camera,
  CarFront,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Disc3,
  ExternalLink,
  FileText,
  Film,
  Flame,
  Gamepad2,
  Gauge,
  Lock,
  MapPin,
  Megaphone,
  Menu,
  MousePointer,
  Music,
  Play,
  RotateCcw,
  Smile,
  Sparkles,
  Sun,
  Sunset,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { JVB_BINGO_TILES, JVB_EXCUSE_GENERATOR } from '../data/bingoData';
import { assetUrl } from '../utils/assetUrl';
import {
  computeAlvPerks,
  ENDING_DETAILS,
  EndingId,
  getCampaignProgress,
  getEndingDetails,
  RENDER_SCALE_OPTIONS,
  type QualityMode,
  type RenderScale,
  type SavedGameState,
} from '../game/campaign';
import { MUSIC_TRACK_LABELS, MusicTrackId } from '../game/audio';
import type {
  CameraPreset,
  GameActionQueue,
  GameHudSnapshot,
  GameMood,
  VirtualInputState,
} from '../game/GameCanvas';
import type { WorldItemPhoto } from '../game/gameData';
import {
  ALV_PODIUM_POS,
  BUILDING_BOUNDS,
  STAIR_RAMP,
  WORLD_ITEMS,
  WORLD_LIMITS,
} from '../game/gameData';

interface GameHudProps {
  snapshot: GameHudSnapshot;
  cameraPreset: CameraPreset;
  mood: GameMood;
  qualityMode: QualityMode;
  renderScale: RenderScale;
  savedGame?: SavedGameState | null;
  muted: boolean;
  musicOn: boolean;
  musicTrack: MusicTrackId;
  cinematicMode: boolean;
  lang?: 'en' | 'nl';
  onToggleLang?: () => void;
  onToggleCinematic: () => void;
  onStartGame: () => void;
  onRestart: () => void;
  onChangeCamera: (preset: CameraPreset) => void;
  onCycleMood: () => void;
  onCycleQuality: () => void;
  onChangeRenderScale: (scale: RenderScale) => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onCycleTrack: () => void;
  onOpenDossier: () => void;
  onOpenKroniek: () => void;
  onOpenMap: () => void;
  onOpenMiniGamePicker: () => void;
  onSummonManager: () => void;
  onTriggerJustenComeback: () => void;
  onStartBossPractice: () => void;
  bingoOpen: boolean;
  onBingoOpenChange: (open: boolean) => void;
  onPhotoLightboxChange?: (open: boolean) => void;
  gtaLocked?: boolean;
  onToggleGtaLock?: () => void;
  virtualInputRef: React.MutableRefObject<VirtualInputState>;
  actionQueueRef: React.MutableRefObject<GameActionQueue>;
}

const MOOD_META: Record<GameMood, { en: string; nl: string; style: string }> = {
  zon: {
    en: 'Sun',
    nl: 'Zon',
    style: 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25',
  },
  schemer: {
    en: 'Dusk',
    nl: 'Schemer',
    style: 'border-orange-400/40 bg-orange-500/15 text-orange-200 hover:bg-orange-500/25',
  },
  regen: {
    en: 'Rain',
    nl: 'Regen',
    style: 'border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25',
  },
};

export const GameHud: React.FC<GameHudProps> = ({
  snapshot,
  cameraPreset,
  mood,
  qualityMode,
  renderScale,
  savedGame,
  muted,
  musicOn,
  musicTrack,
  cinematicMode,
  lang = 'en',
  onToggleLang,
  onToggleCinematic,
  onStartGame,
  onRestart,
  onChangeCamera,
  onCycleMood,
  onCycleQuality,
  onChangeRenderScale,
  onToggleMute,
  onToggleMusic,
  onCycleTrack,
  onOpenDossier,
  onOpenKroniek,
  onOpenMap,
  onOpenMiniGamePicker,
  onSummonManager,
  onTriggerJustenComeback,
  onStartBossPractice,
  bingoOpen,
  onBingoOpenChange,
  onPhotoLightboxChange,
  gtaLocked = false,
  onToggleGtaLock,
  virtualInputRef,
  actionQueueRef,
}) => {
  const en = lang === 'en';
  const [isShortViewport, setIsShortViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight < 520 : false
  );
  const [showTouchControls, setShowTouchControls] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.innerWidth < 768 ||
      window.innerHeight < 540 ||
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0
    );
  });
  const [dockCollapsed, setDockCollapsed] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dismissedItemId, setDismissedItemId] = useState<string | null>(null);
  const [detailExpanded, setDetailExpanded] = useState(false);
  const [enlargedPhoto, setEnlargedPhoto] = useState<WorldItemPhoto | null>(null);
  const [excuseIdx, setExcuseIdx] = useState(0);

  useEffect(() => {
    onPhotoLightboxChange?.(!!enlargedPhoto);
  }, [enlargedPhoto, onPhotoLightboxChange]);

  useEffect(() => {
    const coarseMq = window.matchMedia('(pointer: coarse)');
    const syncViewport = () => {
      const short = window.innerHeight < 520;
      setIsShortViewport(short);
      setShowTouchControls(
        window.innerWidth < 768 ||
          window.innerHeight < 540 ||
          coarseMq.matches ||
          navigator.maxTouchPoints > 0
      );
    };
    const clearVirtualInput = () => {
      virtualInputRef.current.moveX = 0;
      virtualInputRef.current.moveY = 0;
      virtualInputRef.current.sprint = false;
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.addEventListener('blur', clearVirtualInput);
    coarseMq.addEventListener('change', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.removeEventListener('blur', clearVirtualInput);
      coarseMq.removeEventListener('change', syncViewport);
    };
  }, [virtualInputRef]);

  const bingoUnlockedFlags = JVB_BINGO_TILES.map((tile) =>
    tile.unlockedBy.some((id) => snapshot.collectedIds.includes(id))
  );
  const bingoCheckedCount = bingoUnlockedFlags.filter(Boolean).length;
  const hasBingoRow =
    [0, 2, 4, 6, 8].some((start) => bingoUnlockedFlags[start] && bingoUnlockedFlags[start + 1]) ||
    bingoCheckedCount >= 4;

  useEffect(() => {
    setDetailExpanded(false);
    if (!snapshot.latestCollected) {
      setDismissedItemId(null);
    }
  }, [snapshot.latestCollected?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && enlargedPhoto) {
        setEnlargedPhoto(null);
        return;
      }
      if (e.code === 'Escape' && bingoOpen) {
        onBingoOpenChange(false);
        return;
      }
      if (e.code === 'Escape' && menuOpen) {
        setMenuOpen(false);
        return;
      }
      if (bingoOpen || enlargedPhoto) return;
      if (snapshot.phase !== 'playing') return;
      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      }
      if ((e.code === 'KeyQ' || e.code === 'Escape') && snapshot.latestCollected) {
        setDismissedItemId(snapshot.latestCollected.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snapshot.phase, snapshot.latestCollected, enlargedPhoto, bingoOpen, menuOpen, onBingoOpenChange]);

  const progress = getCampaignProgress(snapshot.collectedIds);
  const roofTotal = progress.roof.total;
  const roofCollected = progress.roof.collected;
  const proofTotal = progress.proof.total;
  const proofCollected = progress.proof.collected;
  const actionTotal = progress.action.total;
  const actionCollected = progress.action.collected;
  const storyTotal = progress.story.total;
  const storyCollected = progress.story.collected;
  const readyForAlv = progress.readyForAlv;
  const driving = !!snapshot.drivingCar;
  const ActionIcon = driving ? Volume2 : Zap;
  const queueDashOrHorn = () => {
    actionQueueRef.current.dashOrHorn = true;
  };

  const activeCard =
    snapshot.phase === 'playing' &&
    snapshot.latestCollected &&
    snapshot.latestCollected.id !== dismissedItemId
      ? snapshot.latestCollected
      : null;

  const cardAccent =
    activeCard?.category === 'verhaal'
      ? {
          border: 'border-purple-400/45',
          label: 'text-purple-300',
          tag: en ? 'CHRONICLE 2016–2027' : 'KRONIEK 2016–2027',
        }
      : activeCard?.category === 'dakinspectie'
      ? {
          border: 'border-amber-400/45',
          label: 'text-amber-300',
          tag: en ? 'ROOF INSPECTION' : 'DAKINSPECTIE',
        }
      : activeCard?.category === 'bewijs'
      ? { border: 'border-sky-400/45', label: 'text-sky-300', tag: 'ART. 5:126 BW' }
      : {
          border: 'border-emerald-400/45',
          label: 'text-emerald-300',
          tag: en ? 'ACTION ITEM' : 'ACTIEPUNT',
        };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-10 flex flex-col justify-between ${
        isShortViewport ? 'p-2' : 'p-3 sm:p-5'
      }`}
    >
      {/* Top Bar: Minimal Title + Unboxed Telemetry Left, Action Buttons Right */}
      <div className="flex flex-col gap-2 sm:gap-2.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <div className="pointer-events-auto min-w-0 flex-1 rounded-lg border border-white/12 bg-[#12161e]/92 px-3 py-1.5 text-white sm:px-4 sm:py-2.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 sm:gap-x-3 sm:gap-y-1">
              <span className="font-[var(--font-display)] text-sm font-semibold tracking-tight whitespace-nowrap sm:text-base">
                VvE Lucellestraat 1–35
              </span>
              <span aria-hidden="true" className="text-white/30">
                |
              </span>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] tabular-nums text-slate-200 sm:gap-x-2.5 sm:text-xs">
                <span>
                  {en ? 'Roof' : 'Dak'} {roofCollected}/{roofTotal}
                </span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span>
                  5:126 BW {proofCollected}/{proofTotal}
                </span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span className="text-purple-300">
                  {en ? 'Chronicle' : 'Kroniek'} {storyCollected}/{storyTotal}
                </span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span>
                  {en ? 'Actions' : 'Acties'} {actionCollected}/{actionTotal}
                </span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span className={snapshot.health > 40 ? 'text-emerald-400' : 'text-amber-400'}>
                  {en ? 'Patience' : 'Geduld'} {snapshot.health}%
                </span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span>
                  {snapshot.score} {en ? 'pts' : 'ptn'}
                </span>
                {snapshot.bestScore > 0 && (
                  <>
                    <span aria-hidden="true" className="text-white/30">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <Trophy className="h-3 w-3" aria-hidden="true" />
                      {snapshot.bestScore}
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span>{formatTimer(snapshot.elapsedSeconds)}</span>
              </div>
            </div>

            <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:flex-nowrap sm:gap-x-3 sm:text-xs">
              {snapshot.phase === 'playing' && snapshot.nextGoalLabel && (
                <button
                  type="button"
                  onClick={() => {
                    actionQueueRef.current.focusGoal = true;
                  }}
                  title={
                    en
                      ? 'Click (or press G) to aim camera at the next objective'
                      : 'Klik (of druk G) om de camera op het volgende doel te richten'
                  }
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-200 whitespace-nowrap transition-colors hover:border-amber-300 hover:bg-amber-500/25"
                >
                  <Compass className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
                  <span>
                    {snapshot.nextGoalLabel} ({snapshot.nextGoalDist}m)
                  </span>
                  <span className="ml-0.5 hidden rounded bg-amber-400/20 px-1 text-[9px] font-bold text-amber-200 sm:inline">
                    G
                  </span>
                </button>
              )}
              {snapshot.phase === 'playing' && snapshot.combo >= 2 && (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded border border-orange-400/60 bg-orange-500/20 px-2 py-0.5 font-mono text-[11px] font-black text-orange-200 whitespace-nowrap">
                  <Flame className="h-3 w-3 text-orange-300" aria-hidden="true" />
                  <span>COMBO x{snapshot.combo}</span>
                  <span className="h-1.5 w-10 overflow-hidden rounded-full bg-black/40">
                    <span
                      className="block h-full bg-orange-300 transition-all duration-100"
                      style={{ width: `${Math.round(snapshot.comboRatio * 100)}%` }}
                    />
                  </span>
                </span>
              )}
              {snapshot.phase === 'playing' && snapshot.activeStreetEvent && (
                <span className="shrink-0 font-mono text-[11px] font-semibold text-amber-300 whitespace-nowrap">
                  Event: {snapshot.activeStreetEvent.headline} ({snapshot.activeStreetEvent.timeLeft}s)
                </span>
              )}
              {!isShortViewport && (
                <p
                  className="min-w-0 flex-1 truncate text-slate-300"
                  title={
                    readyForAlv && !driving
                      ? en
                        ? 'All core records collected! Head down the east stairs and confront Geert Bolsenbroek!'
                        : 'Alle kernstukken op zak! Daal af via de oosttrap en versla Geert Bolsenbroek!'
                      : snapshot.lastEvent
                  }
                >
                  {readyForAlv && !driving
                    ? en
                      ? 'All core records collected! Head down the east stairs and confront Geert Bolsenbroek!'
                      : 'Alle kernstukken op zak! Daal af via de oosttrap en versla Geert Bolsenbroek!'
                    : snapshot.lastEvent}
                </p>
              )}
            </div>
          </div>

          <div className="pointer-events-auto relative flex shrink-0 items-center gap-1.5 self-end sm:self-start sm:gap-2">
            {snapshot.phase === 'playing' && !showTouchControls && onToggleGtaLock && (
              <button
                type="button"
                onClick={onToggleGtaLock}
                title={
                  en
                    ? 'Lock mouse cursor for 360° GTA camera (or press C / middle-click; Esc releases)'
                    : 'Vergrendel muiscursor voor 360° GTA-camera (of druk C / middelklik; Esc geeft vrij)'
                }
                className={`hidden md:inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs ${
                  gtaLocked
                    ? 'border-amber-400/65 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                    : 'border-white/15 bg-[#12161e]/92 text-slate-200 hover:bg-[#1e2636]'
                }`}
              >
                {gtaLocked ? (
                  <Lock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                ) : (
                  <MousePointer className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
                )}
                <span>
                  {gtaLocked
                    ? en
                      ? 'Mouse Locked (Esc)'
                      : 'Muis vergrendeld (Esc)'
                    : en
                      ? 'GTA Look [C]'
                      : 'GTA-camera [C]'}
                </span>
              </button>
            )}

            {snapshot.phase === 'playing' && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenMiniGamePicker();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-[#12161e]/92 px-2.5 py-1.5 text-[11px] font-medium text-sky-100 whitespace-nowrap shrink-0 transition-colors hover:bg-[#172235] sm:gap-2 sm:px-3.5 sm:py-2 sm:text-xs"
              >
                <Gamepad2 className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                <span>Mini-games (10)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenDossier();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#12161e]/92 px-3 py-1.5 text-[11px] font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#1e2636] sm:gap-2 sm:px-3.5 sm:py-2 sm:text-xs"
            >
              <FileText className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span className="sm:hidden">Dossier</span>
              <span className="hidden sm:inline">
                {en ? 'Legal Dossier' : 'Juridisch Dossier'}
              </span>
            </button>

            {onToggleLang && (
              <button
                type="button"
                onClick={onToggleLang}
                aria-label={en ? 'Switch language to Dutch' : 'Schakel taal naar Engels'}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-[#12161e]/92 px-2 py-1.5 font-mono text-[11px] font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#1e2636] sm:px-2.5 sm:py-2 sm:text-xs"
              >
                <span className={en ? 'text-amber-300' : 'text-slate-400'}>EN</span>
                <span className="text-white/30">|</span>
                <span className={!en ? 'text-amber-300' : 'text-slate-400'}>NL</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/18 bg-[#12161e]/92 px-2.5 py-1.5 text-[11px] font-medium text-slate-100 whitespace-nowrap shrink-0 transition-colors hover:bg-[#1e2636] sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs"
            >
              <Menu className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>Menu</span>
            </button>

            {menuOpen && (
              <>
                <div
                  aria-hidden="true"
                  onClick={() => setMenuOpen(false)}
                  className="fixed inset-0 z-30"
                />
                <div
                  role="menu"
                  className="absolute right-0 top-full z-40 mt-2 w-60 rounded-lg border border-white/18 bg-[#12161e]/98 p-1.5 text-xs text-white shadow-2xl"
                >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onBingoOpenChange(true);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left hover:bg-white/10"
                >
                  <span className="inline-flex items-center gap-2">
                    <Smile className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    <span>JVB-Bingo</span>
                  </span>
                  <span className="font-mono text-[11px] text-amber-300">
                    {bingoCheckedCount}/{JVB_BINGO_TILES.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenKroniek();
                  }}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left hover:bg-white/10"
                >
                  <span className="inline-flex items-center gap-2">
                    <BookOpen className="h-3.5 w-3.5 text-purple-300" aria-hidden="true" />
                    <span>{en ? 'Chronicle 2016–2027' : 'Kroniek 2016–2027'}</span>
                  </span>
                  <span className="font-mono text-[11px] text-purple-300">
                    {storyCollected}/{storyTotal}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenMap();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left hover:bg-white/10"
                >
                  <MapPin className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                  <span>{en ? 'Lucellestraat Map' : 'Kaart Lucellestraat'}</span>
                </button>

                {snapshot.phase === 'playing' && (
                  <>
                    <div className="my-1 border-t border-white/10" />
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onStartBossPractice();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left font-medium text-amber-200 hover:bg-amber-500/15"
                    >
                      <Swords className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                      <span>
                        {readyForAlv
                          ? en
                            ? 'Start ALV Boss Fight!'
                            : 'Start ALV-Eindbaas!'
                          : en
                            ? 'Practice ALV Boss'
                            : 'Oefen ALV-Eindbaas'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSummonManager();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-red-200 hover:bg-red-500/15"
                    >
                      <Megaphone className="h-3.5 w-3.5 text-red-300" aria-hidden="true" />
                      <span>{en ? 'Summon Manager!' : 'Roep beheerder!'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onTriggerJustenComeback();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left font-medium text-teal-200 hover:bg-teal-500/15"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
                      <span>
                        {en ? 'Justen’s Comeback! (Dec 22)' : 'Justens Comeback! (22 dec)'}
                      </span>
                    </button>
                  </>
                )}

                <div className="my-1 border-t border-white/10" />

                <button
                  type="button"
                  onClick={onToggleMute}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left hover:bg-white/10"
                >
                  <span className="inline-flex items-center gap-2">
                    {muted ? (
                      <VolumeX className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    )}
                    <span>
                      {muted
                        ? en
                          ? 'All Muted'
                          : 'Alles gedempt'
                        : en
                          ? 'Sound On (All)'
                          : 'Geluid aan (alles)'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onCycleQuality}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left hover:bg-white/10"
                >
                  <span className="inline-flex items-center gap-2">
                    <Gauge className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                    <span>{en ? 'Graphics Mode' : 'Grafische modus'}</span>
                  </span>
                  <span className="font-mono text-[11px] text-sky-300">
                    {snapshot.qualityLabel || qualityMode}
                  </span>
                </button>

                <div className="px-3 py-1.5">
                  <div className="mb-1 flex items-center justify-between text-[11px] text-slate-300">
                    <span>{en ? 'Render Resolution' : 'Renderresolutie'}</span>
                    <span className="font-mono text-sky-300">{Math.round(renderScale * 100)}%</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1" role="group" aria-label="Render Resolution">
                    {RENDER_SCALE_OPTIONS.map((opt) => {
                      const active = renderScale === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => onChangeRenderScale(opt)}
                          className={`rounded px-1.5 py-1 font-mono text-[11px] transition-colors ${
                            active
                              ? 'bg-sky-500/30 text-sky-200 ring-1 ring-sky-400/60'
                              : 'bg-white/5 text-slate-300 hover:bg-white/15'
                          }`}
                        >
                          {Math.round(opt * 100)}%
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onRestart();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-slate-200 hover:bg-white/10"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{en ? 'Restart Game' : 'Spel herstarten'}</span>
                </button>
              </div>
              </>
            )}

          </div>
        </div>

        {/* Second Row: Active Finding Card (Left) + Live Mini-Radar (Right) — Never Overlaps */}
        {(activeCard || (snapshot.phase === 'playing' && !isShortViewport && !menuOpen && snapshot.playerPos)) && (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              {activeCard && (
                <div
                  className={`pointer-events-auto max-h-[38dvh] w-full max-w-md overflow-y-auto rounded-lg border ${cardAccent.border} bg-[#12161e]/94 p-3 text-white shadow-lg sm:max-h-[55dvh] sm:p-4`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <p className={`min-w-0 flex-1 font-mono text-[11px] leading-snug ${cardAccent.label}`}>
                      {cardAccent.tag} · {activeCard.code}
                      {activeCard.year ? ` · ${activeCard.year}` : ''} · +{activeCard.points}{' '}
                      {en ? 'pts' : 'ptn'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setDismissedItemId(activeCard.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300 whitespace-nowrap hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{en ? 'Close (Q)' : 'Sluit (Q)'}</span>
                    </button>
                  </div>
                  <h3 className="mt-1 font-[var(--font-display)] text-base font-medium text-white">
                    {activeCard.title}
                  </h3>
            <p className="mt-0.5 text-xs font-medium text-slate-200">{activeCard.subtitle}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setDetailExpanded((v) => !v)}
                className="text-[11px] font-semibold text-sky-300 underline underline-offset-2 hover:text-sky-200"
              >
                {detailExpanded
                  ? en
                    ? 'Less text ▲'
                    : 'Minder tekst ▲'
                  : en
                    ? 'Read more ▼'
                    : 'Lees meer ▼'}
              </button>
              {activeCard.category === 'verhaal' && (
                <button
                  type="button"
                  onClick={onOpenKroniek}
                  className="text-[11px] font-medium text-purple-300 underline underline-offset-2 hover:text-purple-200"
                >
                  {en ? 'Open Chronicle →' : 'Open Kroniek →'}
                </button>
              )}
              {activeCard.pdfPath && (
                <a
                  href={assetUrl(activeCard.pdfPath)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  <span>Open PDF</span>
                </a>
              )}
            </div>
            {detailExpanded && (
              <p className="mt-2 border-t border-white/10 pt-2 text-xs leading-relaxed text-slate-200">
                {activeCard.detail}
              </p>
            )}
            {activeCard.photos && activeCard.photos.length > 0 && (
              <div
                className={`mt-3 grid gap-2 ${
                  activeCard.photos.length > 5
                    ? 'grid-cols-4'
                    : activeCard.photos.length > 3
                    ? 'grid-cols-3 sm:grid-cols-5'
                    : 'grid-cols-3'
                }`}
              >
                {activeCard.photos.map((photo) => (
                  <button
                    key={photo.src}
                    type="button"
                    onClick={() => setEnlargedPhoto(photo)}
                    className="group overflow-hidden rounded border border-white/15 bg-black/40 text-left transition-colors hover:border-amber-400/70"
                  >
                    <img
                      src={assetUrl(photo.src)}
                      alt={photo.caption}
                      loading="lazy"
                      decoding="async"
                      className="h-20 w-full object-cover transition-transform group-hover:scale-105"
                    />
                  </button>
                ))}
              </div>
            )}
                </div>
              )}
            </div>

            {/* Compact Live Lucellestraat Mini-Radar (desktop/tablet during gameplay) */}
            {snapshot.phase === 'playing' && !isShortViewport && !menuOpen && snapshot.playerPos && (
              <div
                aria-label="Minikaart Lucellestraat"
                className="pointer-events-none hidden shrink-0 rounded-lg border border-white/15 bg-[#12161e]/88 p-1.5 text-white shadow-lg sm:block"
              >
                <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-wider text-slate-400">
                  <span>
                    Radar · {snapshot.playerPos.onRoof ? (en ? 'Roof' : 'Dak') : en ? 'Street' : 'Straat'}
                  </span>
                  <span className="text-amber-300">
                    {WORLD_ITEMS.length - snapshot.collectedIds.length} {en ? 'left' : 'over'}
                  </span>
                </div>
                <svg
                  viewBox="0 0 120 90"
                  className="h-[74px] w-[104px] rounded bg-black/45"
                  aria-hidden="true"
                >
                  {(() => {
                    const toX = (wx: number) =>
                      ((wx - WORLD_LIMITS.minX) / (WORLD_LIMITS.maxX - WORLD_LIMITS.minX)) * 120;
                    const toY = (wz: number) =>
                      ((wz - WORLD_LIMITS.minZ) / (WORLD_LIMITS.maxZ - WORLD_LIMITS.minZ)) * 90;
                    const bx = toX(BUILDING_BOUNDS.minX);
                    const by = toY(BUILDING_BOUNDS.minZ);
                    const bw = toX(BUILDING_BOUNDS.maxX) - bx;
                    const bh = toY(BUILDING_BOUNDS.maxZ) - by;
                    const alvX = toX(ALV_PODIUM_POS[0]);
                    const alvY = toY(ALV_PODIUM_POS[2]);
                    const padX = toX(-13.0);
                    const padY = toY(8.4);
                    const px = toX(snapshot.playerPos.x);
                    const py = toY(snapshot.playerPos.z);
                    const playerOnRoof = snapshot.playerPos.onRoof;
                    const needStairs = snapshot.nextGoalLabel.toLowerCase().includes('oosttrap');

                    return (
                      <>
                        {/* Road strip (z = 9.2..15.0) */}
                        <rect
                          x={0}
                          y={toY(9.2)}
                          width={120}
                          height={toY(15.0) - toY(9.2)}
                          fill="rgba(148,163,184,0.16)"
                        />
                        {/* Lucellestraat Building / Roof Footprint */}
                        <rect
                          x={bx}
                          y={by}
                          width={bw}
                          height={bh}
                          rx={2}
                          fill={playerOnRoof ? 'rgba(71,85,105,0.8)' : 'rgba(30,41,59,0.85)'}
                          stroke={playerOnRoof ? 'rgba(255,255,255,0.45)' : 'rgba(248,113,113,0.45)'}
                          strokeWidth={playerOnRoof ? 0.9 : 1.0}
                        />
                        {/* East Stair Top Bridge + Ramp */}
                        <rect
                          x={toX(STAIR_RAMP.bridgeMinX)}
                          y={toY(STAIR_RAMP.bridgeMinZ)}
                          width={toX(STAIR_RAMP.bridgeMaxX) - toX(STAIR_RAMP.bridgeMinX)}
                          height={toY(STAIR_RAMP.bridgeMaxZ) - toY(STAIR_RAMP.bridgeMinZ)}
                          fill={needStairs ? 'rgba(251,191,36,0.55)' : 'rgba(245,158,11,0.28)'}
                        />
                        <rect
                          x={toX(STAIR_RAMP.minX)}
                          y={toY(STAIR_RAMP.endZ)}
                          width={toX(STAIR_RAMP.maxX) - toX(STAIR_RAMP.minX)}
                          height={toY(STAIR_RAMP.startZ) - toY(STAIR_RAMP.endZ)}
                          fill={needStairs ? 'rgba(251,191,36,0.65)' : 'rgba(245,158,11,0.28)'}
                          stroke={needStairs ? '#fde047' : 'none'}
                          strokeWidth={0.7}
                        />
                        {/* Courtyard Bounce Pad */}
                        <circle
                          cx={padX}
                          cy={padY}
                          r={playerOnRoof ? 1.8 : 2.3}
                          fill="#f59e0b"
                          opacity={playerOnRoof ? 0.5 : 0.9}
                        />
                        {/* ALV Table */}
                        <rect
                          x={alvX - 2.4}
                          y={alvY - 2.4}
                          width={4.8}
                          height={4.8}
                          rx={1}
                          fill={readyForAlv ? '#ef4444' : '#f87171'}
                          stroke="#ffffff"
                          strokeWidth={0.6}
                        />
                        {/* Remaining Collectibles (solid = same layer, hollow ring = other layer) */}
                        {WORLD_ITEMS.map((item) => {
                          if (snapshot.collectedIds.includes(item.id)) return null;
                          const color =
                            item.category === 'dakinspectie'
                              ? '#fbbf24'
                              : item.category === 'bewijs'
                              ? '#38bdf8'
                              : item.category === 'actiepunt'
                              ? '#34d399'
                              : '#c084fc';
                          const itemOnRoof = item.position[1] >= BUILDING_BOUNDS.roofY - 1.2;
                          const sameLayer = itemOnRoof === playerOnRoof;
                          return sameLayer ? (
                            <circle
                              key={item.id}
                              cx={toX(item.position[0])}
                              cy={toY(item.position[2])}
                              r={2.1}
                              fill={color}
                            />
                          ) : (
                            <circle
                              key={item.id}
                              cx={toX(item.position[0])}
                              cy={toY(item.position[2])}
                              r={1.95}
                              fill="none"
                              stroke={color}
                              strokeWidth={1.05}
                              opacity={0.78}
                            />
                          );
                        })}
                        {/* Active Random Street Event Token */}
                        {snapshot.activeStreetEvent?.tokenActive && (
                          <circle
                            cx={toX(snapshot.activeStreetEvent.tokenX)}
                            cy={toY(snapshot.activeStreetEvent.tokenZ)}
                            r={2.8}
                            fill="#fde047"
                            stroke="#0f172a"
                            strokeWidth={0.7}
                          />
                        )}
                        {/* Active Car Mission Target */}
                        {snapshot.carMission?.active && (
                          <circle
                            cx={toX(snapshot.carMission.nextProxyX)}
                            cy={toY(snapshot.carMission.nextProxyZ)}
                            r={3.3}
                            fill="none"
                            stroke="#fde047"
                            strokeWidth={1.2}
                          />
                        )}
                        {/* Player Dot */}
                        <circle
                          cx={px}
                          cy={py}
                          r={3.0}
                          fill={driving ? '#ef4444' : '#ffffff'}
                          stroke="#0f172a"
                          strokeWidth={1}
                        />
                      </>
                    );
                  })()}
                </svg>
                <p className="mt-0.5 text-center font-mono text-[8px] text-slate-400">
                  {en ? '● same layer · ○ roof/street' : '● zelfde laag · ○ dak/straat'}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Center Overlays for Intro, Victory, Defeat, or Context Lost */}
      {snapshot.contextLost && (
        <div className="pointer-events-auto mx-auto max-w-md rounded-lg border border-red-400/30 bg-[#12161e]/95 p-6 text-center text-white">
          <h2 className="text-lg font-semibold">
            {en ? 'WebGL Context Temporarily Paused' : 'WebGL-context tijdelijk onderbroken'}
          </h2>
          <p className="mt-2 text-xs text-slate-300">
            {en
              ? 'Graphics context is restoring, or you can open the Formal Legal Dossier.'
              : 'De grafische context wordt hersteld of u kunt het Juridisch Dossier openen.'}
          </p>
        </div>
      )}

      {snapshot.phase === 'intro' && (
        <div className="pointer-events-auto mx-auto max-h-[80dvh] w-full max-w-2xl overflow-y-auto rounded-lg border border-white/15 bg-[#12161e]/94 p-4 text-white sm:p-7">
          <p className="font-mono text-xs text-sky-300">
            {en
              ? 'VvE Lucellestraat 1–35 · Archive 2016–2027 · "Everything under control"'
              : 'VvE Lucellestraat 1–35 · Archief 2016–2027 · "Alles onder controle"'}
          </p>
          <h1 className="mt-2 font-[var(--font-display)] text-xl sm:text-3xl font-medium tracking-tight text-balance">
            {en
              ? 'Operation Quorum, Roof Inspection & VvE Chronicle'
              : 'Operatie Quorum, Dakinspectie & VvE-Kroniek'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-200 sm:mt-3 sm:text-sm">
            {en
              ? 'Welcome to VvE Lucellestraat 1–35, where roofs are “in good condition” in 2024 and suddenly cost €75,000 in 2026. Inspect the roof, demand missing Art. 5:126 BW records, and explore 10 years of priceless VvE minutes.'
              : 'Welkom bij VvE Lucellestraat 1–35, waar daken in 2024 nog “in goede staat” zijn en in 2026 plots € 75.000 kosten. Inspecteer namens de VvE het dak, vorder de spoorloze 5:126 BW-stukken en duik in 10 jaar aan VvE-notulen.'}
          </p>

          <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-b border-white/10 py-3 text-xs sm:mt-5 sm:grid-cols-2 sm:py-4 lg:grid-cols-4">
            <div>
              <dt className="font-medium text-amber-300">
                1. {en ? 'Roof Inspection' : 'Dakinspectie'} ({roofTotal})
              </dt>
              <dd className="mt-0.5 text-slate-300">
                {en
                  ? 'Blistering, failed roof edge, leaky chimneys & €4,906.36.'
                  : 'Plooivorming, daktrim “Niet Oke”, lekke schoorstenen & € 4.906,36.'}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-sky-300">
                2. {en ? 'Proof 5:126 BW' : 'Bewijs 5:126 BW'} ({proofTotal})
              </dt>
              <dd className="mt-0.5 text-slate-300">
                {en
                  ? 'Attendance list, ghost proxy, vote tally & KvK extract.'
                  : 'Presentielijst, spookvolmacht grooteigenaar, stemtelling & KvK.'}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-purple-300">
                3. {en ? 'Chronicle 2016–27' : 'Kroniek 2016–27'} ({storyTotal})
              </dt>
              <dd className="mt-0.5 text-slate-300">
                {en
                  ? 'VanMoofs, Van Leeuwen, seagulls, wasp nest, cedar & 23-1 photos.'
                  : 'VanMoofs, Van Leeuwen, meeuwen, wespennest, ceder & schadefoto’s 23-1.'}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-emerald-300">
                4. {en ? 'ALV Showdown' : 'ALV-Confrontatie'}
              </dt>
              <dd className="mt-0.5 text-slate-300">
                {en
                  ? 'Dodge empty excuses, fix door closer #1 & demand a Second ALV!'
                  : 'Ontwijk loze beloftes, schroef deurdranger Nr. 1 vast & eis Tweede ALV!'}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-col gap-3">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
              {savedGame && (savedGame.collectedIds.length > 0 || savedGame.score > 0) ? (
                <>
                  <button
                    type="button"
                    onClick={onStartGame}
                    className="flex flex-1 cursor-pointer items-center justify-center gap-3 rounded-xl border-3 border-stone-950 bg-amber-400 px-6 py-4 text-stone-950 shadow-[5px_5px_0px_#b91c1c] transition-transform hover:scale-[1.01] hover:bg-amber-300 active:translate-y-0.5"
                  >
                    <Play className="h-6 w-6 shrink-0 fill-stone-950" aria-hidden="true" />
                    <span className="flex flex-col items-start text-left">
                      <span className="font-[var(--font-display)] text-lg font-black uppercase leading-none sm:text-xl">
                        {en ? 'Start Game' : 'Start spel'}
                      </span>
                      <span className="mt-0.5 font-mono text-[11px] font-bold text-stone-900/80">
                        {savedGame.collectedIds.length}/{WORLD_ITEMS.length} · {savedGame.score}{' '}
                        {en ? 'pts' : 'ptn'}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onRestart}
                    className="cursor-pointer rounded-xl border-2 border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white whitespace-nowrap transition-colors hover:bg-white/20"
                  >
                    {en ? 'New Round' : 'Nieuwe ronde'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onStartGame}
                  className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border-3 border-stone-950 bg-amber-400 px-8 py-4 text-stone-950 shadow-[5px_5px_0px_#b91c1c] transition-transform hover:scale-[1.01] hover:bg-amber-300 active:translate-y-0.5 sm:py-5"
                >
                  <Play className="h-7 w-7 shrink-0 fill-stone-950" aria-hidden="true" />
                  <span className="flex flex-col items-start text-left">
                    <span className="font-[var(--font-display)] text-xl font-black uppercase leading-none tracking-wide sm:text-2xl">
                      {en ? 'Start Game' : 'Start spel'}
                    </span>
                    <span className="mt-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-stone-900/85">
                      {en ? 'Inspect 3D Street · with music' : 'Inspecteer 3D-stad · met muziek'}
                    </span>
                  </span>
                </button>
              )}
            </div>
            <span className="text-center text-[11px] text-slate-300 sm:text-left sm:text-xs">
              {en
                ? 'WASD / arrows · Space jump · E inspect or car · F Coffee-Dash/horn · G focus goal · Drag or [C] GTA look'
                : 'WASD / pijltjes · Spatie springen · E inspecteren of auto · F Koffie-Dash/claxon · G doel richten · Sleep of [C] GTA-camera'}
            </span>
          </div>
        </div>
      )}

      {snapshot.phase === 'victory' && (() => {
        const eid: EndingId = snapshot.endingId ?? 'normaal';
        const detail = getEndingDetails(
          eid,
          computeAlvPerks(snapshot.collectedIds, snapshot.carMissionWon)
        );
        const borderClass =
          eid === 'geheim'
            ? 'border-amber-400/60'
            : eid === 'goed'
            ? 'border-emerald-400/50'
            : 'border-sky-400/45';
        const kickerClass =
          eid === 'geheim'
            ? 'text-amber-300'
            : eid === 'goed'
            ? 'text-emerald-300'
            : 'text-sky-300';
        return (
          <div
            className={`pointer-events-auto mx-auto max-h-[82dvh] w-full max-w-lg overflow-y-auto rounded-lg border ${borderClass} bg-[#12161e]/95 p-5 text-white sm:p-7`}
          >
            <p className={`font-mono text-xs font-semibold ${kickerClass}`}>
              {detail.kicker}
            </p>
            <h2 className="mt-2 font-[var(--font-display)] text-xl sm:text-2xl font-medium">
              {detail.title}
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-slate-200 sm:text-sm">
              {detail.epilogue}
            </p>

            {eid !== 'geheim' && (
              <p className="mt-2.5 text-[11px] text-amber-200/90">
                Tip voor het Geheim Einde: verzamel alle 5 ALV-voordelen (Hageman, Deurdranger,
                Bergingslamp, Schadefoto&rsquo;s 23-1, Spookvolmacht) én voltooi Operatie
                Spookvolmacht in de rode leasebak!
              </p>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-b border-white/10 py-4 font-mono text-xs tabular-nums sm:grid-cols-4">
              <div>
                <p className="text-slate-400">
                  {en ? 'Final Score' : 'Eindscore'} {snapshot.isNewRecord ? '· RECORD!' : ''}
                </p>
                <p className="mt-0.5 text-lg font-medium text-white">{snapshot.score}</p>
                {snapshot.bestScore > 0 && (
                  <p className="text-[11px] text-amber-300">Best: {snapshot.bestScore}</p>
                )}
              </div>
              <div>
                <p className="text-slate-400">{en ? 'Time' : 'Tijd'}</p>
                <p className="mt-0.5 text-lg font-medium text-white">
                  {formatTimer(snapshot.elapsedSeconds)}
                </p>
                {snapshot.bestTimeSeconds !== null && (
                  <p className="text-[11px] text-sky-300">
                    {en ? 'Fastest:' : 'Snelst:'} {formatTimer(snapshot.bestTimeSeconds)}
                  </p>
                )}
              </div>
              <div>
                <p className="text-slate-400">{en ? 'Chronicle' : 'Kroniek'}</p>
                <p className="mt-0.5 text-lg font-medium text-purple-300">
                  {storyCollected}/{storyTotal}
                </p>
                {snapshot.maxCombo >= 2 && (
                  <p className="text-[11px] text-orange-300">Max combo x{snapshot.maxCombo}</p>
                )}
              </div>
              <div>
                <p className="text-slate-400">{en ? 'Actions' : 'Actiepunten'}</p>
                <p className="mt-0.5 text-lg font-medium text-emerald-300">
                  {actionCollected}/{actionTotal}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={onOpenKroniek}
                className="rounded-lg border border-purple-400/35 bg-purple-500/10 px-4 py-2 text-xs font-medium text-purple-200 hover:bg-purple-500/20"
              >
                {en ? 'View Chronicle 2016–2027' : 'Bekijk Kroniek 2016–2027'}
              </button>
              <button
                type="button"
                onClick={onOpenDossier}
                className="rounded-lg border border-white/20 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
              >
                {en ? 'Open Notice & Dossier' : 'Open ingebrekestelling'}
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="rounded-lg bg-[#1E3A8A] px-5 py-2 text-xs font-medium text-white hover:bg-[#2549a8]"
              >
                {en ? 'Play Again' : 'Speel opnieuw'}
              </button>
            </div>
          </div>
        );
      })()}

      {snapshot.phase === 'defeat' && (
        <div className="pointer-events-auto mx-auto max-h-[82dvh] w-full max-w-md overflow-y-auto rounded-lg border border-red-400/35 bg-[#12161e]/95 p-5 text-center text-white sm:p-7">
          <p className="font-mono text-xs text-red-300">{ENDING_DETAILS.slecht.kicker}</p>
          <h2 className="mt-2 font-[var(--font-display)] text-2xl font-medium">
            {ENDING_DETAILS.slecht.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-200">
            {ENDING_DETAILS.slecht.epilogue}
          </p>
          <button
            type="button"
            onClick={onRestart}
            className="mt-5 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#2549a8]"
          >
            {en ? 'Try Again' : 'Opnieuw proberen'}
          </button>
        </div>
      )}

      {/* Bottom Area: Leasebak Mission Callout + Proximity Prompt + Touch Pad + Collapsible Dock */}
      <div className="flex flex-col items-center gap-2">
        {snapshot.phase === 'playing' && (snapshot.drivingCar || snapshot.carMission?.active) && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
            {snapshot.carMission?.active ? (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/60 bg-[#12161e]/95 px-3.5 py-1.5 font-mono text-xs font-semibold text-amber-200">
                <span>
                  SPOOKVOLMACHT {snapshot.carMission.collectedCount}/{snapshot.carMission.totalCount}
                </span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span className={snapshot.carMission.timeLeft <= 15 ? 'text-red-400' : 'text-sky-300'}>
                  {snapshot.carMission.timeLeft}s
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-white/30">
                  ·
                </span>
                <span className="hidden sm:inline text-[11px] font-normal text-slate-300">
                  {en ? '[F] Horn scares seagulls away' : '[F] Claxon jaagt meeuwen weg'}
                </span>
              </div>
            ) : !snapshot.carMissionWon ? (
              <button
                type="button"
                onClick={() => {
                  actionQueueRef.current.startCarMission = true;
                }}
                className="rounded-lg border border-amber-400/60 bg-amber-500/20 px-3.5 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/30"
              >
                {en
                  ? '[M] Start Operation Ghost Proxy (90s)'
                  : '[M] Start Operatie Spookvolmacht (90s)'}
              </button>
            ) : null}
          </div>
        )}

        {/* Proximity Action Callout */}
        {snapshot.phase === 'playing' &&
          (snapshot.drivingCar ||
            snapshot.nearCar ||
            snapshot.nearbyItem ||
            snapshot.nearAlvPodium) && (
          <button
            type="button"
            onClick={() => {
              actionQueueRef.current.interact = true;
            }}
            className="pointer-events-auto rounded-lg border border-sky-400/40 bg-[#12161e]/95 px-4 py-2 text-xs font-medium text-white hover:bg-[#1b2435]"
          >
            {snapshot.drivingCar ? (
              <span className="inline-flex items-center gap-2">
                <CarFront className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>
                  [E] {en ? 'Exit car' : 'Uitstappen'} —{' '}
                  <span className="text-amber-300">{snapshot.drivingCar.name}</span> ·{' '}
                  {snapshot.drivingCar.speedKph} km/h
                </span>
              </span>
            ) : snapshot.nearCar ? (
              <span className="inline-flex items-center gap-2">
                <CarFront className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>
                  [E] {snapshot.nearCar.actionLabel} —{' '}
                  <span className="text-amber-300">{snapshot.nearCar.name}</span>
                </span>
              </span>
            ) : snapshot.nearbyItem ? (
              <span>
                [E] {snapshot.nearbyItem.actionLabel} —{' '}
                <span className="text-sky-300">{snapshot.nearbyItem.title}</span>
              </span>
            ) : (
              <span>
                [E]{' '}
                {readyForAlv
                  ? en
                    ? 'Hand over 5:126 BW dossier to Bolsenbroek & Soomers!'
                    : 'Overhandig 5:126 BW-dossier aan Bolsenbroek & Soomers!'
                  : en
                    ? `ALV Table (${roofCollected}/${roofTotal} roof · ${proofCollected}/${proofTotal} proof collected)`
                    : `ALV-Tafel (${roofCollected}/${roofTotal} dak · ${proofCollected}/${proofTotal} bewijs verzameld)`}
              </span>
            )}
          </button>
        )}

        {/* Touch Controls */}
        {snapshot.phase === 'playing' && showTouchControls && (
          <div className="pointer-events-auto flex w-full items-end justify-between gap-2 select-none">
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/12 bg-[#12161e]/90 p-1.5 sm:gap-1.5 sm:p-2">
              <div />
              <button
                type="button"
                aria-label="Vooruit lopen"
                onPointerDown={(e) => {
                  e.preventDefault();
                  virtualInputRef.current.moveY = 1;
                }}
                onPointerUp={() => {
                  virtualInputRef.current.moveY = 0;
                }}
                onPointerCancel={() => {
                  virtualInputRef.current.moveY = 0;
                }}
                onPointerLeave={() => {
                  virtualInputRef.current.moveY = 0;
                }}
                className="flex h-10 w-10 touch-none items-center justify-center rounded bg-white/12 text-xs font-bold text-white active:bg-white/25 sm:h-11 sm:w-11"
              >
                ▲
              </button>
              <div />
              <button
                type="button"
                aria-label="Naar links"
                onPointerDown={(e) => {
                  e.preventDefault();
                  virtualInputRef.current.moveX = -1;
                }}
                onPointerUp={() => {
                  virtualInputRef.current.moveX = 0;
                }}
                onPointerCancel={() => {
                  virtualInputRef.current.moveX = 0;
                }}
                onPointerLeave={() => {
                  virtualInputRef.current.moveX = 0;
                }}
                className="flex h-10 w-10 touch-none items-center justify-center rounded bg-white/12 text-xs font-bold text-white active:bg-white/25 sm:h-11 sm:w-11"
              >
                ◀
              </button>
              <button
                type="button"
                aria-label="Achteruit lopen"
                onPointerDown={(e) => {
                  e.preventDefault();
                  virtualInputRef.current.moveY = -1;
                }}
                onPointerUp={() => {
                  virtualInputRef.current.moveY = 0;
                }}
                onPointerCancel={() => {
                  virtualInputRef.current.moveY = 0;
                }}
                onPointerLeave={() => {
                  virtualInputRef.current.moveY = 0;
                }}
                className="flex h-10 w-10 touch-none items-center justify-center rounded bg-white/12 text-xs font-bold text-white active:bg-white/25 sm:h-11 sm:w-11"
              >
                ▼
              </button>
              <button
                type="button"
                aria-label="Naar rechts"
                onPointerDown={(e) => {
                  e.preventDefault();
                  virtualInputRef.current.moveX = 1;
                }}
                onPointerUp={() => {
                  virtualInputRef.current.moveX = 0;
                }}
                onPointerCancel={() => {
                  virtualInputRef.current.moveX = 0;
                }}
                onPointerLeave={() => {
                  virtualInputRef.current.moveX = 0;
                }}
                className="flex h-10 w-10 touch-none items-center justify-center rounded bg-white/12 text-xs font-bold text-white active:bg-white/25 sm:h-11 sm:w-11"
              >
                ▶
              </button>
            </div>

            <div className="flex flex-wrap justify-end gap-1.5 sm:gap-2">
              {driving && !snapshot.carMission?.active && !snapshot.carMissionWon && (
                <button
                  type="button"
                  onClick={() => {
                    actionQueueRef.current.startCarMission = true;
                  }}
                  className="inline-flex h-11 items-center gap-1 rounded-lg border border-amber-300/60 bg-amber-500/25 px-2.5 text-xs font-semibold text-amber-100 sm:h-12 sm:px-3"
                >
                  <span>{en ? 'Mission' : 'Missie'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={queueDashOrHorn}
                disabled={!driving && !snapshot.dashReady}
                className="inline-flex h-11 items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 text-xs font-semibold text-amber-100 disabled:opacity-45 sm:h-12 sm:px-3"
              >
                <ActionIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{driving ? (en ? 'Horn' : 'Claxon') : 'Dash'}</span>
              </button>
              {!driving && (
                <button
                  type="button"
                  onClick={() => {
                    actionQueueRef.current.jump = true;
                  }}
                  className="h-11 rounded-lg border border-white/15 bg-[#12161e]/92 px-3 text-xs font-semibold text-white sm:h-12 sm:px-4"
                >
                  {en ? 'Jump' : 'Spring'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  actionQueueRef.current.interact = true;
                }}
                className="h-11 rounded-lg bg-[#1E3A8A] px-3 text-xs font-semibold text-white sm:h-12 sm:px-4"
              >
                {driving ? (en ? 'Exit' : 'Stap uit') : en ? 'Action [E]' : 'Actie [E]'}
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Bottom Control Dock */}
        <div className="pointer-events-auto flex max-w-full flex-col items-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-t-md border border-b-0 border-white/15 bg-[#12161e]/92 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3 w-3" aria-hidden="true" />
                <span>
                  {en ? 'Camera, weather & music (H)' : 'Camera, sfeer & muziek (H)'}
                </span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3" aria-hidden="true" />
                <span>{en ? 'Hide bar (H)' : 'Verberg paneel (H)'}</span>
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="flex max-w-full items-center justify-start gap-2.5 overflow-x-auto rounded-lg border border-white/15 bg-[#12161e]/92 px-3 py-1.5 text-xs text-white sm:flex-wrap sm:justify-center sm:gap-3 sm:px-4 sm:py-2">
              {/* Camera Preset Switcher */}
              <div className="flex items-center gap-1 rounded-md bg-white/8 p-0.5">
                <Camera className="mx-1.5 h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
                {(
                  [
                    ['chase', en ? 'Chase Cam' : 'Volgcamera'],
                    ['roof', en ? 'Roof View' : 'Dakoverzicht'],
                    ['home', en ? 'Unit 23-1' : 'Nr. 23-1'],
                    ['alv', en ? 'ALV Table' : 'ALV-Tafel'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeCamera(id)}
                    className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      cameraPreset === id
                        ? 'bg-[#1E3A8A] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <span className="hidden lg:inline text-[11px] text-slate-300 whitespace-nowrap">
                {snapshot.drivingCar
                  ? en
                    ? 'WASD drive · E exit · F horn'
                    : 'WASD rijden · E uitstappen · F claxonneren'
                  : en
                    ? 'WASD move · Shift sprint · F Coffee-Dash · Space jump · E action'
                    : 'WASD lopen · Shift sprinten · F Koffie-Dash · Spatie springen · E actie'}
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onCycleMood}
                  aria-label={en ? 'Switch weather and lighting' : 'Wissel weer en belichting'}
                  title={en ? 'Switch atmosphere: Sun, Dusk, or Rain' : 'Wissel sfeer: Zon, Schemer of Amsterdamse Regen'}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${MOOD_META[mood].style}`}
                >
                  {mood === 'zon' ? (
                    <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : mood === 'schemer' ? (
                    <Sunset className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <CloudRain className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{en ? MOOD_META[mood].en : MOOD_META[mood].nl}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleCinematic}
                  aria-pressed={cinematicMode}
                  title={en ? 'Toggle letterbox & director titles' : 'Filmische balken, korrel en regie-titels aan of uit'}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs whitespace-nowrap transition-colors ${
                    cinematicMode
                      ? 'border-amber-400/45 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25'
                      : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Film className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  <span>
                    {cinematicMode
                      ? en
                        ? 'Director On'
                        : 'Regisseur aan'
                      : en
                        ? 'Director Off'
                        : 'Regisseur uit'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onCycleTrack}
                  aria-label={en ? 'Switch music track' : 'Wissel muziekstijl'}
                  title={en ? 'Switch between Bossa, Sloopjazz, Circus, and Leasebak' : 'Wissel tussen Bossa, Sloopjazz, Circus en Leasebak'}
                  className="inline-flex items-center gap-1.5 rounded-md border border-purple-400/40 bg-purple-500/15 px-2.5 py-1 text-xs font-medium text-purple-100 whitespace-nowrap transition-colors hover:bg-purple-500/25"
                >
                  <Disc3 className="h-3.5 w-3.5 text-purple-300" aria-hidden="true" />
                  <span>{MUSIC_TRACK_LABELS[musicTrack]}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleMusic}
                  aria-label={musicOn ? (en ? 'Pause music' : 'Achtergrondmuziek pauzeren') : en ? 'Start music' : 'Achtergrondmuziek starten'}
                  title={en ? 'Toggle music only (SFX remain active)' : 'Alleen achtergrondmuziek aan/uit (geluidseffecten blijven werken)'}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs whitespace-nowrap transition-colors ${
                    musicOn && !muted
                      ? 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                      : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Music className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {musicOn ? (en ? 'Music On' : 'Muziek aan') : en ? 'Music Off' : 'Muziek uit'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      {/* JVB Beheerder-Bingo & Excuses-Generator Modal */}
      {bingoOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => onBingoOpenChange(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-amber-400/35 bg-[#12161e] p-6 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="font-mono text-xs text-amber-300">
                  {en ? 'JANSEN VvE BEHEER · TRUTH BINGO' : 'JANSEN VvE BEHEER · WAARHEIDSBINGO'} ({bingoCheckedCount}/{JVB_BINGO_TILES.length})
                  {bingoCheckedCount === JVB_BINGO_TILES.length
                    ? en
                      ? ' · FULL CARD!'
                      : ' · VOLLE KAART!'
                    : hasBingoRow
                    ? ' · BINGO!'
                    : ''}
                </p>
                <h2 className="mt-1 font-[var(--font-display)] text-xl font-medium">
                  {en ? 'The Great Manager Bingo (100% True)' : 'De Grote Beheerder-Bingo (100% Waargebeurd)'}
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  {en
                    ? 'Collect records and stories in the 3D world to check off every verbatim excuse from the minutes and emails.'
                    : 'Verzamel de stukken en verhalen in het 3D-spel om alle échte uitspraken uit de notulen en mails af te vinken.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onBingoOpenChange(false)}
                className="inline-flex items-center gap-1 rounded border border-white/15 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{en ? 'Close' : 'Sluiten'}</span>
              </button>
            </div>

            {hasBingoRow && (
              <div className="mt-3 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2 text-xs font-medium text-emerald-100">
                {bingoCheckedCount === JVB_BINGO_TILES.length
                  ? en
                    ? 'Full card! Every VvE excuse across 10 years of minutes is now on record.'
                    : 'Volle kaart! Alle VvE-smoesjes in 10 jaar notulen staan nu zwart op wit.'
                  : en
                  ? 'Bingo! At least one full row checked off — ready to confront the ALV chair.'
                  : 'Bingo! Minstens één volledige rij afgevinkt — klaar om de ALV-voorzitter te ontmaskeren.'}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {JVB_BINGO_TILES.map((tile) => {
                const checked = tile.unlockedBy.some((id) => snapshot.collectedIds.includes(id));
                return (
                  <div
                    key={tile.id}
                    className={`rounded-lg border p-3.5 ${
                      checked
                        ? 'border-emerald-400/45 bg-emerald-500/10'
                        : 'border-white/12 bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-slate-400">{tile.source}</span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          checked ? 'text-emerald-300' : 'text-slate-500'
                        }`}
                      >
                        {checked ? (en ? 'CHECKED ✓' : 'AFGEVINKT ✓') : en ? 'STILL MISSING' : 'NOG ZOEKEN'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-white">{tile.quote}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">{tile.reality}</p>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 rounded-lg border border-amber-400/25 bg-amber-500/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-amber-300">
                  {en ? 'AUTOMATED JVB REPLY GENERATOR' : 'AUTOMATISCHE JVB-ANTWOORDMACHINE'}
                </span>
                <button
                  type="button"
                  onClick={() => setExcuseIdx((i) => (i + 1) % JVB_EXCUSE_GENERATOR.length)}
                  className="rounded border border-amber-400/40 bg-amber-500/20 px-3 py-1 text-xs font-medium text-amber-100 hover:bg-amber-500/30"
                >
                  {en ? 'Next excuse →' : 'Volgend smoesje →'}
                </button>
              </div>
              <p className="mt-2 text-sm italic text-amber-50">
                {JVB_EXCUSE_GENERATOR[excuseIdx]}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal for Enlarged Damage Photos */}
      {enlargedPhoto && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setEnlargedPhoto(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-lg border border-white/20 bg-[#12161e] text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="font-mono text-xs text-amber-300">
                {en ? 'Damage Evidence Lucellestraat 23-1' : 'Schadebewijs Lucellestraat 23-1'}
              </span>
              <button
                type="button"
                onClick={() => setEnlargedPhoto(null)}
                className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-xs text-slate-200 hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{en ? 'Close' : 'Sluiten'}</span>
              </button>
            </div>
            <img
              src={assetUrl(enlargedPhoto.src)}
              alt={enlargedPhoto.caption}
              className="max-h-[70vh] w-full object-contain bg-black"
            />
            <p className="px-4 py-3 text-sm text-slate-200">{enlargedPhoto.caption}</p>
          </div>
        </div>
      )}
    </div>
  );
};
