import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BatteryCharging,
  BrickWall,
  ClipboardCheck,
  ExternalLink,
  Feather,
  Grid3x3,
  Scale,
  Wrench,
  X,
} from 'lucide-react';
import { gameAudio } from '../game/audio';

const HAGEMAN_PDF_PATH =
  '/assets/aistudio/7020_-_Rapport_bevindingen_en_advies_Hageman_10079_25-01-2019_822bac50.pdf';

interface QuizFinding {
  unit: string;
  issue: string;
  ref: string;
  correctIndex: number;
  options: string[];
  wrongQuip: string;
  rightNote: string;
}

const STANDLEIDING_FINDINGS: QuizFinding[] = [
  {
    unit: 'Schacht 23-1 · Linkerkant',
    issue: 'Oude donkere gietijzeren standleiding vol aanslag nog zichtbaar in de muur',
    ref: 'ALV-punt 3 · Afwijking offerte',
    correctIndex: 0,
    options: [
      'Afwijking: toetsen aan de oorspronkelijke offerte',
      'Gewoon een mooi industrieel kunstwerk!',
    ],
    wrongQuip: 'Helaas, voor een vintage buis in de slaapkamer betaal je geen renovatie.',
    rightNote: 'Raak! Onafhankelijke toetsing naast de offerte hoort er gewoon bij.',
  },
  {
    unit: 'Schacht 23-1 · Rechtergat',
    issue: 'Eén enkele losse rode baksteen klemgezet in een uitgehakt gat in het stucwerk',
    ref: 'Schachtinspectie · “Herstelwerk”',
    correctIndex: 1,
    options: [
      'Volledig afgewerkt conform bouwbesluit',
      'Noodlapwerk: één baksteen is geen afwerking',
    ],
    wrongQuip: 'Zelfs Bob de Bouwer zou hier even stil van worden!',
    rightNote: 'BAM! Eén rode steen in een open muur gaat niet door als stucwerk.',
  },
  {
    unit: 'Schacht 23-1 · Boven & tussen de buizen',
    issue: 'Oranje vochtplekken bij het plafond + groene schuimflarden naast kaal bimsbeton',
    ref: 'ALV-notulen vs. schachtfoto',
    correctIndex: 0,
    options: [
      'Vastleggen & onafhankelijk onderzoeken (geen “geen gebreken”)',
      'Schilderen met extra witte latex en vergeten',
    ],
    wrongQuip: 'Latex droogt geen lekkage of opengebroken schacht!',
    rightNote: 'Topscore! Alle 3 de afwijkingen in de standleiding-schacht vastgelegd.',
  },
];

interface BingoSquare {
  id: number;
  label: string;
  sub: string;
}

const BINGO_SQUARES: BingoSquare[] = [
  { id: 0, label: 'Staat op de website', sub: 'Klassieker 2022–2026' },
  { id: 1, label: 'Wij hebben geen stem', sub: 'Bolsenbroek (2022)' },
  { id: 2, label: '“Pet” 1 jan 2027', sub: 'Typo in ALV-notulen' },
  { id: 3, label: 'Blz. 4 is leeg!', sub: 'Officiële notulen' },
  { id: 4, label: 'GRATIS VAK: 23-1!', sub: 'Dossier € 4.906,36' },
  { id: 5, label: 'Duurzaamheidscomm.', sub: 'Doorschuif-loket' },
  { id: 6, label: 'Geen gebreken nu', sub: 'Zie rietplafond...' },
  { id: 7, label: 'Maart-ALV verdwenen', sub: 'Spoorloos (2022)' },
  { id: 8, label: '31-1: achteraf OK!', sub: 'CV-ketel precedent' },
];

const BINGO_PROMPTS: { prompt: string; targetId: number }[] = [
  { prompt: '“Waar vind ik het schoonmaakprogramma en de planning?”', targetId: 0 },
  { prompt: '“Waarom zijn er geen notities op pagina vier van het verslag?”', targetId: 3 },
  { prompt: '“Wat gebeurt er volgens de notulen met mijn verzoek voor 3H?”', targetId: 5 },
  { prompt: '“Waarom stemt JVB zelf niet tegen gekke voorstellen?”', targetId: 1 },
  { prompt: '“Wanneer gaat dat mysterieuze hoofddeksel van 1 jan in?”', targetId: 2 },
  { prompt: '“Zijn er nog gebreken bij Lucellestraat 23-1?”', targetId: 6 },
  { prompt: '“Wat werd er besloten over de al verplaatste CV-ketel?”', targetId: 8 },
  { prompt: '“Waar is die beloofde extra voorjaarsvergadering gebleven?”', targetId: 7 },
];

