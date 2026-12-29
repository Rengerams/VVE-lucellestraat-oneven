import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Music,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { gameAudio } from '../game/audio';
import { WORLD_ITEMS } from '../game/gameData';
import type { SavedGameState } from '../game/campaign';
import { assetUrl } from '../utils/assetUrl';

interface EpicIntroProps {
  muted: boolean;
  savedGame?: SavedGameState | null;
  onToggleMute: () => void;
  onStart: () => void;
  onStartNew?: () => void;
  onSkip: () => void;
  onOpenDossier: () => void;
}

const LOADING_QUIPS = [
  "Dak in 'goede staat' (2024) omkatten naar 'binnen 1 jaar vervangen' (2026)...",
  'Spookvolmacht van Woonfonds zoeken in de prullenbak van 2018...',
  '125 gestolen VanMoofs uit het souterrain tellen (85 + 40 = oeps)...',
  'Losse plank met schilderstape op het rietplafond van 23-1 plakken...',
  '0 Watt bergingslamp aansluiten zonder VvE-stroom te gebruiken...',
  "Deurdranger op hek nr. 1 'snel oppakken' (status: vastgelegd sinds 2025)...",
  'Bladzijde 4 van de notulen extra grondig blanco laten...',
  'Justen op 9 dec ontslaan en op 22 dec per ongeluk de 2e ALV laten tekenen...',
  'De rode leasebak van de penningmeester stationair laten ronken op de stoep...',
  'Filmkorrel, lenses flare en een dramatische regisseursblik over de ALV strooien...',
];

const LOADING_PHOTOS = [
  {
    src: assetUrl('/assets/aistudio/image_29e23d0b.png'),
    label: 'Lucellestraat 1–35',
    rotate: -6,
  },
  {
    src: assetUrl('/assets/aistudio/IMG_0271_3ad549ca.JPG'),
    label: '23-1: Plafondgat',
    rotate: 5,
  },
  {
    src: assetUrl('/assets/aistudio/IMG_0281_12e81c02.JPG'),
    label: '23-1: Muurscheur',
    rotate: -4,
  },
  {
    src: assetUrl('/assets/aistudio/IMG_6829_296e93d1.JPG'),
    label: '23-1: Standleiding',
    rotate: 7,
  },
];

interface TrailerSlide {
  id: string;
  src: string;
  kicker: string;
  title: string;
  quote: string;
  reality: string;
  stamp: string;
  stampColor: string;
  stickerLeft: string;
  stickerRight: string;
  tilt: number;
  sfx: () => void;
}

