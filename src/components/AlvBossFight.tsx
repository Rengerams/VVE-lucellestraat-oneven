import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ShieldAlert, Sparkles, X } from 'lucide-react';
import { gameAudio } from '../game/audio';

interface AlvBossFightProps {
  practice: boolean;
  onVictory: (bonusPoints: number) => void;
  onDefeat: () => void;
  onClose: () => void;
}

type AttackKind = 'verworpen' | 'goedpunt' | 'justen' | 'blanco' | 'hageman';

interface BossAttack {
  id: number;
  kind: AttackKind;
  headline: string;
  quip: string;
  badgeColor: string;
  durationMs: number;
}

const ATTACK_POOL: Omit<BossAttack, 'id' | 'durationMs'>[] = [
  {
    kind: 'verworpen',
    headline: 'VERWORPEN!',
    quip: '“Met overgrote meerderheid van stemmen (met onzichtbare volmacht)!”',
    badgeColor: 'bg-red-600 border-red-300 text-white',
  },
  {
    kind: 'goedpunt',
    headline: 'GOED PUNT!',
    quip: '“Daar komen we op de volgende ALV of in de nieuwsbrief op terug!”',
    badgeColor: 'bg-amber-400 border-amber-100 text-black',
  },
  {
    kind: 'justen',
    headline: 'EXCUUS: JUSTEN',
    quip: '“Dat had Justen nooit mogen beloven — hij werkt hier niet meer!”',
    badgeColor: 'bg-teal-500 border-teal-200 text-black',
  },
  {
    kind: 'blanco',
    headline: 'BLZ. 4 BLANCO',
    quip: '“Resterende gebreken? Die zijn er op dit moment volgens mij niet!”',
    badgeColor: 'bg-white border-slate-300 text-slate-900',
  },
  {
    kind: 'hageman',
    headline: 'VAST EEN MUURTJE!',
    quip: '“Die scheuren komen vast door een oud binnenmuurtje of eigen renovatie!”',
    badgeColor: 'bg-purple-600 border-purple-200 text-white',
  },
];

const ACTIONS: {
  kind: AttackKind;
  keyLabel: string;
  label: string;
  sub: string;
  style: string;
}[] = [
  {
    kind: 'verworpen',
    keyLabel: '1',
    label: 'KAATS TERUG',
    sub: 'Art. 5:126 BW!',
    style: 'border-red-300 bg-red-600 hover:bg-red-500 text-white',
  },
  {
    kind: 'goedpunt',
    keyLabel: '2',
    label: 'ONTWIJK / BUK',
    sub: 'Geen afleiding',
    style: 'border-amber-200 bg-amber-400 hover:bg-amber-300 text-black',
  },
  {
    kind: 'justen',
    keyLabel: '3',
    label: 'ONGELDIG!',
    sub: 'JVB blijft verantwoordelijk',
    style: 'border-teal-200 bg-teal-400 hover:bg-teal-300 text-black',
  },
  {
    kind: 'blanco',
    keyLabel: '4',
    label: 'FOTO’S 23-1!',
    sub: 'Open rietplafond',
    style: 'border-sky-200 bg-sky-400 hover:bg-sky-300 text-black',
  },
  {
    kind: 'hageman',
    keyLabel: '5',
    label: 'HAGEMAN 2019!',
    sub: 'Stalen liggers!',
    style: 'border-purple-200 bg-purple-500 hover:bg-purple-400 text-white',
  },
];

const CONFETTI_COLORS = ['#fde047', '#f87171', '#34d399', '#60a5fa', '#c084fc', '#ffffff'];