const BINGO_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const CENTER_OPPOSITE_PAIRS: [number, number][] = [
  [0, 8],
  [1, 7],
  [2, 6],
  [3, 5],
];

function buildShuffledBingoPrompts(): { prompt: string; targetId: number }[] {
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const copy = [...BINGO_PROMPTS];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    const firstTwo = new Set([copy[0].targetId, copy[1].targetId]);
    const instantCenterWin = CENTER_OPPOSITE_PAIRS.some(
      ([a, b]) => firstTwo.has(a) && firstTwo.has(b)
    );
    if (!instantCenterWin) return copy;
  }
  return [...BINGO_PROMPTS];
}

const ROD_EVENTS = [
  'Voorbijrijdende bakfiets over de drempel!',
  'Geheimzinnig binnenmuurtje beweegt mee…',
  'Iemand niest op nummer 23-II!',
  'Zinkblokje valt van het balkon!',
];

interface HagemanFinding {
  unit: string;
  issue: string;
  ref: string;
  correctIndex: number;
  options: string[];
  wrongQuip: string;
  rightNote: string;
}

const HAGEMAN_FINDINGS: HagemanFinding[] = [
  {
    unit: 'Lucellestraat 3-II',
    issue: 'Wijde scheuren in metselwerk boven het verlaagde plafond (foto 1–2)',
    ref: 'Dossier 10079 · §3.2 / §4.1',
    correctIndex: 0,
    options: [
      'Niet-dragende scheidingswand; oud werk zonder starre steun',
      'Directe noodevacuatie van het hele portiek!',
    ],
    wrongQuip: 'Overdreven! ir. van Drie noemt het expliciet niet-dragend.',
    rightNote: 'Exact! Zichtbaar in de kast boven het plafond, vermoedelijk al oud.',
  },
  {
    unit: 'Lucellestraat 7-III',
    issue: 'Aanzienlijke diagonale scheur in achter-slaapkamer (foto 4)',
    ref: 'Dossier 10079 · §3.3 / §5',
    correctIndex: 1,
    options: [
      'Alleen een likje latex erover',
      'Herstellen voor lucht- en geluidsdichtheid',
    ],
    wrongQuip: 'Alleen verven houdt geen geluid of tocht tegen!',
    rightNote: 'Raak! Enige scheur waarvoor Hageman actief herstel adviseert (geluid/lucht).',
  },
  {
    unit: 'Lucellestraat 23-I',
    issue: 'Scheur tussen metselwerk & balkonplaat + uitstekend metselwerk (foto 8)',
    ref: 'Dossier 10079 · §3.4 / §4.4 / §5',
    correctIndex: 0,
    options: [
      'Corrosie stalen ligger → voegwerk / hydrofoberen / zink-KB',
      'Komt vast door een oud binnenmuurtje!',
    ],
    wrongQuip: 'Klassiek JVB-excuus! De stalen balkonligger zet uit door roest.',
    rightNote: 'BAM! Roestende stalen liggers stoppen met vochtkering of zinkblokjes (KB).',
  },
  {
    unit: 'Lucellestraat 31-hs',
    issue: 'Verticale scheur in scheidingswand tussen keuken & slaapkamer (foto 9)',
    ref: 'Dossier 10079 · §3.5 / §4.3',
    correctIndex: 1,
    options: [
      'Hele gebouw slopen en opnieuw beginnen',
      'Vloerdoorbuiging door verbouwing; esthetisch vullen',
    ],
    wrongQuip: 'Wat rigoureus — Hageman ziet geen constructieve noodzaak.',
    rightNote: 'Klopt! Constructief geen noodzaak, wel netjes uitkrabben en vullen.',
  },
];

interface BuurtStuntModalProps {
  stuntId: string;
  alreadyCompleted?: boolean;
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
  alreadyCompleted = false,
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
  const chargeRef = useRef(8);
  const [taps, setTaps] = useState(0);
  chargeRef.current = charge;