const TRAILER_SLIDES: TrailerSlide[] = [
  {
    id: 'facade',
    src: assetUrl('/assets/aistudio/image_29e23d0b.png'),
    kicker: 'AFLEVERING 1 · 2016–2027',
    title: 'Het Mooiste Complex van West',
    quote: '“Het dak is nog in goede staat.” — ALV 3 dec 2024',
    reality: '2 jaar later: € 75.000 dakmandaat wegens doorgeschroefd kaal bitumen.',
    stamp: 'ALLES OKE!',
    stampColor: 'bg-emerald-600 border-emerald-200 text-white',
    stickerLeft: 'EXCUUS: JUSTEN',
    stickerRight: '125 VANMOOFS',
    tilt: -2,
    sfx: () => gameAudio.playSlideWhistle(true),
  },
  {
    id: 'ceiling',
    src: assetUrl('/assets/aistudio/IMG_0271_3ad549ca.JPG'),
    kicker: 'AFLEVERING 2 · LUCELLESTRAAT 23-1',
    title: 'Luchtig Rietplafond boven de CV',
    quote: '“Gebreken welke er op dit moment niet zijn.” — Notulen 9 dec 2026',
    reality: 'Een gapend gat, zichtbare balklaag en één dapper stukje schilderstape.',
    stamp: 'JA HOOR!',
    stampColor: 'bg-red-600 border-amber-200 text-white',
    stickerLeft: '€ 4.906,36 CLAIM',
    stickerRight: 'BLZ. 4 BLANCO',
    tilt: 2,
    sfx: () => gameAudio.playBoing(),
  },
  {
    id: 'crack',
    src: assetUrl('/assets/aistudio/IMG_0281_12e81c02.JPG'),
    kicker: 'AFLEVERING 3 · KOZIJN & MUUR',
    title: 'Natuurlijke Ventilatie via de Scheur',
    quote: '“Goed punt voor de duurzaamheidscommissie!” — Voorzitter',
    reality: 'Onderzoek op kosten van de VvE? Met overgrote meerderheid weggestemd.',
    stamp: 'VERWORPEN!',
    stampColor: 'bg-red-700 border-red-200 text-amber-100',
    stickerLeft: 'GEEN VvE-STROOM',
    stickerRight: 'DEURDRANGER 2025',
    tilt: -1.5,
    sfx: () => gameAudio.playRubberStamp(),
  },
  {
    id: 'plaster',
    src: assetUrl('/assets/aistudio/IMG_6829_296e93d1.JPG'),
    kicker: 'AFLEVERING 4 · HET FINALE VERDICT',
    title: 'Tijd voor de Tweede ALV',
    quote: '“De VvE-bijdragen gaan pet 1 januari 2027 in.” — Echte typo!',
    reality: 'Verzamel alle bewijsstukken en zet Jansen VvE Beheer schaakmat.',
    stamp: 'TWEEDE ALV!',
    stampColor: 'bg-amber-500 border-stone-900 text-stone-950',
    stickerLeft: '54,23% QUORUM',
    stickerRight: 'ART. 5:126 BW',
    tilt: 2,
    sfx: () => gameAudio.playRecordScratch(),
  },
  {
    id: 'justen-comeback',
    src: assetUrl('/assets/aistudio/image_29e23d0b.png'),
    kicker: 'AFLEVERING 5 · PLOT TWIST 22 DEC 2026',
    title: 'DE GROTE TERUGKEER: Justen is terug!',
    quote: '“9 dec: niet meer in dienst.” → 22 dec: “Contactpersoon: Justen van Leeuwen”',
    reality: '13 dagen later tekent hij vrolijk Brief 7020 (met een bijna lege pagina 2 voor zijn solo-handtekening!).',
    stamp: 'HERREZEN!',
    stampColor: 'bg-teal-600 border-amber-200 text-white',
    stickerLeft: 'BLZ. 2 SOLO',
    stickerRight: 'OEPS GEERT!',
    tilt: -2.2,
    sfx: () => gameAudio.playFanfare(),
  },
];

const MARQUEE_QUOTES = [
  '“Het schoonmaakprogramma staat op de website”',
  '€ 75.000 dakmandaat in recordtijd afgehamerd',
  'Lamp in de berging? Graag, maar 0 Watt VvE-stroom!',
  'Nr. 3H krijgt medewerking · Nr. 23-1 krijgt VERWORPEN',
  '“De VvE-bijdragen zullen pet 1 januari 2027 ingaan”',
  'Blz. 4 van de notulen: 100% ambachtelijk leeg',
  'Tweede ALV 2019: maandag 11:00 uur in portiek 13/15',
  'Deurdranger hek nr. 1: al sinds 2025 “in behandeling”',
  'Meeuwen voeren met slachtafval? Officiële ALV-rel 2022',
  '€ 4.906,36 schadevergoeding: binnen 2 jaar of jammer dan',
  'De rode leasebak staat op de stoep — en hij kijkt terug',
  'Auto-Cinema: E om in te stappen, F om te toeteren',
  'Nieuwe filmmuziek: Leasebak (128 BPM pure frustratie)',
  'BREAKING: Justen is na 13 dagen terug op Brief 7020 (blz. 2 = solo-handtekening!)',
];

