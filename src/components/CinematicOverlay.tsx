import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AUTO_CINEMA_CUE, getActCue, getCampaignProgress } from '../game/campaign';
import type { ActCue } from '../game/campaign';
import type { GameHudSnapshot } from '../game/GameCanvas';

interface CinematicOverlayProps {
  enabled: boolean;
  snapshot: GameHudSnapshot;
  suppressed?: boolean;
}

const ACCENT_STYLES: Record<
  ActCue['accent'],
  { rule: string; kicker: string; title: string }
> = {
  amber: {
    rule: 'bg-amber-400/80',
    kicker: 'text-amber-300',
    title: 'text-amber-50',
  },
  sky: {
    rule: 'bg-sky-400/80',
    kicker: 'text-sky-300',
    title: 'text-sky-50',
  },
  violet: {
    rule: 'bg-purple-400/80',
    kicker: 'text-purple-300',
    title: 'text-purple-50',
  },
  emerald: {
    rule: 'bg-emerald-400/80',
    kicker: 'text-emerald-300',
    title: 'text-emerald-50',
  },
  red: {
    rule: 'bg-red-500/80',
    kicker: 'text-red-300',
    title: 'text-red-50',
  },
};

/** Keep in sync with `.cinematic-title-card` animation duration (3.6s) in src/index.css. */
const TITLE_CARD_DURATION_MS = 3600;

const RUN_BOUNDARY_PHASES = new Set<GameHudSnapshot['phase']>(['intro', 'victory', 'defeat']);

/**
 * The "director's eye": letterbox bars, film grain, vignette and one-shot title cards.
 * It only presents; all gameplay state comes from the GameCanvas snapshot.
 */
export const CinematicOverlay: React.FC<CinematicOverlayProps> = ({
  enabled,
  snapshot,
  suppressed = false,
}) => {
  const [card, setCard] = useState<{ cue: ActCue; token: number } | null>(null);
  const seenRef = useRef(new Set<string>());
  const lastPhaseRef = useRef<GameHudSnapshot['phase']>(snapshot.phase);
  const tokenRef = useRef(0);

  // Key by contents because GameCanvas emits fresh collectedIds array references per snapshot.
  const collectedKey = snapshot.collectedIds.join('|');
  const progress = useMemo(
    () => getCampaignProgress(collectedKey ? collectedKey.split('|') : []),
    [collectedKey]
  );
  const actCue = useMemo(
    () => getActCue(progress, snapshot.phase),
    [progress, snapshot.phase]
  );
  const autoCue = snapshot.drivingCar ? AUTO_CINEMA_CUE : null;

  // Guard reset to actual run-boundary transitions so future mid-run states (e.g. pause) won't wipe seenRef.
  useEffect(() => {
    if (snapshot.phase === 'playing' && RUN_BOUNDARY_PHASES.has(lastPhaseRef.current)) {
      seenRef.current.clear();
      setCard(null);
    }
    lastPhaseRef.current = snapshot.phase;
  }, [snapshot.phase]);

  // One cue per act; unseen driving cue takes priority, without suppressing new acts crossed while driving.
  useEffect(() => {
    if (!enabled || suppressed) {
      setCard(null);
      return;
    }
    const next =
      autoCue && !seenRef.current.has(autoCue.id)
        ? autoCue
        : actCue && !seenRef.current.has(actCue.id)
        ? actCue
        : null;
    if (!next) return;
    seenRef.current.add(next.id);
    tokenRef.current += 1;
    setCard({ cue: next, token: tokenRef.current });
  }, [enabled, suppressed, autoCue, actCue]);

  // Cards are intentionally ephemeral; timeout guarantees cleanup even under prefers-reduced-motion.
  useEffect(() => {
    if (!card) return;
    const timeout = window.setTimeout(() => {
      setCard((current) => (current?.token === card.token ? null : current));
    }, TITLE_CARD_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, [card]);

  if (!enabled) return null;
  const accent = card ? ACCENT_STYLES[card.cue.accent] : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[5] overflow-hidden" aria-hidden="true">
      <div className="cinematic-bar cinematic-bar-top" />
      <div className="cinematic-bar cinematic-bar-bottom" />
      <div className="cinematic-grade" />
      <div className="cinematic-vignette" />
      <div className="cinematic-grain" />
      {card && accent && !suppressed && (
        <div
          key={card.token}
          className="cinematic-title-card absolute inset-x-0 top-[42%] flex -translate-y-1/2 flex-col items-center px-5 text-center"
        >
          <div
            className={`mb-3 h-px w-24 shadow-[0_0_18px_rgba(0,0,0,0.85)] ${accent.rule}`}
          />
          <p
            className={`font-mono text-[10px] font-bold uppercase tracking-[0.35em] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] sm:text-xs ${accent.kicker}`}
          >
            {card.cue.kicker}
          </p>
          <h2
            className={`mt-2 font-[var(--font-display)] text-4xl font-black uppercase tracking-tight drop-shadow-[0_6px_20px_rgba(0,0,0,0.8)] sm:text-6xl ${accent.title}`}
          >
            {card.cue.title}
          </h2>
          <p className="mt-2 max-w-xl text-xs font-semibold uppercase tracking-[0.12em] text-white/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] sm:text-sm">
            {card.cue.subtitle}
          </p>
          <div
            className={`mt-4 h-px w-40 shadow-[0_0_18px_rgba(0,0,0,0.85)] ${accent.rule}`}
          />
        </div>
      )}
    </div>
  );
};
