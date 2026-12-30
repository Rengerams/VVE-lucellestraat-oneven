import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Home,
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
  const [lastFeedback, setLastFeedback] = useState<string>(
    'Welkom binnen in Lucellestraat 23-1! Klik op de gele camera-markers om schadebewijs te fotograferen.'
  );
  const [panX, setPanX] = useState(0);

  const room = INTERIOR_ROOMS[roomIdx];
  const capturedSet = new Set(capturedIndices);
  const { scheduleTimeout: safeTimeout } = useSafeTimers();

  const snapPhoto = useCallback(
    (spot: InteriorSpot) => {
      setFlash(true);
      safeTimeout(() => setFlash(false), 180);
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
  }, [focusedSpot, goRoom, onClose]);

  const activePhoto = DAMAGE_PHOTOS[focusedSpot ? focusedSpot.photoIndex : room.bgPhotoIndex];

  const inner = (
    <div
      className={
        embedded
          ? 'flex min-h-0 flex-1 flex-col overflow-hidden bg-[#10141c] text-white'
          : 'flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border-2 border-amber-400/70 bg-[#10141c] text-white shadow-2xl'
      }
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#151b26] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300">
            <Home className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Woning Lucellestraat 23-1 · Foto-inspectie ({capturedSet.size}/{TOTAL_PHOTOS})
            </p>
            <h2 className="font-[var(--font-display)] text-base font-bold leading-tight sm:text-lg">
              {room.name} — <span className="font-normal text-slate-300">{room.subtitle}</span>
            </h2>
          </div>
        </div>
        {!embedded && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15"
          >
            <DoorOpen className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span>Naar buiten [Esc]</span>
          </button>
        )}
      </div>

        {/* Room Navigation Tabs */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-white/10 bg-[#0d1118] px-3 py-2">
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
                className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span>{r.name}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                    roomDone === r.spots.length
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {roomDone}/{r.spots.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Interactive Camera Viewfinder */}
        <div className="relative min-h-[260px] flex-1 overflow-hidden bg-black sm:min-h-[380px]">
          <img
            src={activePhoto.src}
            alt={activePhoto.caption}
            className="h-full w-full max-h-[54dvh] object-cover transition-transform duration-300 ease-out"
            style={{
              transform: focusedSpot
                ? 'scale(1.03)'
                : `scale(1.08) translateX(${panX}%)`,
            }}
          />

          {/* Subtle vignette & camera reticle */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, transparent 52%, rgba(0,0,0,0.58) 100%)',
            }}
          />
          <div className="pointer-events-none absolute left-3 top-3 rounded bg-black/65 px-2 py-1 font-mono text-[10px] text-amber-300">
            REC ● LUCELLESTRAAT 23-1 · ISO 400 · 18-12-2026
          </div>

          {/* Corner Viewfinder Brackets */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-5">
            <span className="absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-amber-300/75" />
            <span className="absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 border-amber-300/75" />
            <span className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-amber-300/75" />
            <span className="absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 border-amber-300/75" />
          </div>

          {/* Interactive Photo Hotspots (Room Overview Mode) */}
          {!focusedSpot &&
            room.spots.map((spot) => {
              const done = capturedSet.has(spot.photoIndex);
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => snapPhoto(spot)}
                  style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                  className={`group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border-2 px-2.5 py-1.5 shadow-xl backdrop-blur-sm transition hover:scale-110 ${
                    done
                      ? 'border-emerald-300 bg-emerald-950/85 text-emerald-100'
                      : 'animate-pulse border-amber-300 bg-black/80 text-amber-200'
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
            <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/60 bg-black/85 px-3.5 py-2.5 backdrop-blur-md">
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
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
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
                className="absolute left-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-full border border-white/20 bg-black/60 p-2 text-white transition hover:bg-black/85"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Volgende kamer"
                onClick={() => goRoom(1)}
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-full border border-white/20 bg-black/60 p-2 text-white transition hover:bg-black/85"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </>
          )}

          {/* Camera Shutter Flash */}
          <AnimatePresence>
            {flash && (
              <motion.div
                initial={{ opacity: 0.95 }}
                animate={{ opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-none absolute inset-0 bg-white"
              />
            )}
          </AnimatePresence>
        </div>

        {/* Footer: Feedback + Captured Film Strip */}
        <div className="space-y-2.5 border-t border-white/10 bg-[#121722] px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs leading-relaxed text-amber-100">{lastFeedback}</p>
            {capturedSet.size >= TOTAL_PHOTOS && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                7/7 BEWIJS
              </span>
            )}
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {DAMAGE_PHOTOS.map((photo, idx) => {
              const done = capturedSet.has(idx);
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
                  className={`relative h-12 w-16 shrink-0 cursor-pointer overflow-hidden rounded border-2 transition ${
                    done
                      ? 'border-emerald-400'
                      : 'border-white/15 opacity-55 hover:border-amber-300 hover:opacity-100'
                  }`}
                >
                  <img
                    src={photo.src}
                    alt={photo.title}
                    className="h-full w-full object-cover"
                  />
                  {done ? (
                    <span className="absolute right-0.5 top-0.5 rounded-full bg-emerald-500 p-0.5 text-slate-950">
                      <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                    </span>
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-amber-200">
                      <ZoomIn className="h-3 w-3" aria-hidden="true" />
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