export const EpicIntro: React.FC<EpicIntroProps> = ({
  muted,
  savedGame,
  onToggleMute,
  onStart,
  onStartNew,
  onSkip,
  onOpenDossier,
}) => {
  const [stage, setStage] = useState<'loading' | 'trailer'>('loading');
  const [progress, setProgress] = useState(0);
  const [quipIndex, setQuipIndex] = useState(0);
  const [slideIndex, setSlideIndex] = useState(0);
  const [stampBump, setStampBump] = useState(0);
  const [soundUnlocked, setSoundUnlocked] = useState(false);
  const [introMusicOn, setIntroMusicOn] = useState(true);
  const [lastSfxLabel, setLastSfxLabel] = useState<string | null>(null);
  const soundUnlockedRef = useRef(false);
  const introMusicOnRef = useRef(true);

  // Sync refs for interval callbacks
  useEffect(() => {
    soundUnlockedRef.current = soundUnlocked;
  }, [soundUnlocked]);

  useEffect(() => {
    introMusicOnRef.current = introMusicOn;
  }, [introMusicOn]);

  // Preload trailer slide photos during loading screen so slide transitions never flash black
  useEffect(() => {
    const seen = new Set<string>();
    for (const slide of TRAILER_SLIDES) {
      if (seen.has(slide.src)) continue;
      seen.add(slide.src);
      const img = new Image();
      img.decoding = 'async';
      img.src = slide.src;
    }
  }, []);

  // Attempt to start goofy intro music immediately; unlock on very first user gesture if browser blocks autoplay
  useEffect(() => {
    if (!muted && introMusicOnRef.current) {
      gameAudio.startIntroMusic();
      if (gameAudio.isAudioUnlocked()) {
        setSoundUnlocked(true);
        soundUnlockedRef.current = true;
      }
    }

    const unlockAudio = () => {
      if (muted) return;
      setSoundUnlocked(true);
      soundUnlockedRef.current = true;
      if (introMusicOnRef.current) {
        gameAudio.startIntroMusic();
      }
    };

    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, [muted]);

  const handleToggleIntroMusic = () => {
    if (!soundUnlocked) {
      setSoundUnlocked(true);
      soundUnlockedRef.current = true;
      setIntroMusicOn(true);
      introMusicOnRef.current = true;
      if (muted) onToggleMute();
      gameAudio.startIntroMusic();
      gameAudio.playBoing();
      return;
    }
    const next = !introMusicOn;
    setIntroMusicOn(next);
    introMusicOnRef.current = next;
    if (next) {
      gameAudio.startIntroMusic();
    } else {
      gameAudio.stopMusic();
    }
  };

  // Loading progress loop (~2.8s total)
  useEffect(() => {
    if (stage !== 'loading') return;
    let current = 0;
    let advanceTimer: number | null = null;
    const timer = window.setInterval(() => {
      current = Math.min(100, current + 3.6);
      setProgress(current);
      if (soundUnlockedRef.current && Math.floor(current) % 18 === 0 && current < 95) {
        gameAudio.playTick(420 + current * 4.5);
      }
      if (current >= 100) {
        window.clearInterval(timer);
        if (soundUnlockedRef.current) {
          gameAudio.playRubberStamp();
        }
        advanceTimer = window.setTimeout(() => {
          setStage('trailer');
        }, 280);
      }
    }, 95);

    return () => {
      window.clearInterval(timer);
      if (advanceTimer !== null) window.clearTimeout(advanceTimer);
    };
  }, [stage]);

  // Rotate loading quips during loading stage
  useEffect(() => {
    if (stage !== 'loading') return;
    const quipTimer = window.setInterval(() => {
      setQuipIndex((prev) => (prev + 1) % LOADING_QUIPS.length);
    }, 760);
    return () => window.clearInterval(quipTimer);
  }, [stage]);

  // Auto-cycle trailer slides (~3.4s each)
  useEffect(() => {
    if (stage !== 'trailer') return;
    const slideTimer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % TRAILER_SLIDES.length);
      setStampBump((n) => n + 1);
    }, 3400);
    return () => window.clearInterval(slideTimer);
  }, [stage]);

  const unlockAndPlay = (label: string, fn: () => void) => {
    setSoundUnlocked(true);
    soundUnlockedRef.current = true;
    if (introMusicOnRef.current && !muted) {
      gameAudio.startIntroMusic();
    }
    setLastSfxLabel(label);
    fn();
    window.setTimeout(() => {
      setLastSfxLabel((curr) => (curr === label ? null : curr));
    }, 900);
  };

  const handleSelectSlide = (nextIdx: number) => {
    const wrapped = (nextIdx + TRAILER_SLIDES.length) % TRAILER_SLIDES.length;
    setSlideIndex(wrapped);
    setStampBump((n) => n + 1);
    if (soundUnlockedRef.current && !muted) {
      TRAILER_SLIDES[wrapped].sfx();
    }
  };

  const handleReplayLoading = () => {
    setProgress(0);
    setQuipIndex(0);
    setStage('loading');
    unlockAndPlay('Fluitje!', () => gameAudio.playSlideWhistle(false));
  };

  const handleStartClick = () => {
    setSoundUnlocked(true);
    soundUnlockedRef.current = true;
    onStart();
  };

  const activeSlide = TRAILER_SLIDES[slideIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0e1525] text-white select-none"
      style={{
        backgroundImage:
          'repeating-linear-gradient(-32deg, rgba(251,191,36,0.045) 0px, rgba(251,191,36,0.045) 28px, transparent 28px, transparent 64px)',
      }}
    >
      {/* Top thin amber/red construction hazard ribbon */}
      <div
        aria-hidden="true"
        className="h-2 w-full shrink-0"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, #f59e0b 0px, #f59e0b 16px, #111827 16px, #111827 32px)',
        }}
      />

      <AnimatePresence mode="wait">
        {stage === 'loading' ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.25 }}
            className="flex flex-1 flex-col items-center justify-between px-6 py-6 sm:py-10"
          >
            {/* Top label */}
            <div className="flex w-full max-w-5xl flex-wrap items-center justify-between gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-md border-2 border-amber-400 bg-amber-400/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300 sm:text-[11px]">
                <span>VvE LUCELLESTRAAT 1–35 · FILM LADEN</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleIntroMusic}
                  className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-3 py-1.5 text-xs font-bold transition-colors ${
                    introMusicOn && !muted
                      ? 'border-amber-400 bg-amber-400 text-stone-950 hover:bg-amber-300'
                      : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <Music className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {!soundUnlocked
                      ? 'Start muziek!'
                      : introMusicOn && !muted
                      ? 'Muziek aan'
                      : 'Muziek uit'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setStage('trailer')}
                  className="inline-flex items-center gap-1.5 rounded-lg border-2 border-amber-200 bg-amber-400 px-3.5 py-1.5 text-xs font-black uppercase tracking-wide text-stone-950 shadow-[2px_2px_0px_#b91c1c] hover:bg-amber-300"
                >
                  <Play className="h-3.5 w-3.5 fill-stone-950" aria-hidden="true" />
                  <span>Start nu</span>
                </button>
              </div>
            </div>

            {/* Center bouncing collage + headline */}
            <div className="flex w-full max-w-5xl flex-col items-center gap-6">
              <motion.div
                initial={{ y: -24, rotate: -2, scale: 0.92 }}
                animate={{ y: 0, rotate: -1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                className="text-center"
              >
                <p className="font-mono text-xs font-bold uppercase tracking-[0.26em] text-red-400">
                  ★ LUCELLESTRAAT EDITION ★
                </p>
                <h1 className="mt-1 font-[var(--font-display)] text-3xl font-black uppercase leading-tight tracking-tight text-amber-300 drop-shadow-[4px_4px_0px_#b91c1c] sm:text-5xl lg:text-6xl">
                  GRAND THEFT ONDERHOUD
                </h1>
                <p className="mt-2 text-sm font-semibold italic text-amber-100/90 sm:text-base">
                  Alles is mogelijk. Mits goedgekeurd door de ALV.
                </p>
              </motion.div>

              {/* Polaroid bouncing stack */}
              <div className="grid w-full max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                {LOADING_PHOTOS.map((photo, idx) => (
                  <motion.div
                    key={photo.src}
                    initial={{ opacity: 0, y: 30, rotate: photo.rotate * 2 }}
                    animate={{
                      opacity: 1,
                      y: [0, idx % 2 === 0 ? -10 : 8, 0],
                      rotate: [photo.rotate, photo.rotate * -0.6, photo.rotate],
                    }}
                    transition={{
                      opacity: { duration: 0.35, delay: idx * 0.08 },
                      y: { duration: 2 + idx * 0.25, repeat: Infinity, ease: 'easeInOut' },
                      rotate: { duration: 2.6 + idx * 0.2, repeat: Infinity, ease: 'easeInOut' },
                    }}
                    onClick={() => unlockAndPlay('BOING!', () => gameAudio.playBoing())}
                    className="cursor-pointer rounded-md border-4 border-white bg-white p-1.5 pb-4 text-stone-900 shadow-[6px_6px_0px_#000000]"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-stone-900">
                      <img
                        src={photo.src}
                        alt={photo.label}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <p className="mt-1.5 truncate text-center font-mono text-[10px] font-bold uppercase text-stone-800">
                      {photo.label}
                    </p>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Bottom progress bar & silly quip */}
            <div className="w-full max-w-2xl space-y-2.5">
              <div className="flex items-center justify-between gap-3 font-mono text-xs font-bold">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={quipIndex}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    className="truncate text-amber-200"
                  >
                    {LOADING_QUIPS[quipIndex]}
                  </motion.span>
                </AnimatePresence>
                <span className="shrink-0 text-amber-300 tabular-nums">
                  {Math.round(progress)}%
                </span>
              </div>

              <div className="h-5 w-full overflow-hidden rounded-full border-2 border-white bg-stone-950 p-0.5 shadow-[4px_4px_0px_#000000]">
                <motion.div
                  className="h-full rounded-full"
                  style={{
                    width: `${progress}%`,
                    backgroundImage:
                      'linear-gradient(90deg, #ef4444 0%, #f59e0b 55%, #10b981 100%)',
                  }}
                />
              </div>

              <p className="text-center font-mono text-[10px] uppercase tracking-widest text-slate-400">
                Tip: klik op een foto voor een boing-geluid
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="trailer"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="flex flex-1 flex-col justify-between overflow-hidden"
          >
            {/* Header Bar */}
            <header className="mx-auto flex w-full max-w-6xl shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-4 pb-2 sm:px-6">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-red-400 sm:text-xs">
                  LUCELLESTRAAT EDITION
                </p>
                <h1 className="font-[var(--font-display)] text-xl font-black uppercase leading-tight tracking-tight text-amber-300 drop-shadow-[3px_3px_0px_#b91c1c] sm:text-2xl lg:text-4xl">
                  GRAND THEFT ONDERHOUD
                </h1>
                <p className="text-[11px] font-medium italic text-amber-100/90 sm:text-xs">
                  Alles is mogelijk. Mits goedgekeurd door de ALV.
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleIntroMusic}
                  title="Alleen achtergrondmuziek aan/uit"
                  className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-3 py-1.5 text-xs font-bold transition-colors ${
                    introMusicOn && !muted
                      ? 'border-amber-400 bg-amber-400 text-stone-950 hover:bg-amber-300'
                      : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <Music className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {!soundUnlocked
                      ? 'Start muziek!'
                      : introMusicOn && !muted
                      ? 'Muziek aan'
                      : 'Muziek uit'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onOpenDossier}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border-2 border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dossier</span>
                </button>
                <button
                  type="button"
                  onClick={handleReplayLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg border-2 border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20"
                  title="Laadscherm opnieuw afspelen"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Laadscherm</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleMute}
                  title={muted ? 'Alle geluiden aanzetten' : 'Alle geluiden dempen (muziek + effecten)'}
                  className="inline-flex items-center gap-1.5 rounded-lg border-2 border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20"
                  aria-label={muted ? 'Alles aanzetten' : 'Alles dempen'}
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5 text-red-300" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  )}
                </button>
              </div>
            </header>

            {/* Main Trailer Showcase */}
            <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-5 overflow-y-auto px-4 py-2 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:overflow-hidden">
              {/* Left: Animated Photo Montage Card with Slamming Stamp */}
              <div className="relative flex flex-col items-center lg:col-span-7">
                <div className="relative w-full max-w-xl">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeSlide.id}
                      initial={{ opacity: 0, scale: 0.9, rotate: activeSlide.tilt * 3, x: 40 }}
                      animate={{ opacity: 1, scale: 1, rotate: activeSlide.tilt, x: 0 }}
                      exit={{ opacity: 0, scale: 0.92, rotate: -activeSlide.tilt * 2, x: -40 }}
                      transition={{ type: 'spring', stiffness: 280, damping: 22 }}
                      className="relative rounded-xl border-4 border-white bg-[#fffdf5] p-2.5 text-stone-900 shadow-[10px_10px_0px_#000000]"
                    >
                      {/* Photo */}
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md border-2 border-stone-900 bg-stone-950">
                        <img
                          src={activeSlide.src}
                          alt={activeSlide.title}
                          className="h-full w-full object-cover"
                        />

                        {/* Corner stickers */}
                        <span className="absolute top-2.5 left-2.5 -rotate-3 rounded border-2 border-stone-900 bg-amber-300 px-2 py-0.5 font-mono text-[10px] font-black uppercase text-stone-950 shadow-[2px_2px_0px_#000]">
                          {activeSlide.stickerLeft}
                        </span>
                        <span className="absolute bottom-2.5 left-2.5 rotate-2 rounded border-2 border-stone-900 bg-sky-300 px-2 py-0.5 font-mono text-[10px] font-black uppercase text-stone-950 shadow-[2px_2px_0px_#000]">
                          {activeSlide.stickerRight}
                        </span>

                        {/* Slamming Rubber Stamp */}
                        <motion.div
                          key={`${activeSlide.id}-${stampBump}`}
                          initial={{ scale: 2.8, rotate: -26, opacity: 0 }}
                          animate={{ scale: 1, rotate: -11, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 16, delay: 0.14 }}
                          className={`absolute top-5 right-4 rounded-md border-4 px-3 py-1.5 font-[var(--font-display)] text-lg font-black uppercase tracking-wider shadow-[4px_4px_0px_#000] sm:text-2xl ${activeSlide.stampColor}`}
                        >
                          {activeSlide.stamp}
                        </motion.div>
                      </div>

                      {/* Card Caption */}
                      <div className="mt-2.5 px-1">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-red-700">
                          {activeSlide.kicker}
                        </p>
                        <h2 className="font-[var(--font-display)] text-lg font-black text-stone-900 sm:text-xl">
                          {activeSlide.title}
                        </h2>
                        <p className="mt-0.5 text-xs italic text-stone-600">{activeSlide.quote}</p>
                        <p className="mt-1 text-xs font-semibold text-stone-900">
                          {activeSlide.reality}
                        </p>
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  {/* Carousel controls */}
                  <div className="mt-4 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleSelectSlide(slideIndex - 1)}
                      aria-label="Vorige foto"
                      className="rounded-lg border-2 border-white/30 bg-stone-900 p-1.5 text-white hover:bg-stone-800"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <div className="flex items-center gap-2">
                      {TRAILER_SLIDES.map((slide, idx) => (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => handleSelectSlide(idx)}
                          aria-label={`Toon dia ${idx + 1}: ${slide.title}`}
                          className={`h-3 rounded-full border-2 border-stone-900 transition-all ${
                            idx === slideIndex
                              ? 'w-8 bg-amber-400'
                              : 'w-3 bg-white/40 hover:bg-white/70'
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectSlide(slideIndex + 1)}
                      aria-label="Volgende foto"
                      className="rounded-lg border-2 border-white/30 bg-stone-900 p-1.5 text-white hover:bg-stone-800"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Right: Pitch, Wacky Soundboard & Big Start CTA */}
              <div className="flex flex-col gap-4 lg:col-span-5">
                <div className="rounded-xl border-3 border-amber-300 bg-[#172136] p-4 shadow-[6px_6px_0px_#000000]">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    De VvE-missie in 3D
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
                    Loop over het verouderde bitumen van Lucellestraat 1–35, bekijk dossierwoning{' '}
                    <strong className="text-amber-300">23-1</strong>, ontwijk vliegende excuses en
                    sleep alle{' '}
                    <strong className="text-emerald-300">bewijsstukken, foto&rsquo;s en notulen</strong>{' '}
                    naar het ALV-podium!
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-amber-100/90">
                    Bonus: de rode leasebak op de stoep heeft gevoelens en nodigt je uit voor een
                    auto-cinematische joyride. Stap in met E, toeter met F.
                  </p>
                </div>

                {/* Interactive Wacky Soundboard */}
                <div className="rounded-xl border-3 border-white/25 bg-[#172136] p-4 shadow-[6px_6px_0px_#000000]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      Gekke Geluidsknoppen
                    </span>
                    <span className="font-mono text-[10px] font-bold text-amber-300">
                      {lastSfxLabel ? `♪ ${lastSfxLabel}` : 'Klik & test!'}
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                    {[
                      {
                        label: 'Boing!',
                        color: 'bg-amber-400 text-stone-950 hover:bg-amber-300',
                        onClick: () => unlockAndPlay('BOING!', () => gameAudio.playBoing()),
                      },
                      {
                        label: 'Kras!',
                        color: 'bg-rose-500 text-white hover:bg-rose-400',
                        onClick: () => unlockAndPlay('SCRATCH!', () => gameAudio.playRecordScratch()),
                      },
                      {
                        label: 'Fluit!',
                        color: 'bg-sky-400 text-stone-950 hover:bg-sky-300',
                        onClick: () =>
                          unlockAndPlay('FWIEET!', () =>
                            gameAudio.playSlideWhistle(Math.random() > 0.35)
                          ),
                      },
                      {
                        label: 'Stempel!',
                        color: 'bg-red-600 text-white hover:bg-red-500',
                        onClick: () => {
                          setStampBump((n) => n + 1);
                          unlockAndPlay('KLAP!', () => gameAudio.playRubberStamp());
                        },
                      },
                      {
                        label: 'Tadaa!',
                        color: 'bg-emerald-400 text-stone-950 hover:bg-emerald-300',
                        onClick: () => unlockAndPlay('TA-DAAA!', () => gameAudio.playFanfare()),
                      },
                      {
                        label: 'Toeter!',
                        color: 'bg-orange-400 text-stone-950 hover:bg-orange-300',
                        onClick: () => unlockAndPlay('TOET TOET!', () => gameAudio.playCarHorn()),
                      },
                    ].map((btn) => (
                      <motion.button
                        key={btn.label}
                        type="button"
                        whileTap={{ scale: 0.9, y: 2 }}
                        onClick={btn.onClick}
                        className={`rounded-lg border-2 border-stone-950 px-1 py-2 text-[11px] font-black shadow-[2px_2px_0px_#000] transition-colors ${btn.color}`}
                      >
                        {btn.label}
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Primary Start CTA — Extra large & unmistakable */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.025 }}
                  whileTap={{ scale: 0.97, y: 3 }}
                  animate={{ boxShadow: ['0 0 0 0px rgba(251,191,36,0.55), 7px 7px 0px #b91c1c', '0 0 0 10px rgba(251,191,36,0), 7px 7px 0px #b91c1c'] }}
                  transition={{ boxShadow: { duration: 1.9, repeat: Infinity, ease: 'easeOut' } }}
                  onClick={handleStartClick}
                  className="group flex w-full cursor-pointer items-center justify-center gap-3.5 rounded-2xl border-4 border-stone-950 bg-amber-400 px-7 py-5 text-stone-950 transition-colors hover:bg-amber-300 sm:py-6"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-3 border-stone-950 bg-white shadow-[2px_2px_0px_#000] transition-transform group-hover:scale-105 sm:h-14 sm:w-14">
                    <Play className="ml-0.5 h-6 w-6 fill-stone-950 sm:h-7 sm:w-7" aria-hidden="true" />
                  </span>
                  <span className="flex flex-col items-start text-left">
                    <span className="font-[var(--font-display)] text-2xl font-black uppercase leading-none tracking-wide sm:text-3xl">
                      {savedGame && (savedGame.collectedIds.length > 0 || savedGame.score > 0)
                        ? 'Hervat spel'
                        : 'Start het spel'}
                    </span>
                    <span className="mt-1 font-mono text-[11px] font-bold uppercase tracking-wider text-stone-900/85 sm:text-xs">
                      {savedGame && (savedGame.collectedIds.length > 0 || savedGame.score > 0)
                        ? `${savedGame.collectedIds.length}/${WORLD_ITEMS.length} gevonden · ${savedGame.score} ptn · met muziek`
                        : '3D-stad Lucellestraat · met muziek'}
                    </span>
                  </span>
                </motion.button>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onSkip}
                      className="rounded-lg border-2 border-white/20 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-white/15"
                    >
                      Ga naar 3D-overzicht
                    </button>
                    {savedGame && (savedGame.collectedIds.length > 0 || savedGame.score > 0) && onStartNew && (
                      <button
                        type="button"
                        onClick={() => {
                          setSoundUnlocked(true);
                          soundUnlockedRef.current = true;
                          onStartNew();
                        }}
                        className="rounded-lg border-2 border-white/20 bg-white/5 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-white/15"
                      >
                        Nieuwe ronde
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onOpenDossier}
                    className="inline-flex sm:hidden items-center gap-1.5 rounded-lg border-2 border-white/20 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-white/15"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Dossier</span>
                  </button>
                </div>
              </div>
            </main>

            {/* Bottom Scrolling Marquee Ticker */}
            <div className="shrink-0 overflow-hidden border-t-2 border-amber-400 bg-red-700 py-2">
              <motion.div
                className="flex w-max items-center gap-8 whitespace-nowrap font-mono text-xs font-black uppercase tracking-wider text-amber-200"
                animate={{ x: ['0%', '-50%'] }}
                transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
              >
                {[...MARQUEE_QUOTES, ...MARQUEE_QUOTES].map((quote, idx) => (
                  <span key={`${quote}-${idx}`} className="inline-flex items-center gap-8">
                    <span>{quote}</span>
                    <span aria-hidden="true" className="text-white">
                      ★
                    </span>
                  </span>
                ))}
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
