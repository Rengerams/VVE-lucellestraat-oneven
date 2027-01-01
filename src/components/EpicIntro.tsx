import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Gamepad2,
  MessageSquareQuote,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion, type Transition } from 'motion/react';
import { gameAudio } from '../game/audio';
import { WORLD_ITEMS } from '../game/gameData';
import { assetUrl } from '../utils/assetUrl';
import type { SavedGameState } from '../game/campaign';

interface EpicIntroProps {
  muted: boolean;
  sceneReady: boolean;
  savedGame?: SavedGameState | null;
  lang?: 'en' | 'nl';
  onToggleLang?: () => void;
  onToggleMute: () => void;
  onStart: () => void;
  onStartNew?: () => void;
  onOpenDossier: () => void;
  onOpenPoll?: () => void;
  onOpenArena?: () => void;
}

interface LocalizedText {
  en: string;
  nl: string;
}

interface TrailerSlide {
  id: string;
  src: string;
  chapter: LocalizedText;
  title: LocalizedText;
  quote: LocalizedText;
  reality: LocalizedText;
  stamp: LocalizedText;
  stampClass: string;
  sfxLabel: string;
  sfx: () => void;
}

const TRAILER_SLIDES: TrailerSlide[] = [
  {
    id: 'facade',
    src: assetUrl('/assets/aistudio/image_29e23d0b.png'),
    chapter: { en: '01 · 2016–2027', nl: '01 · 2016–2027' },
    title: { en: 'The pride of Amsterdam-West', nl: 'De trots van Amsterdam-West' },
    quote: {
      en: '“The roof is still in good condition.” — ALV Dec 3, 2024',
      nl: '“Het dak verkeert nog in goede staat.” — ALV 3 dec 2024',
    },
    reality: {
      en: 'Two years later, a €75,000 roof mandate lands for screwed-through bitumen.',
      nl: 'Twee jaar later ligt er plots een € 75.000 dakmandaat voor doorgeschroefd bitumen.',
    },
    stamp: { en: 'All Good!', nl: 'Oke!' },
    stampClass: 'border-emerald-200/80 bg-emerald-700/90 text-white',
    sfxLabel: 'Whistle',
    sfx: () => gameAudio.playSlideWhistle(true),
  },
  {
    id: 'ceiling',
    src: assetUrl('/assets/aistudio/IMG_0271_3ad549ca.JPG'),
    chapter: { en: '02 · Lucellestraat 23-1', nl: '02 · Lucellestraat 23-1' },
    title: { en: 'Open-air reed ceiling above the boiler', nl: 'Openlucht-rietplafond boven de ketel' },
    quote: {
      en: '“Defects that do not exist at this time.” — Minutes Dec 9, 2026',
      nl: '“Gebreken die er op dit moment niet zijn.” — Notulen 9 dec 2026',
    },
    reality: {
      en: 'Exposed rafters, a gaping hole, and one brave strip of painter’s tape.',
      nl: 'Blote dakbalken, een gapend gat en één dapper stukje schilderstape.',
    },
    stamp: { en: 'Sure!', nl: 'Vast!' },
    stampClass: 'border-amber-200/80 bg-red-700/90 text-white',
    sfxLabel: 'Boing',
    sfx: () => gameAudio.playBoing(),
  },
  {
    id: 'crack',
    src: assetUrl('/assets/aistudio/IMG_0281_12e81c02.JPG'),
    chapter: { en: '03 · Frame & wall', nl: '03 · Kozijn & muur' },
    title: { en: 'Natural ventilation via wall crack', nl: 'Natuurlijke ventilatie via muurscheur' },
    quote: {
      en: '“Good point for the sustainability committee!” — Chair',
      nl: '“Goed punt voor de duurzaamheidscommissie!” — Voorzitter',
    },
    reality: {
      en: 'An independent VvE-funded inspection was voted down on the spot.',
      nl: 'Een onafhankelijk bouwkundig onderzoek op VvE-kosten werd direct weggestemd.',
    },
    stamp: { en: 'Rejected', nl: 'Verworpen' },
    stampClass: 'border-red-200/80 bg-red-800/95 text-amber-100',
    sfxLabel: 'Stamp',
    sfx: () => gameAudio.playRubberStamp(),
  },
  {
    id: 'plaster',
    src: assetUrl('/assets/aistudio/IMG_6829_296e93d1.JPG'),
    chapter: { en: '04 · Second ALV', nl: '04 · Tweede ALV' },
    title: { en: 'Time for the deciding round', nl: 'Tijd voor de beslissende ronde' },
    quote: {
      en: '“Fees take effect pet January 1, 2027.” — Original typo',
      nl: '“Bijdragen gaan in pet 1 januari 2027.” — Originele typefout',
    },
    reality: {
      en: 'Gather the minutes, damage photos, and Hageman report for the ALV podium.',
      nl: 'Verzamel notulen, schadefoto’s en het Hageman-rapport voor de ALV-tafel.',
    },
    stamp: { en: 'Second ALV', nl: 'Tweede ALV' },
    stampClass: 'border-stone-900 bg-amber-400 text-stone-950',
    sfxLabel: 'Scratch',
    sfx: () => gameAudio.playRecordScratch(),
  },
  {
    id: 'justen-comeback',
    src: assetUrl('/assets/aistudio/image_29e23d0b.png'),
    chapter: { en: '05 · Plot twist Dec 22, 2026', nl: '05 · Plottwist 22 dec 2026' },
    title: { en: 'The “great return” of Justen', nl: 'De “grote comeback” van Justen' },
    quote: {
      en: 'Dec 9: “no longer employed.” → Dec 22: “Contact: Justen van Leeuwen”',
      nl: '9 dec: “niet meer werkzaam.” → 22 dec: “Contactpersoon: Justen van Leeuwen”',
    },
    reality: {
      en: 'Not actually back — Geert just grabbed Justen’s old letterhead on Letter 7020 (with a 90% blank page 2).',
      nl: 'Niet echt terug natuurlijk — Geert pakte gewoon het verkeerde briefpapier voor Brief 7020 (mét blanco blad 2).',
    },
    stamp: { en: 'Wrong Template!', nl: 'Verkeerd papier!' },
    stampClass: 'border-amber-200/80 bg-teal-700/95 text-white',
    sfxLabel: 'Fanfare',
    sfx: () => gameAudio.playFanfare(),
  },
];

