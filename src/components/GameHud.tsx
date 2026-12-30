import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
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
  Flag,
  Flame,
  Gamepad2,
  Gauge,
  Home,
  Lock,
  MapPin,
  Megaphone,
  Menu,
  MessageSquareQuote,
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
import {
  DIPLOMA_MAX_SCORE,
  DIPLOMA_TIERS,
  getGameDiplomaProgress,
  type DiplomaTier,
} from '../data/diplomaData';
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
import {
  AMSTERDAM_CANALS,
  AMSTERDAM_LANDMARKS,
  AMSTERDAM_PARKS,
  EW_AVENUES,
  EXPLORE_RADIUS_METERS,
  NIEUWE_MEER_BOUNDS,
  NS_AVENUES,
  RING_A10_X,
  SLOTERPLAS_BOUNDS,
} from '../game/amsterdamGeo';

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
  onOpenPoll: () => void;
  onOpenArena: (tab?: 'scores' | 'shouts') => void;
  liveScoresCount?: number;
  liveShoutsCount?: number;
  activeTickerShout?: { callsign: string; message: string; isLive: boolean } | null;
  onOpenMiniGamePicker: () => void;
  onEnterHouse231?: () => void;
  onEnterBuilding?: (entranceId: import('../game/buildingInteriors').BuildingEntranceId) => void;
  buildingProgress?: { done: number; total: number };
  onOpenNpcTalk?: (npcId?: string, portiekLabel?: string) => void;
  onStartGeertRace?: () => void;
  onSummonManager: () => void;
  onTriggerJustenComeback: () => void;
  onStartBossPractice: () => void;
  bingoOpen: boolean;
  onBingoOpenChange: (open: boolean) => void;
  onPhotoLightboxChange?: (open: boolean) => void;
  onFindingCardOpenChange?: (open: boolean) => void;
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
  onOpenPoll,
  onOpenArena,
  liveScoresCount = 0,
  liveShoutsCount = 0,
  activeTickerShout = null,
  onOpenMiniGamePicker,
  onEnterHouse231,
  onEnterBuilding,
  buildingProgress,
  onOpenNpcTalk,
  onStartGeertRace,
  onSummonManager,
  onTriggerJustenComeback,
  onStartBossPractice,
  bingoOpen,
  onBingoOpenChange,
  onPhotoLightboxChange,
  onFindingCardOpenChange,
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
  const [diplomaOpen, setDiplomaOpen] = useState(false);
  const [rankToast, setRankToast] = useState<DiplomaTier | null>(null);
  const [excuseIdx, setExcuseIdx] = useState(0);
  const [pollPopupVisible, setPollPopupVisible] = useState(false);
  const [pollPopupDismissed, setPollPopupDismissed] = useState(false);
  const prevTierIdxRef = useRef<number | null>(null);

  useEffect(() => {
    if (snapshot.phase !== 'playing' || pollPopupDismissed) {
      setPollPopupVisible(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setPollPopupVisible(true);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [pollPopupDismissed, snapshot.phase]);

  const showPollPopup =
    snapshot.phase === 'playing' &&
    pollPopupVisible &&
    !pollPopupDismissed &&
    !menuOpen &&
    !diplomaOpen &&
    !bingoOpen &&
    !enlargedPhoto;

  const diplomaProgress = getGameDiplomaProgress(snapshot.collectedIds.length, WORLD_ITEMS.length);
  const diplomaTierIdx = DIPLOMA_TIERS.findIndex((t) => t.id === diplomaProgress.tier.id);

  useEffect(() => {
    onPhotoLightboxChange?.(!!enlargedPhoto || diplomaOpen);
  }, [enlargedPhoto, diplomaOpen, onPhotoLightboxChange]);

  useEffect(() => {
    if (!diplomaOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDiplomaOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [diplomaOpen]);

  useEffect(() => {
    if (snapshot.phase !== 'playing') {
      prevTierIdxRef.current = null;
      return;
    }
    if (prevTierIdxRef.current === null) {
      prevTierIdxRef.current = diplomaTierIdx;
      return;
    }
    if (diplomaTierIdx > prevTierIdxRef.current) {
      setRankToast(diplomaProgress.tier);
      const timer = window.setTimeout(() => setRankToast(null), 4000);
      prevTierIdxRef.current = diplomaTierIdx;
      return () => window.clearTimeout(timer);
    }
    if (diplomaTierIdx < prevTierIdxRef.current) {
      prevTierIdxRef.current = diplomaTierIdx;
    }
  }, [diplomaTierIdx, diplomaProgress.tier, snapshot.phase]);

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

  const findingCardOpen = Boolean(activeCard);
  useEffect(() => {
    onFindingCardOpenChange?.(findingCardOpen);
    return () => {
      onFindingCardOpenChange?.(false);
    };
  }, [findingCardOpen, onFindingCardOpenChange]);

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
        isShortViewport
          ? 'pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]'
          : 'pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-5'
      }`}
    >
      <AnimatePresence>
      {snapshot.phase === 'playing' && snapshot.health <= 35 && (
        <motion.div
          key="low-health-vignette"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          className="pointer-events-none fixed inset-0 z-0 shadow-[inset_0_0_90px_rgba(220,38,38,0.42)]"
        />
      )}
      </AnimatePresence>

      {/* Top Bar: Minimal Title + Color-Coded Telemetry Left, Action Buttons Right */}
      <div className="relative z-10 flex flex-col gap-2 sm:gap-2.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <div
            className={`pointer-events-auto relative min-w-0 flex-1 overflow-hidden rounded-xl border bg-[#0b1019]/92 px-3 pt-1.5 pb-2 text-white shadow-xl backdrop-blur-md transition-colors sm:px-4 sm:pt-2.5 sm:pb-3 ${
              readyForAlv ? 'border-emerald-400/50' : 'border-white/18'
            }`}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 sm:gap-x-3 sm:gap-y-1">
              <span className="font-[var(--font-display)] text-sm font-semibold tracking-tight whitespace-nowrap sm:text-base">
                VVE -OS
              </span>
              <span aria-hidden="true" className="text-white/25">
                |
              </span>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] tabular-nums text-slate-200 sm:gap-x-2.5 sm:text-xs">
                <span className="text-amber-300">
                  {en ? 'Roof' : 'Dak'} {roofCollected}/{roofTotal}
                </span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span className="text-sky-300">
                  5:126 BW {proofCollected}/{proofTotal}
                </span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span className="text-purple-300">
                  {en ? 'Chronicle' : 'Kroniek'} {storyCollected}/{storyTotal}
                </span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span className="text-emerald-300">
                  {en ? 'Actions' : 'Acties'} {actionCollected}/{actionTotal}
                </span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span
                  className={
                    snapshot.health > 45
                      ? 'text-emerald-400'
                      : snapshot.health > 25
                      ? 'text-amber-400'
                      : 'font-bold text-red-400'
                  }
                >
                  {en ? 'Patience' : 'Geduld'} {snapshot.health}%
                </span>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span className="text-white">
                  {snapshot.score} {en ? 'pts' : 'ptn'}
                </span>
                {snapshot.bestScore > 0 && (
                  <>
                    <span aria-hidden="true" className="text-white/25">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <Trophy className="h-3 w-3" aria-hidden="true" />
                      {snapshot.bestScore}
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span className="text-slate-300">{formatTimer(snapshot.elapsedSeconds)}</span>
              </div>
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-white/8"
            >
              <div
                className={`h-full transition-all duration-300 ${
                  readyForAlv ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
                style={{
                  width: `${Math.min(100, Math.round((snapshot.collectedIds.length / WORLD_ITEMS.length) * 100))}%`,
                }}
              />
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
              {snapshot.phase === 'playing' && (
                <button
                  type="button"
                  onClick={() => setDiplomaOpen(true)}
                  title={en ? 'View qualification ladder (0–26)' : 'Bekijk diplomering & kwalificatieschaal (0–26)'}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold whitespace-nowrap transition-colors hover:brightness-110 ${diplomaProgress.tier.darkBadgeClass}`}
                >
                  <Award className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">
                    {diplomaProgress.score}/{DIPLOMA_MAX_SCORE}
                  </span>
                  <span className="hidden md:inline">· {diplomaProgress.tier.title[lang]}</span>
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
              {snapshot.phase === 'playing' && (snapshot.distanceFromHome ?? 0) > 42 && snapshot.districtLabel && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded border border-sky-400/45 bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-200 whitespace-nowrap">
                  <MapPin className="h-3 w-3 shrink-0 text-sky-300" aria-hidden="true" />
                  <span>{snapshot.districtLabel}</span>
                  <span className="text-sky-300/75">
                    ·{' '}
                    {(snapshot.distanceFromHome ?? 0) >= 1000
                      ? `${((snapshot.distanceFromHome ?? 0) / 1000).toFixed(1)} km`
                      : `${snapshot.distanceFromHome ?? 0} m`}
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

          <div className="pointer-events-auto relative flex flex-wrap justify-end items-center gap-1.5 self-end sm:shrink-0 sm:flex-nowrap sm:self-start sm:gap-2">
            {snapshot.phase === 'playing' && !showTouchControls && onToggleGtaLock && (
              <button
                type="button"
                onClick={onToggleGtaLock}
                title={
                  en
                    ? 'Lock mouse cursor for 360° GTA camera (or press C / middle-click; Esc releases)'
                    : 'Vergrendel muiscursor voor 360° GTA-camera (of druk C / middelklik; Esc geeft vrij)'
                }
                className={`hidden md:inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 backdrop-blur-md transition-colors sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs ${
                  gtaLocked
                    ? 'border-amber-400/65 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                    : 'border-white/18 bg-[#0b1019]/92 text-slate-200 hover:bg-[#1e2636]'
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
              <>
                <button
                  type="button"
                  onClick={() => {
                    actionQueueRef.current.enterCar = true;
                  }}
                  title={en ? 'Enter/exit nearest car [V]' : 'Stap direct in/uit dichtstbijzijnde auto [V]'}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 backdrop-blur-md transition-colors sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs ${
                    driving
                      ? 'border-amber-400 bg-amber-500/25 text-amber-100 hover:bg-amber-500/35'
                      : 'border-red-400/45 bg-red-950/55 text-red-100 hover:bg-red-900/65'
                  }`}
                >
                  <CarFront className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  <span>{driving ? (en ? 'Exit [V]' : 'Uit [V]') : en ? 'Car [V]' : 'Auto [V]'}</span>
                </button>
                {onEnterBuilding && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onEnterBuilding(snapshot.nearEntrance?.id ?? 'portiek-1-3');
                    }}
                    title={en ? 'Enter basement or neighbor homes [B]' : 'Ga kelder/souterrain of burenwoning binnen [B]'}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-950/65 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-100 whitespace-nowrap shrink-0 backdrop-blur-md transition-colors hover:bg-emerald-900/75 sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs"
                  >
                    <Home className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    <span>
                      {en ? 'Inside [B]' : 'Binnen [B]'}
                      {buildingProgress ? ` (${buildingProgress.done}/${buildingProgress.total})` : ''}
                    </span>
                  </button>
                )}
                {onOpenNpcTalk && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenNpcTalk(undefined, snapshot.nearEntrance?.title);
                    }}
                    title={en ? 'Talk to residents & JVB' : 'Praat live met bewoners & JVB'}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-950/55 px-2.5 py-1.5 text-[11px] font-semibold text-amber-100 whitespace-nowrap shrink-0 backdrop-blur-md transition-colors hover:bg-amber-900/65 sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs"
                  >
                    <MessageSquareQuote className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    <span>{en ? 'Chat' : 'Praat'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenMiniGamePicker();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-[#0b1019]/92 px-2.5 py-1.5 text-[11px] font-medium text-sky-100 whitespace-nowrap shrink-0 backdrop-blur-md transition-colors hover:bg-[#172235] sm:gap-2 sm:px-3.5 sm:py-2 sm:text-xs"
                >
                  <Gamepad2 className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                  <span>Mini-games (12)</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenArena('scores');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/18 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-100 whitespace-nowrap shrink-0 backdrop-blur-md transition-colors hover:bg-emerald-500/28 sm:gap-2 sm:px-3.5 sm:py-2 sm:text-xs"
            >
              <Trophy className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              <span className="sm:hidden">Live</span>
              <span className="hidden sm:inline">Hall of Fame</span>
              {liveScoresCount > 0 && (
                <span className="rounded bg-emerald-400/25 px-1 font-mono text-[10px] font-bold text-emerald-200 tabular-nums">
                  {liveScoresCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setPollPopupDismissed(true);
                onOpenPoll();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-amber-100 whitespace-nowrap shrink-0 backdrop-blur-md transition-colors hover:bg-amber-500/30 sm:gap-2 sm:px-3.5 sm:py-2 sm:text-xs"
            >
              <MessageSquareQuote className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span className="sm:hidden">{en ? 'Poll' : 'Peiling'}</span>
              <span className="hidden sm:inline">
                {en ? 'Owner Poll' : 'Eigenarenpeiling'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenDossier();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/18 bg-[#0b1019]/92 px-3 py-1.5 text-[11px] font-medium text-white whitespace-nowrap shrink-0 backdrop-blur-md transition-colors hover:bg-[#1e2636] sm:gap-2 sm:px-3.5 sm:py-2 sm:text-xs"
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
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/18 bg-[#0b1019]/92 px-2 py-1.5 font-mono text-[11px] font-semibold text-white whitespace-nowrap shrink-0 backdrop-blur-md hover:bg-[#1e2636] sm:px-2.5 sm:py-2 sm:text-xs"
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/18 bg-[#0b1019]/92 px-2.5 py-1.5 text-[11px] font-medium text-slate-100 whitespace-nowrap shrink-0 backdrop-blur-md transition-colors hover:bg-[#1e2636] sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs"
            >
              <Menu className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>Menu</span>
            </button>

            <AnimatePresence>
            {menuOpen && (
              <React.Fragment key="hud-menu-wrap">
                <motion.div
                  aria-hidden="true"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  onClick={() => setMenuOpen(false)}
                  className="fixed inset-0 z-30"
                />
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, scale: 0.95, y: -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute right-0 top-full z-40 mt-2 w-60 origin-top-right rounded-lg border border-white/18 bg-[#12161e]/98 p-1.5 text-xs text-white shadow-2xl"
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
                    setDiplomaOpen(true);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left hover:bg-white/10"
                >
                  <span className="inline-flex items-center gap-2">
                    <Award className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    <span>{en ? 'Qualification' : 'Diplomering'}</span>
                  </span>
                  <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
                    {diplomaProgress.score}/{DIPLOMA_MAX_SCORE}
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
                    onOpenArena('scores');
                  }}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left font-medium text-emerald-200 hover:bg-emerald-500/15"
                >
                  <span className="inline-flex items-center gap-2">
                    <Trophy className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    <span>{en ? 'Live Hall of Fame & Banners' : 'Hall of Fame & Spandoeken'}</span>
                  </span>
                  <span className="font-mono text-[10px] text-emerald-300 tabular-nums">
                    {liveScoresCount}/{liveShoutsCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setPollPopupDismissed(true);
                    onOpenPoll();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left font-medium text-amber-200 hover:bg-amber-500/15"
                >
                  <MessageSquareQuote className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  <span>{en ? 'Owner Poll & Form' : 'Eigenarenpeiling & Enquête'}</span>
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

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        actionQueueRef.current.unstuck = true;
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sky-200 hover:bg-sky-500/15"
                    >
                      <Compass className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                      <span>
                        {(snapshot.distanceFromHome ?? 0) > 42
                          ? en
                            ? 'Return to Lucellestraat'
                            : 'Terug naar Lucellestraat'
                          : en
                            ? 'Stuck? Reset to Sidewalk'
                            : 'Vastgelopen? Terug naar stoep'}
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
                </motion.div>
              </React.Fragment>
            )}
            </AnimatePresence>

          </div>
        </div>

        {/* Second Row: Active Finding Card (Left) + Live Mini-Radar & Survey Pop-up (Right) — Never Overlaps */}
        {(activeCard ||
          showPollPopup ||
          (snapshot.phase === 'playing' && !isShortViewport && !menuOpen && snapshot.playerPos)) && (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <AnimatePresence mode="wait">
              {activeCard && (
                <motion.div
                  key={activeCard.id}
                  initial={{ opacity: 0, y: 12, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className={`pointer-events-auto max-h-[38dvh] w-full max-w-md overflow-y-auto rounded-xl border ${cardAccent.border} bg-[#0b1019]/92 p-3 text-white shadow-xl backdrop-blur-md sm:max-h-[55dvh] sm:p-4`}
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
              {(onEnterBuilding || onEnterHouse231) &&
                (activeCard.id === 'dak-gevolgschade' ||
                  activeCard.id === 'story-gebreken-23-1' ||
                  activeCard.id === 'stunt-standleiding-baksteen' ||
                  activeCard.id === 'stunt-gordijnrail-23-1') && (
                  <button
                    type="button"
                    onClick={() =>
                      onEnterBuilding ? onEnterBuilding('house-23-1') : onEnterHouse231?.()
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/30"
                  >
                    <Home className="h-3 w-3" aria-hidden="true" />
                    <span>{en ? 'Enter House 23-1 (Photos)' : 'Ga 23-1 binnen (Foto’s)'}</span>
                  </button>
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
                </motion.div>
              )}
              </AnimatePresence>
            </div>

            {/* Right Column: Live Lucellestraat / 5 km Amsterdam Mini-Radar + Pop-up Survey Widget */}
            <div className="flex shrink-0 flex-col items-end gap-2">
            {snapshot.phase === 'playing' && !isShortViewport && !menuOpen && snapshot.playerPos && (() => {
              const pPos = snapshot.playerPos;
              const cityMode = Math.abs(pPos.x) > 28 || Math.abs(pPos.z) > 22;
              const distKm = ((snapshot.distanceFromHome ?? Math.round(Math.hypot(pPos.x, pPos.z))) / 1000).toFixed(2);
              return (
              <div
                aria-label={cityMode ? 'Minikaart Amsterdam 5 km' : 'Minikaart Lucellestraat'}
                className="pointer-events-none hidden shrink-0 rounded-xl border border-white/20 bg-[#0b1019]/92 p-2.5 text-white shadow-2xl backdrop-blur-md sm:block"
              >
                <div className="mb-1.5 flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-wider">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        cityMode ? 'bg-amber-400' : pPos.onRoof ? 'bg-sky-400' : 'bg-emerald-400'
                      }`}
                    />
                    Radar ·{' '}
                    <span className={cityMode ? 'text-amber-300' : pPos.onRoof ? 'text-sky-300' : 'text-emerald-300'}>
                      {cityMode
                        ? 'Amsterdam 5 km'
                        : pPos.onRoof
                          ? en
                            ? 'Roof'
                            : 'Dak'
                          : en
                            ? 'Street'
                            : 'Straat'}
                    </span>
                  </span>
                  <span className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 tabular-nums">
                    {cityMode
                      ? `${distKm} km`
                      : `${WORLD_ITEMS.length - snapshot.collectedIds.length} ${en ? 'left' : 'over'}`}
                  </span>
                </div>

                <svg
                  viewBox="0 0 216 162"
                  className="h-[132px] w-[176px] rounded-lg border border-white/10 bg-[#090d14] lg:h-[162px] lg:w-[216px]"
                  aria-hidden="true"
                >
                  {(() => {
                    const W = 216;
                    const H = 162;
                    const yaw = pPos.yaw || 0;
                    const headingDeg = driving
                      ? ((Math.PI / 2 - yaw) * 180) / Math.PI
                      : ((Math.PI - yaw) * 180) / Math.PI;

                    if (cityMode) {
                      const cx0 = W * 0.5;
                      const cy0 = H * 0.5;
                      const scale = 75 / EXPLORE_RADIUS_METERS;
                      const mapX = (wx: number) => cx0 + wx * scale;
                      const mapY = (wz: number) => cy0 + wz * scale;
                      const pxCity = mapX(pPos.x);
                      const pyCity = mapY(pPos.z);

                      return (
                        <>
                          <defs>
                            <clipPath id="amsterdam-radar-clip">
                              <circle cx={cx0} cy={cy0} r={76} />
                            </clipPath>
                          </defs>

                          <circle
                            cx={cx0}
                            cy={cy0}
                            r={76}
                            fill="#0d1520"
                            stroke="rgba(56,189,248,0.38)"
                            strokeWidth={1}
                          />
                          <circle
                            cx={cx0}
                            cy={cy0}
                            r={38}
                            fill="none"
                            stroke="rgba(148,163,184,0.16)"
                            strokeWidth={0.7}
                            strokeDasharray="3 3"
                          />

                          <g clipPath="url(#amsterdam-radar-clip)">
                            {/* Het IJ Harbor Channel */}
                            <polygon
                              points={`${mapX(-5000)},${mapY(-2830)} ${mapX(5000)},${mapY(-2090)} ${mapX(5000)},${mapY(-1170)} ${mapX(-5000)},${mapY(-1910)}`}
                              fill="rgba(29,78,108,0.72)"
                            />

                            {/* Sloterplas & Nieuwe Meer */}
                            <rect
                              x={mapX(SLOTERPLAS_BOUNDS.minX)}
                              y={mapY(SLOTERPLAS_BOUNDS.minZ)}
                              width={(SLOTERPLAS_BOUNDS.maxX - SLOTERPLAS_BOUNDS.minX) * scale}
                              height={(SLOTERPLAS_BOUNDS.maxZ - SLOTERPLAS_BOUNDS.minZ) * scale}
                              rx={2}
                              fill="rgba(29,78,108,0.75)"
                            />
                            <rect
                              x={mapX(NIEUWE_MEER_BOUNDS.minX)}
                              y={mapY(NIEUWE_MEER_BOUNDS.minZ)}
                              width={(NIEUWE_MEER_BOUNDS.maxX - NIEUWE_MEER_BOUNDS.minX) * scale}
                              height={(NIEUWE_MEER_BOUNDS.maxZ - NIEUWE_MEER_BOUNDS.minZ) * scale}
                              rx={2}
                              fill="rgba(29,78,108,0.72)"
                            />

                            {/* Amsterdam Major Parks */}
                            {AMSTERDAM_PARKS.map((park) => (
                              <rect
                                key={park.id}
                                x={mapX(park.minX)}
                                y={mapY(park.minZ)}
                                width={(park.maxX - park.minX) * scale}
                                height={(park.maxZ - park.minZ) * scale}
                                rx={1.5}
                                fill="rgba(74,222,128,0.22)"
                              />
                            ))}

                            {/* Canals */}
                            {AMSTERDAM_CANALS.map((c) =>
                              c.axis === 'ew' ? (
                                <line
                                  key={c.id}
                                  x1={mapX(c.minSpan)}
                                  y1={mapY(c.center)}
                                  x2={mapX(c.maxSpan)}
                                  y2={mapY(c.center)}
                                  stroke="rgba(56,189,248,0.52)"
                                  strokeWidth={1.1}
                                />
                              ) : (
                                <line
                                  key={c.id}
                                  x1={mapX(c.center)}
                                  y1={mapY(c.minSpan)}
                                  x2={mapX(c.center)}
                                  y2={mapY(c.maxSpan)}
                                  stroke="rgba(56,189,248,0.52)"
                                  strokeWidth={c.id === 'amstel' ? 1.8 : 1.0}
                                />
                              )
                            )}

                            {/* Road Arteries & Ring A10 West */}
                            {EW_AVENUES.map((rz) => (
                              <line
                                key={`ew-${rz}`}
                                x1={cx0 - 76}
                                y1={mapY(rz)}
                                x2={cx0 + 76}
                                y2={mapY(rz)}
                                stroke="rgba(226,232,240,0.12)"
                                strokeWidth={0.55}
                              />
                            ))}
                            {NS_AVENUES.map((rx) => (
                              <line
                                key={`ns-${rx}`}
                                x1={mapX(rx)}
                                y1={cy0 - 76}
                                x2={mapX(rx)}
                                y2={cy0 + 76}
                                stroke="rgba(226,232,240,0.12)"
                                strokeWidth={0.55}
                              />
                            ))}
                            <line
                              x1={mapX(RING_A10_X)}
                              y1={cy0 - 76}
                              x2={mapX(RING_A10_X)}
                              y2={cy0 + 76}
                              stroke="rgba(245,158,11,0.55)"
                              strokeWidth={1.4}
                            />

                            {/* Amsterdam Recognizable Landmarks */}
                            {AMSTERDAM_LANDMARKS.map((lm) => (
                              <circle
                                key={lm.id}
                                cx={mapX(lm.x)}
                                cy={mapY(lm.z)}
                                r={2.0}
                                fill="#38bdf8"
                                stroke="#090d14"
                                strokeWidth={0.6}
                              />
                            ))}

                            {/* Home Pin: Lucellestraat 1-35 */}
                            <circle cx={cx0} cy={cy0} r={4.2} fill="rgba(251,191,36,0.22)" />
                            <circle
                              cx={cx0}
                              cy={cy0}
                              r={2.2}
                              fill="#fbbf24"
                              stroke="#090d14"
                              strokeWidth={0.6}
                            />

                            {/* Objective / Home Guide Line */}
                            {snapshot.nextGoalPos && (
                              <line
                                x1={pxCity}
                                y1={pyCity}
                                x2={mapX(snapshot.nextGoalPos.x)}
                                y2={mapY(snapshot.nextGoalPos.z)}
                                stroke="rgba(251,191,36,0.45)"
                                strokeWidth={0.9}
                                strokeDasharray="3 2"
                              />
                            )}
                          </g>

                          {/* Directional Player Marker */}
                          <g transform={`translate(${pxCity}, ${pyCity}) rotate(${headingDeg})`}>
                            <path
                              d="M 0 0 L -7 -14 A 15 15 0 0 1 7 -14 Z"
                              fill={driving ? 'rgba(239,68,68,0.28)' : 'rgba(56,189,248,0.28)'}
                            />
                            <polygon
                              points="0,-5 3.8,3.6 0,1.8 -3.8,3.6"
                              fill={driving ? '#ef4444' : '#ffffff'}
                              stroke="#090d14"
                              strokeWidth={1}
                              strokeLinejoin="round"
                            />
                          </g>

                          {/* North & 5 km Ring Labels */}
                          <g transform="translate(12, 12)">
                            <circle cx={0} cy={0} r={6.5} fill="rgba(15,23,42,0.85)" stroke="rgba(255,255,255,0.22)" strokeWidth={0.8} />
                            <text x={0} y={2.4} textAnchor="middle" fontSize={6.5} fontFamily="monospace" fontWeight="800" fill="#fbbf24">
                              N
                            </text>
                          </g>
                          <text x={W - 6} y={H - 5} textAnchor="end" fontSize={6.2} fontFamily="monospace" fontWeight="700" fill="rgba(148,163,184,0.72)">
                            5km R
                          </text>
                        </>
                      );
                    }

                    const toX = (wx: number) =>
                      ((wx - WORLD_LIMITS.minX) / (WORLD_LIMITS.maxX - WORLD_LIMITS.minX)) * W;
                    const toY = (wz: number) =>
                      ((wz - WORLD_LIMITS.minZ) / (WORLD_LIMITS.maxZ - WORLD_LIMITS.minZ)) * H;
                    const bx = toX(BUILDING_BOUNDS.minX);
                    const by = toY(BUILDING_BOUNDS.minZ);
                    const bw = toX(BUILDING_BOUNDS.maxX) - bx;
                    const bh = toY(BUILDING_BOUNDS.maxZ) - by;
                    const alvX = toX(ALV_PODIUM_POS[0]);
                    const alvY = toY(ALV_PODIUM_POS[2]);
                    const padX = toX(-13.0);
                    const padY = toY(8.4);
                    const px = toX(pPos.x);
                    const py = toY(pPos.z);
                    const playerOnRoof = pPos.onRoof;
                    const needStairs = snapshot.nextGoalLabel.toLowerCase().includes('oosttrap');

                    return (
                      <>
                        {/* Subtle Cartographic Grid */}
                        <g stroke="rgba(148,163,184,0.06)" strokeWidth={0.7}>
                          {[36, 72, 108, 144, 180].map((gx) => (
                            <line key={`gx-${gx}`} x1={gx} y1={0} x2={gx} y2={H} />
                          ))}
                          {[32, 64, 96, 128].map((gy) => (
                            <line key={`gy-${gy}`} x1={0} y1={gy} x2={W} y2={gy} />
                          ))}
                        </g>

                        {/* Sidewalks (Stoeptegels) */}
                        <rect
                          x={0}
                          y={toY(6.0)}
                          width={W}
                          height={toY(9.15) - toY(6.0)}
                          fill="rgba(148,163,184,0.09)"
                        />
                        <rect
                          x={0}
                          y={toY(15.05)}
                          width={W}
                          height={H - toY(15.05)}
                          fill="rgba(148,163,184,0.07)"
                        />

                        {/* Red-Brown Amsterdam Klinker Roadway */}
                        <rect
                          x={0}
                          y={toY(9.2)}
                          width={W}
                          height={toY(15.0) - toY(9.2)}
                          fill="rgba(120, 62, 50, 0.34)"
                        />
                        <line
                          x1={0}
                          y1={toY(9.2)}
                          x2={W}
                          y2={toY(9.2)}
                          stroke="rgba(226,232,240,0.32)"
                          strokeWidth={1}
                        />
                        <line
                          x1={0}
                          y1={toY(15.0)}
                          x2={W}
                          y2={toY(15.0)}
                          stroke="rgba(226,232,240,0.32)"
                          strokeWidth={1}
                        />
                        {/* Center road dashed line */}
                        <line
                          x1={4}
                          y1={toY(12.1)}
                          x2={W - 4}
                          y2={toY(12.1)}
                          stroke="rgba(241,245,249,0.22)"
                          strokeWidth={0.9}
                          strokeDasharray="5 5"
                        />
                        <text
                          x={toX(-4.8)}
                          y={toY(12.5)}
                          textAnchor="middle"
                          fontSize={6.5}
                          fontFamily="monospace"
                          fontWeight="700"
                          letterSpacing="2"
                          fill="rgba(241,245,249,0.24)"
                        >
                          LUCELLESTRAAT
                        </text>

                        {/* Amsterdam Perimeter Elm/Linden Trees */}
                        {[
                          [-20.8, 17.5],
                          [-8.4, 17.5],
                          [2.0, 17.5],
                          [14.5, 17.5],
                          [21.2, 17.5],
                          [-22.5, -15.5],
                          [-13.5, -15.5],
                          [-4.5, -15.5],
                          [4.5, -15.5],
                          [13.5, -15.5],
                          [22.5, -15.5],
                        ].map(([tx, tz], ti) => (
                          <circle
                            key={`tree-${ti}`}
                            cx={toX(tx)}
                            cy={toY(tz)}
                            r={3.2}
                            fill="rgba(77,124,15,0.42)"
                            stroke="rgba(163,230,53,0.3)"
                            strokeWidth={0.7}
                          />
                        ))}

                        {/* Front Facade Privet Hedges */}
                        {[
                          [-12.4, 2.4],
                          [-7.5, 4.2],
                          [-1.5, 4.2],
                          [4.15, 3.6],
                          [10.5, 5.6],
                        ].map(([hx, hw], hi) => {
                          const hLeft = toX(hx - hw / 2);
                          const hRight = toX(hx + hw / 2);
                          return (
                            <rect
                              key={`hedge-${hi}`}
                              x={hLeft}
                              y={toY(6.2)}
                              width={hRight - hLeft}
                              height={2.6}
                              rx={1}
                              fill="rgba(74,222,128,0.45)"
                            />
                          );
                        })}

                        {/* Lucellestraat 1–35 Building & Roof Deck */}
                        <rect
                          x={bx}
                          y={by}
                          width={bw}
                          height={bh}
                          rx={3}
                          fill={playerOnRoof ? 'rgba(51,65,85,0.9)' : 'rgba(30,41,59,0.82)'}
                          stroke={playerOnRoof ? 'rgba(251,191,36,0.75)' : 'rgba(217,119,6,0.55)'}
                          strokeWidth={playerOnRoof ? 1.4 : 1.1}
                        />
                        {/* Roof Lifeline & 3 Brick Chimneys */}
                        <line
                          x1={toX(-11)}
                          y1={toY(0.4)}
                          x2={toX(11)}
                          y2={toY(0.4)}
                          stroke="rgba(148,163,184,0.35)"
                          strokeWidth={0.8}
                          strokeDasharray="2 2"
                        />
                        {[
                          [-9.2, -3.4],
                          [0.8, -3.8],
                          [5.5, -3.6],
                        ].map(([cx, cz], ci) => (
                          <rect
                            key={`chimney-${ci}`}
                            x={toX(cx) - 2.5}
                            y={toY(cz) - 1.8}
                            width={5}
                            height={3.6}
                            rx={0.6}
                            fill="rgba(180,83,9,0.65)"
                            stroke="rgba(251,191,36,0.45)"
                            strokeWidth={0.5}
                          />
                        ))}
                        <text
                          x={bx + bw / 2}
                          y={by + bh / 2 + 2}
                          textAnchor="middle"
                          fontSize={7.5}
                          fontFamily="monospace"
                          fontWeight="700"
                          fill={playerOnRoof ? 'rgba(248,250,252,0.32)' : 'rgba(248,250,252,0.2)'}
                        >
                          1–35
                        </text>

                        {/* East Stair Top Bridge + Ramp */}
                        <rect
                          x={toX(STAIR_RAMP.bridgeMinX)}
                          y={toY(STAIR_RAMP.bridgeMinZ)}
                          width={toX(STAIR_RAMP.bridgeMaxX) - toX(STAIR_RAMP.bridgeMinX)}
                          height={toY(STAIR_RAMP.bridgeMaxZ) - toY(STAIR_RAMP.bridgeMinZ)}
                          rx={1.5}
                          fill={needStairs ? 'rgba(251,191,36,0.6)' : 'rgba(245,158,11,0.32)'}
                          stroke={needStairs ? '#fde047' : 'rgba(245,158,11,0.55)'}
                          strokeWidth={0.8}
                        />
                        <rect
                          x={toX(STAIR_RAMP.minX)}
                          y={toY(STAIR_RAMP.endZ)}
                          width={toX(STAIR_RAMP.maxX) - toX(STAIR_RAMP.minX)}
                          height={toY(STAIR_RAMP.startZ) - toY(STAIR_RAMP.endZ)}
                          rx={1.5}
                          fill={needStairs ? 'rgba(251,191,36,0.65)' : 'rgba(245,158,11,0.3)'}
                          stroke={needStairs ? '#fde047' : 'rgba(245,158,11,0.5)'}
                          strokeWidth={0.9}
                        />
                        {[0.2, 0.4, 0.6, 0.8].map((t) => {
                          const sy =
                            toY(STAIR_RAMP.endZ) +
                            t * (toY(STAIR_RAMP.startZ) - toY(STAIR_RAMP.endZ));
                          return (
                            <line
                              key={`stair-${t}`}
                              x1={toX(STAIR_RAMP.minX) + 1.5}
                              y1={sy}
                              x2={toX(STAIR_RAMP.maxX) - 1.5}
                              y2={sy}
                              stroke="rgba(255,255,255,0.4)"
                              strokeWidth={0.7}
                            />
                          );
                        })}

                        {/* Courtyard Bounce Pad */}
                        <circle
                          cx={padX}
                          cy={padY}
                          r={playerOnRoof ? 3.2 : 4.2}
                          fill="rgba(245,158,11,0.28)"
                          stroke="#fbbf24"
                          strokeWidth={0.9}
                        />
                        <circle
                          cx={padX}
                          cy={padY}
                          r={1.8}
                          fill="#f59e0b"
                          opacity={playerOnRoof ? 0.65 : 0.95}
                        />

                        {/* ALV Podium */}
                        {readyForAlv && (
                          <circle
                            cx={alvX}
                            cy={alvY}
                            r={8.5}
                            fill="rgba(239,68,68,0.18)"
                            stroke="rgba(248,113,113,0.75)"
                            strokeWidth={0.9}
                          />
                        )}
                        <rect
                          x={alvX - 5.2}
                          y={alvY - 4.2}
                          width={10.4}
                          height={8.4}
                          rx={2}
                          fill={readyForAlv ? '#dc2626' : '#ef4444'}
                          stroke="#fef3c7"
                          strokeWidth={0.9}
                        />
                        <text
                          x={alvX}
                          y={alvY + 1.9}
                          textAnchor="middle"
                          fontSize={4.8}
                          fontFamily="monospace"
                          fontWeight="800"
                          fill="#ffffff"
                        >
                          ALV
                        </text>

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
                            <g key={item.id}>
                              <circle
                                cx={toX(item.position[0])}
                                cy={toY(item.position[2])}
                                r={3.6}
                                fill={color}
                                opacity={0.22}
                              />
                              <circle
                                cx={toX(item.position[0])}
                                cy={toY(item.position[2])}
                                r={2.45}
                                fill={color}
                                stroke="#090d14"
                                strokeWidth={0.65}
                              />
                            </g>
                          ) : (
                            <circle
                              key={item.id}
                              cx={toX(item.position[0])}
                              cy={toY(item.position[2])}
                              r={2.35}
                              fill="rgba(9,13,20,0.65)"
                              stroke={color}
                              strokeWidth={1.25}
                              opacity={0.85}
                            />
                          );
                        })}

                        {/* Active Random Street Event Token */}
                        {snapshot.activeStreetEvent?.tokenActive && (
                          <g>
                            <circle
                              cx={toX(snapshot.activeStreetEvent.tokenX)}
                              cy={toY(snapshot.activeStreetEvent.tokenZ)}
                              r={5.5}
                              fill="rgba(253,224,71,0.22)"
                            />
                            <circle
                              cx={toX(snapshot.activeStreetEvent.tokenX)}
                              cy={toY(snapshot.activeStreetEvent.tokenZ)}
                              r={3.5}
                              fill="#fde047"
                              stroke="#0f172a"
                              strokeWidth={0.9}
                            />
                          </g>
                        )}

                        {/* Active Car Mission Target */}
                        {snapshot.carMission?.active && (
                          <circle
                            cx={toX(snapshot.carMission.nextProxyX)}
                            cy={toY(snapshot.carMission.nextProxyZ)}
                            r={5.2}
                            fill="rgba(253,224,71,0.16)"
                            stroke="#fde047"
                            strokeWidth={1.5}
                          />
                        )}

                        {/* Next Objective Guide Line & Reticle */}
                        {snapshot.nextGoalPos && !snapshot.carMission?.active && snapshot.nextGoalDist > 1 && (
                          <g>
                            <line
                              x1={px}
                              y1={py}
                              x2={toX(snapshot.nextGoalPos.x)}
                              y2={toY(snapshot.nextGoalPos.z)}
                              stroke="rgba(251,191,36,0.34)"
                              strokeWidth={1}
                              strokeDasharray="3 3"
                            />
                            <circle
                              cx={toX(snapshot.nextGoalPos.x)}
                              cy={toY(snapshot.nextGoalPos.z)}
                              r={5.5}
                              fill="rgba(251,191,36,0.14)"
                              stroke="#fbbf24"
                              strokeWidth={1.1}
                              strokeDasharray="2.5 1.5"
                            />
                          </g>
                        )}

                        {/* Directional Player Marker + View Cone */}
                        <g transform={`translate(${px}, ${py}) rotate(${headingDeg})`}>
                          <path
                            d="M 0 0 L -8 -16 A 17 17 0 0 1 8 -16 Z"
                            fill={driving ? 'rgba(239,68,68,0.22)' : 'rgba(56,189,248,0.22)'}
                          />
                          <circle
                            cx={0}
                            cy={0}
                            r={6.2}
                            fill={driving ? 'rgba(239,68,68,0.25)' : 'rgba(255,255,255,0.2)'}
                          />
                          <polygon
                            points="0,-5.5 4.3,4.2 0,2.2 -4.3,4.2"
                            fill={driving ? '#ef4444' : '#ffffff'}
                            stroke="#090d14"
                            strokeWidth={1.1}
                            strokeLinejoin="round"
                          />
                        </g>

                        {/* North Compass Badge */}
                        <g transform="translate(12, 12)">
                          <circle cx={0} cy={0} r={6.5} fill="rgba(15,23,42,0.85)" stroke="rgba(255,255,255,0.22)" strokeWidth={0.8} />
                          <text
                            x={0}
                            y={2.4}
                            textAnchor="middle"
                            fontSize={6.5}
                            fontFamily="monospace"
                            fontWeight="800"
                            fill="#fbbf24"
                          >
                            N
                          </text>
                        </g>
                      </>
                    );
                  })()}
                </svg>

                <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[9px] text-slate-400">
                  <span className="truncate max-w-[140px]">
                    {cityMode
                      ? snapshot.coordsLabel || snapshot.districtLabel
                      : en
                        ? '● same layer · ○ roof/street'
                        : '● zelfde laag · ○ dak/straat'}
                  </span>
                  <span className="text-slate-300 shrink-0">
                    {cityMode ? (en ? '◆ Home' : '◆ Thuis') : en ? '▲ You' : '▲ Jij'}
                  </span>
                </div>
              </div>
              );
            })()}

              <AnimatePresence>
                {showPollPopup && (
                  <motion.div
                    key="hud-survey-popup"
                    initial={{ opacity: 0, scale: 0.84, y: 14, x: 16 }}
                    animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
                    exit={{ opacity: 0, scale: 0.88, y: 8 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className="pointer-events-auto relative w-[224px] shrink-0 overflow-hidden rounded-xl border-2 border-amber-400/80 bg-[#121824]/96 p-2.5 text-left text-white shadow-[0_12px_32px_rgba(245,158,11,0.28)] backdrop-blur-md sm:w-[242px] sm:p-3"
                  >
                    <button
                      type="button"
                      onClick={() => setPollPopupDismissed(true)}
                      aria-label={en ? 'Dismiss survey popup' : 'Verberg enquête-melding'}
                      className="absolute right-1.5 top-1.5 inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPollPopupDismissed(true);
                        onOpenPoll();
                      }}
                      className="group block w-full cursor-pointer pr-4 text-left"
                    >
                      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-400" />
                        </span>
                        <span>{en ? 'Owner Poll · Survey' : 'Enquête · Peiling'}</span>
                      </div>
                      <p className="mt-1 text-xs font-bold leading-snug text-white group-hover:text-amber-200">
                        {en
                          ? 'Share your verdict & fill in the Google Form!'
                          : 'Geef je oordeel & vul het Google Formulier in!'}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-tight text-slate-300">
                        {en
                          ? 'Vote right inside the game + check 0–26 rank.'
                          : 'Stem direct in het spel + check je score 0–26.'}
                      </p>
                      <span className="mt-2 inline-flex items-center gap-1 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-stone-950 transition-transform group-hover:translate-x-0.5">
                        <MessageSquareQuote className="h-3 w-3" aria-hidden="true" />
                        <span>{en ? 'Click to open' : 'Klik om in te vullen'}</span>
                      </span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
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
                ? 'WASD / arrows · Shift sprint/turbo · Space jump · E inspect · V car · B inside · F Dash/horn · G goal · Drag or [C] GTA look'
                : 'WASD / pijltjes · Shift sprint/turbo · Spatie springen · E actie · V auto · B binnen · F Dash/claxon · G doel · Sleep of [C] GTA-camera'}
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
          <motion.div
            key={`victory-${eid}`}
            initial={{ opacity: 0, scale: 0.93, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className={`pointer-events-auto mx-auto max-h-[82dvh] w-full max-w-lg overflow-y-auto rounded-lg border ${borderClass} bg-[#12161e]/95 p-5 text-white shadow-2xl sm:p-7`}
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

            <button
              type="button"
              onClick={() => setDiplomaOpen(true)}
              className={`mt-4 flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors hover:brightness-110 ${diplomaProgress.tier.darkBadgeClass}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Award className="h-6 w-6 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-widest opacity-80">
                    {en ? 'Earned Qualification' : 'Behaalde Diplomering'}
                  </p>
                  <p className="truncate font-[var(--font-display)] text-base font-semibold text-white">
                    {diplomaProgress.tier.title[lang]}
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-sm font-bold tabular-nums">
                {diplomaProgress.score}/{DIPLOMA_MAX_SCORE}
              </span>
            </button>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => onOpenArena('scores')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30"
              >
                <Trophy className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                <span>{en ? 'Publish to Hall of Fame' : 'Zet in Live Hall of Fame'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenPoll}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/30"
              >
                <MessageSquareQuote className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>{en ? 'Owner Poll & Form' : 'Eigenarenpeiling & Enquête'}</span>
              </button>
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
          </motion.div>
        );
      })()}

      {snapshot.phase === 'defeat' && (
        <motion.div
          key="defeat-card"
          initial={{ opacity: 0, scale: 0.93, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-auto mx-auto max-h-[82dvh] w-full max-w-md overflow-y-auto rounded-lg border border-red-400/35 bg-[#12161e]/95 p-5 text-center text-white shadow-2xl sm:p-7"
        >
          <p className="font-mono text-xs text-red-300">{ENDING_DETAILS.slecht.kicker}</p>
          <h2 className="mt-2 font-[var(--font-display)] text-2xl font-medium">
            {ENDING_DETAILS.slecht.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-200">
            {ENDING_DETAILS.slecht.epilogue}
          </p>
          <button
            type="button"
            onClick={() => setDiplomaOpen(true)}
            className={`mt-4 flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors hover:brightness-110 ${diplomaProgress.tier.darkBadgeClass}`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate text-xs font-semibold text-white">
                {diplomaProgress.tier.title[lang]}
              </span>
            </span>
            <span className="shrink-0 font-mono text-xs font-bold tabular-nums">
              {diplomaProgress.score}/{DIPLOMA_MAX_SCORE}
            </span>
          </button>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenArena('scores')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-4 py-2.5 text-xs font-semibold text-emerald-100 transition-colors hover:bg-emerald-500/30"
            >
              <Trophy className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              <span>{en ? 'Hall of Fame' : 'Hall of Fame'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenPoll}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-4 py-2.5 text-xs font-semibold text-amber-100 transition-colors hover:bg-amber-500/30"
            >
              <MessageSquareQuote className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>{en ? 'Owner Poll & Form' : 'Eigenarenpeiling & Enquête'}</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#2549a8]"
            >
              {en ? 'Try Again' : 'Opnieuw proberen'}
            </button>
          </div>
        </motion.div>
      )}

      {/* Bottom Area: Live Spandoek Ticker + Leasebak Mission Callout + Proximity Prompt + Touch Pad + Collapsible Dock */}
      <div className="flex flex-col items-center gap-2">
        {snapshot.phase === 'playing' && activeTickerShout && !isShortViewport && (
          <button
            type="button"
            onClick={() => onOpenArena('shouts')}
            className="pointer-events-auto inline-flex max-w-[92vw] cursor-pointer items-center gap-2 rounded-full border border-red-400/45 bg-[#120d16]/90 px-3.5 py-1 text-[11px] text-white shadow-lg backdrop-blur-md transition-colors hover:border-amber-400/70 sm:max-w-xl"
          >
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase ${
                activeTickerShout.isLive
                  ? 'bg-emerald-500/25 text-emerald-300'
                  : 'bg-red-500/25 text-red-200'
              }`}
            >
              <Megaphone className="h-2.5 w-2.5" aria-hidden="true" />
              <span>{activeTickerShout.isLive ? 'LIVE' : 'ALV'}</span>
            </span>
            <span className="shrink-0 font-bold text-amber-300">{activeTickerShout.callsign}:</span>
            <span className="truncate text-slate-100">{activeTickerShout.message}</span>
          </button>
        )}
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
            {driving && onStartGeertRace && (
              <button
                type="button"
                onClick={onStartGeertRace}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-400/70 bg-red-600/30 px-3.5 py-1.5 text-xs font-semibold text-red-100 hover:bg-red-600/45"
              >
                <Flag className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>{en ? '[R] Race Geert Bolsenbroek!' : '[R] Race Geert Bolsenbroek!'}</span>
              </button>
            )}
          </div>
        )}

        {/* Proximity Action Callout */}
        {snapshot.phase === 'playing' &&
          (snapshot.drivingCar ||
            snapshot.nearCar ||
            snapshot.nearEntrance ||
            snapshot.nearHouse231 ||
            snapshot.nearbyItem ||
            snapshot.nearAlvPodium) && (
          <button
            type="button"
            onClick={() => {
              if (
                (snapshot.nearEntrance || snapshot.nearHouse231) &&
                !snapshot.nearbyItem &&
                !snapshot.drivingCar
              ) {
                if (onEnterBuilding) {
                  onEnterBuilding(snapshot.nearEntrance?.id ?? 'house-23-1');
                } else if (onEnterHouse231) {
                  onEnterHouse231();
                }
              } else {
                actionQueueRef.current.interact = true;
              }
            }}
            className="pointer-events-auto rounded-lg border border-sky-400/40 bg-[#12161e]/95 px-4 py-2 text-xs font-medium text-white hover:bg-[#1b2435]"
          >
            {snapshot.drivingCar ? (
              <span className="inline-flex items-center gap-2">
                <CarFront className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>
                  [E/V] {en ? 'Exit car' : 'Uitstappen'} —{' '}
                  <span className="text-amber-300">{snapshot.drivingCar.name}</span> ·{' '}
                  {snapshot.drivingCar.speedKph} km/h · [Shift] Turbo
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
            ) : snapshot.nearEntrance && !snapshot.nearbyItem ? (
              <span className="inline-flex items-center gap-2">
                <Home
                  className="h-3.5 w-3.5"
                  style={{ color: snapshot.nearEntrance.accentHex }}
                  aria-hidden="true"
                />
                <span>
                  [E] {en ? 'Enter' : 'Ga binnen'}:{' '}
                  <strong style={{ color: snapshot.nearEntrance.accentHex }}>
                    {snapshot.nearEntrance.title}
                  </strong>
                </span>
              </span>
            ) : snapshot.nearHouse231 && !snapshot.nearbyItem ? (
              <span className="inline-flex items-center gap-2">
                <Home className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>
                  [E] {en ? 'Enter House 23-1 (Take damage photos)' : 'Ga woning 23-1 binnen (Schadefoto’s maken)'}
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

        {snapshot.phase === 'playing' &&
          !snapshot.drivingCar &&
          snapshot.nearbyItem &&
          (snapshot.nearEntrance || snapshot.nearHouse231) && (
          <button
            type="button"
            onClick={() => {
              if (onEnterBuilding) {
                onEnterBuilding(snapshot.nearEntrance?.id ?? 'house-23-1');
              } else {
                onEnterHouse231?.();
              }
            }}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-950/90 px-3 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-900/90"
          >
            <Home className="h-3 w-3 text-emerald-300" aria-hidden="true" />
            <span>
              [B] {snapshot.nearEntrance ? snapshot.nearEntrance.title : en ? 'Enter House 23-1' : 'Ga woning 23-1 binnen'}
            </span>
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
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  virtualInputRef.current.moveY = 1;
                }}
                onPointerUp={() => {
                  virtualInputRef.current.moveY = 0;
                }}
                onPointerCancel={() => {
                  virtualInputRef.current.moveY = 0;
                }}
                className="flex h-10 w-10 touch-none select-none items-center justify-center rounded bg-white/12 text-xs font-bold text-white active:bg-white/25 sm:h-11 sm:w-11"
              >
                ▲
              </button>
              <div />
              <button
                type="button"
                aria-label="Naar links"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  virtualInputRef.current.moveX = -1;
                }}
                onPointerUp={() => {
                  virtualInputRef.current.moveX = 0;
                }}
                onPointerCancel={() => {
                  virtualInputRef.current.moveX = 0;
                }}
                className="flex h-10 w-10 touch-none select-none items-center justify-center rounded bg-white/12 text-xs font-bold text-white active:bg-white/25 sm:h-11 sm:w-11"
              >
                ◀
              </button>
              <button
                type="button"
                aria-label="Achteruit lopen"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  virtualInputRef.current.moveY = -1;
                }}
                onPointerUp={() => {
                  virtualInputRef.current.moveY = 0;
                }}
                onPointerCancel={() => {
                  virtualInputRef.current.moveY = 0;
                }}
                className="flex h-10 w-10 touch-none select-none items-center justify-center rounded bg-white/12 text-xs font-bold text-white active:bg-white/25 sm:h-11 sm:w-11"
              >
                ▼
              </button>
              <button
                type="button"
                aria-label="Naar rechts"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  virtualInputRef.current.moveX = 1;
                }}
                onPointerUp={() => {
                  virtualInputRef.current.moveX = 0;
                }}
                onPointerCancel={() => {
                  virtualInputRef.current.moveX = 0;
                }}
                className="flex h-10 w-10 touch-none select-none items-center justify-center rounded bg-white/12 text-xs font-bold text-white active:bg-white/25 sm:h-11 sm:w-11"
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
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  virtualInputRef.current.sprint = true;
                }}
                onPointerUp={() => {
                  virtualInputRef.current.sprint = false;
                }}
                onPointerCancel={() => {
                  virtualInputRef.current.sprint = false;
                }}
                className="h-11 touch-none select-none rounded-lg border border-sky-400/45 bg-sky-500/20 px-2.5 text-xs font-semibold text-sky-100 active:bg-sky-500/40 sm:h-12 sm:px-3"
              >
                {driving ? 'Turbo' : 'Sprint'}
              </button>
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
                  className="h-11 rounded-lg border border-white/18 bg-[#0b1019]/92 px-3 text-xs font-semibold text-white backdrop-blur-md sm:h-12 sm:px-4"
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
            className="inline-flex items-center gap-1.5 rounded-t-md border border-b-0 border-white/18 bg-[#0b1019]/92 px-3 py-1 text-[11px] font-medium text-slate-300 backdrop-blur-md hover:text-white"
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
            <div className="flex max-w-full items-center justify-start gap-2.5 overflow-x-auto rounded-xl border border-white/18 bg-[#0b1019]/92 px-3 py-1.5 text-xs text-white shadow-xl backdrop-blur-md sm:flex-wrap sm:justify-center sm:gap-3 sm:px-4 sm:py-2">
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
                    ? 'WASD drive · Shift turbo · E/V exit · F horn · R race Geert · G goal'
                    : 'WASD rijden · Shift turbo · E/V uitstappen · F claxon · R race Geert · G doel'
                  : en
                    ? 'WASD move · Shift sprint · F Dash · Space jump · E action · V car · B inside'
                    : 'WASD lopen · Shift sprint · F Dash · Spatie spring · E actie · V auto · B binnen'}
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
      <AnimatePresence>
      {bingoOpen && (
        <motion.div
          key="hud-bingo-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 safe-p-4 backdrop-blur-[2px]"
          onClick={() => onBingoOpenChange(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-lg border border-amber-400/35 bg-[#12161e] p-6 text-white shadow-2xl"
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
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Rank-Up Toast */}
      <AnimatePresence>
        {rankToast && snapshot.phase === 'playing' && (
          <motion.div
            key={`rank-toast-${rankToast.id}`}
            initial={{ opacity: 0, y: -16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.95 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto fixed left-1/2 top-[max(5.5rem,env(safe-area-inset-top))] z-40 -translate-x-1/2"
          >
            <button
              type="button"
              onClick={() => {
                setRankToast(null);
                setDiplomaOpen(true);
              }}
              className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-amber-400/80 bg-[#0b1019]/95 px-4 py-2.5 text-left text-white shadow-2xl backdrop-blur-md"
            >
              <Award className="h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  {en ? 'Promotion Unlocked!' : 'Nieuwe Diplomering!'}
                </p>
                <p className="font-[var(--font-display)] text-sm font-semibold text-white">
                  {rankToast.title[lang]}
                </p>
              </div>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Diplomering / Qualification Ladder Modal */}
      <AnimatePresence>
        {diplomaOpen && (
          <motion.div
            key="hud-diploma-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 safe-p-4 backdrop-blur-[2px]"
            onClick={() => setDiplomaOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-lg border border-amber-400/35 bg-[#12161e] p-5 text-white shadow-2xl sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <p className="flex items-center gap-1.5 font-mono text-xs text-amber-300">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {en ? 'VvE LUCELLESTRAAT · QUALIFICATION' : 'VvE LUCELLESTRAAT · DIPLOMERING'}
                    </span>
                  </p>
                  <h2 className="mt-1 font-[var(--font-display)] text-xl font-medium">
                    {en ? 'Dossier Qualification Ladder (0–26)' : 'Kwalificatieschaal & Diploma (0–26)'}
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    {en
                      ? 'Collect roof defects, 5:126 BW records, stories, and mini-games in the 3D street to climb to 26/26.'
                      : 'Verzamel dakgebreken, 5:126 BW-stukken, verhalen en minigames in de 3D-wijk om op te klimmen naar 26/26.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDiplomaOpen(false)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-white/15 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{en ? 'Close' : 'Sluiten'}</span>
                </button>
              </div>

              <div className={`mt-4 rounded-lg border p-4 ${diplomaProgress.tier.darkBadgeClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-widest opacity-80">
                      {en ? 'Current Qualification' : 'Huidige Kwalificatie'}
                    </p>
                    <p className="mt-0.5 font-[var(--font-display)] text-lg font-semibold text-white">
                      {diplomaProgress.tier.title[lang]}
                    </p>
                  </div>
                  <span className="rounded border border-white/25 bg-black/30 px-2.5 py-1 font-mono text-sm font-bold text-white tabular-nums">
                    {diplomaProgress.score}/{DIPLOMA_MAX_SCORE}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                  {diplomaProgress.tier.blurb[lang]}
                </p>
                <div className="mt-3">
                  <div className="h-2 overflow-hidden rounded-full bg-black/40">
                    <div
                      className="h-full rounded-full bg-amber-400 transition-all duration-300"
                      style={{
                        width: `${Math.round((diplomaProgress.score / DIPLOMA_MAX_SCORE) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] text-slate-300 tabular-nums">
                    {snapshot.collectedIds.length}/{WORLD_ITEMS.length}{' '}
                    {en ? 'items collected' : 'stukken verzameld'}
                    {diplomaProgress.nextTier
                      ? en
                        ? ` · ${diplomaProgress.itemsToNext} more to ${diplomaProgress.nextTier.title.en}`
                        : ` · nog ${diplomaProgress.itemsToNext} voor ${diplomaProgress.nextTier.title.nl}`
                      : en
                        ? ' · Highest rank achieved!'
                        : ' · Hoogste kwalificatie behaald!'}
                  </p>
                </div>
              </div>

              <div className="mt-4 overflow-hidden rounded-md border border-white/15">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-white/5 text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="w-24 border-b border-white/10 px-3.5 py-2 font-mono">
                        Score
                      </th>
                      <th className="border-b border-white/10 px-3.5 py-2">
                        {en ? 'Qualification' : 'Kwalificatie'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {DIPLOMA_TIERS.map((tier) => {
                      const isActive = tier.id === diplomaProgress.tier.id;
                      const isUnlocked = diplomaProgress.score >= tier.min;
                      return (
                        <tr
                          key={tier.id}
                          className={`transition-colors ${
                            isActive
                              ? 'bg-amber-500/15 text-white'
                              : isUnlocked
                                ? 'bg-white/[0.03] text-slate-200'
                                : 'text-slate-400'
                          }`}
                        >
                          <td className="px-3.5 py-2 font-mono tabular-nums whitespace-nowrap">
                            <span
                              className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${tier.darkBadgeClass}`}
                            >
                              {tier.rangeLabel}
                            </span>
                          </td>
                          <td className="px-3.5 py-2">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className={isActive ? 'font-semibold text-white' : ''}>
                                {tier.title[lang]}
                              </span>
                              {isActive && (
                                <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-950">
                                  {en ? 'YOU' : 'JIJ'}
                                </span>
                              )}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lightbox Modal for Enlarged Damage Photos */}
      <AnimatePresence>
      {enlargedPhoto && (
        <motion.div
          key="hud-photo-lightbox"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/85 safe-p-4 backdrop-blur-[2px]"
          onClick={() => setEnlargedPhoto(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-hidden rounded-lg border border-white/20 bg-[#12161e] text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="font-mono text-xs text-amber-300">
                {en ? 'Damage Evidence Lucellestraat 23-1' : 'Schadebewijs Lucellestraat 23-1'}
              </span>
              <button
                type="button"
                onClick={() => setEnlargedPhoto(null)}
                className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-xs text-slate-200 transition-colors hover:bg-white/10"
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
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
};
