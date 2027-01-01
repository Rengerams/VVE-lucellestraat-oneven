import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Flag, Gauge, RotateCcw, ShieldAlert, Trophy, Zap } from 'lucide-react';
import { gameAudio } from '../game/audio';
import { useSafeTimers } from '../hooks/useSafeTimers';

interface GeertRaceMiniGameProps {
  onWin: (bonusPoints: number) => void;
}

type CheatKind = 'spookvolmacht' | 'klok' | 'website' | 'pagina4' | 'dubbeleboete';

interface ActiveCheat {
  kind: CheatKind;
  title: string;
  quote: string;
  counterLabel: string;
  timeLeft: number;
  maxTime: number;
}

const CHEAT_DEFS: Record<
  CheatKind,
  {
    title: string;
    quote: string;
    caughtQuip: string;
    missedQuip: string;
    counterLabel: string;
    duration: number;
  }
> = {
  spookvolmacht: {
    title: 'SPOOKVOLMACHT-NITRO!',
    quote: '“Die extra 12% lag al vóór de start klaar. Niet naar de tijdstempel vragen, gewoon rijden!”',
    caughtQuip: '“HO! Ehm… dat was een kopieer-plakfout van Justen! Ik bedoel: doorrijden!”',
    missedQuip: '“Unaniem akkoord! Met 391 van de 721 meter lig ik mijlenver voor. Lekker puh!”',
    counterLabel: 'Ontmasker tijdstempel [B]',
    duration: 3.1,
  },
  klok: {
    title: 'NOTULEN IN VERLEDEN TIJD!',
    quote: '“Volgens mijn concept-uitslag van 24 december bent u al gefinisht als tweede. Scheelt weer benzine!”',
    caughtQuip: '“Goed punt! Ik schuif deze finishlijn door naar de Duurzaamheidscommissie!”',
    missedQuip: '“Hèhè, de geschiedenis herschrijven is óók een vak. Tot ziens in mijn achteruitkijkspiegel!”',
    counterLabel: 'Corrigeer notulen [B]',
    duration: 2.9,
  },
  website: {
    title: '“STAAT OP DE WEBSITE”-DREMPEL!',
    quote: '“Mijn advocaat noemt dit geen sabotage, maar ‘proactieve communicatie’ midden op uw rijbaan!”',
    caughtQuip: '“Oké, oké! De website lag er even uit — puur onderhoud!”',
    missedQuip: '“BONK! Heeft u al op de website gekeken waarom uw voorbumper eraf ligt?”',
    counterLabel: 'Claxon-ontwijk [F]',
    duration: 2.8,
  },
  pagina4: {
    title: 'LEGE PAGINA 4-MIST!',
    quote: '“U kunt het scorebord niet meer lezen? Wat een minimalistisch stukje notulenkunst, hè!”',
    caughtQuip: '“Dat was een bewust witregel-statement! Stop met wijzen!”',
    missedQuip: '“Geen paniek, de ontbrekende meters staan vast op de achterkant van pagina 4!”',
    counterLabel: 'Scheur lege pagina weg [B]',
    duration: 3.0,
  },
  dubbeleboete: {
    title: 'DUBBELE € 392,48-INCASSO!',
    quote: '“U gaf tweemaal gas op dezelfde seconde? Da’s € 392,48 boete én uw turbo wordt ingevorderd!”',
    caughtQuip: '“Auw! Kascontrole tijdens een straatrace? Dat is niet collegiaal!”',
    missedQuip: '“Bedankt voor uw dubbele bijdrage! Mijn tank zit weer heerlijk vol.”',
    counterLabel: 'Toon betalingsbewijs [F]',
    duration: 2.9,
  },
};

const CHEAT_ORDER: CheatKind[] = [
  'spookvolmacht',
  'website',
  'klok',
  'pagina4',
  'dubbeleboete',
];