interface CreditEntry {
  name: LocalizedText;
  role: LocalizedText;
}

interface CreditAnimationDef {
  initial: Record<string, string | number>;
  animate: Record<string, string | number>;
  exit: Record<string, string | number>;
  transition: Transition;
}

const EASE_CUBIC: [number, number, number, number] = [0.16, 1, 0.3, 1];
const EASE_SMOOTH: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EASE_BOUNCE: [number, number, number, number] = [0.34, 1.56, 0.64, 1];

const CREDIT_ANIMATIONS: CreditAnimationDef[] = [
  // 0: Geert Bolsenbroek — Cinematic Executive Blur-Zoom
  {
    initial: { opacity: 0, scale: 1.24, filter: 'blur(14px)', y: -10 },
    animate: { opacity: 1, scale: 1, filter: 'blur(0px)', y: 0 },
    exit: { opacity: 0, scale: 0.9, filter: 'blur(16px)', y: 10 },
    transition: { duration: 0.85, ease: EASE_CUBIC },
  },
  // 1: Raymond Damen — Executive Horizontal Lateral Glide
  {
    initial: { opacity: 0, x: -50, filter: 'blur(12px)' },
    animate: { opacity: 1, x: 0, filter: 'blur(0px)' },
    exit: { opacity: 0, x: 50, filter: 'blur(14px)' },
    transition: { duration: 0.8, ease: EASE_SMOOTH },
  },
  // 2: Robert Lucas — Slam Spotlight Stamp
  {
    initial: { opacity: 0, scale: 1.35, rotate: -4, filter: 'blur(10px)', y: -20 },
    animate: { opacity: 1, scale: 1, rotate: 0, filter: 'blur(0px)', y: 0 },
    exit: { opacity: 0, scale: 1.15, rotate: 3, filter: 'blur(12px)', y: -16 },
    transition: { duration: 0.78, ease: EASE_CUBIC },
  },
  // 3: T. Soomers — Phantom Blank Page Letter-Tracking Dissolve
  {
    initial: { opacity: 0, letterSpacing: '0.24em', filter: 'blur(16px)', scale: 0.92 },
    animate: { opacity: 1, letterSpacing: '0em', filter: 'blur(0px)', scale: 1 },
    exit: { opacity: 0, letterSpacing: '0.28em', filter: 'blur(18px)', scale: 1.05 },
    transition: { duration: 0.9, ease: EASE_CUBIC },
  },
  // 4: Justen van Leeuwen — Comeback Spring Bounce
  {
    initial: { opacity: 0, y: 36, rotate: 4, filter: 'blur(12px)', scale: 0.85 },
    animate: { opacity: 1, y: 0, rotate: 0, filter: 'blur(0px)', scale: 1 },
    exit: { opacity: 0, y: 26, rotate: -3, filter: 'blur(14px)', scale: 0.92 },
    transition: { duration: 0.85, ease: EASE_BOUNCE },
  },
  // 5: Renger Vegting — Forensic Investigator Horizontal Sweep
  {
    initial: { opacity: 0, x: 55, filter: 'blur(10px)', scale: 0.95 },
    animate: { opacity: 1, x: 0, filter: 'blur(0px)', scale: 1 },
    exit: { opacity: 0, x: -55, filter: 'blur(14px)', scale: 0.95 },
    transition: { duration: 0.8, ease: EASE_CUBIC },
  },
  // 6: Coen (35-3) — Technical Elevator Riser
  {
    initial: { opacity: 0, y: 40, filter: 'blur(12px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    exit: { opacity: 0, y: -40, filter: 'blur(14px)' },
    transition: { duration: 0.85, ease: EASE_CUBIC },
  },
  // 7: Buurman 31-1 — Retroactive Tilt & Sway
  {
    initial: { opacity: 0, rotate: -6, scale: 1.14, filter: 'blur(10px)', y: 18 },
    animate: { opacity: 1, rotate: 0, scale: 1, filter: 'blur(0px)', y: 0 },
    exit: { opacity: 0, rotate: 5, scale: 0.88, filter: 'blur(12px)', y: -18 },
    transition: { duration: 0.8, ease: EASE_SMOOTH },
  },
  // 8: Bewoner 3H — 0-Watt Battery Flash & Glow
  {
    initial: { opacity: 0, scale: 0.8, filter: 'blur(16px) brightness(2)' },
    animate: { opacity: 1, scale: 1, filter: 'blur(0px) brightness(1)' },
    exit: { opacity: 0, scale: 0.88, filter: 'blur(14px) brightness(0.5)' },
    transition: { duration: 0.85, ease: EASE_CUBIC },
  },
  // 9: Mevrouw Meeuw — Roof Flyover Diagonals
  {
    initial: { opacity: 0, x: -45, y: -26, rotate: -4, filter: 'blur(10px)' },
    animate: { opacity: 1, x: 0, y: 0, rotate: 0, filter: 'blur(0px)' },
    exit: { opacity: 0, x: 45, y: -26, rotate: 4, filter: 'blur(14px)' },
    transition: { duration: 0.9, ease: EASE_CUBIC },
  },
  // 10: De Rode Leasebak — Turbo Drift Acceleration
  {
    initial: { opacity: 0, x: -60, scale: 0.74, filter: 'blur(14px)' },
    animate: { opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, x: 70, scale: 1.28, filter: 'blur(16px)' },
    transition: { duration: 0.8, ease: EASE_CUBIC },
  },
];

const OPENING_CREDITS: CreditEntry[] = [
  {
    name: { en: 'Geert Bolsenbroek', nl: 'Geert Bolsenbroek' },
    role: {
      en: '“Make me available” · Jansen VvE Beheer',
      nl: '“Maak me beschikbaar” · Jansen VvE Beheer',
    },
  },
  {
    name: { en: 'Raymond Damen', nl: 'Raymond Damen' },
    role: {
      en: 'Head of Dismissal Department',
      nl: 'Hoofd Afdeling Afwimpeling',
    },
  },
  {
    name: { en: 'Robert Lucas', nl: 'Robert Lucas' },
    role: {
      en: 'Master pimp of the VVE',
      nl: 'Master pimp of de VVE',
    },
  },
  {
    name: { en: 'T. Soomers', nl: 'T. Soomers' },
    role: {
      en: 'Master of the blank page 4',
      nl: 'Meester van de blanco pagina 4',
    },
  },
  {
    name: { en: 'Justen van Leeuwen', nl: 'Justen van Leeuwen' },
    role: {
      en: 'Former employee (Still on Geert’s letterhead)',
      nl: 'Oud-medewerker (Nog op Geerts verkeerde briefpapier)',
    },
  },
  {
    name: { en: 'Renger Vegting', nl: 'Renger Vegting' },
    role: {
      en: 'Dossier hunter & roof inspector',
      nl: 'Dossierjager & dakinspecteur',
    },
  },
  {
    name: { en: 'Coen (35-3)', nl: 'Coen (35-3)' },
    role: { en: 'Technical Committee', nl: 'Technische Commissie' },
  },
  {
    name: { en: 'Neighbor 31-1', nl: 'Buurman 31-1' },
    role: {
      en: 'Master of retroactive approval',
      nl: 'Kampioen goedkeuring achteraf',
    },
  },
  {
    name: { en: 'Resident 3H', nl: 'Bewoner 3H' },
    role: {
      en: '0 Watt VvE power · Battery pioneer',
      nl: '0 Watt VvE-stroom · Accupionier',
    },
  },
  {
    name: { en: 'Mrs. Seagull', nl: 'Mevrouw Meeuw' },
    role: { en: 'Roof-watcher since 2022', nl: 'Dakwacht sinds 2022' },
  },
  {
    name: { en: 'The Red Lease Car', nl: 'De Rode Leasebak' },
    role: {
      en: 'Equipped with proxy & spoiler',
      nl: 'Voorzien van volmacht & spoiler',
    },
  },
];

export const EpicIntro: React.FC<EpicIntroProps> = ({
  muted,
  sceneReady,
  savedGame,
  lang = 'nl',
  onToggleLang,
  onToggleMute,
  onStart,
  onStartNew,
  onOpenDossier,
  onOpenPoll,
  onOpenArena,
}) => {
  const en = lang === 'en';
  const [slideIndex, setSlideIndex] = useState(0);
  const [creditIndex, setCreditIndex] = useState(0);
  const [soundUnlocked, setSoundUnlocked] = useState(false);
  const [lastSfx, setLastSfx] = useState<string | null>(null);
  const [loadPct, setLoadPct] = useState(18);
  const [slamKey, setSlamKey] = useState(0);
  const soundUnlockedRef = useRef(false);

  const hasSave = Boolean(
    savedGame && (savedGame.collectedIds.length > 0 || savedGame.score > 0)
  );

  useEffect(() => {
    TRAILER_SLIDES.forEach((slide) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = assetUrl(slide.src);
    });
  }, []);

  useEffect(() => {
    if (sceneReady) {
      setLoadPct(100);
      return;
    }
    const id = window.setInterval(() => {
      setLoadPct((prev) => (prev < 88 ? prev + (92 - prev) * 0.12 : prev));
    }, 120);
    return () => window.clearInterval(id);
  }, [sceneReady]);

  useEffect(() => {
    if (!muted) {
      gameAudio.startIntroMusic();
      if (gameAudio.isAudioUnlocked()) {
        setSoundUnlocked(true);
        soundUnlockedRef.current = true;
      }
    }

    const unlockOnFirstGesture = () => {
      if (muted) return;
      soundUnlockedRef.current = true;
      setSoundUnlocked(true);
      gameAudio.startIntroMusic();
    };

    window.addEventListener('pointerdown', unlockOnFirstGesture, { once: true });
    window.addEventListener('keydown', unlockOnFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnFirstGesture);
      window.removeEventListener('keydown', unlockOnFirstGesture);
    };
  }, [muted]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % TRAILER_SLIDES.length);
    }, 5200);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setCreditIndex((prev) => (prev >= OPENING_CREDITS.length - 1 ? 0 : prev + 1));
    }, 3800);
    return () => window.clearTimeout(id);
  }, [creditIndex]);

  const unlockAudio = () => {
    soundUnlockedRef.current = true;
    setSoundUnlocked(true);
    if (muted) onToggleMute();
    gameAudio.startIntroMusic();
  };

  const handleSelectSlide = (nextIdx: number) => {
    const wrapped = (nextIdx + TRAILER_SLIDES.length) % TRAILER_SLIDES.length;
    setSlideIndex(wrapped);
    const chosen = TRAILER_SLIDES[wrapped];
    if (!muted) {
      soundUnlockedRef.current = true;
      setSoundUnlocked(true);
      gameAudio.startIntroMusic();
      chosen.sfx();
      setLastSfx(chosen.sfxLabel);
      window.setTimeout(() => {
        setLastSfx((curr) => (curr === chosen.sfxLabel ? null : curr));
      }, 1100);
    }
  };

  const handleToggleSound = () => {
    if (muted) {
      unlockAudio();
      gameAudio.playBoing();
      return;
    }
    if (!soundUnlocked) {
      unlockAudio();
      gameAudio.playFanfare();
      return;
    }
    onToggleMute();
  };

  const handleStartClick = () => {
    soundUnlockedRef.current = true;
    setSoundUnlocked(true);
    onStart();
  };

  const handleKeyDownStart = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') handleSelectSlide(slideIndex + 1);
    if (e.key === 'ArrowLeft') handleSelectSlide(slideIndex - 1);
  };

  const activeSlide = TRAILER_SLIDES[slideIndex];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.02 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      onKeyDown={handleKeyDownStart}
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-x-hidden overflow-y-auto overscroll-contain text-white select-none"
    >
      {/* Atmospheric scrim over the live orbiting 3D Lucellestraat scene */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-r from-[#0a0f18]/92 via-[#0a0f18]/74 to-[#0a0f18]/52 backdrop-blur-[2px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-t from-[#0a0f18]/85 via-transparent to-[#0a0f18]/55"
      />

      {/* Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between gap-2 pl-[max(1.5rem,env(safe-area-inset-left))] pr-[max(1.5rem,env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))] pb-3 sm:gap-8 sm:px-10 sm:pt-6 sm:pb-4">
        <div className="relative shrink-0">
          <motion.span
            key={`impact-${slamKey}`}
            aria-hidden="true"
            initial={{ opacity: 0, scaleX: 0.35, scaleY: 0.4 }}
            animate={{ opacity: [0, 0, 0.55, 0], scaleX: [0.35, 0.5, 1.16, 1.3], scaleY: [0.4, 0.4, 1, 1.2] }}
            transition={{ duration: 0.85, times: [0, 0.36, 0.46, 1], ease: 'easeOut' }}
            className="pointer-events-none absolute -inset-x-3 -bottom-2.5 h-3 origin-center rounded-full bg-amber-300/35 blur-md"
          />

          <motion.button
            key={`file-${slamKey}`}
            type="button"
            onClick={() => {
              setSlamKey((k) => k + 1);
              if (!muted && soundUnlockedRef.current) {
                gameAudio.playRubberStamp();
              }
            }}
            aria-label={
              en
                ? 'VvE-OS, 2027 Edition (click to slam stamp again)'
                : 'VvE-OS, 2027 Editie (klik om opnieuw te laten landen)'
            }
            initial={{
              y: -92,
              scale: 1.34,
              scaleY: 1.12,
              rotate: -6.5,
              opacity: 0,
              boxShadow: '0 44px 55px rgba(0,0,0,0.72), 0 12px 0 rgba(15,23,42,0.5)',
            }}
            animate={{
              y: [null, 4, -2, 0],
              scale: [null, 0.99, 1.015, 1],
              scaleY: [null, 0.88, 1.03, 1],
              rotate: [null, -0.8, 0.3, 0],
              opacity: [0, 1, 1, 1],
              boxShadow: [
                '0 44px 55px rgba(0,0,0,0.72), 0 3px 0 #e2e8f0, 0 5px 0 #94a3b8, 0 7px 0 #475569',
                '0 2px 6px rgba(0,0,0,0.9), 0 3px 0 #e2e8f0, 0 5px 0 #94a3b8, 0 7px 0 #475569',
                '0 12px 24px rgba(0,0,0,0.65), 0 3px 0 #e2e8f0, 0 5px 0 #94a3b8, 0 7px 0 #475569',
                '0 10px 24px rgba(0,0,0,0.6), 0 3px 0 #e2e8f0, 0 5px 0 #94a3b8, 0 7px 0 #475569',
              ],
            }}
            transition={{
              duration: 0.72,
              delay: slamKey === 0 ? 0.14 : 0,
              times: [0, 0.44, 0.68, 1],
              ease: [0.22, 1, 0.36, 1],
            }}
            whileHover={{ y: -2, rotate: 0, scale: 1.02 }}
            whileTap={{ y: 2, scaleY: 0.94, rotate: 0 }}
            className="group relative flex origin-bottom cursor-pointer items-center gap-1.5 rounded-sm border-2 border-stone-900 bg-[#f7f2e4] px-2.5 py-1.5 text-stone-950 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:gap-3 sm:px-4 sm:py-2.5"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1.5 bg-amber-400"
            />
            <span className="pl-1 font-[var(--font-display)] text-sm font-bold leading-none tracking-[-0.02em] text-stone-950 sm:text-2xl">
              VvE-OS
            </span>
            <motion.span
              key={`stamp-${slamKey}`}
              initial={{ opacity: 0, scale: 1.6, rotate: 0 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{
                duration: 0.24,
                delay: slamKey === 0 ? 0.56 : 0.36,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="hidden border-2 border-red-800 bg-red-700 px-1.5 py-0.5 font-mono text-[10px] font-black leading-none tracking-wider text-amber-100 uppercase shadow-sm sm:inline-block sm:px-2 sm:py-1 sm:text-[11px]"
            >
              {en ? '2027 Edition' : 'Editie 2027'}
            </motion.span>
          </motion.button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenArena && (
            <button
              type="button"
              onClick={onOpenArena}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-white/14 bg-[#0b1019]/88 px-3 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 shadow-lg backdrop-blur-sm transition-colors hover:border-emerald-400/50 hover:bg-[#141c2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Trophy className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
              <span className="hidden sm:inline">Hall of Fame</span>
            </button>
          )}
          {onOpenPoll && (
            <button
              type="button"
              onClick={onOpenPoll}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-white/14 bg-[#0b1019]/88 px-3 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 shadow-lg backdrop-blur-sm transition-colors hover:border-amber-400/50 hover:bg-[#141c2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <MessageSquareQuote className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
              <span className="sm:hidden">{en ? 'Poll' : 'Peiling'}</span>
              <span className="hidden sm:inline">
                {en ? 'Owner Poll & Form' : 'Eigenarenpeiling'}
              </span>
            </button>
          )}
          {onToggleLang && (
            <button
              type="button"
              onClick={onToggleLang}
              aria-label={en ? 'Switch language to Dutch' : 'Schakel taal naar Engels'}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-white/14 bg-[#0b1019]/88 px-2.5 font-mono text-[11px] font-medium text-white whitespace-nowrap shrink-0 shadow-lg backdrop-blur-sm transition-colors hover:bg-[#141c2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <span className={en ? 'text-amber-300' : 'text-slate-400'}>EN</span>
              <span className="text-white/25">|</span>
              <span className={!en ? 'text-amber-300' : 'text-slate-400'}>NL</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={
              muted
                ? en
                  ? 'Unmute sound'
                  : 'Geluid aanzetten'
                : soundUnlocked
                  ? en
                    ? 'Mute sound'
                    : 'Geluid dempen'
                  : en
                    ? 'Enable sound'
                    : 'Geluid inschakelen'
            }
            title={
              muted
                ? en
                  ? 'Sound Off'
                  : 'Geluid uit'
                : soundUnlocked
                  ? en
                    ? 'Sound On'
                    : 'Geluid aan'
                  : en
                    ? 'Enable Sound'
                    : 'Geluid inschakelen'
            }
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/14 bg-[#0b1019]/88 text-white shrink-0 shadow-lg backdrop-blur-sm transition-colors hover:bg-[#141c2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-slate-300" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Main Hero Split */}
      <main className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-8 overflow-y-auto px-6 py-4 sm:px-10 lg:grid-cols-12 lg:gap-12 lg:overflow-hidden">
        <div className="flex flex-col items-start lg:col-span-6">
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="text-base font-black tracking-[0.14em] text-amber-300 uppercase drop-shadow-sm sm:text-lg"
          >
            {en
              ? 'The Chronicles of VvE-OS'
              : 'De Kronieken van VvE-OS'}
          </motion.p>

          <h1
            className="mt-2.5 max-w-xl font-[var(--font-display)] text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-[3.7rem]"
            style={{ textWrap: 'balance' }}
          >
            {en ? 'Grand Theft Maintenance' : 'Grand Theft Onderhoud'}
          </h1>

          {/* Cinematic movie-credits roll */}
          <button
            type="button"
            onClick={() =>
              setCreditIndex((prev) => (prev >= OPENING_CREDITS.length - 1 ? 0 : prev + 1))
            }
            aria-label={en ? 'Next cast credit' : 'Volgende castvermelding'}
            className="group relative mt-5 w-full max-w-xl cursor-pointer rounded-lg border border-white/15 bg-black/30 px-4 py-3.5 text-left backdrop-blur-sm transition-all hover:border-amber-300/40 hover:bg-black/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {/* Header: Met in de hoofdrol (Permanent Section Title) */}
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
              <span className="font-mono text-xs font-black tracking-[0.24em] text-amber-300 uppercase drop-shadow-sm sm:text-sm">
                {en ? 'Starring' : 'Met in de hoofdrol'}
              </span>
              <span className="font-mono text-[11px] font-bold tracking-wider text-amber-400/90">
                [{creditIndex + 1}/{OPENING_CREDITS.length}]
              </span>
            </div>

            {/* Dynamic Cast Name & Role with unique per-character animation */}
            <div className="relative flex min-h-[66px] flex-col items-start justify-center pt-2 overflow-hidden sm:min-h-[70px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`credit-${creditIndex}-${OPENING_CREDITS[creditIndex].name[lang]}`}
                  initial={CREDIT_ANIMATIONS[creditIndex % CREDIT_ANIMATIONS.length].initial}
                  animate={CREDIT_ANIMATIONS[creditIndex % CREDIT_ANIMATIONS.length].animate}
                  exit={CREDIT_ANIMATIONS[creditIndex % CREDIT_ANIMATIONS.length].exit}
                  transition={CREDIT_ANIMATIONS[creditIndex % CREDIT_ANIMATIONS.length].transition}
                  className="flex flex-col items-start will-change-transform"
                >
                  <span className="font-[var(--font-display)] text-2xl font-bold leading-tight tracking-tight text-white sm:text-[1.75rem] drop-shadow-md">
                    {OPENING_CREDITS[creditIndex].name[lang]}
                  </span>
                  <span className="mt-1 text-xs font-medium text-slate-200/90 sm:text-[13px]">
                    {OPENING_CREDITS[creditIndex].role[lang]}
                  </span>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Progress Bar indicating time until next cast credit */}
            <motion.span
              key={`credit-bar-${creditIndex}`}
              aria-hidden="true"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 3.8, ease: 'linear' }}
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] origin-left bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 shadow-[0_0_8px_rgba(251,191,36,0.8)]"
            />
          </button>

          <p
            className="mt-3.5 max-w-lg text-sm leading-relaxed text-slate-200 sm:text-[15px]"
            style={{ textWrap: 'balance' }}
          >
            {en
              ? 'Everything is possible — pending ALV mandate. Collect all evidence of VvE-OS, or jump straight into the legal dossier.'
              : 'Alles kan — onder voorbehoud van ALV-mandaat. Verzamel alle bewijsstukken van VvE-OS of duik direct in het juridisch dossier.'}
          </p>

          {/* Primary Actions */}
          <div className="mt-5 flex w-full max-w-xl flex-wrap items-stretch gap-2.5 sm:flex-nowrap">
            <motion.button
              type="button"
              animate={{
                boxShadow: [
                  '0 0 0 0 rgba(251, 191, 36, 0.6), 0 14px 38px -10px rgba(251,191,36,0.55)',
                  '0 0 0 12px rgba(251, 191, 36, 0), 0 14px 38px -10px rgba(251,191,36,0.55)',
                  '0 0 0 0 rgba(251, 191, 36, 0.6), 0 14px 38px -10px rgba(251,191,36,0.55)',
                ],
                scale: [1, 1.022, 1],
              }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.985 }}
              onClick={handleStartClick}
              className="group relative inline-flex h-14 cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-amber-400 px-5 text-stone-950 shadow-[0_14px_38px_-10px_rgba(251,191,36,0.55)] transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0f18] sm:flex-1"
            >
              <Play className="h-4.5 w-4.5 shrink-0 fill-stone-950" aria-hidden="true" />
              <span className="flex flex-col items-start text-left">
                <span className="text-[15px] font-bold leading-tight whitespace-nowrap sm:text-base">
                  {en ? 'Start Game' : 'Start Spel'}
                </span>
                {hasSave && savedGame && (
                  <span className="font-mono text-[10px] font-medium whitespace-nowrap tabular-nums text-stone-900/80">
                    {savedGame.collectedIds.length}/{WORLD_ITEMS.length}{' '}
                    {en ? 'found' : 'gevonden'} · {savedGame.score} {en ? 'pts' : 'ptn'}
                  </span>
                )}
              </span>
            </motion.button>

            {hasSave && onStartNew && (
              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  onStartNew();
                }}
                className="inline-flex h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white whitespace-nowrap backdrop-blur-sm transition-colors hover:border-white/45 hover:bg-white/18 active:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <RotateCcw className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span>{en ? 'New Round' : 'Nieuwe Ronde'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenDossier}
              className="inline-flex h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-300/45 bg-[#111a2b]/90 px-4 text-sm font-semibold text-amber-100 whitespace-nowrap transition-colors hover:border-amber-300 hover:bg-[#1a2740] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <FileText className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              <span>{en ? 'Formal Dossier' : 'Juridisch Dossier'}</span>
            </button>
          </div>

          {/* Stylized Arcade Controls Card */}
          <div className="mt-6 w-full max-w-xl rounded-xl border border-white/15 bg-[#0e1726]/82 p-3.5 shadow-lg backdrop-blur-sm">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.2em] text-amber-300/95 uppercase">
                <Gamepad2 className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                {en ? 'How to Play' : 'Besturing'}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {en ? 'C lock · Scroll zoom' : 'C vergrendel · Wiel zoom'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {[
                {
                  keyLabel: 'WASD',
                  desc: en ? 'Walk / Steer' : 'Lopen / Sturen',
                  keyCls: 'border-amber-300/60 bg-amber-400/20 text-amber-200',
                },
                {
                  keyLabel: en ? 'Mouse' : 'Muis',
                  desc: en ? 'GTA Look' : 'GTA-Camera',
                  keyCls: 'border-sky-300/60 bg-sky-400/20 text-sky-200',
                },
                {
                  keyLabel: en ? 'Space' : 'Spatie',
                  desc: en ? 'Jump' : 'Springen',
                  keyCls: 'border-teal-300/60 bg-teal-400/20 text-teal-200',
                },
                {
                  keyLabel: 'E',
                  desc: en ? 'Inspect / Car' : 'Actie / Auto',
                  keyCls: 'border-emerald-300/60 bg-emerald-400/20 text-emerald-200',
                },
                {
                  keyLabel: 'F',
                  desc: en ? 'Coffee Dash' : 'Koffie-dash',
                  keyCls: 'border-orange-300/60 bg-orange-400/20 text-orange-200',
                },
                {
                  keyLabel: 'G',
                  desc: en ? 'Next Goal' : 'Volgend doel',
                  keyCls: 'border-violet-300/60 bg-violet-400/20 text-violet-200',
                },
              ].map((ctrl) => (
                <div
                  key={ctrl.keyLabel}
                  className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5"
                >
                  <kbd
                    className={`inline-flex shrink-0 items-center justify-center rounded border border-b-2 px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none ${ctrl.keyCls}`}
                  >
                    {ctrl.keyLabel}
                  </kbd>
                  <span className="truncate text-xs font-medium text-slate-200">
                    {ctrl.desc}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Single Elevated Editorial Dossier Preview */}
        <div className="flex w-full flex-col gap-3.5 lg:col-span-6">
          <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#101826]/90 shadow-2xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSlide.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-950">
                  <motion.img
                    src={assetUrl(activeSlide.src)}
                    alt={activeSlide.title[lang]}
                    referrerPolicy="no-referrer"
                    initial={{ scale: 1.03 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full w-full object-cover"
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"
                  />

                  <motion.span
                    initial={{ opacity: 0, scale: 1.15, rotate: 0 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    className={`absolute top-4 right-4 rounded-md border px-2.5 py-1 text-xs font-semibold shadow-md ${activeSlide.stampClass}`}
                  >
                    {activeSlide.stamp[lang]}
                  </motion.span>

                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <p className="font-mono text-[11px] text-amber-300">
                        {activeSlide.chapter[lang]}
                      </p>
                      <h2 className="mt-1 font-[var(--font-display)] text-xl font-semibold text-white sm:text-2xl">
                        {activeSlide.title[lang]}
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
                        {activeSlide.quote[lang]}
                      </p>
                    </motion.div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-white/10 px-5 py-3.5 text-xs text-slate-300 sm:px-6">
                  <p className="min-w-0 leading-relaxed">{activeSlide.reality[lang]}</p>
                  {lastSfx && (
                    <span className="shrink-0 font-mono text-[11px] text-amber-300">
                      {lastSfx}
                    </span>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {TRAILER_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => handleSelectSlide(idx)}
                  aria-label={`${en ? 'Chapter' : 'Hoofdstuk'} ${idx + 1}: ${slide.title[lang]}`}
                  className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border font-mono text-xs tabular-nums transition-colors ${
                    idx === slideIndex
                      ? 'border-amber-300 bg-amber-400 font-bold text-stone-950 shadow-sm'
                      : 'border-white/15 bg-white/6 text-slate-300 hover:border-white/30 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  0{idx + 1}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSelectSlide(slideIndex - 1)}
                aria-label={en ? 'Previous chapter' : 'Vorig hoofdstuk'}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/6 text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleSelectSlide(slideIndex + 1)}
                aria-label={en ? 'Next chapter' : 'Volgend hoofdstuk'}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/6 text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 flex flex-col gap-2 pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-2 text-xs text-slate-400 sm:px-10">
          <span>
            {sceneReady
              ? en
                ? '3D world ready · click Start Game or open the Formal Dossier'
                : '3D-wereld gereed · klik op Start Spel of open het Juridisch Dossier'
              : en
                ? 'Loading 3D world in the background…'
                : '3D-wereld laden op de achtergrond…'}
          </span>
          <span className="flex shrink-0 items-center gap-3 font-mono text-[10px] text-slate-300">
            <span className="text-slate-400">v2.0.0 · © Renger Vegting</span>
            <span className="tabular-nums text-xs">{Math.round(loadPct)}%</span>
          </span>
        </div>
        <div className="h-[3px] w-full overflow-hidden bg-white/10">
          <div
            className="h-full origin-left bg-amber-400 transition-transform duration-300 ease-out"
            style={{ transform: `scaleX(${Math.min(1, loadPct / 100)})` }}
          />
        </div>
      </footer>
    </motion.div>
  );
};