  // --- Stunt 3: Meeuwen van de schotel verjagen ---
  const [gulls, setGulls] = useState<GullTarget[]>(initialGulls);
  const [shooedCount, setShooedCount] = useState(0);

  // --- Stunt 4: Hageman 2019 (Dossier 10079) inspectie ---
  const [hagemanIdx, setHagemanIdx] = useState(0);
  const [hagemanFeedback, setHagemanFeedback] = useState(
    'Kies per woning de échte conclusie uit Hageman-rapport 10079!'
  );
  const [hagemanShake, setHagemanShake] = useState(false);

  // --- Stunt 5: Standleiding & De Enkele Baksteen ---
  const [standIdx, setStandIdx] = useState(0);
  const [standFeedback, setStandFeedback] = useState(
    'Markeer alle 3 de afwijkingen in de opengehakte schacht bij 23-1!'
  );
  const [standShake, setStandShake] = useState(false);

  // --- Stunt 6: Gordijnrail-Balans 23-1 ---
  const [rodAngle, setRodAngle] = useState(6);
  const [rodHoldSec, setRodHoldSec] = useState(0);
  const [rodEvent, setRodEvent] = useState('Houd de losse zwarte roede 5 seconden recht!');
  const rodAngleRef = useRef(6);
  const rodVelRef = useRef(0.35);
  const rodHoldRef = useRef(0);

  // --- Stunt 7: JVB Antwoord-Bingo ---
  const [bingoPrompts, setBingoPrompts] = useState(buildShuffledBingoPrompts);
  const [bingoMarks, setBingoMarks] = useState<number[]>([4]); // Center free square
  const [bingoPromptIdx, setBingoPromptIdx] = useState(0);
  const [bingoFeedback, setBingoFeedback] = useState(
    'Klik het juiste JVB-antwoord! Scoor 3 op een rij voor BINGO!'
  );
  const [bingoShake, setBingoShake] = useState(false);

  useEffect(() => {
    if (stuntId === 'stunt-pet-en-website') {
      setBingoPrompts(buildShuffledBingoPrompts());
      setBingoMarks([4]);
      setBingoPromptIdx(0);
    }
  }, [stuntId]);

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

