import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BatteryCharging, Feather, Wrench, X } from 'lucide-react';
import { gameAudio } from '../game/audio';

interface BuurtStuntModalProps {
  stuntId: string;
  onComplete: (stuntId: string, bonusPoints: number) => void;
  onCancel: () => void;
}

interface GullTarget {
  id: number;
  x: number;
  y: number;
  alive: boolean;
  flipped: boolean;
}

const initialGulls = (): GullTarget[] => [
  { id: 1, x: 18, y: 28, alive: true, flipped: false },
  { id: 2, x: 52, y: 18, alive: true, flipped: true },
  { id: 3, x: 76, y: 40, alive: true, flipped: false },
  { id: 4, x: 34, y: 62, alive: true, flipped: true },
  { id: 5, x: 64, y: 68, alive: true, flipped: false },
];

export const BuurtStuntModal: React.FC<BuurtStuntModalProps> = ({
  stuntId,
  onComplete,
  onCancel,
}) => {
  // --- Stunt 1: Deurdranger timing bar ---
  const [cursor, setCursor] = useState(10);
  const [screwsDone, setScrewsDone] = useState(0);
  const [screwFeedback, setScrewFeedback] = useState('Richt op de groene zone!');
  const [screwShake, setScrewShake] = useState(false);
  const dirRef = useRef(1);
  const cursorRef = useRef(10);

  // --- Stunt 2: Berging 0W AA-battery dynamo ---
  const [charge, setCharge] = useState(8);
  const [taps, setTaps] = useState(0);

  // --- Stunt 3: Meeuwen van de schotel verjagen ---
  const [gulls, setGulls] = useState<GullTarget[]>(initialGulls);
  const [shooedCount, setShooedCount] = useState(0);

  const [won, setWon] = useState(false);
  const wonRef = useRef(false);
  const mountedRef = useRef(true);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  const handleCancelSafe = useCallback(() => {
    mountedRef.current = false;
    clearTimers();
    onCancel();
  }, [clearTimers, onCancel]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, [clearTimers]);

  const finishStunt = useCallback(
    (bonus: number) => {
      if (wonRef.current || !mountedRef.current) return;
      wonRef.current = true;
      setWon(true);
      gameAudio.playFanfare();
      scheduleTimeout(() => {
        onComplete(stuntId, bonus);
      }, 950);
    },
    [onComplete, scheduleTimeout, stuntId]
  );

  // Target zone narrows slightly per screw
  const zoneWidth = screwsDone === 0 ? 28 : screwsDone === 1 ? 22 : 17;
  const zoneStart = screwsDone === 0 ? 36 : screwsDone === 1 ? 52 : 24;
  const zoneEnd = zoneStart + zoneWidth;

  // Deurdranger animation loop
  useEffect(() => {
    if (stuntId !== 'actie-deurdranger' || won) return;
    const speed = 1.65 + screwsDone * 0.55;
    const id = window.setInterval(() => {
      let next = cursorRef.current + dirRef.current * speed;
      if (next >= 98) {
        next = 98;
        dirRef.current = -1;
      } else if (next <= 2) {
        next = 2;
        dirRef.current = 1;
      }
      cursorRef.current = next;
      setCursor(next);
    }, 16);
    return () => window.clearInterval(id);
  }, [stuntId, screwsDone, won]);

  // Berging slow drain loop
  useEffect(() => {
    if (stuntId !== 'actie-berging' || won) return;
    const id = window.setInterval(() => {
      setCharge((prev) => Math.max(0, prev - 0.85));
    }, 65);
    return () => window.clearInterval(id);
  }, [stuntId, won]);

  // Meeuwen hopping around
  useEffect(() => {
    if (stuntId !== 'story-meeuwen-2022' || won) return;
    const id = window.setInterval(() => {
      setGulls((prev) =>
        prev.map((g) => {
          if (!g.alive) return g;
          const dx = (Math.random() - 0.5) * 14;
          const dy = (Math.random() - 0.5) * 14;
          return {
            ...g,
            x: Math.min(84, Math.max(12, g.x + dx)),
            y: Math.min(76, Math.max(14, g.y + dy)),
            flipped: dx < 0 ? true : dx > 0 ? false : g.flipped,
          };
        })
      );
    }, 780);
    return () => window.clearInterval(id);
  }, [stuntId, won]);

  const handleScrewHit = useCallback(() => {
    if (wonRef.current) return;
    const pos = cursorRef.current;
    if (pos >= zoneStart && pos <= zoneEnd) {
      gameAudio.playDrill();
      const nextCount = screwsDone + 1;
      setScrewsDone(nextCount);
      if (nextCount >= 3) {
        setScrewFeedback('Deurdranger zit MUURVAST! (Na 1 jaar vergaderen.)');
        finishStunt(180);
      } else {
        setScrewFeedback(`Schroef ${nextCount}/3 zit! Volgende iets sneller.`);
      }
    } else {
      gameAudio.playBoing();
      setScrewFeedback('Oeps, schroevendraaier in je vinger! Probeer nog eens.');
      setScrewShake(true);
      scheduleTimeout(() => setScrewShake(false), 260);
    }
  }, [finishStunt, scheduleTimeout, screwsDone, zoneEnd, zoneStart]);

  const handleDynamoTap = useCallback(() => {
    if (wonRef.current) return;
    gameAudio.playTick(500 + charge * 4);
    setTaps((t) => t + 1);
    setCharge((prev) => {
      const next = Math.min(100, prev + 11.5);
      if (next >= 100) {
        finishStunt(180);
      }
      return next;
    });
  }, [charge, finishStunt]);

  const handleShooGull = (gullId: number) => {
    if (wonRef.current) return;
    gameAudio.playSeagullSquawk();
    setGulls((prev) => prev.map((g) => (g.id === gullId ? { ...g, alive: false } : g)));
    setShooedCount((prev) => {
      const next = prev + 1;
      if (next >= 5) {
        finishStunt(200);
      }
      return next;
    });
  };

  // Keyboard shortcuts (Space for drill/dynamo, Esc to cancel)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        handleCancelSafe();
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        if (stuntId === 'actie-deurdranger') {
          e.preventDefault();
          handleScrewHit();
        } else if (stuntId === 'actie-berging') {
          e.preventDefault();
          handleDynamoTap();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleCancelSafe, handleDynamoTap, handleScrewHit, stuntId]);

  const headerMeta =
    stuntId === 'actie-deurdranger'
      ? {
          tag: 'BUURT-STUNT · HEKWERK NR. 1',
          title: 'Schroef de Deurdranger Vast!',
          accent: 'border-emerald-400',
          icon: <Wrench className="h-5 w-5 text-emerald-300" aria-hidden="true" />,
        }
      : stuntId === 'actie-berging'
      ? {
          tag: 'BUURT-STUNT · 0 WATT VvE-STROOM',
          title: 'Laad Je Eigen AA-Batterijlamp Op!',
          accent: 'border-amber-400',
          icon: <BatteryCharging className="h-5 w-5 text-amber-300" aria-hidden="true" />,
        }
      : {
          tag: 'BUURT-STUNT · DAK & SCHOTEL 2022',
          title: 'Verjaag de Slachtafval-Meeuwen!',
          accent: 'border-purple-400',
          icon: <Feather className="h-5 w-5 text-purple-300" aria-hidden="true" />,
        };

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div
        className={`w-full max-w-lg rounded-xl border-4 ${headerMeta.accent} bg-[#141821] p-6 text-white shadow-[8px_8px_0px_#000] transition-transform ${
          screwShake ? 'translate-x-1.5 -rotate-1' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            {headerMeta.icon}
            <div>
              <p className="font-mono text-[11px] font-bold text-amber-300">{headerMeta.tag}</p>
              <h2 className="font-[var(--font-display)] text-xl font-bold leading-tight">
                {headerMeta.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancelSafe}
            className="inline-flex items-center gap-1 rounded border border-white/20 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Stop</span>
          </button>
        </div>

        {/* STUNT 1: DEURDRANGER */}
        {stuntId === 'actie-deurdranger' && (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-slate-200">
              In nov 2025 <strong>unaniem</strong> besloten, in dec 2026 nog steeds los. Raak de
              groene zone <strong>3x</strong> met <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs">SPATIE</kbd> of klik!
            </p>

            <div className="flex items-center justify-center gap-3 py-1 font-mono text-xs">
              {[0, 1, 2].map((idx) => (
                <span
                  key={idx}
                  className={`rounded-md border-2 px-3 py-1 font-bold ${
                    screwsDone > idx
                      ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                      : 'border-white/15 bg-white/5 text-slate-400'
                  }`}
                >
                  Schroef {idx + 1} {screwsDone > idx ? '✓' : ''}
                </span>
              ))}
            </div>

            {/* Timing Bar */}
            <div className="relative h-12 w-full overflow-hidden rounded-lg border-2 border-white/25 bg-slate-900">
              <div
                className="absolute inset-y-0 border-x-2 border-emerald-200 bg-emerald-500/65"
                style={{ left: `${zoneStart}%`, width: `${zoneWidth}%` }}
              />
              <div
                className="absolute inset-y-1 w-3 -translate-x-1/2 rounded bg-amber-300 shadow-[0_0_8px_#fbbf24]"
                style={{ left: `${cursor}%` }}
              />
            </div>

            <p className="text-center text-xs font-semibold text-amber-200">{screwFeedback}</p>

            <button
              type="button"
              onClick={handleScrewHit}
              disabled={won}
              className="w-full rounded-lg border-2 border-black bg-emerald-500 py-3 text-base font-black uppercase tracking-wide text-black shadow-[4px_4px_0px_#000] transition-transform active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-60"
            >
              {won ? 'GELUKT! +180 BONUS!' : 'SCHROEF VAST! [SPATIE]'}
            </button>
          </div>
        )}

        {/* STUNT 2: BERGING 0W DYNAMO */}
        {stuntId === 'actie-berging' && (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-slate-200">
              JVB verbiedt stroom in de berging! Zwengel razendsnel je eigen{' '}
              <strong>AA-batterijlamp</strong> naar <strong>100%</strong> met{' '}
              <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs">SPATIE</kbd> of klikken.
            </p>

            <div className="flex flex-col items-center gap-3 py-2">
              <div
                className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white/25 transition-colors"
                style={{
                  backgroundColor: charge >= 100 ? '#fde047' : `rgba(250, 204, 21, ${0.08 + charge / 140})`,
                  boxShadow: charge > 35 ? `0 0 ${Math.round(charge * 0.4)}px #fde047` : 'none',
                }}
              >
                <span className="font-mono text-lg font-black text-black">
                  {Math.round(charge)}%
                </span>
              </div>
              <div className="h-5 w-full overflow-hidden rounded-full border-2 border-white/25 bg-slate-900">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${charge}%` }}
                />
              </div>
              <p className="font-mono text-[11px] text-slate-300">
                VvE-stroom verbruikt: <strong className="text-emerald-300">0,00 Watt</strong> · Zwengels: {taps}
              </p>
            </div>

            <button
              type="button"
              onClick={handleDynamoTap}
              disabled={won}
              className="w-full rounded-lg border-2 border-black bg-amber-400 py-3.5 text-base font-black uppercase tracking-wide text-black shadow-[4px_4px_0px_#000] transition-transform active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-60"
            >
              {won ? 'LICHT AAN! +180 BONUS!' : 'ZWENGEL AAN! [SPATIE]'}
            </button>
          </div>
        )}

        {/* STUNT 3: MEEUWEN VERJAGEN */}
        {stuntId === 'story-meeuwen-2022' && (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-slate-200">
              Verboden in 2022: meeuwen voeren met slachtafval op de tv-schotel. Klik alle{' '}
              <strong>5 meeuwen</strong> weg! ({shooedCount}/5)
            </p>

            <div className="relative h-64 w-full overflow-hidden rounded-lg border-2 border-white/20 bg-gradient-to-b from-sky-700 via-sky-500 to-slate-700">
              {/* Roof parapet line */}
              <div className="absolute inset-x-0 bottom-0 h-14 border-t-4 border-stone-400 bg-stone-800" />
              <div className="pointer-events-none absolute bottom-12 left-1/2 -translate-x-1/2 rounded-t-full border-4 border-slate-200 bg-slate-500 px-8 py-2 text-[10px] font-black text-slate-900">
                TV-SCHOTEL
              </div>

              {gulls.map(
                (g) =>
                  g.alive && (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => handleShooGull(g.id)}
                      style={{
                        left: `${g.x}%`,
                        top: `${g.y}%`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border-2 border-black bg-white px-3 py-1.5 text-xs font-black text-slate-900 shadow-[3px_3px_0px_#000] transition-all duration-500 hover:scale-110 hover:bg-amber-200"
                    >
                      <span className={g.flipped ? 'inline-block -scale-x-100' : 'inline-block'}>
                        KRIEK!
                      </span>
                    </button>
                  )
              )}

              {won && (
                <div className="absolute inset-0 flex items-center justify-center bg-emerald-600/90 text-center">
                  <p className="text-2xl font-black text-white">
                    DAK SCHOON! +200 BONUS!
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
