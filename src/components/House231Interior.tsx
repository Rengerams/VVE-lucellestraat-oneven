import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  DoorOpen,
  Home,
  Navigation,
  X,
  ZoomIn,
} from 'lucide-react';
import { DAMAGE_PHOTOS } from '../data/damagePhotos';
import { gameAudio } from '../game/audio';
import { useSafeTimers } from '../hooks/useSafeTimers';

interface InteriorSpot {
  photoIndex: number;
  id: string;
  label: string;
  hint: string;
  sarcasm: string;
  // Position inside the room view (%)
  x: number;
  y: number;
}

interface InteriorRoom {
  id: 'cv-kast' | 'woonkamer' | 'schacht';
  name: string;
  subtitle: string;
  bgPhotoIndex: number;
  ambiance: string;
  spots: InteriorSpot[];
}

const INTERIOR_ROOMS: InteriorRoom[] = [
  {
    id: 'cv-kast',
    name: '1. Hal & CV-Kast',
    subtitle: 'Open rietplafond & afgeplakte ketel',
    bgPhotoIndex: 1, // IMG_0274 overview
    ambiance: 'Hier ruikt het naar oud riet, stof en “op dit moment geen gebreken”.',
    spots: [
      {
        photoIndex: 0,
        id: 'spot-plafond',
        label: 'Gat in rietplafond',
        hint: 'Kijk recht boven de CV-ketel',
        sarcasm: 'KLIK! “Op dit moment geen gebreken,” aldus de notulen van 9 dec 2026. U kijkt gewoon naar een extra dakraam!',
        x: 52,
        y: 26,
      },
      {
        photoIndex: 1,
        id: 'spot-cv-overzicht',
        label: 'Overzicht CV-ruimte',
        hint: 'Maak een totaalplaatje van de hele kast',
        sarcasm: 'KLIK! Totaalbeeld vastgelegd. De losse plank en tape vormen volgens de VvE vast een “tijdelijke esthetische oplossing”.',
        x: 34,
        y: 62,
      },
    ],
  },
  {
    id: 'woonkamer',
    name: '2. Woonkamer & Kozijn',
    subtitle: 'Gescheurd stucwerk, dagkant & gordijnroede',
    bgPhotoIndex: 5, // IMG_0284 overview
    ambiance: 'Daglicht valt precies op de afbrokkelende randen waar de VvE graag overheen kijkt.',
    spots: [
      {
        photoIndex: 2,
        id: 'spot-kozijn-onder',
        label: 'Scheur onder kozijn',
        hint: 'Diepe horizontale scheur direct onder het witte kozijn',
        sarcasm: 'KLIK! Prachtige horizontale grand canyon. Volgens Van Leeuwen in 2024 nog “in prima staat”.',
        x: 42,
        y: 74,
      },
      {
        photoIndex: 5,
        id: 'spot-dagkant',
        label: 'Gescheurde dagkant',
        hint: 'Linker kozijnhoek met afgebroken stucrand',
        sarcasm: 'KLIK! Loslatende verf en zichtbaar metselwerk. Tip van JVB: “Schilder er gewoon wat witte latex overheen.”',
        x: 24,
        y: 44,
      },
      {
        photoIndex: 4,
        id: 'spot-gordijnroede',
        label: 'Gordijnroede & kaal beton',
        hint: 'Bovenzijde kozijn met oranje lateistrip',
        sarcasm: 'KLIK! Zwarte gordijnroede op kaal beton en houten klosjes — industrieel design zonder meerprijs!',
        x: 62,
        y: 22,
      },
      {
        photoIndex: 6,
        id: 'spot-vochthoek',
        label: 'Vochtsporen raamhoek',
        hint: 'Verkleuring naast de gordijnrail',
        sarcasm: 'KLIK! Vochtplek en gebarsten houtwerk vastgelegd. De VvE eiste foto’s: alsjeblieft, in HD!',
        x: 78,
        y: 36,
      },
    ],
  },
  {
    id: 'schacht',
    name: '3. Standleiding-Schacht',
    subtitle: 'Oude gietijzeren buis & één losse rode baksteen',
    bgPhotoIndex: 3, // IMG_6829
    ambiance: 'Het kloppend hart van het eeuwige “grijze gebied” tussen VvE en eigenaar.',
    spots: [
      {
        photoIndex: 3,
        id: 'spot-baksteen',
        label: 'Schacht & losse baksteen',
        hint: 'Eén enkele rode baksteen als “vakkundig herstel”',
        sarcasm: 'KLIK! Eén eenzame rode baksteen in een uitgehakte muur. Zelfs Bob de Bouwer vraagt om een Tweede ALV.',
        x: 56,
        y: 52,
      },
    ],
  },
];