const AMBIENT_SARCASM = [
  'Geert: “Mijn snelheid? Staat op de website!”',
  'Geert: “Ik heb geen gasvoet — alleen een héle grote rode stempel!”',
  'Geert: “Excuseer mijn bumper, die werkt hier sinds 9 dec niet meer.”',
  'Geert: “Wie eerste wordt? De voorzitter stelt zichzelf beschikbaar!”',
  'Geert: “Drie bezwaren? Ik nummer ze in Word alle drie als 1.!”',
];

export const GeertRaceMiniGame: React.FC<GeertRaceMiniGameProps> = ({ onWin }) => {
  const [phase, setPhase] = useState<'ready' | 'racing' | 'won' | 'lost'>('ready');
  const [playerPos, setPlayerPos] = useState(0);
  const [geertPos, setGeertPos] = useState(0);
  const [playerSpeed, setPlayerSpeed] = useState(0);
  const [turbo, setTurbo] = useState(0);
  const [activeCheat, setActiveCheat] = useState<ActiveCheat | null>(null);
  const [bannerText, setBannerText] = useState<string>(
    'Geert heeft de startlijn al “preventief” 2 meter naar voren geschoven. Typisch.'
  );
  const [cheatsCaught, setCheatsCaught] = useState(0);
  const [cheatsMissed, setCheatsMissed] = useState(0);
  const [roadOffset, setRoadOffset] = useState(0);
  const [gasFlash, setGasFlash] = useState(false);

  const phaseRef = useRef(phase);
  const playerPosRef = useRef(0);
  const geertPosRef = useRef(0);
  const speedRef = useRef(0);
  const turboRef = useRef(0);
  const activeCheatRef = useRef<ActiveCheat | null>(null);
  const cheatCooldownRef = useRef(2.4);
  const cheatIdxRef = useRef(0);
  const caughtRef = useRef(0);
  const missedRef = useRef(0);
  const wonCalledRef = useRef(false);
  const roadOffsetRef = useRef(0);
  const onWinRef = useRef(onWin);
  onWinRef.current = onWin;
  const { scheduleTimeout: safeTimeout } = useSafeTimers();
  const fogActive = activeCheat?.kind === 'pagina4';

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const startRace = useCallback(() => {
    playerPosRef.current = 0;
    geertPosRef.current = 2.5; // Geert literally cheats at the start line!
    speedRef.current = 0;
    turboRef.current = 0;
    activeCheatRef.current = null;
    cheatCooldownRef.current = 2.1;
    cheatIdxRef.current = 0;
    caughtRef.current = 0;
    missedRef.current = 0;
    wonCalledRef.current = false;
    setPlayerPos(0);
    setGeertPos(2.5);
    setPlayerSpeed(0);
    setTurbo(0);
    setActiveCheat(null);
    setCheatsCaught(0);
    setCheatsMissed(0);
    setBannerText('START! (En jawel: Geert begon al op 2,5% omdat hij “alvast ingevuld had”.)');
    setPhase('racing');
    gameAudio.playCarHorn();
  }, []);

  const hitGas = useCallback(() => {
    if (phaseRef.current !== 'racing') return;
    const isBlockedByWebsite = activeCheatRef.current?.kind === 'website';
    const boost = isBlockedByWebsite ? 1.8 : 4.4 + (turboRef.current > 0 ? 3.2 : 0);
    speedRef.current = Math.min(isBlockedByWebsite ? 8 : 20, speedRef.current + boost);
    setGasFlash(true);
    safeTimeout(() => setGasFlash(false), 75);
    gameAudio.playTick(isBlockedByWebsite ? 260 : 520 + speedRef.current * 24);
  }, [safeTimeout]);

  const counterCheat = useCallback(() => {
    if (phaseRef.current !== 'racing') return;
    const cheat = activeCheatRef.current;
    if (!cheat) {
      // Honking without a cheat just gives a cheeky horn & small sarcasm
      gameAudio.playCarHorn();
      setBannerText('TOET! Nog geen valsspel actief — bewaar je bezwaar voor Geerts volgende truc!');
      return;
    }
    const def = CHEAT_DEFS[cheat.kind];
    activeCheatRef.current = null;
    setActiveCheat(null);
    cheatCooldownRef.current = 3.2 + Math.random() * 1.4;
    caughtRef.current += 1;
    setCheatsCaught(caughtRef.current);

    // Punish Geert & reward player turbo!
    geertPosRef.current = Math.max(0, geertPosRef.current - 6.5);
    turboRef.current = 2.8;
    speedRef.current = Math.min(21, speedRef.current + 6.5);
    setTurbo(turboRef.current);
    setGeertPos(geertPosRef.current);
    setBannerText(`GEPAKT! ${def.caughtQuip}`);
    gameAudio.playRubberStamp();
    safeTimeout(() => gameAudio.playBoing(), 80);
  }, [safeTimeout]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (phaseRef.current === 'ready' || phaseRef.current === 'lost') &&
        (e.code === 'Space' || e.code === 'Enter')
      ) {
        e.preventDefault();
        startRace();
        return;
      }
      if (phaseRef.current !== 'racing') return;
      if (
        e.code === 'Space' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyW' ||
        e.code === 'KeyD'
      ) {
        if (!e.repeat) {
          e.preventDefault();
          hitGas();
        }
      } else if (
        e.code === 'KeyB' ||
        e.code === 'KeyF' ||
        e.code === 'ArrowUp' ||
        e.code === 'KeyE'
      ) {
        if (!e.repeat) {
          e.preventDefault();
          counterCheat();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [counterCheat, hitGas, startRace]);

  useEffect(() => {
    if (phase !== 'racing') return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      if (phaseRef.current !== 'racing') return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // Decay player speed & turbo
      const drag = activeCheatRef.current?.kind === 'website' ? 14.5 : 8.2;
      speedRef.current = Math.max(0, speedRef.current - drag * dt);
      if (turboRef.current > 0) {
        turboRef.current = Math.max(0, turboRef.current - dt);
      }

      const playerDelta = (speedRef.current * 0.68 + (turboRef.current > 0 ? 4.8 : 0)) * dt;
      playerPosRef.current = Math.min(100, playerPosRef.current + playerDelta);

      // Geert drives steadily + sneaky rubber-banding when behind
      const gap = playerPosRef.current - geertPosRef.current;
      const baseGeertSpeed = 6.3 + (gap > 8 ? 2.4 : gap < -10 ? -0.9 : 0.4);
      geertPosRef.current = Math.min(100, geertPosRef.current + baseGeertSpeed * dt);

      roadOffsetRef.current = (roadOffsetRef.current + Math.max(20, speedRef.current * 14) * dt) % 80;

      // Manage cheats
      if (activeCheatRef.current) {
        const nextTime = activeCheatRef.current.timeLeft - dt;
        if (nextTime <= 0) {
          const cheat = activeCheatRef.current;
          const def = CHEAT_DEFS[cheat.kind];
          activeCheatRef.current = null;
          setActiveCheat(null);
          missedRef.current += 1;
          setCheatsMissed(missedRef.current);
          cheatCooldownRef.current = 3.0;

          if (cheat.kind === 'spookvolmacht') {
            geertPosRef.current = Math.min(98, geertPosRef.current + 9.5);
          } else if (cheat.kind === 'klok') {
            playerPosRef.current = Math.max(0, playerPosRef.current - 7.5);
          } else if (cheat.kind === 'website') {
            speedRef.current *= 0.25;
          } else if (cheat.kind === 'dubbeleboete') {
            turboRef.current = 0;
            geertPosRef.current = Math.min(98, geertPosRef.current + 5.5);
          } else if (cheat.kind === 'pagina4') {
            geertPosRef.current = Math.min(98, geertPosRef.current + 5.0);
          }
          setBannerText(`TE LAAT! ${def.missedQuip}`);
          gameAudio.playRecordScratch();
        } else {
          activeCheatRef.current = { ...activeCheatRef.current, timeLeft: nextTime };
          setActiveCheat(activeCheatRef.current);
        }
      } else {
        cheatCooldownRef.current -= dt;
        if (
          cheatCooldownRef.current <= 0 &&
          playerPosRef.current < 90 &&
          geertPosRef.current < 90
        ) {
          const kind = CHEAT_ORDER[cheatIdxRef.current % CHEAT_ORDER.length];
          cheatIdxRef.current += 1;
          const def = CHEAT_DEFS[kind];
          const nextCheat: ActiveCheat = {
            kind,
            title: def.title,
            quote: def.quote,
            counterLabel: def.counterLabel,
            timeLeft: def.duration,
            maxTime: def.duration,
          };
          activeCheatRef.current = nextCheat;
          setActiveCheat(nextCheat);
          setBannerText(`VALSSPEL GEDETECTEERD: ${def.quote}`);
          gameAudio.playSlideWhistle(false);

          // Immediate little boost for drama
          if (kind === 'spookvolmacht') {
            geertPosRef.current = Math.min(95, geertPosRef.current + 4.0);
          }
        } else if (Math.random() < dt * 0.22) {
          const q = AMBIENT_SARCASM[Math.floor(Math.random() * AMBIENT_SARCASM.length)];
          setBannerText(q);
        }
      }

      setPlayerPos(playerPosRef.current);
      setGeertPos(geertPosRef.current);
      setPlayerSpeed(speedRef.current);
      setTurbo(turboRef.current);
      setRoadOffset(roadOffsetRef.current);

      if (playerPosRef.current >= 100) {
        setPhase('won');
        gameAudio.playFanfare();
        if (!wonCalledRef.current) {
          wonCalledRef.current = true;
          const bonus = 280 + caughtRef.current * 40;
          safeTimeout(() => onWinRef.current(bonus), 1800);
        }
        return;
      }
      if (geertPosRef.current >= 100) {
        setPhase('lost');
        gameAudio.playRecordScratch();
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, safeTimeout]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-200">
        Race over de Lucellestraat tegen <span className="font-semibold text-red-300">Geert Bolsenbroek</span>.
        Trap razendsnel op <span className="font-semibold text-amber-300">GAS [Spatie]</span> en ontmasker zijn
        valsspel met <span className="font-semibold text-sky-300">BEZWAAR [B / F]</span> zodra hij weer een
        spookvolmacht, lege pagina 4 of “staat op de website”-drempel inzet!
      </p>

      {/* Race Track */}
      <div className="relative overflow-hidden rounded-xl border-2 border-slate-600/80 bg-[#1a202c] p-3 shadow-inner sm:p-4">
        {/* Checkered Finish Line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 right-5 w-3.5 opacity-90"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, #fff 0 10px, #0f172a 10px 20px), repeating-linear-gradient(0deg, #0f172a 0 10px, #fff 10px 20px)',
            backgroundSize: '7px 20px, 7px 20px',
            backgroundPosition: '0 0, 7px 0',
            backgroundRepeat: 'repeat-y',
          }}
        />
        <span className="pointer-events-none absolute right-2 top-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
          NR. 35
        </span>
        <span className="pointer-events-none absolute left-2 top-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-200">
          NR. 1
        </span>

        {/* Animated Dashed Road Divider */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2"
          style={{
            backgroundImage: 'repeating-linear-gradient(90deg, rgba(251,191,36,0.65) 0 28px, transparent 28px 64px)',
            transform: `translateY(-50%) translateX(-${roadOffset}px)`,
            width: 'calc(100% + 80px)',
          }}
        />

        {/* Lane 1: Geert Bolsenbroek */}
        <div className="relative h-16 border-b border-white/10 pt-3">
          <span className="absolute left-2 top-1 font-mono text-[10px] font-bold uppercase text-red-300">
            Geert Bolsenbroek · JVB-00-1
          </span>
          <div
            className="absolute bottom-2 flex items-center gap-1 transition-[left] duration-75 ease-linear"
            style={{ left: `calc(${Math.min(92, geertPos)}% * 0.90)` }}
          >
            <div className="relative flex h-8 w-16 items-center justify-center rounded-md border-2 border-red-400 bg-slate-950 shadow-lg">
              <div className="h-3.5 w-7 rounded-sm bg-sky-200/25" />
              <div className="absolute -top-2 left-5 h-2 w-4 animate-pulse rounded-full bg-red-500 shadow-[0_0_10px_#ef4444]" />
              <span className="absolute -bottom-1.5 left-1.5 h-3 w-3 rounded-full border border-slate-400 bg-black" />
              <span className="absolute -bottom-1.5 right-1.5 h-3 w-3 rounded-full border border-slate-400 bg-black" />
            </div>
            {activeCheat && (
              <span className="animate-bounce rounded bg-red-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shadow">
                VALS!
              </span>
            )}
          </div>
        </div>

        {/* Lane 2: Player (De Rode Leasebak) */}
        <div className="relative h-16 pt-3">
          <span className="absolute left-2 top-1 font-mono text-[10px] font-bold uppercase text-amber-300">
            Jij · Rode Leasebak (VVE-23-1)
          </span>
          <div
            className="absolute bottom-2 flex items-center transition-[left] duration-75 ease-linear"
            style={{ left: `calc(${Math.min(92, playerPos)}% * 0.90)` }}
          >
            {turbo > 0 && (
              <span className="mr-0.5 font-mono text-xs font-black text-amber-300 animate-pulse">
                »
              </span>
            )}
            <div
              className={`relative flex h-8 w-16 items-center justify-center rounded-md border-2 shadow-lg transition-transform ${
                gasFlash ? 'scale-105' : 'scale-100'
              } ${
                turbo > 0
                  ? 'border-amber-300 bg-red-600 shadow-[0_0_18px_rgba(251,191,36,0.7)]'
                  : 'border-white/80 bg-red-700'
              }`}
            >
              <div className="h-3.5 w-7 rounded-sm bg-sky-100/70" />
              <span className="absolute -bottom-1.5 left-1.5 h-3 w-3 rounded-full border border-amber-200 bg-black" />
              <span className="absolute -bottom-1.5 right-1.5 h-3 w-3 rounded-full border border-amber-200 bg-black" />
            </div>
          </div>
          {activeCheat?.kind === 'website' && (
            <div className="pointer-events-none absolute right-20 bottom-2 rounded border-2 border-red-400 bg-red-900/95 px-2 py-1 font-mono text-[10px] font-black text-amber-200 shadow-lg">
              ZIE WEBSITE!
            </div>
          )}
        </div>

        {/* Lege Pagina 4 Fog Overlay */}
        <AnimatePresence>
          {fogActive && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.88 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-slate-100 text-slate-900"
            >
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-slate-700">
                NOTULEN BLADZIJDE 4
              </p>
              <p className="mt-1 text-lg font-bold italic text-slate-600">
                (Bewust minimalistisch leeg!)
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Live Telemetry */}
      <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
        <div className="rounded-lg border border-white/12 bg-white/5 px-2 py-2">
          <div className="text-[10px] uppercase text-slate-400">Afstand</div>
          <div className="mt-0.5 text-sm font-bold text-amber-300 tabular-nums">
            {fogActive ? '??%' : `${Math.round(playerPos)}%`}
          </div>
        </div>
        <div className="rounded-lg border border-white/12 bg-white/5 px-2 py-2">
          <div className="text-[10px] uppercase text-slate-400">Snelheid</div>
          <div className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-sky-300 tabular-nums">
            <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
            {Math.round(playerSpeed * 4.2 + (turbo > 0 ? 18 : 0))} km/h
          </div>
        </div>
        <div className="rounded-lg border border-white/12 bg-white/5 px-2 py-2">
          <div className="text-[10px] uppercase text-slate-400">Ontmaskerd</div>
          <div className="mt-0.5 text-sm font-bold text-emerald-300 tabular-nums">
            {cheatsCaught} <span className="text-[10px] text-slate-400">/ {cheatsCaught + cheatsMissed}</span>
          </div>
        </div>
      </div>

      {/* Sarcastic Commentary Banner */}
      <div
        className={`rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${
          activeCheat
            ? 'border-red-400/70 bg-red-950/60 text-red-100'
            : 'border-amber-400/40 bg-amber-500/10 text-amber-100'
        }`}
      >
        <div className="flex items-start gap-2">
          {activeCheat ? (
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1">
            {activeCheat && (
              <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[11px] font-black text-red-300">
                <span>{activeCheat.title}</span>
                <span>{activeCheat.timeLeft.toFixed(1)}s</span>
              </div>
            )}
            <p>{bannerText}</p>
            {activeCheat && (
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/50">
                <div
                  className="h-full bg-red-400 transition-[width] duration-75"
                  style={{ width: `${(activeCheat.timeLeft / activeCheat.maxTime) * 100}%` }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Controls */}
      {phase === 'ready' && (
        <button
          type="button"
          onClick={startRace}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-amber-300 bg-amber-500 px-5 py-3 text-sm font-black uppercase tracking-wide text-slate-950 shadow-lg transition hover:bg-amber-400 active:scale-[0.98]"
        >
          <Flag className="h-4 w-4" aria-hidden="true" />
          <span>Start Race vs. Geert Bolsenbroek!</span>
        </button>
      )}

      {phase === 'racing' && (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              hitGas();
            }}
            className="flex cursor-pointer touch-none select-none flex-col items-center justify-center gap-1 rounded-xl border-2 border-amber-300 bg-amber-500 px-4 py-4 font-black text-slate-950 shadow-lg transition hover:bg-amber-400 active:scale-95"
          >
            <Zap className="h-5 w-5" aria-hidden="true" />
            <span className="text-base uppercase">GAS!</span>
            <span className="font-mono text-[10px] font-bold opacity-80">Tik of [Spatie]</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              counterCheat();
            }}
            className={`flex cursor-pointer touch-none select-none flex-col items-center justify-center gap-1 rounded-xl border-2 px-4 py-4 font-black shadow-lg transition active:scale-95 ${
              activeCheat
                ? 'animate-pulse border-red-300 bg-red-600 text-white shadow-[0_0_24px_rgba(239,68,68,0.6)] hover:bg-red-500'
                : 'border-sky-400/60 bg-sky-900/60 text-sky-100 hover:bg-sky-800/80'
            }`}
          >
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <span className="text-center text-sm uppercase leading-tight">
              {activeCheat ? activeCheat.counterLabel : 'Bezwaar / Claxon'}
            </span>
            <span className="font-mono text-[10px] font-bold opacity-80">[B] of [F]</span>
          </button>
        </div>
      )}

      {phase === 'won' && (
        <div className="rounded-xl border-2 border-emerald-400 bg-emerald-500/15 p-4 text-center">
          <Trophy className="mx-auto h-7 w-7 text-amber-300" aria-hidden="true" />
          <p className="mt-2 text-lg font-black text-emerald-200">
            GEWONNEN! +{280 + cheatsCaught * 40} punten
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-200">
            Zelfs met {cheatsCaught} ontmaskerde valsspel-trucs, een lege bladzijde 4 en een spookvolmacht
            haalde Geert het niet. Hij schrijft in de notulen dat u “oncollegiaal hard” reed.
          </p>
        </div>
      )}

      {phase === 'lost' && (
        <div className="space-y-3 rounded-xl border-2 border-red-400/70 bg-red-950/50 p-4 text-center">
          <p className="text-lg font-black text-red-200">Geert won door keihard valsspelen!</p>
          <p className="text-xs leading-relaxed text-slate-200">
            “Unaniem akkoord met mijn eerste plaats,” noteerde Geert alvast op 24 december in de
            verleden tijd. Probeer het nog eens en ram op [B]/[F] bij elke VvE-truc!
          </p>
          <button
            type="button"
            onClick={startRace}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-500 px-5 py-2.5 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Opnieuw racen</span>
          </button>
        </div>
      )}
    </div>
  );
};
