import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FileCheck2, Shield, ShieldAlert, Sparkles, X } from 'lucide-react';
import { gameAudio } from '../game/audio';
import { AlvPerks, ENDING_DETAILS, EndingId, getEndingDetails, resolveEnding } from '../game/campaign';
import { assetUrl } from '../utils/assetUrl';

interface AlvBossFightProps {
  practice: boolean;
  perks: AlvPerks;
  collectedIds: readonly string[];
  onVictory: (bonusPoints: number, endingId: EndingId) => void;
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
    kind: 'verworpen',
    headline: 'DUBBELE € 392,48!',
    quip: '“U staat achter! (Oeps: wij betaalden dat bedrag zelf 2× uit op 24-09-2026!)”',
    badgeColor: 'bg-red-600 border-red-300 text-white',
  },
  {
    kind: 'goedpunt',
    headline: 'GOED PUNT!',
    quip: '“Daar komen we op de volgende ALV of in de nieuwsbrief op terug!”',
    badgeColor: 'bg-amber-400 border-amber-100 text-black',
  },
  {
    kind: 'goedpunt',
    headline: '(MEDEWERKER KANTOOR)',
    quip: '“Staat al sinds 2025 op ‘Vastgelegd’! Schuif maar door naar de commissie!”',
    badgeColor: 'bg-amber-400 border-amber-100 text-black',
  },
  {
    kind: 'justen',
    headline: 'EXCUUS: JUSTEN',
    quip: '“Justen werkt hier niet meer!” — (Getekend: Justen van Leeuwen, 22 dec 2026)',
    badgeColor: 'bg-teal-500 border-teal-200 text-black',
  },
  {
    kind: 'justen',
    headline: 'TIJDREIS 24 DEC!',
    quip: '“De vergadering van 11 januari ‘is’ al gehouden! Kopieer-plakfoutje, sorry!”',
    badgeColor: 'bg-teal-500 border-teal-200 text-black',
  },
  {
    kind: 'blanco',
    headline: 'BLZ. 4 BLANCO',
    quip: '“Resterende gebreken? Die zijn er op dit moment volgens mij niet!”',
    badgeColor: 'bg-white border-slate-300 text-slate-900',
  },
  {
    kind: 'blanco',
    headline: '“PET” 1 JANUARI!',
    quip: '“Nieuwe bijdragen gaan ‘pet’ 1 januari 2027 in — pagina 4 blijft wit!”',
    badgeColor: 'bg-white border-slate-300 text-slate-900',
  },
  {
    kind: 'hageman',
    headline: 'VAST EEN MUURTJE!',
    quip: '“Die scheuren komen vast door een oud binnenmuurtje of eigen renovatie!”',
    badgeColor: 'bg-purple-600 border-purple-200 text-white',
  },
  {
    kind: 'hageman',
    headline: 'DAK PRIMA! (€ 75K)',
    quip: '“In 2024 nog ‘in goede staat’, nu € 75.000 spoed! Teken even bij het kruisje!”',
    badgeColor: 'bg-purple-600 border-purple-200 text-white',
  },
];