export const AlvBossFight: React.FC<AlvBossFightProps> = ({
  practice,
  onVictory,
  onDefeat,
  onClose,
}) => {
  const [bossHp, setBossHp] = useState(100);
  const [playerHp, setPlayerHp] = useState(100);
  const [combo, setCombo] = useState(0);
  const [attack, setAttack] = useState<BossAttack | null>(null);
  const [timeLeftPct, setTimeLeftPct] = useState(100);
  const [feedback, setFeedback] = useState(
    'Bolsenbroek & Soomers pakken de stempel! Klik of druk [1–5] om terug te slaan.'
  );
  const [shake, setShake] = useState(false);
  const [status, setStatus] = useState<'fighting' | 'won' | 'lost'>('fighting');
  const [bonusTotal, setBonusTotal] = useState(0);

  const attackIdRef = useRef(0);
  const attackStartRef = useRef(0);
  const attackRef = useRef<BossAttack | null>(null);
  const statusRef = useRef<'fighting' | 'won' | 'lost'>('fighting');
  const bossHpRef = useRef(100);
  const playerHpRef = useRef(100);
  const comboRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);

  const clearAllTimers = useCallback(() => {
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

  const handleCloseSafe = useCallback(() => {
    mountedRef.current = false;
    clearAllTimers();
    onClose();
  }, [clearAllTimers, onClose]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearAllTimers();
    };
  }, [clearAllTimers]);

  statusRef.current = status;
  bossHpRef.current = bossHp;
  playerHpRef.current = playerHp;
  comboRef.current = combo;

  const spawnNextAttack = useCallback((currentBossHp: number) => {
    if (!mountedRef.current || statusRef.current !== 'fighting') return;
    const poolIdx = Math.floor(Math.random() * ATTACK_POOL.length);
    const tpl = ATTACK_POOL[poolIdx];
    attackIdRef.current += 1;
    const durationMs = Math.max(2050, 3250 - (100 - currentBossHp) * 11);
    const nextAttack: BossAttack = {
      ...tpl,
      id: attackIdRef.current,
      durationMs,
    };
    attackRef.current = nextAttack;
    attackStartRef.current = performance.now();
    setAttack(nextAttack);
    setTimeLeftPct(100);
    if (tpl.kind === 'verworpen') {
      gameAudio.playRubberStamp();
    } else {
      gameAudio.playWackyPop(false);
    }
  }, []);

  // Kick off first attack
  useEffect(() => {
    scheduleTimeout(() => spawnNextAttack(100), 420);
  }, [scheduleTimeout, spawnNextAttack]);

  const applyPlayerDamage = useCallback(
    (msg: string) => {
      if (!mountedRef.current || statusRef.current !== 'fighting') return;
      gameAudio.playHit();
      setCombo(0);
      setShake(true);
      scheduleTimeout(() => setShake(false), 320);
      setFeedback(msg);
      const nextHp = Math.max(0, playerHpRef.current - 20);
      setPlayerHp(nextHp);
      if (nextHp <= 0) {
        statusRef.current = 'lost';
        setStatus('lost');
        gameAudio.playRecordScratch();
        scheduleTimeout(() => onDefeat(), 1400);
      } else {
        attackRef.current = null;
        setAttack(null);
        scheduleTimeout(() => spawnNextAttack(bossHpRef.current), 480);
      }
    },
    [onDefeat, scheduleTimeout, spawnNextAttack]
  );

  // Attack countdown loop
  useEffect(() => {
    if (status !== 'fighting') return;
    const timer = window.setInterval(() => {
      const cur = attackRef.current;
      if (!cur) return;
      const elapsed = performance.now() - attackStartRef.current;
      const pct = Math.max(0, 100 - (elapsed / cur.durationMs) * 100);
      setTimeLeftPct(pct);
      if (pct <= 0) {
        applyPlayerDamage('Te traag! Bolsenbroek hamert het punt door de ALV.');
      }
    }, 40);
    return () => window.clearInterval(timer);
  }, [applyPlayerDamage, status]);

  const handleAction = useCallback(
    (chosen: AttackKind) => {
      if (!mountedRef.current || statusRef.current !== 'fighting' || !attackRef.current) return;
      const cur = attackRef.current;
      if (chosen === cur.kind) {
        const nextCombo = comboRef.current + 1;
        setCombo(nextCombo);
        const dmg = nextCombo >= 3 ? 25 : 20;
        const nextBossHp = Math.max(0, bossHpRef.current - dmg);
        setBossHp(nextBossHp);
        gameAudio.playBossHit();
        setShake(true);
        scheduleTimeout(() => setShake(false), 200);
        setFeedback(
          nextCombo >= 3
            ? `COMBO ×${nextCombo}! Soomers schrijft koortsachtig mee (-${dmg}% bluf)!`
            : cur.kind === 'blanco'
            ? 'BINGO! De foto’s van het plafondgat leggen de zaal stil (-20% bluf)!'
            : cur.kind === 'hageman'
            ? 'RAAK! Hageman 2019 (Dossier 10079): corrosie van de stalen liggers (-20% bluf)!'
            : `Raak! Bolsenbroek verslikt zich in zijn koffie (-${dmg}% bluf)!`
        );
        attackRef.current = null;
        setAttack(null);
        if (nextBossHp <= 0) {
          const reward = (practice ? 150 : 500) + nextCombo * 25;
          setBonusTotal(reward);
          statusRef.current = 'won';
          setStatus('won');
          gameAudio.playFanfare();
          scheduleTimeout(() => onVictory(reward), 1900);
        } else {
          scheduleTimeout(() => spawnNextAttack(nextBossHp), 430);
        }
      } else {
        applyPlayerDamage('Verkeerde reactie! Bolsenbroek grijnst en pakt de stempel.');
      }
    },
    [applyPlayerDamage, onVictory, practice, scheduleTimeout, spawnNextAttack]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        handleCloseSafe();
        return;
      }
      if (e.key === '1') handleAction('verworpen');
      if (e.key === '2') handleAction('goedpunt');
      if (e.key === '3') handleAction('justen');
      if (e.key === '4') handleAction('blanco');
      if (e.key === '5') handleAction('hageman');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleAction, handleCloseSafe]);

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4">
      <div
        className={`relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border-4 border-amber-400 bg-[#141722] p-5 sm:p-6 text-white shadow-[10px_10px_0px_#000] transition-transform ${
          shake ? 'translate-x-1.5 -rotate-1' : ''
        }`}
      >
        {/* Victory Confetti Burst */}
        {status === 'won' && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {Array.from({ length: 26 }).map((_, i) => (
              <span
                key={i}
                style={{
                  left: `${(i * 19) % 100}%`,
                  top: `${(i * 13) % 70}%`,
                  backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                  transform: `rotate(${(i * 37) % 360}deg)`,
                }}
                className="absolute h-3 w-2.5 animate-bounce rounded-xs opacity-95"
              />
            ))}
          </div>
        )}

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-6 w-6 text-red-400" aria-hidden="true" />
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300">
                {practice ? 'OEFENCONFRONTATIE · ALV 9 DEC 2026' : 'EINDBAASGEVECHT · ALV 9 DEC 2026'}
              </p>
              <h2 className="font-[var(--font-display)] text-xl font-black leading-tight">
                Geert Bolsenbroek &amp; T. Soomers vs. Renger (23-1)
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseSafe}
            className="inline-flex items-center gap-1 rounded border border-white/25 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Stop</span>
          </button>
        </div>

        {/* HP Bars */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border-2 border-red-500/60 bg-red-950/30 p-3">
            <div className="flex justify-between font-mono text-xs font-bold">
              <span className="text-red-300">QUORUM-BLUF (JVB)</span>
              <span>{bossHp}%</span>
            </div>
            <div className="mt-1.5 h-4 overflow-hidden rounded-full border border-red-300/40 bg-black">
              <div
                className="h-full bg-red-500 transition-all duration-200"
                style={{ width: `${bossHp}%` }}
              />
            </div>
          </div>

          <div className="rounded-lg border-2 border-emerald-500/60 bg-emerald-950/30 p-3">
            <div className="flex justify-between font-mono text-xs font-bold">
              <span className="text-emerald-300">
                JOUW GEDULD {combo >= 2 ? `· COMBO ×${combo}` : ''}
              </span>
              <span>{playerHp}%</span>
            </div>
            <div className="mt-1.5 h-4 overflow-hidden rounded-full border border-emerald-300/40 bg-black">
              <div
                className="h-full bg-emerald-400 transition-all duration-200"
                style={{ width: `${playerHp}%` }}
              />
            </div>
          </div>
        </div>

        {/* Battle Arena Strip */}
        <div className="mt-4 flex min-h-[168px] flex-col items-center justify-center rounded-xl border-2 border-white/15 bg-gradient-to-b from-slate-900 to-[#1b2234] p-4 text-center">
          {status === 'won' ? (
            <div className="space-y-2">
              <Sparkles className="mx-auto h-10 w-10 text-amber-300" aria-hidden="true" />
              <p className="font-[var(--font-display)] text-2xl font-black text-emerald-300">
                TWEEDE ALV AFGEDWONGEN!
              </p>
              <p className="text-sm text-slate-200">
                Quorum-bluf doorgeprikt! +{bonusTotal} bonuspunten op zak.
              </p>
            </div>
          ) : status === 'lost' ? (
            <div className="space-y-2">
              <p className="font-[var(--font-display)] text-2xl font-black text-red-400">
                WEGGESTEMPELD!
              </p>
              <p className="text-sm text-slate-200">
                “Volgend jaar beter, Renger! En vergeet de foto’s niet!”
              </p>
            </div>
          ) : attack ? (
            <div className="w-full space-y-3">
              <div className="flex items-center justify-center gap-3">
                {attack.kind === 'blanco' && (
                  <img
                    src="/assets/aistudio/IMG_0271_3ad549ca.JPG"
                    alt="Gapend plafondgat Lucellestraat 23-1"
                    className="h-16 w-20 rounded border-2 border-white object-cover shadow-[3px_3px_0px_#000]"
                  />
                )}
                <div
                  className={`inline-block -rotate-2 rounded-lg border-4 px-5 py-2 text-2xl font-black tracking-wide shadow-[5px_5px_0px_#000] ${attack.badgeColor}`}
                >
                  {attack.headline}
                </div>
              </div>
              <p className="text-sm italic text-slate-200">{attack.quip}</p>
              <div className="mx-auto h-2.5 w-full max-w-md overflow-hidden rounded-full bg-black/70">
                <div
                  className={`h-full transition-all duration-75 ${
                    timeLeftPct < 30 ? 'bg-red-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${timeLeftPct}%` }}
                />
              </div>
            </div>
          ) : (
            <p className="font-mono text-sm font-bold text-amber-200">
              Bolsenbroek grijpt een nieuwe stempel...
            </p>
          )}
        </div>

        <p className="mt-3 text-center text-xs font-semibold text-amber-200">{feedback}</p>

        {/* 5 Reaction Buttons */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {ACTIONS.map((act) => (
            <button
              key={act.kind}
              type="button"
              onClick={() => handleAction(act.kind)}
              disabled={status !== 'fighting'}
              className={`rounded-lg border-2 p-2.5 text-left shadow-[3px_3px_0px_#000] transition-transform active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-50 ${act.style}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-black opacity-80">[{act.keyLabel}]</span>
              </div>
              <p className="mt-0.5 text-xs font-black leading-tight">{act.label}</p>
              <p className="text-[11px] font-semibold opacity-85">{act.sub}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