const TOTAL_PHOTOS = DAMAGE_PHOTOS.length;

interface House231InteriorProps {
  capturedIndices: number[];
  onCapturePhoto: (photoIndex: number, allCaptured: boolean) => void;
  onClose: () => void;
  embedded?: boolean;
}

export const House231Interior: React.FC<House231InteriorProps> = ({
  capturedIndices,
  onCapturePhoto,
  onClose,
  embedded = false,
}) => {
  const [roomIdx, setRoomIdx] = useState(0);
  const [focusedSpot, setFocusedSpot] = useState<InteriorSpot | null>(null);
  const [flash, setFlash] = useState(false);
  const [shutterRecoil, setShutterRecoil] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<string>(
    'Welkom binnen in Lucellestraat 23-1! Klik op de gele camera-markers om schadebewijs te fotograferen.'
  );
  const [panX, setPanX] = useState(0);

  const room = INTERIOR_ROOMS[roomIdx];
  const capturedSet = new Set(capturedIndices);
  const capturedCount = capturedSet.size;
  const progressPct = Math.round((capturedCount / TOTAL_PHOTOS) * 100);
  const { scheduleTimeout: safeTimeout } = useSafeTimers();

  const nextUncapturedRoomIdx = INTERIOR_ROOMS.findIndex(
    (r, idx) => idx !== roomIdx && r.spots.some((s) => !capturedSet.has(s.photoIndex))
  );
  const activeRoomHasUncaptured = room.spots.some((s) => !capturedSet.has(s.photoIndex));
  const firstUncapturedInRoom = room.spots.find((s) => !capturedSet.has(s.photoIndex));

  const snapPhoto = useCallback(
    (spot: InteriorSpot) => {
      setFlash(true);
      setShutterRecoil(true);
      safeTimeout(() => setFlash(false), 180);
      safeTimeout(() => setShutterRecoil(false), 150);
      gameAudio.playWackyPop(true);
      safeTimeout(() => gameAudio.playRubberStamp(), 70);

      const already = capturedSet.has(spot.photoIndex);
      const nextCount = already ? capturedSet.size : capturedSet.size + 1;
      const allDone = nextCount >= TOTAL_PHOTOS;
      setFocusedSpot(spot);
      setLastFeedback(
        allDone && !already
          ? `Alle ${TOTAL_PHOTOS}/${TOTAL_PHOTOS} bewijsfoto’s in 23-1 vastgelegd! “Geen gebreken” is definitief ontkracht!`
          : spot.sarcasm
      );
      if (!already) {
        onCapturePhoto(spot.photoIndex, allDone);
      }
    },
    [capturedSet, onCapturePhoto, safeTimeout]
  );

  const goRoom = useCallback((delta: number) => {
    setFocusedSpot(null);
    setPanX(0);
    setRoomIdx((prev) => (prev + delta + INTERIOR_ROOMS.length) % INTERIOR_ROOMS.length);
    gameAudio.playTick(480);
  }, []);

  const jumpToNextUncaptured = useCallback(() => {
    const targetIdx = INTERIOR_ROOMS.findIndex((r, idx) => {
      if (idx === roomIdx && activeRoomHasUncaptured) return false;
      return r.spots.some((s) => !capturedSet.has(s.photoIndex));
    });
    if (targetIdx >= 0) {
      setFocusedSpot(null);
      setPanX(0);
      setRoomIdx(targetIdx);
      gameAudio.playTick(620);
      setLastFeedback(`Naar ${INTERIOR_ROOMS[targetIdx].name} — hier ontbreekt nog schadebewijs.`);
    } else if (firstUncapturedInRoom) {
      snapPhoto(firstUncapturedInRoom);
    }
  }, [activeRoomHasUncaptured, capturedSet, firstUncapturedInRoom, roomIdx, snapPhoto]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (focusedSpot) {
          setFocusedSpot(null);
        } else {
          onClose();
        }
        return;
      }
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        const target = Number(e.key) - 1;
        if (target >= 0 && target < INTERIOR_ROOMS.length) {
          setRoomIdx(target);
          setFocusedSpot(null);
          setPanX(0);
          gameAudio.playTick(480 + target * 80);
        }
        return;
      }
      if (e.code === 'KeyN') {
        jumpToNextUncaptured();
        return;
      }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        if (focusedSpot) {
          setFocusedSpot(null);
        } else {
          setPanX((p) => Math.max(-6, p - 2.5));
        }
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        if (focusedSpot) {
          setFocusedSpot(null);
        } else {
          setPanX((p) => Math.min(6, p + 2.5));
        }
      } else if (e.code === 'KeyQ' || e.code === 'ArrowUp') {
        goRoom(1);
      } else if (e.code === 'KeyE' && focusedSpot) {
        setFocusedSpot(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusedSpot, goRoom, jumpToNextUncaptured, onClose]);

  const activePhoto = DAMAGE_PHOTOS[focusedSpot ? focusedSpot.photoIndex : room.bgPhotoIndex];

  const inner = (
    <div
      className={
        embedded
          ? 'flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0b1019] text-white'
          : 'flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/14 bg-[#0b1019]/96 text-white shadow-2xl backdrop-blur-sm'
      }
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0b1019]/92 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-500/15 text-amber-300">
            <Home className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Woning Lucellestraat 23-1 · Foto-inspectie ({capturedCount}/{TOTAL_PHOTOS})
            </p>
            <h2 className="font-[var(--font-display)] text-base font-bold leading-tight sm:text-lg">
              {room.name} — <span className="font-normal text-slate-300">{room.subtitle}</span>
            </h2>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {capturedCount < TOTAL_PHOTOS && (nextUncapturedRoomIdx >= 0 || firstUncapturedInRoom) && (
            <button
              type="button"
              onClick={jumpToNextUncaptured}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
            >
              <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{activeRoomHasUncaptured ? 'Volgende foto [N]' : 'Volgende kamer [N]'}</span>
            </button>
          )}
          {!embedded && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/14 bg-white/5 px-3 text-xs font-semibold text-white transition hover:bg-white/15"
            >
              <DoorOpen className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>Naar buiten [Esc]</span>
            </button>
          )}
        </div>
      </div>

      {/* Room Navigation Tabs */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto border-b border-white/10 bg-[#0d131d] px-3 py-2">
        <div className="flex gap-1.5">
          {INTERIOR_ROOMS.map((r, i) => {
            const roomDone = r.spots.filter((s) => capturedSet.has(s.photoIndex)).length;
            const active = i === roomIdx;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setRoomIdx(i);
                  setFocusedSpot(null);
                  setPanX(0);
                  gameAudio.playTick(480 + i * 80);
                }}
                className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition ${
                  active
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                    : 'border-white/12 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span className="font-mono text-[10px] text-slate-400">[{i + 1}]</span>
                <span>{r.name.replace(/^\d+\.\s*/, '')}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                    roomDone === r.spots.length
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : 'bg-white/10 text-slate-200'
                  }`}
                >
                  {roomDone}/{r.spots.length}
                </span>
              </button>
            );
          })}
        </div>
        <span className="hidden shrink-0 font-mono text-[10px] text-slate-400 md:inline">
          A/D draaien · 1-3 kamer
        </span>
      </div>

      {/* Slim completion progress bar */}
      <div className="h-1 w-full bg-white/8">
        <div
          className={`h-full transition-all duration-300 ${
            capturedCount >= TOTAL_PHOTOS ? 'bg-emerald-400' : 'bg-amber-400'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Interactive Camera Viewfinder */}
      <div
        className={`relative min-h-[260px] flex-1 overflow-hidden bg-black transition-transform duration-150 sm:min-h-[380px] ${
          shutterRecoil ? 'scale-[0.992]' : 'scale-100'
        }`}
      >
        <img
          src={activePhoto.src}
          alt={activePhoto.caption}
          className="h-full max-h-[54dvh] w-full object-cover transition-transform duration-300 ease-out"
          style={{
            transform: focusedSpot
              ? 'scale(1.03)'
              : `scale(1.08) translateX(${panX}%)`,
          }}
        />

        {/* Subtle vignette, rule-of-thirds grid & camera reticle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at center, transparent 50%, rgba(0,0,0,0.62) 100%)',
          }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-20">
          <div className="absolute inset-y-0 left-1/3 w-px bg-white/50" />
          <div className="absolute inset-y-0 left-2/3 w-px bg-white/50" />
          <div className="absolute inset-x-0 top-1/3 h-px bg-white/50" />
          <div className="absolute inset-x-0 top-2/3 h-px bg-white/50" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-amber-200/45"
        >
          <Crosshair className="h-6 w-6" strokeWidth={1.5} />
        </div>

        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-lg border border-white/14 bg-[#0b1019]/80 px-2.5 py-1 font-mono text-[10px] text-amber-200 backdrop-blur-sm">
          <span className="h-2 w-2 rounded-full bg-rose-500" />
          <span>REC · LUCELLESTRAAT 23-1 · ISO 400 · f/2.8 · 1/125s</span>
        </div>
        <div className="pointer-events-none absolute right-3 top-3 rounded-lg border border-white/14 bg-[#0b1019]/80 px-2.5 py-1 font-mono text-[10px] text-slate-200 backdrop-blur-sm">
          FOTO {capturedCount}/{TOTAL_PHOTOS}
        </div>

        {/* Corner Viewfinder Brackets */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-5">
          <span className="absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-amber-300/80" />
          <span className="absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 border-amber-300/80" />
          <span className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-amber-300/80" />
          <span className="absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-amber-300/80" />
        </div>

        {/* Interactive Photo Hotspots (Room Overview Mode) */}
        {!focusedSpot &&
          room.spots.map((spot) => {
            const done = capturedSet.has(spot.photoIndex);
            const isNext = !done && firstUncapturedInRoom?.id === spot.id;
            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => snapPhoto(spot)}
                title={spot.hint}
                style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                className={`group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-lg border px-2.5 py-1.5 shadow-xl backdrop-blur-sm transition hover:scale-105 ${
                  done
                    ? 'border-emerald-400/80 bg-emerald-950/88 text-emerald-100'
                    : isNext
                    ? 'border-amber-300 bg-[#0b1019]/90 text-amber-100 ring-2 ring-amber-400/45'
                    : 'border-amber-400/65 bg-[#0b1019]/85 text-amber-200 hover:border-amber-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap">
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                  ) : (
                    <Camera className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  )}
                  <span>{spot.label}</span>
                </span>
              </button>
            );
          })}

        {/* Focused Photo Close-Up Overlay Controls */}
        {focusedSpot && (
          <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/55 bg-[#0b1019]/92 px-3.5 py-2.5 backdrop-blur-md">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] font-bold uppercase text-amber-300">
                {DAMAGE_PHOTOS[focusedSpot.photoIndex].label}
              </p>
              <p className="text-xs text-slate-100">
                {DAMAGE_PHOTOS[focusedSpot.photoIndex].caption}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFocusedSpot(null)}
              className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Terug naar kamer</span>
            </button>
          </div>
        )}

        {/* Room Prev/Next Side Arrows */}
        {!focusedSpot && (
          <>
            <button
              type="button"
              aria-label="Vorige kamer"
              onClick={() => goRoom(-1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg border border-white/14 bg-[#0b1019]/88 p-2 text-white backdrop-blur-sm transition hover:bg-white/15"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Volgende kamer"
              onClick={() => goRoom(1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg border border-white/14 bg-[#0b1019]/88 p-2 text-white backdrop-blur-sm transition hover:bg-white/15"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}

        {/* Camera Shutter Flash */}
        <AnimatePresence>
          {flash && (
            <motion.div
              initial={{ opacity: 0.92 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-none absolute inset-0 bg-white"
            />
          )}
        </AnimatePresence>
      </div>

      {/* Footer: Feedback + Captured Film Strip */}
      <div className="space-y-2.5 border-t border-white/10 bg-[#0d131d] px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs leading-relaxed text-amber-100">
            {focusedSpot ? lastFeedback : firstUncapturedInRoom ? `Tip: ${firstUncapturedInRoom.hint} — ${lastFeedback}` : lastFeedback}
          </p>
          {capturedCount >= TOTAL_PHOTOS && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              7/7 BEWIJS
            </span>
          )}
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {DAMAGE_PHOTOS.map((photo, idx) => {
            const done = capturedSet.has(idx);
            const isFocused = focusedSpot?.photoIndex === idx;
            return (
              <button
                key={photo.src}
                type="button"
                onClick={() => {
                  const targetRoomIdx = INTERIOR_ROOMS.findIndex((r) =>
                    r.spots.some((s) => s.photoIndex === idx)
                  );
                  if (targetRoomIdx >= 0) {
                    const spot = INTERIOR_ROOMS[targetRoomIdx].spots.find(
                      (s) => s.photoIndex === idx
                    )!;
                    setRoomIdx(targetRoomIdx);
                    snapPhoto(spot);
                  }
                }}
                title={photo.title}
                className={`relative h-12 w-16 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 transition ${
                  isFocused
                    ? 'border-amber-300 ring-2 ring-amber-400/40'
                    : done
                    ? 'border-emerald-400/80'
                    : 'border-white/15 opacity-60 hover:border-amber-300 hover:opacity-100'
                }`}
              >
                <img
                  src={photo.src}
                  alt={photo.title}
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-0.5 left-0.5 rounded bg-black/75 px-1 font-mono text-[10px] font-bold leading-tight text-white">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                {done ? (
                  <span className="absolute right-0.5 top-0.5 rounded-full bg-emerald-500 p-0.5 text-slate-950">
                    <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                  </span>
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-amber-200">
                    <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return inner;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Binnen in woning Lucellestraat 23-1"
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/90 safe-p-3 backdrop-blur-sm sm:safe-p-5"
    >
      {inner}
    </div>
  );
};