const JVB_BLUNDER_TICKER = [
  'KANTOORBLUNDER: Soomers drukt per ongeluk op Ctrl+V — Justen staat wéér onderaan!',
  'KANTOORBLUNDER: Bolsenbroek slaat zijn rode stempel ondersteboven op lege blz. 4!',
  'KANTOORBLUNDER: Word-lijst loopt vast — alle agendapunten heten nu “1.”!',
  'KANTOORBLUNDER: Het JVB-faxapparaat uit 1998 geeft “ERROR: GEEN TIJDSTEMPEL”!',
  'KANTOORBLUNDER: (medewerker kantoor) blijkt een lege bureaustoel met een gele post-it!',
  'KANTOORBLUNDER: Het kasboek piept — € 392,48 weer per ongeluk dubbel overgemaakt!',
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
    sub: '13 dagen later weer terug!',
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

interface EvidenceCardDef {
  id: string;
  title: string;
  matches: AttackKind;
}

const EVIDENCE_DECK_ITEMS: EvidenceCardDef[] = [
  { id: 'bw-presentielijst', title: 'Presentielijst 391/721', matches: 'verworpen' },
  { id: 'bw-volmacht', title: 'Spookvolmacht + Tijdstempel', matches: 'verworpen' },
  { id: 'bw-stemtelling', title: 'Stemtelling grooteigenaar', matches: 'justen' },
  { id: 'bw-kvk', title: 'KvK-machtiging 85147850', matches: 'justen' },
  { id: 'story-hageman-2019', title: 'Hageman-rapport 10079', matches: 'hageman' },
  { id: 'dak-gevolgschade', title: 'Schadefoto’s 23-1', matches: 'blanco' },
  { id: 'dak-plooivorming', title: 'TTC Dakinspectie Plooivorming', matches: 'blanco' },
  { id: 'dak-daktrim', title: 'Verouderde daktrim ("Niet Oke")', matches: 'goedpunt' },
  { id: 'actie-deurdranger', title: 'Deurdranger Hek Nr. 1', matches: 'goedpunt' },
  { id: 'actie-berging', title: '0W Bergingslamp', matches: 'goedpunt' },
];

export const AlvBossFight: React.FC<AlvBossFightProps> = ({
  practice,
  perks,
  collectedIds,
  onVictory,
  onDefeat,
  onClose,
}) => {
  const startingBossHp = useMemo(() => {
    if (perks.spookvolmacht && perks.leasebakMission) return 55;
    if (perks.spookvolmacht || perks.leasebakMission) return 75;
    return 100;
  }, [perks.leasebakMission, perks.spookvolmacht]);

  const startingPlayerHp = perks.berging ? 125 : 100;

  const [bossHp, setBossHp] = useState(startingBossHp);
  const [playerHp, setPlayerHp] = useState(startingPlayerHp);
  const [autoShieldReady, setAutoShieldReady] = useState(perks.schadefotos);
  const [combo, setCombo] = useState(0);
  const [attack, setAttack] = useState<BossAttack | null>(null);
  const [timeLeftPct, setTimeLeftPct] = useState(100);
  const [feedback, setFeedback] = useState(
    'Bekijk je actieve dossiervoordelen en druk op Start om de ALV-confrontatie te openen.'
  );
  const [blunderNote, setBlunderNote] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [status, setStatus] = useState<'ready' | 'fighting' | 'won' | 'lost'>('ready');
  const [resolvedEnding, setResolvedEnding] = useState<EndingId>('normaal');
  const [bonusTotal, setBonusTotal] = useState(0);
  const [compactLandscape, setCompactLandscape] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight < 520 : false
  );

  useEffect(() => {
    const onResize = () => setCompactLandscape(window.innerHeight < 520);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const ownedEvidenceCards = useMemo(
    () => EVIDENCE_DECK_ITEMS.filter((card) => collectedIds.includes(card.id)),
    [collectedIds]
  );
  const maxEvidenceSlams = Math.min(3, Math.ceil(ownedEvidenceCards.length / 2));
  const [usedCardIds, setUsedCardIds] = useState<string[]>([]);
  const usedCardIdsRef = useRef<string[]>([]);

  const attackIdRef = useRef(0);
  const attackStartRef = useRef(0);
  const attackRef = useRef<BossAttack | null>(null);
  const statusRef = useRef<'ready' | 'fighting' | 'won' | 'lost'>('ready');
  const bossHpRef = useRef(startingBossHp);
  const playerHpRef = useRef(startingPlayerHp);
  const shieldRef = useRef(perks.schadefotos);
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
  shieldRef.current = autoShieldReady;
  comboRef.current = combo;
  usedCardIdsRef.current = usedCardIds;

  const perkBadges = [
    { key: 'hageman', active: perks.hageman, label: 'Hageman 2019: Krachtiger tegenaanval' },
    { key: 'deurdranger', active: perks.deurdranger, label: 'Deurdranger: Steun van bewoners' },
    { key: 'berging', active: perks.berging, label: 'Bergingslamp: 125% Geduld' },
    { key: 'schadefotos', active: perks.schadefotos, label: 'Schadefoto’s 23-1: 1× Auto-parry' },
    {
      key: 'spookvolmacht',
      active: perks.spookvolmacht || perks.leasebakMission,
      label:
        perks.spookvolmacht && perks.leasebakMission
          ? 'Spookvolmacht + Leasebak: Bluf op 55%'
          : 'Spookvolmacht: Bluf op 75%',
    },
  ];
  const activePerkCount = perkBadges.filter((b) => b.active).length;

  const finishVictoryImmediate = useCallback(() => {
    clearAllTimers();
    onVictory(bonusTotal, resolvedEnding);
  }, [bonusTotal, clearAllTimers, onVictory, resolvedEnding]);

  const finishDefeatImmediate = useCallback(() => {
    clearAllTimers();
    onDefeat();
  }, [clearAllTimers, onDefeat]);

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

  const startFight = useCallback(() => {
    if (!mountedRef.current || statusRef.current !== 'ready') return;
    statusRef.current = 'fighting';
    setStatus('fighting');
    setFeedback(
      startingBossHp < 100
        ? `Spookvolmacht ontmaskerd! Bolsenbroek start met slechts ${startingBossHp}% Quorum-bluf!`
        : 'Bolsenbroek & Soomers pakken de stempel! Klik of druk [1–5] om terug te slaan.'
    );
    scheduleTimeout(() => spawnNextAttack(startingBossHp), 320);
  }, [scheduleTimeout, spawnNextAttack, startingBossHp]);

  const applyPlayerDamage = useCallback(
    (msg: string) => {
      if (!mountedRef.current || statusRef.current !== 'fighting') return;

      // Schadefoto's 23-1 perk: automatically block/parry 1 incoming attack!
      if (shieldRef.current) {
        shieldRef.current = false;
        setAutoShieldReady(false);
        gameAudio.playBossHit();
        setShake(true);
        scheduleTimeout(() => setShake(false), 200);
        setFeedback('FOTO-SCHILD 23-1! De echte foto’s weerleggen Bolsenbroeks aanval automatisch!');
        attackRef.current = null;
        setAttack(null);
        scheduleTimeout(() => spawnNextAttack(bossHpRef.current), 520);
        return;
      }

      gameAudio.playHit();
      comboRef.current = 0;
      setCombo(0);
      setShake(true);
      scheduleTimeout(() => setShake(false), 320);
      setFeedback(msg);
      const nextHp = Math.max(0, playerHpRef.current - 20);
      playerHpRef.current = nextHp;
      setPlayerHp(nextHp);
      if (nextHp <= 0) {
        setResolvedEnding('slecht');
        statusRef.current = 'lost';
        setStatus('lost');
        gameAudio.playRecordScratch();
        scheduleTimeout(() => onDefeat(), 1700);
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

  const triggerBossVictory = useCallback(
    (finalCombo: number) => {
      const ending = resolveEnding({
        won: true,
        perks,
        collectedIds,
        bossPlayerHp: playerHpRef.current,
        practice,
      });
      setResolvedEnding(ending);
      const reward = practice
        ? 0
        : 500 +
          finalCombo * 25 +
          (ending === 'geheim' ? 500 : ending === 'goed' ? 250 : 0);
      setBonusTotal(reward);
      statusRef.current = 'won';
      setStatus('won');
      gameAudio.playFanfare();
      scheduleTimeout(() => onVictory(reward, ending), 2200);
    },
    [collectedIds, onVictory, perks, practice, scheduleTimeout]
  );

  const handlePlayEvidenceCard = useCallback(() => {
    if (!mountedRef.current || statusRef.current !== 'fighting' || !attackRef.current) return;
    const usedSet = new Set(usedCardIdsRef.current);
    if (usedSet.size >= maxEvidenceSlams) return;
    const available = ownedEvidenceCards.filter((c) => !usedSet.has(c.id));
    if (available.length === 0) return;

    const cur = attackRef.current;
    const matching = available.find((c) => c.matches === cur.kind);
    const chosenCard = matching ?? available[0];

    const nextUsed = [...usedCardIdsRef.current, chosenCard.id];
    usedCardIdsRef.current = nextUsed;
    setUsedCardIds(nextUsed);

    const nextCombo = comboRef.current + 1;
    comboRef.current = nextCombo;
    setCombo(nextCombo);

    const directCounter = !!(cur && chosenCard.matches === cur.kind);
    const dmg = directCounter ? 26 : 22;
    const nextBossHp = Math.max(0, bossHpRef.current - dmg);
    bossHpRef.current = nextBossHp;
    setBossHp(nextBossHp);
    const nextPlayerHp = Math.min(startingPlayerHp, playerHpRef.current + 8);
    playerHpRef.current = nextPlayerHp;
    setPlayerHp(nextPlayerHp);

    gameAudio.playVictory();
    setShake(true);
    scheduleTimeout(() => setShake(false), 240);
    setBlunderNote(JVB_BLUNDER_TICKER[nextCombo % JVB_BLUNDER_TICKER.length]);
    setFeedback(
      directCounter
        ? `BEWIJS OP TAFEL (${chosenCard.title})! Direct tegenargument (-${dmg}% bluf, +8% geduld)!`
        : `BEWIJS OP TAFEL (${chosenCard.title})! Bolsenbroek stokt (-${dmg}% bluf, +8% geduld)!`
    );

    attackRef.current = null;
    setAttack(null);
    if (nextBossHp <= 0) {
      triggerBossVictory(nextCombo);
    } else {
      scheduleTimeout(() => spawnNextAttack(nextBossHp), 520);
    }
  }, [maxEvidenceSlams, ownedEvidenceCards, scheduleTimeout, spawnNextAttack, startingPlayerHp, triggerBossVictory]);

  const handleAction = useCallback(
    (chosen: AttackKind) => {
      if (!mountedRef.current || statusRef.current !== 'fighting' || !attackRef.current) return;
      const cur = attackRef.current;
      if (chosen === cur.kind) {
        const nextCombo = comboRef.current + 1;
        comboRef.current = nextCombo;
        setCombo(nextCombo);

        const backingCount = ownedEvidenceCards.filter((c) => c.matches === cur.kind).length;
        let dmg = nextCombo >= 3 ? 25 : 20;
        if (backingCount > 0) dmg += Math.min(8, backingCount * 4);
        if (perks.hageman) dmg += cur.kind === 'hageman' ? 14 : 8;
        if (perks.deurdranger) dmg += 5;

        const nextBossHp = Math.max(0, bossHpRef.current - dmg);
        bossHpRef.current = nextBossHp;
        setBossHp(nextBossHp);

        if (perks.deurdranger && nextCombo >= 2 && playerHpRef.current < startingPlayerHp) {
          const nextPlayerHp = Math.min(startingPlayerHp, playerHpRef.current + 5);
          playerHpRef.current = nextPlayerHp;
          setPlayerHp(nextPlayerHp);
        }

        gameAudio.playBossHit();
        setShake(true);
        scheduleTimeout(() => setShake(false), 200);
        if (nextCombo >= 2) {
          setBlunderNote(JVB_BLUNDER_TICKER[nextCombo % JVB_BLUNDER_TICKER.length]);
        }
        setFeedback(
          perks.deurdranger && nextCombo >= 2
            ? `BEWONERSSTEUN ×${nextCombo}! De zaal juicht (+5% geduld, -${dmg}% bluf)!`
            : perks.hageman && cur.kind === 'hageman'
            ? `HAGEMAN-KRACHTSLAG! Dossier 10079 slaat in (-${dmg}% bluf)!`
            : backingCount > 0
            ? `MET STUKKEN ONDERBOUWD! Tegenargument raakt hard (-${dmg}% bluf)!`
            : nextCombo >= 3
            ? `COMBO ×${nextCombo}! Soomers schrijft koortsachtig mee (-${dmg}% bluf)!`
            : cur.kind === 'blanco'
            ? `BINGO! De foto’s van 23-1 leggen de zaal stil (-${dmg}% bluf)!`
            : `Raak! Bolsenbroek verslikt zich in zijn koffie (-${dmg}% bluf)!`
        );
        attackRef.current = null;
        setAttack(null);
        if (nextBossHp <= 0) {
          triggerBossVictory(nextCombo);
        } else {
          scheduleTimeout(() => spawnNextAttack(nextBossHp), 430);
        }
      } else {
        applyPlayerDamage('Verkeerde reactie! Bolsenbroek grijnst en pakt de stempel.');
      }
    },
    [
      applyPlayerDamage,
      ownedEvidenceCards,
      perks.deurdranger,
      perks.hageman,
      scheduleTimeout,
      spawnNextAttack,
      startingPlayerHp,
      triggerBossVictory,
    ]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        handleCloseSafe();
        return;
      }
      if (e.repeat) return;
      if (statusRef.current === 'ready' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        startFight();
        return;
      }
      if (e.key === '1') handleAction('verworpen');
      if (e.key === '2') handleAction('goedpunt');
      if (e.key === '3') handleAction('justen');
      if (e.key === '4') handleAction('blanco');
      if (e.key === '5') handleAction('hageman');
      if (e.code === 'KeyB') handlePlayEvidenceCard();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleAction, handleCloseSafe, handlePlayEvidenceCard, startFight]);

  const endingDetail = getEndingDetails(resolvedEnding, perks);

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-transparent safe-p-2 sm:p-4">
      <div
        className={`relative flex max-h-[97dvh] w-full max-w-2xl flex-col overflow-y-auto rounded-xl border-4 border-amber-400 bg-[#141722] text-white shadow-[10px_10px_0px_#000] transition-transform ${
          compactLandscape ? 'p-2.5' : 'p-3 sm:p-5'
        } ${shake ? 'translate-x-1.5 -rotate-1' : ''}`}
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
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-b border-white/15 ${
            compactLandscape ? 'pb-1.5' : 'pb-2 sm:pb-3'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <ShieldAlert
              className={`shrink-0 text-red-400 ${compactLandscape ? 'h-4 w-4' : 'h-5 w-5 sm:h-6 sm:w-6'}`}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              {!compactLandscape && (
                <p className="truncate font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300 sm:text-[11px]">
                  {practice ? 'OEFENCONFRONTATIE · ALV 9 DEC 2026' : 'EINDBAASGEVECHT · ALV 9 DEC 2026'}
                </p>
              )}
              <h2
                className={`truncate font-[var(--font-display)] font-black leading-tight ${
                  compactLandscape ? 'text-sm' : 'text-sm sm:text-xl'
                }`}
              >
                {practice && compactLandscape ? 'Oefen-ALV: ' : ''}Bolsenbroek &amp; Soomers vs. de VvE
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseSafe}
            className="inline-flex shrink-0 items-center gap-1 rounded border border-white/30 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Stop</span>
          </button>
        </div>

        {/* HP Bars */}
        <div
          className={`grid shrink-0 grid-cols-2 gap-2 ${
            compactLandscape ? 'mt-1.5' : 'mt-2 sm:mt-3 sm:gap-3'
          }`}
        >
          <div
            className={`rounded-lg border-2 border-red-500/60 bg-red-950/30 ${
              compactLandscape ? 'p-1.5' : 'p-2 sm:p-2.5'
            }`}
          >
            <div className="flex justify-between font-mono text-[11px] font-bold sm:text-xs">
              <span className="truncate text-red-300">QUORUM-BLUF</span>
              <span>{bossHp}%</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full border border-red-300/40 bg-black sm:h-3.5">
              <div
                className="h-full bg-red-500 transition-all duration-200"
                style={{ width: `${bossHp}%` }}
              />
            </div>
          </div>

          <div
            className={`rounded-lg border-2 border-emerald-500/60 bg-emerald-950/30 ${
              compactLandscape ? 'p-1.5' : 'p-2 sm:p-2.5'
            }`}
          >
            <div className="flex items-center justify-between font-mono text-[11px] font-bold sm:text-xs">
              <span className="inline-flex items-center gap-1 truncate text-emerald-300">
                <span>GEDULD {combo >= 2 ? `· ×${combo}` : ''}</span>
                {autoShieldReady && (
                  <Shield className="h-3.5 w-3.5 text-sky-300" aria-label="Foto-schild actief" />
                )}
              </span>
              <span>{playerHp}%</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full border border-emerald-300/40 bg-black sm:h-3.5">
              <div
                className="h-full bg-emerald-400 transition-all duration-200"
                style={{ width: `${Math.min(100, Math.round((playerHp / startingPlayerHp) * 100))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Battle Arena Strip */}
        <div
          className={`flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto rounded-xl border-2 border-white/15 bg-gradient-to-b from-slate-900 to-[#1b2234] text-center ${
            compactLandscape ? 'mt-1.5 p-2' : 'mt-2 min-h-[104px] p-3 sm:mt-3 sm:min-h-[152px] sm:p-4'
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
          {status === 'ready' ? (
            <motion.div
              key="boss-ready"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={`w-full ${compactLandscape ? 'space-y-1.5' : 'space-y-2.5'}`}
            >
              <p className={`text-slate-200 ${compactLandscape ? 'text-[11px] leading-snug' : 'text-xs leading-relaxed sm:text-sm'}`}>
                Kies bij elke smoes de passende reactie <strong className="text-amber-300">[1–5]</strong> ·{' '}
                <span className="font-mono text-emerald-300">{activePerkCount}/5 voordelen</span>
                {maxEvidenceSlams > 0 && (
                  <>
                    {' '}
                    · <span className="font-mono text-sky-300">{maxEvidenceSlams}× [B] Bewijs inzetten</span>
                  </>
                )}
              </p>
              {!compactLandscape && (
                <p className="text-[11px] text-slate-400">
                  Let op: hoe minder Quorum-bluf Bolsenbroek overhoudt, hoe sneller hij slaat.
                </p>
              )}
              <div
                className={`mx-auto grid gap-1 text-left ${
                  compactLandscape ? 'max-w-full grid-cols-3 text-[10px]' : 'max-w-lg grid-cols-1 text-[11px] sm:grid-cols-2'
                }`}
              >
                {perkBadges.map((b) => (
                  <div
                    key={b.key}
                    className={`rounded border font-mono ${
                      compactLandscape ? 'truncate px-1.5 py-0.5' : 'px-2 py-1'
                    } ${
                      b.active
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/10 bg-white/5 text-slate-400'
                    }`}
                  >
                    {b.active ? '✓ ' : '○ '}
                    {b.label}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={startFight}
                className={`rounded-lg border-2 border-black bg-amber-400 font-black uppercase tracking-wide text-black shadow-[3px_3px_0px_#000] transition-transform hover:bg-amber-300 active:translate-x-0.5 active:translate-y-0.5 ${
                  compactLandscape ? 'px-4 py-1.5 text-xs' : 'px-5 py-2 text-sm'
                }`}
              >
                Start ALV-confrontatie [Spatie]
              </button>
            </motion.div>
          ) : status === 'won' ? (
            <motion.div
              key="boss-won"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-1.5 sm:space-y-2"
            >
              <Sparkles
                className={`mx-auto text-amber-300 ${compactLandscape ? 'h-6 w-6' : 'h-8 w-8 sm:h-10 sm:w-10'}`}
                aria-hidden="true"
              />
              <p className="font-mono text-[11px] font-bold text-amber-300">
                {practice ? 'OEFENCONFRONTATIE VOLTOOID' : endingDetail.kicker}
              </p>
              <p className="font-[var(--font-display)] text-lg font-black text-emerald-300 sm:text-2xl">
                {practice ? 'Oefen-ALV gewonnen!' : endingDetail.title}
              </p>
              <p className="text-xs text-slate-200 sm:text-sm">
                {practice
                  ? 'Oefenronde voltooid (0 ptn in oefenmodus) · Verzamel het volledige dak- en 5:126 BW-dossier voor de echte ALV-uitkomst.'
                  : `+${bonusTotal} bonuspunten op zak.`}
              </p>
              <button
                type="button"
                onClick={finishVictoryImmediate}
                className="mt-1 rounded-lg border-2 border-black bg-emerald-400 px-4 py-1.5 text-xs font-black uppercase tracking-wide text-black shadow-[2px_2px_0px_#000] hover:bg-emerald-300"
              >
                {practice ? 'Terug naar straat →' : 'Bekijk uitkomst →'}
              </button>
            </motion.div>
          ) : status === 'lost' ? (
            <motion.div
              key="boss-lost"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-2"
            >
              <p className="font-mono text-[11px] font-bold text-red-300">
                {ENDING_DETAILS.slecht.kicker}
              </p>
              <p className="font-[var(--font-display)] text-xl font-black text-red-400 sm:text-2xl">
                {ENDING_DETAILS.slecht.title}
              </p>
              <p className="text-xs text-slate-200 sm:text-sm">
                “Volgend jaar — of in 2028 — beter, Renger!”
              </p>
              <button
                type="button"
                onClick={finishDefeatImmediate}
                className="mt-1 rounded-lg border-2 border-black bg-red-400 px-4 py-1.5 text-xs font-black uppercase tracking-wide text-black shadow-[2px_2px_0px_#000] hover:bg-red-300"
              >
                Doorgaan →
              </button>
            </motion.div>
          ) : attack ? (
            <motion.div
              key={`atk-${attack.id}`}
              initial={{ opacity: 0, scale: 0.9, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="w-full space-y-2"
            >
              <div className="flex items-center justify-center gap-3">
                {attack.kind === 'blanco' && (
                  <img
                    src={assetUrl('/assets/aistudio/IMG_0271_3ad549ca.JPG')}
                    alt="Gapend plafondgat Lucellestraat 23-1"
                    className="h-12 w-16 rounded border-2 border-white object-cover shadow-[3px_3px_0px_#000] sm:h-16 sm:w-20"
                  />
                )}
                <div
                  className={`inline-block -rotate-2 rounded-lg border-4 px-3.5 py-1.5 text-lg font-black tracking-wide shadow-[4px_4px_0px_#000] sm:px-5 sm:py-2 sm:text-2xl ${attack.badgeColor}`}
                >
                  {attack.headline}
                </div>
              </div>
              <p className="text-xs italic text-slate-200 sm:text-sm">{attack.quip}</p>
              {blunderNote && status === 'fighting' && (
                <p className="mx-auto max-w-md rounded border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-200">
                  {blunderNote}
                </p>
              )}
              <div className="mx-auto h-2 w-full max-w-md overflow-hidden rounded-full bg-black/70 sm:h-2.5">
                <div
                  className={`h-full transition-all duration-75 ${
                    timeLeftPct < 30 ? 'bg-red-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${timeLeftPct}%` }}
                />
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="boss-wait"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="space-y-1.5"
            >
              <p className="font-mono text-xs font-bold text-amber-200 sm:text-sm">
                Bolsenbroek grijpt een nieuwe stempel...
              </p>
              {blunderNote && (
                <p className="mx-auto max-w-md rounded border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-200">
                  {blunderNote}
                </p>
              )}
            </motion.div>
          )}
          </AnimatePresence>
        </div>

        {/* Pinned Footer: Feedback + Active Evidence Card Slam + 5 Reaction Buttons */}
        <div className={`shrink-0 ${compactLandscape ? 'mt-1.5 space-y-1' : 'mt-2 space-y-2 sm:mt-3'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 flex-1 truncate text-left text-[11px] font-semibold text-amber-200 sm:text-xs">
              {feedback}
            </p>
            {maxEvidenceSlams > 0 && (() => {
              const remaining = Math.max(0, maxEvidenceSlams - usedCardIds.length);
              const usedSet = new Set(usedCardIds);
              const nextCard =
                (attack && ownedEvidenceCards.find((c) => !usedSet.has(c.id) && c.matches === attack.kind)) ||
                ownedEvidenceCards.find((c) => !usedSet.has(c.id));
              return (
                <button
                  type="button"
                  onClick={handlePlayEvidenceCard}
                  disabled={status !== 'fighting' || remaining <= 0 || !attack}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border-2 border-sky-300 bg-sky-500 px-2.5 py-1 text-[11px] font-black text-slate-950 shadow-[2px_2px_0px_#000] transition-colors hover:bg-sky-400 disabled:opacity-40"
                  title={nextCard ? `Zet bewijsstuk in: ${nextCard.title}` : 'Geen ongebruikt bewijsstuk over'}
                >
                  <FileCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    [B] {remaining > 0 && nextCard ? `${nextCard.title} (${remaining}×)` : 'Bewijs op'}
                  </span>
                </button>
              );
            })()}
          </div>

          <div
            className={`grid gap-1.5 sm:gap-2 ${
              compactLandscape ? 'grid-cols-5' : 'grid-cols-2 sm:grid-cols-5'
            }`}
          >
            {ACTIONS.map((act) => {
              const hasBacking = ownedEvidenceCards.some((c) => c.matches === act.kind);
              return (
                <button
                  key={act.kind}
                  type="button"
                  onClick={() => handleAction(act.kind)}
                  disabled={status !== 'fighting'}
                  className={`rounded-lg border-2 text-left shadow-[3px_3px_0px_#000] transition-transform active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-50 ${
                    compactLandscape ? 'p-1.5' : 'p-2 sm:p-2.5'
                  } ${act.style}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[10px] font-black opacity-80 sm:text-[11px]">
                      [{act.keyLabel}]
                    </span>
                    {hasBacking && (
                      <span className="font-mono text-[9px] font-black uppercase opacity-90">
                        Stuk✓
                      </span>
                    )}
                  </div>
                  <p
                    className={`mt-0.5 font-black leading-tight ${
                      compactLandscape ? 'text-[11px]' : 'text-xs'
                    }`}
                  >
                    {act.label}
                  </p>
                  {!compactLandscape && (
                    <p className="text-[11px] font-semibold opacity-85">{act.sub}</p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