  // Gordijnrail balance physics loop
  useEffect(() => {
    if (stuntId !== 'stunt-gordijnrail-23-1' || won) return;
    let tick = 0;
    const id = window.setInterval(() => {
      tick += 1;
      if (tick % 32 === 0) {
        const push = (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.1);
        rodVelRef.current += push;
        setRodEvent(ROD_EVENTS[Math.floor(Math.random() * ROD_EVENTS.length)]);
      }
      // Gentle unstable gravity pull away from 0°
      const angle = rodAngleRef.current;
      rodVelRef.current += Math.sign(angle || 1) * 0.14;
      rodVelRef.current *= 0.96;
      const nextAngle = Math.max(-42, Math.min(42, angle + rodVelRef.current));
      rodAngleRef.current = nextAngle;
      setRodAngle(nextAngle);

      if (Math.abs(nextAngle) <= 13) {
        rodHoldRef.current = Math.min(5, rodHoldRef.current + 0.05);
      } else {
        rodHoldRef.current = Math.max(0, rodHoldRef.current - 0.025);
      }
      setRodHoldSec(rodHoldRef.current);
      if (rodHoldRef.current >= 5 && !wonRef.current) {
        finishStunt(200);
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [finishStunt, stuntId, won]);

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
    gameAudio.playTick(500 + chargeRef.current * 4);
    setTaps((t) => t + 1);
    setCharge((prev) => {
      const next = Math.min(100, prev + 11.5);
      chargeRef.current = next;
      if (next >= 100) {
        finishStunt(180);
      }
      return next;
    });
  }, [finishStunt]);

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

  const handleHagemanAnswer = useCallback(
    (optionIdx: number) => {
      if (wonRef.current) return;
      const item = HAGEMAN_FINDINGS[hagemanIdx];
      if (!item) return;
      if (optionIdx === item.correctIndex) {
        gameAudio.playDrill();
        setHagemanFeedback(`✓ ${item.rightNote}`);
        const next = hagemanIdx + 1;
        if (next >= HAGEMAN_FINDINGS.length) {
          finishStunt(220);
        } else {
          setHagemanIdx(next);
        }
      } else {
        gameAudio.playBoing();
        setHagemanFeedback(`✗ ${item.wrongQuip}`);
        setHagemanShake(true);
        scheduleTimeout(() => setHagemanShake(false), 260);
      }
    },
    [finishStunt, hagemanIdx, scheduleTimeout]
  );

  const handleStandAnswer = useCallback(
    (optionIdx: number) => {
      if (wonRef.current) return;
      const item = STANDLEIDING_FINDINGS[standIdx];
      if (!item) return;
      if (optionIdx === item.correctIndex) {
        gameAudio.playDrill();
        setStandFeedback(`✓ ${item.rightNote}`);
        const next = standIdx + 1;
        if (next >= STANDLEIDING_FINDINGS.length) {
          finishStunt(220);
        } else {
          setStandIdx(next);
        }
      } else {
        gameAudio.playBoing();
        setStandFeedback(`✗ ${item.wrongQuip}`);
        setStandShake(true);
        scheduleTimeout(() => setStandShake(false), 260);
      }
    },
    [finishStunt, scheduleTimeout, standIdx]
  );

  const handleRodNudge = useCallback((dir: -1 | 1) => {
    if (wonRef.current) return;
    gameAudio.playTick(dir < 0 ? 440 : 520);
    rodVelRef.current += dir * 2.9;
  }, []);

  const handleBingoClick = useCallback(
    (squareId: number) => {
      if (wonRef.current || bingoMarks.includes(squareId)) return;
      const current = bingoPrompts[bingoPromptIdx];
      if (!current) return;
      if (squareId === current.targetId) {
        gameAudio.playDrill();
        const nextMarks = [...bingoMarks, squareId];
        setBingoMarks(nextMarks);
        const hasBingo = BINGO_LINES.some((line) => line.every((id) => nextMarks.includes(id)));
        if (hasBingo) {
          setBingoFeedback('BINGO!! Drie klassieke VvE-antwoorden op een rij!');
          finishStunt(240);
          return;
        }
        // Advance to next unhit prompt in the shuffled queue
        const nextIdx = bingoPrompts.findIndex(
          (p, i) => i > bingoPromptIdx && !nextMarks.includes(p.targetId)
        );
        const fallbackIdx = bingoPrompts.findIndex((p) => !nextMarks.includes(p.targetId));
        setBingoPromptIdx(nextIdx >= 0 ? nextIdx : Math.max(0, fallbackIdx));
        setBingoFeedback('✓ Raak! Volgende bewonersvraag…');
      } else {
        gameAudio.playBoing();
        setBingoFeedback('✗ Dat was een ánder afpoeier-excuus! Probeer nog eens.');
        setBingoShake(true);
        scheduleTimeout(() => setBingoShake(false), 260);
      }
    },
    [bingoMarks, bingoPromptIdx, bingoPrompts, finishStunt, scheduleTimeout]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        handleCancelSafe();
        return;
      }
      if (stuntId === 'story-hageman-2019') {
        if (e.repeat) return;
        if (e.key === '1') {
          e.preventDefault();
          handleHagemanAnswer(0);
        } else if (e.key === '2') {
          e.preventDefault();
          handleHagemanAnswer(1);
        }
        return;
      }
      if (stuntId === 'stunt-standleiding-baksteen') {
        if (e.repeat) return;
        if (e.key === '1') {
          e.preventDefault();
          handleStandAnswer(0);
        } else if (e.key === '2') {
          e.preventDefault();
          handleStandAnswer(1);
        }
        return;
      }
      if (stuntId === 'stunt-gordijnrail-23-1') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          handleRodNudge(-1);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          handleRodNudge(1);
        }
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        if (e.repeat) return;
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
  }, [
    handleCancelSafe,
    handleDynamoTap,
    handleHagemanAnswer,
    handleRodNudge,
    handleScrewHit,
    handleStandAnswer,
    stuntId,
  ]);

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
      : stuntId === 'story-hageman-2019'
      ? {
          tag: 'BUURT-STUNT · DOSSIER 10079 (2019)',
          title: 'Hageman Inspectie: Roest of Binnenmuurtje?',
          accent: 'border-sky-400',
          icon: <ClipboardCheck className="h-5 w-5 text-sky-300" aria-hidden="true" />,
        }
      : stuntId === 'stunt-standleiding-baksteen'
      ? {
          tag: 'BUURT-STUNT · SCHACHT 23-1',
          title: 'De Enkele Baksteen & Standleiding-Check',
          accent: 'border-orange-400',
          icon: <BrickWall className="h-5 w-5 text-orange-300" aria-hidden="true" />,
        }
      : stuntId === 'stunt-gordijnrail-23-1'
      ? {
          tag: 'BUURT-STUNT · KOZIJN 23-1',
          title: 'Gordijnrail-Balans boven het Kozijn',
          accent: 'border-rose-400',
          icon: <Scale className="h-5 w-5 text-rose-300" aria-hidden="true" />,
        }
      : stuntId === 'stunt-pet-en-website'
      ? {
          tag: 'BUURT-STUNT · ALV-BINGO',
          title: 'JVB Antwoord-Bingo: “Staat op de Website!”',
          accent: 'border-yellow-400',
          icon: <Grid3x3 className="h-5 w-5 text-yellow-300" aria-hidden="true" />,
        }
      : {
          tag: 'BUURT-STUNT · DAK & SCHOTEL 2022',
          title: 'Verjaag de Slachtafval-Meeuwen!',
          accent: 'border-purple-400',
          icon: <Feather className="h-5 w-5 text-purple-300" aria-hidden="true" />,
        };

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-2 sm:p-4">
      <div
        className={`max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-xl border-4 ${headerMeta.accent} bg-[#141821] p-4 sm:p-6 text-white shadow-[8px_8px_0px_#000] transition-transform ${
          screwShake || hagemanShake || standShake || bingoShake ? 'translate-x-1.5 -rotate-1' : ''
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
              {won
                ? alreadyCompleted
                  ? 'OPNIEUW BEHAALD! (OEFENRONDE)'
                  : 'GELUKT! +180 BONUS!'
                : 'SCHROEF VAST! [SPATIE]'}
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
              {won
                ? alreadyCompleted
                  ? 'LICHT AAN! (OEFENRONDE)'
                  : 'LICHT AAN! +180 BONUS!'
                : 'ZWENGEL AAN! [SPATIE]'}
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
              <div className="pointer-events-none absolute bottom-12 left-1/2 -translate-x-1/2 rounded-t-full border-4 border-slate-200 bg-slate-500 px-8 py-2 text-[11px] font-black text-slate-900">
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
                    {alreadyCompleted ? 'DAK SCHOON! (OEFENRONDE)' : 'DAK SCHOON! +200 BONUS!'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
        {/* STUNT 4: HAGEMAN 2019 (DOSSIER 10079) */}
        {stuntId === 'story-hageman-2019' && (
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-sky-300">
              <span>
                Woning {Math.min(hagemanIdx + 1, HAGEMAN_FINDINGS.length)} / {HAGEMAN_FINDINGS.length}
              </span>
              <a
                href={HAGEMAN_PDF_PATH}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-amber-300 underline underline-offset-2 hover:text-amber-200"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>Open PDF (13 blz.)</span>
              </a>
            </div>

            {!won ? (
              <>
                <div className="rounded-lg border-2 border-white/15 bg-slate-900 p-4">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    {HAGEMAN_FINDINGS[hagemanIdx].ref}
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-white">
                    {HAGEMAN_FINDINGS[hagemanIdx].unit}
                  </h3>
                  <p className="mt-1 text-sm text-slate-200">
                    {HAGEMAN_FINDINGS[hagemanIdx].issue}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {HAGEMAN_FINDINGS[hagemanIdx].options.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleHagemanAnswer(idx)}
                      className="w-full cursor-pointer rounded-lg border-2 border-white/20 bg-white/5 px-4 py-3 text-left text-sm font-semibold text-white transition-colors hover:border-sky-400 hover:bg-sky-500/20"
                    >
                      <span className="mr-2 font-mono text-xs text-sky-300">[{idx + 1}]</span>
                      {opt}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-2 rounded-lg border-2 border-emerald-400 bg-emerald-600/25 p-5 text-center">
                <p className="text-xl font-black text-emerald-200">
                  {alreadyCompleted
                    ? 'DOSSIER 10079 GECONTROLEERD! (OEFENRONDE)'
                    : 'DOSSIER 10079 VRIJGESPEELD! +220 BONUS!'}
                </p>
                <p className="text-xs text-slate-200">
                  Hageman (ir. G.W.J. van Drie): geen overdrijving over instorting, maar wél
                  roestende stalen liggers in gevels &amp; balkons (o.a. bij 23-I) aanpakken!
                </p>
              </div>
            )}

            <p className="text-center text-xs font-semibold text-amber-200">{hagemanFeedback}</p>
          </div>
        )}

        {/* STUNT 5: STANDLEIDING & DE ENKELE BAKSTEEN */}
        {stuntId === 'stunt-standleiding-baksteen' && (
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-orange-300">
              <span>
                Afwijking {Math.min(standIdx + 1, STANDLEIDING_FINDINGS.length)} /{' '}
                {STANDLEIDING_FINDINGS.length}
              </span>
              <span>Offerte vs. Schacht 23-1</span>
            </div>

            {!won ? (
              <>
                <div className="flex flex-col gap-3 rounded-lg border-2 border-orange-500/40 bg-slate-900 p-3 sm:flex-row sm:items-center">
                  <img
                    src="/assets/aistudio/IMG_6829_296e93d1.JPG"
                    alt="Opengehakte standleiding-schacht bij 23-1 met enkele rode baksteen"
                    loading="lazy"
                    decoding="async"
                    className="h-32 w-full shrink-0 rounded border border-white/15 object-cover sm:w-28"
                  />
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-orange-300">
                      {STANDLEIDING_FINDINGS[standIdx].ref}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-white">
                      {STANDLEIDING_FINDINGS[standIdx].unit}
                    </h3>
                    <p className="mt-1 text-sm text-slate-200">
                      {STANDLEIDING_FINDINGS[standIdx].issue}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {STANDLEIDING_FINDINGS[standIdx].options.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleStandAnswer(idx)}
                      className="w-full cursor-pointer rounded-lg border-2 border-white/20 bg-white/5 px-4 py-3 text-left text-sm font-semibold text-white transition-colors hover:border-orange-400 hover:bg-orange-500/20"
                    >
                      <span className="mr-2 font-mono text-xs text-orange-300">[{idx + 1}]</span>
                      {opt}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-2 rounded-lg border-2 border-emerald-400 bg-emerald-600/25 p-5 text-center">
                <p className="text-xl font-black text-emerald-200">
                  {alreadyCompleted
                    ? 'SCHACHT GECONTROLEERD! (OEFENRONDE)'
                    : 'SCHACHT VASTGELEGD! +220 BONUS!'}
                </p>
                <p className="text-xs text-slate-200">
                  De eenzame rode baksteen mag met vervroegd pensioen — onafhankelijke toetsing
                  tegen de oorspronkelijke offerte blijft keihard op de agenda!
                </p>
              </div>
            )}

            <p className="text-center text-xs font-semibold text-amber-200">{standFeedback}</p>
          </div>
        )}

        {/* STUNT 6: GORDIJNRAIL-BALANS 23-1 */}
        {stuntId === 'stunt-gordijnrail-23-1' && (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-slate-200">
              Gebruik <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs">←</kbd>{' '}
              / <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs">→</kbd> (of de
              knoppen) om de gordijnrail <strong>5,0 seconden</strong> binnen de groene zone
              waterpas te houden!
            </p>

            {/* Visual window cutout + real photo backdrop + tilting curtain rod */}
            <div className="relative flex h-48 w-full flex-col items-center justify-center overflow-hidden rounded-lg border-2 border-white/20 bg-stone-900">
              <img
                src="/assets/aistudio/IMG_6834_4deccd60.JPG"
                alt="Gestripte betonstrook en gordijnroede boven het kozijn bij 23-1"
                loading="lazy"
                decoding="async"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
              />
              <div className="pointer-events-none absolute inset-0 bg-black/35" />
              {/* Orange lintel strip */}
              <div className="absolute inset-x-0 bottom-8 h-2.5 bg-orange-600/90" />
              <div className="absolute inset-x-0 bottom-0 h-8 border-t-4 border-white bg-slate-200/95 text-center text-[11px] font-black leading-7 text-slate-800">
                KUNSTSTOF KOZIJN 23-1
              </div>

              {/* Tilting curtain rod */}
              <div
                className="relative z-10 flex w-4/5 items-center justify-between rounded-full bg-slate-950 px-3 py-2 shadow-lg ring-2 ring-white/20 transition-transform duration-75"
                style={{ transform: `rotate(${rodAngle}deg)` }}
              >
                <span className="h-3 w-3 rounded-full bg-amber-300" />
                <span className="font-mono text-[11px] font-bold text-slate-200">
                  {Math.round(rodAngle)}° {Math.abs(rodAngle) <= 13 ? '· WATERPAS!' : '· SCHEEF!'}
                </span>
                <span className="h-3 w-3 rounded-full bg-amber-300" />
              </div>

              {won && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-emerald-600/90 text-center">
                  <p className="text-2xl font-black text-white">
                    {alreadyCompleted ? 'WATERPAS! (OEFENRONDE)' : 'WATERPAS! +200 BONUS!'}
                  </p>
                </div>
              )}
            </div>

            {/* Hold progress bar */}
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[11px] text-slate-300">
                <span>{rodEvent}</span>
                <strong className={Math.abs(rodAngle) <= 13 ? 'text-emerald-300' : 'text-rose-300'}>
                  {rodHoldSec.toFixed(1)}s / 5.0s
                </strong>
              </div>
              <div className="h-4 w-full overflow-hidden rounded-full border-2 border-white/20 bg-slate-900">
                <div
                  className="h-full bg-emerald-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, (rodHoldSec / 5) * 100)}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleRodNudge(-1)}
                disabled={won}
                className="rounded-lg border-2 border-black bg-rose-400 py-3 text-sm font-black uppercase text-black shadow-[3px_3px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-60"
              >
                ← Duw Links
              </button>
              <button
                type="button"
                onClick={() => handleRodNudge(1)}
                disabled={won}
                className="rounded-lg border-2 border-black bg-rose-400 py-3 text-sm font-black uppercase text-black shadow-[3px_3px_0px_#000] active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-60"
              >
                Duw Rechts →
              </button>
            </div>
          </div>
        )}

        {/* STUNT 7: JVB ANTWOORD-BINGO */}
        {stuntId === 'stunt-pet-en-website' && (
          <div className="mt-4 space-y-3">
            {!won ? (
              <>
                <div className="rounded-lg border-2 border-yellow-400/50 bg-slate-900 p-3 text-center">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-yellow-300">
                    Inkomende bewonersvraag:
                  </p>
                  <p className="mt-1 text-sm font-bold text-white">
                    {bingoPrompts[bingoPromptIdx]?.prompt}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {BINGO_SQUARES.map((sq) => {
                    const marked = bingoMarks.includes(sq.id);
                    return (
                      <button
                        key={sq.id}
                        type="button"
                        onClick={() => handleBingoClick(sq.id)}
                        disabled={marked}
                        className={`flex min-h-[76px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 p-2 text-center transition-colors ${
                          marked
                            ? 'border-emerald-300 bg-emerald-500/30 text-emerald-100'
                            : 'border-white/20 bg-white/5 text-white hover:border-yellow-400 hover:bg-yellow-500/15'
                        }`}
                      >
                        <span className="text-xs font-black leading-tight">{sq.label}</span>
                        <span className="mt-0.5 font-mono text-[11px] leading-tight text-slate-300">{sq.sub}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="space-y-2 rounded-lg border-2 border-emerald-400 bg-emerald-600/25 p-5 text-center">
                <p className="text-2xl font-black text-emerald-200">
                  {alreadyCompleted ? 'BINGO!! (OEFENRONDE)' : 'BINGO!! +240 BONUS!'}
                </p>
                <p className="text-xs text-slate-200">
                  Drie officiële VvE-antwoorden op een rij! Antwoord over de lege pagina 4?
                  “Zie de website.”
                </p>
              </div>
            )}

            <p className="text-center text-xs font-semibold text-amber-200">{bingoFeedback}</p>
          </div>
        )}
      </div>
    </div>
  );
};
