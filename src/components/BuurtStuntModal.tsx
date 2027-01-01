import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useSafeTimers } from '../hooks/useSafeTimers';
import {
  BatteryCharging,
  BrickWall,
  ClipboardCheck,
  ExternalLink,
  Feather,
  FileSearch,
  Flag,
  Grid3x3,
  ReceiptEuro,
  Ruler,
  Scale,
  Vote,
  Wrench,
  X,
} from 'lucide-react';
import { gameAudio } from '../game/audio';
import { assetUrl } from '../utils/assetUrl';
import { GeertRaceMiniGame } from './GeertRaceMiniGame';

const HAGEMAN_PDF_PATH =
  assetUrl('/assets/aistudio/7020_-_Rapport_bevindingen_en_advies_Hageman_10079_25-01-2019_822bac50.pdf');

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

interface QuorumCard {
  label: string;
  votes: number;
  detail: string;
  valid: boolean;
  rightNote: string;
  wrongNote: string;
}

const QUORUM_CARDS: QuorumCard[] = [
  {
    label: 'Woonfonds Nederland 5B B.V. — volmacht 1 dag te laat',
    votes: 108,
    detail: 'ALV 9 dec 2026: na opening ontvangen (schriftelijk erkend op 21 dec 2026; stemaantal oefenvoorbeeld).',
    valid: false,
    rightNote: 'Goed gezien! Te laat ontvangen volmacht telt niet mee voor het quorum.',
    wrongNote: 'Fout: op 21 dec erkende JVB dat een te late volmacht de ALV ongeldig maakt!',
  },
  {
    label: 'Twee appartementen (nr. 3H & nr. 13-1) — ondertekende presentielijst',
    votes: 18,
    detail: '9 stemmen per woning, vóór aanvang op de presentielijst getekend (art. 33 lid 9 MR).',
    valid: true,
    rightNote: 'Telt mee! 2 × 9 = 18 geldige woningstemmen.',
    wrongNote: 'Oeps! Deze eigenaren stonden keurig op tijd op de presentielijst.',
  },
  {
    label: 'RVG Vastgoed — mondelinge toezegging zonder schriftelijke volmacht',
    votes: 180,
    detail: 'Art. 36 MR1992 eist een schriftelijke volmacht vóór aanvang (stemaantal oefenvoorbeeld).',
    valid: false,
    rightNote: 'Strak! Een mondelinge toezegging vervangt geen schriftelijke volmacht.',
    wrongNote: 'Fout: zonder schriftelijke volmacht mogen deze stemmen niet meetellen.',
  },
  {
    label: 'Bergingen (4 stuks) — aanwezig met 1 stem per berging',
    votes: 4,
    detail: 'Volgens art. 34 Akte van Splitsing: 9 stemmen per woning, 1 stem per berging.',
    valid: true,
    rightNote: 'Precies! Ook bergingen tellen mee (4 × 1 = 4 stemmen).',
    wrongNote: 'Helaas: art. 34 geeft bergingen elk 1 geldige stem.',
  },
  {
    label: 'Dubbele stemtelling op één appartementsrecht',
    votes: 18,
    detail: 'Twee bewoners van dezelfde woning brengen ieder apart 9 stemmen uit.',
    valid: false,
    rightNote: 'Scherp! Per woning mag maar één keer 9 stemmen worden geteld.',
    wrongNote: 'Fout: één woning heeft samen 9 stemmen, niet 18!',
  },
];

interface LedgerLine {
  id: string;
  date: string;
  desc: string;
  amount: string;
  isError: boolean;
  note: string;
}

const LEDGER_LINES: LedgerLine[] = [
  {
    id: 'jul',
    date: '18-07-2026',
    desc: 'VvE-bijdrage jul-2026 (regulier)',
    amount: '€ 139,05 betaald',
    isError: false,
    note: 'Reguliere maandbijdrage is netjes betaald.',
  },
  {
    id: 'sep-ok',
    date: '08-09-2026',
    desc: 'VvE-bijdrage aug & sep-2026',
    amount: '2× € 139,05 betaald',
    isError: false,
    note: 'Beide maandbijdragen zijn volledig voldaan.',
  },
  {
    id: 'tbot1',
    date: '24-09-2026',
    desc: 'Uitbetaling tbot78288534 (bereddering)',
    amount: '+€ 392,48',
    isError: true,
    note: 'Eerste uitbetaling van exact hetzelfde bedrag (€ 392,48)!',
  },
  {
    id: 'tbot2',
    date: '24-09-2026',
    desc: 'Uitbetaling tbot78279462 (dubbel!)',
    amount: '+€ 392,48',
    isError: true,
    note: 'Tweede uitbetaling op dezelfde dag door JVB zelf!',
  },
  {
    id: 'dec',
    date: '19-12-2026',
    desc: 'VvE-bijdrage dec-2026 (regulier)',
    amount: '€ 139,05 betaald',
    isError: false,
    note: 'Ook december is gewoon op tijd voldaan.',
  },
  {
    id: 'incasso',
    date: '21-12-2026',
    desc: 'Dreiging incassokosten (€ 58,87 + btw)',
    amount: '+€ 71,23 → € 463,71',
    isError: true,
    note: 'Incassodreiging wegens eigen dubbele uitbetaling (zonder herinneringsdatum).',
  },
];

interface ContradictionRound {
  docA: string;
  docB: string;
  question: string;
  options: string[];
  correctIndex: number;
  rightNote: string;
  wrongNote: string;
}

const CONTRADICTION_ROUNDS: ContradictionRound[] = [
  {
    docA: 'Notulen 9 dec 2026 (Geert): “Inmiddels is Justen niet meer bij JVB in dienst — excuses!”',
    docB: 'Uitnodiging 2e ALV (22 dec): mailkop zegt “Contactpersoon: G. Bolsenbroek”, maar brief én mail tekenen vrolijk met “Justen van Leeuwen, VvE Manager”!',
    question: 'Wat is hier 13 dagen later per ongeluk gebeurd?',
    options: [
      'Geert kopieerde de brief zónder Justen weg te halen — hij is ineens “terug”!',
      'De vergadering begint om 15:00 uur in plaats van 19:30 uur',
      'Het complexnummer is veranderd van 7020 naar 7021',
    ],
    correctIndex: 0,
    rightNote: 'Dertien dagen later herrezen uit de notulen! Kopieer-plakken op z’n JVB’s.',
    wrongNote: 'Nee, kijk wie Geert per ongeluk weer in dienst heeft getekend op 22 december!',
  },
  {
    docA: 'E-mail 21 dec 2026: “ALV van 9 december is niet geldig — er komt een 2e ALV.”',
    docB: 'Stemoverzicht Twinq (24 dec 2026 voor 11 jan 2027): “De ALV geeft unaniem akkoord…”',
    question: 'Wat is er vreemd aan het Twinq-stemoverzicht?',
    options: [
      'Het pdf-bestand heeft 4 pagina’s in plaats van 2',
      'De voorstellen staan alvast in de verleden tijd als “unaniem akkoord”',
      'Er wordt gestemd met papieren stemkaarten in de berging',
    ],
    correctIndex: 1,
    rightNote: 'Scherp! De teksten zijn letterlijk uit de ongeldige notulen gekopieerd.',
    wrongNote: 'Niet helemaal — lees de voorstelteksten op 24 dec nog eens!',
  },
  {
    docA: 'Dakinspectie 2022: alle onderdelen beoordeeld als “Oke”.',
    docB: 'Dakinspectie 2026: dak & schoorstenen “Niet Oke” → mandaat € 75.000 excl. btw.',
    question: 'Wat was de schoorsteen-beoordeling volgens de e-mail van 19 dec 2026?',
    options: [
      'Altijd in nieuwstaat gebleven tussen 2014 en 2026',
      '2014 slecht → 2022 “Oke” → 2026 opnieuw slecht',
      'In 2019 volledig gesloopt en vervangen door zonnepanelen',
    ],
    correctIndex: 1,
    rightNote: 'Exact! Zonder tussenliggend onderhoudsrapport werd slecht plots “Oke” en weer slecht.',
    wrongNote: 'Fout — het verloop in het dossier is: slecht → goed → weer slecht!',
  },
  {
    docA: 'E-mail 17 sep 2022: verzoek aan TC/kascommissie om JVB (> € 10.000/jr) te evalueren.',
    docB: 'Reactie JVB (19 & 20 sep 2022): “stemmingmakende mail van de heer Vechting”.',
    question: 'Wat eiste JVB op 20 sep 2022 vóór ze telefonisch wilden overleggen?',
    options: [
      'Een taart bij clubhuis Blauw Wit',
      'Een extra ledenvergadering binnen 7 dagen',
      'Een schriftelijk excuus per e-mail (en stoppen met CC’en)',
    ],
    correctIndex: 2,
    rightNote: '4/4! Dossier helemaal op orde!',
    wrongNote: 'Bijna! JVB eiste eerst een schriftelijk excuus per e-mail.',
  },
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

interface HagemanLabRound {
  kind: 'gauge' | 'diagnosis' | 'weld';
  ref: string;
  unit: string;
  prompt: string;
  crackType: 'hairline' | 'ceiling' | 'diagonal' | 'vertical' | 'beam';
  options?: string[];
  correctIndex?: number;
  rightNote: string;
  wrongNote: string;
}

const HAGEMAN_LAB_ROUNDS: HagemanLabRound[] = [
  {
    kind: 'gauge',
    ref: 'Dossier 10079 · §4.2 · foto 3 & 5',
    unit: '3-II & 7-III · Woonkamer',
    prompt: 'Meet de diagonale haarscheur tussen schoorsteen en voorgevel met de scheurwijzer:',
    crackType: 'hairline',
    options: ['max. 0,1 mm', 'ca. 2,5 mm', 'ruim 10 mm'],
    correctIndex: 0,
    rightNote: 'Exact! De overige schuine scheuren zijn max. 0,1 mm (geringe invloed op draagkracht).',
    wrongNote: 'Kijk nog eens op de scheurwijzer — dit is een fijne haarscheur van max. 0,1 mm!',
  },
  {
    kind: 'diagnosis',
    ref: 'Dossier 10079 · §3.2a / §4.1 · foto 1–2',
    unit: '3-II · Kast boven verlaagd plafond',
    prompt: 'Wijde scheuren in metselwerk boven de gang. Wat concludeert ir. G.W.J. van Drie?',
    crackType: 'ceiling',
    options: [
      'Niet-dragende wand zonder starre steun',
      'Directe bezwijking stalen kolom',
      'Nieuwe schade uit dakinspectie 2022',
    ],
    correctIndex: 0,
    rightNote: 'Juist! Geen constructief onderdeel; zichtzijden waren vermoedelijk al eerder dichtgesmeerd.',
    wrongNote: 'Niet helemaal — onder deze wanddelen zit geen starre steun; het is niet-dragend.',
  },
  {
    kind: 'diagnosis',
    ref: 'Dossier 10079 · §3.3b / §5 · foto 4',
    unit: '7-III · Achter-slaapkamer',
    prompt: 'Aanzienlijke diagonale scheur (oude reparatie laat los). Waarom adviseert Hageman herstel?',
    crackType: 'diagonal',
    options: [
      'Alleen een likje latex tegen vocht',
      'Scheidende functie (lucht & geluid)',
      'Gehele voorgevel van 220 mm slopen',
    ],
    correctIndex: 1,
    rightNote: 'Raak! Enige scheur waarbij herstel nodig is voor lucht- en geluidsdichtheid.',
    wrongNote: 'Fout — volgens §5 moet deze scheur dicht om lucht en geluid tegen te houden.',
  },
  {
    kind: 'diagnosis',
    ref: 'Dossier 10079 · §3.5a / §4.3 · foto 9',
    unit: '31-hs · Tussenwand keuken/slaapkamer',
    prompt: 'Verticale scheur (stopt ca. 1 m boven vloer). Wat is volgens Hageman de oorzaak?',
    crackType: 'vertical',
    options: [
      'Elastische vloerdoorbuiging',
      'Houtrot vanuit het souterrain',
      'Verstopping van de regenpijp',
    ],
    correctIndex: 0,
    rightNote: 'Klopt! Niet-dragende wanden steunen de vloer in praktijk bij verbouwingen.',
    wrongNote: 'Niet goed — §4.3 verklaart verticale scheuren door elastische vloerdoorbuiging.',
  },
  {
    kind: 'weld',
    ref: 'Dossier 10079 · §3.4d / §4.4 / §5 · foto 8 & 10',
    unit: '23-I · Stalen balkonligger',
    prompt: 'Roest zet uit en drukt de balkonplaat omhoog! Las 2 zinkblokjes (KB) op de ligger:',
    crackType: 'beam',
    rightNote: '2/2 zink-KB gelast! Samen met voegwerk/hydrofoberen stopt dit verdere corrosie.',
    wrongNote: '',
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
  const [crankAngle, setCrankAngle] = useState(0);
  const [crankTurbo, setCrankTurbo] = useState(false);
  const lastTapRef = useRef(0);
  useEffect(() => {
    chargeRef.current = charge;
  }, [charge]);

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
  const [standPhotoZoom, setStandPhotoZoom] = useState(false);
  const [standFeedback, setStandFeedback] = useState(
    'Markeer alle 3 de afwijkingen in de opengehakte schacht bij 23-1!'
  );
  const [standShake, setStandShake] = useState(false);

  // --- Stunt 6: Gordijnrail-Balans 23-1 ---
  const [rodAngle, setRodAngle] = useState(6);
  const [rodHoldSec, setRodHoldSec] = useState(0);
  const [rodEvent, setRodEvent] = useState('Houd de losse zwarte roede 5 seconden recht!');
  const [rodNudgeFlash, setRodNudgeFlash] = useState<-1 | 0 | 1>(0);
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

  // --- Stunt 8: Quorum-Check (721 stemmen) ---
  const [quorumIdx, setQuorumIdx] = useState(0);
  const [quorumVotes, setQuorumVotes] = useState(339);
  const [quorumFeedback, setQuorumFeedback] = useState(
    'Keur elke stemkaart of volmacht goed [1] of af [2]!'
  );
  const [quorumShake, setQuorumShake] = useState(false);

  // --- Stunt 9: Kascontrole dubbele € 392,48 ---
  const [foundErrors, setFoundErrors] = useState<string[]>([]);
  const [ledgerFeedback, setLedgerFeedback] = useState(
    'Klik de 3 fouten / dubbele boekingen op de specificatie van 21-12-2026 aan!'
  );
  const [ledgerShake, setLedgerShake] = useState(false);

  // --- Stunt 10: Wie is de Afzender? (Tegenstrijdigheden-Sprint) ---
  const [contraIdx, setContraIdx] = useState(0);
  const [contraFeedback, setContraFeedback] = useState(
    'Spot per ronde de echte tegenstrijdigheid uit het VvE-dossier!'
  );
  const [contraShake, setContraShake] = useState(false);

  // --- Stunt 11: Hageman Scheurwijzer & Zink-KB Lab ---
  const [labIdx, setLabIdx] = useState(0);
  const [gaugeMm, setGaugeMm] = useState(0.4);
  const [weldedNodes, setWeldedNodes] = useState<number[]>([]);
  const [labFeedback, setLabFeedback] = useState(
    'Dossier 10079 (25-01-2019): doorloop alle 5 inspecties uit het rapport!'
  );
  const [labShake, setLabShake] = useState(false);

  const [won, setWon] = useState(false);
  const wonRef = useRef(false);
  const { mountedRef, clearTimers, scheduleTimeout, deactivateAndClear } = useSafeTimers();

  const handleCancelSafe = useCallback(() => {
    deactivateAndClear();
    onCancel();
  }, [deactivateAndClear, onCancel]);

  const finishStunt = useCallback(
    (bonus: number) => {
      if (wonRef.current || !mountedRef.current) return;
      wonRef.current = true;
      setWon(true);
      gameAudio.playFanfare();
      scheduleTimeout(() => {
        onComplete(stuntId, bonus);
      }, 1350);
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
    const now = performance.now();
    const fast = lastTapRef.current > 0 && now - lastTapRef.current < 240;
    lastTapRef.current = now;
    setCrankTurbo(fast);
    setCrankAngle((a) => a + (fast ? 68 : 45));
    gameAudio.playTick(500 + chargeRef.current * 4 + (fast ? 110 : 0));
    setTaps((t) => t + 1);
    setCharge((prev) => {
      const gain = fast ? 14.5 : 11.5;
      const next = Math.min(100, prev + gain);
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

  const handleRodNudge = useCallback(
    (dir: -1 | 1) => {
      if (wonRef.current) return;
      gameAudio.playTick(dir < 0 ? 440 : 520);
      rodVelRef.current += dir * 2.9;
      setRodNudgeFlash(dir);
      scheduleTimeout(() => setRodNudgeFlash(0), 140);
    },
    [scheduleTimeout]
  );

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

  const handleQuorumDecision = useCallback(
    (approved: boolean) => {
      if (wonRef.current) return;
      const card = QUORUM_CARDS[quorumIdx];
      if (!card) return;
      if (approved === card.valid) {
        gameAudio.playDrill();
        setQuorumFeedback(`✓ ${card.rightNote}`);
        if (card.valid) {
          setQuorumVotes((prev) => Math.min(721, prev + card.votes));
        }
        const next = quorumIdx + 1;
        if (next >= QUORUM_CARDS.length) {
          finishStunt(240);
        } else {
          setQuorumIdx(next);
        }
      } else {
        gameAudio.playBoing();
        setQuorumFeedback(`✗ ${card.wrongNote}`);
        setQuorumShake(true);
        scheduleTimeout(() => setQuorumShake(false), 260);
      }
    },
    [finishStunt, quorumIdx, scheduleTimeout]
  );

  const handleLedgerClick = useCallback(
    (line: LedgerLine) => {
      if (wonRef.current || foundErrors.includes(line.id)) return;
      if (line.isError) {
        gameAudio.playDrill();
        const next = [...foundErrors, line.id];
        setFoundErrors(next);
        setLedgerFeedback(`✓ Fout ${next.length}/3: ${line.note}`);
        if (next.length >= 3) {
          finishStunt(250);
        }
      } else {
        gameAudio.playBoing();
        setLedgerFeedback(`✗ Geen fout: ${line.note}`);
        setLedgerShake(true);
        scheduleTimeout(() => setLedgerShake(false), 260);
      }
    },
    [finishStunt, foundErrors, scheduleTimeout]
  );

  const handleContraAnswer = useCallback(
    (optionIdx: number) => {
      if (wonRef.current) return;
      const round = CONTRADICTION_ROUNDS[contraIdx];
      if (!round) return;
      if (optionIdx === round.correctIndex) {
        gameAudio.playDrill();
        setContraFeedback(`✓ ${round.rightNote}`);
        const next = contraIdx + 1;
        if (next >= CONTRADICTION_ROUNDS.length) {
          finishStunt(260);
        } else {
          setContraIdx(next);
        }
      } else {
        gameAudio.playBoing();
        setContraFeedback(`✗ ${round.wrongNote}`);
        setContraShake(true);
        scheduleTimeout(() => setContraShake(false), 260);
      }
    },
    [contraIdx, finishStunt, scheduleTimeout]
  );

  const handleLabOption = useCallback(
    (optionIdx: number) => {
      if (wonRef.current) return;
      const round = HAGEMAN_LAB_ROUNDS[labIdx];
      if (!round || round.kind === 'weld') return;
      if (optionIdx === round.correctIndex) {
        gameAudio.playDrill();
        if (round.kind === 'gauge') setGaugeMm(0.1);
        setLabFeedback(`✓ ${round.rightNote}`);
        setLabIdx((prev) => Math.min(HAGEMAN_LAB_ROUNDS.length - 1, prev + 1));
      } else {
        gameAudio.playBoing();
        setLabFeedback(`✗ ${round.wrongNote}`);
        setLabShake(true);
        scheduleTimeout(() => setLabShake(false), 260);
      }
    },
    [labIdx, scheduleTimeout]
  );

  const handleLabWeld = useCallback(
    (nodeId: number) => {
      if (wonRef.current) return;
      const round = HAGEMAN_LAB_ROUNDS[labIdx];
      if (!round || round.kind !== 'weld') return;
      setWeldedNodes((prev) => {
        if (prev.includes(nodeId)) return prev;
        const next = [...prev, nodeId];
        gameAudio.playDrill();
        if (next.length >= 2) {
          setLabFeedback(`✓ ${round.rightNote}`);
          finishStunt(240);
        } else {
          setLabFeedback('✓ Zinkblokje 1/2 gelast! Klik de andere roestplek op de ligger.');
        }
        return next;
      });
    },
    [finishStunt, labIdx]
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
      if (stuntId === 'stunt-quorum-volmacht') {
        if (e.repeat) return;
        if (e.key === '1') {
          e.preventDefault();
          handleQuorumDecision(true);
        } else if (e.key === '2') {
          e.preventDefault();
          handleQuorumDecision(false);
        }
        return;
      }
      if (stuntId === 'stunt-justen-handtekening') {
        if (e.repeat) return;
        if (e.key === '1') {
          e.preventDefault();
          handleContraAnswer(0);
        } else if (e.key === '2') {
          e.preventDefault();
          handleContraAnswer(1);
        } else if (e.key === '3') {
          e.preventDefault();
          handleContraAnswer(2);
        }
        return;
      }
      if (stuntId === 'stunt-hageman-scheuren') {
        if (e.repeat) return;
        const round = HAGEMAN_LAB_ROUNDS[labIdx];
        if (round?.kind === 'weld') {
          if (e.code === 'Space' || e.code === 'Enter') {
            e.preventDefault();
            const nextNode = !weldedNodes.includes(0) ? 0 : 1;
            handleLabWeld(nextNode);
          }
          return;
        }
        if (e.key === '1') {
          e.preventDefault();
          handleLabOption(0);
        } else if (e.key === '2') {
          e.preventDefault();
          handleLabOption(1);
        } else if (e.key === '3') {
          e.preventDefault();
          handleLabOption(2);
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
    handleContraAnswer,
    handleDynamoTap,
    handleHagemanAnswer,
    handleLabOption,
    handleLabWeld,
    handleQuorumDecision,
    handleRodNudge,
    handleScrewHit,
    handleStandAnswer,
    labIdx,
    stuntId,
    weldedNodes,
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
      : stuntId === 'stunt-quorum-volmacht'
      ? {
          tag: 'BUURT-STUNT · QUORUM & VOLMACHTEN',
          title: 'Quorum-Check: Tel de 721 Stemmen!',
          accent: 'border-cyan-400',
          icon: <Vote className="h-5 w-5 text-cyan-300" aria-hidden="true" />,
        }
      : stuntId === 'stunt-dubbele-uitbetaling'
      ? {
          tag: 'BUURT-STUNT · BRIEF 7020 (21 DEC 2026)',
          title: 'Kascontrole: Zoek de Dubbele € 392,48!',
          accent: 'border-lime-400',
          icon: <ReceiptEuro className="h-5 w-5 text-lime-300" aria-hidden="true" />,
        }
      : stuntId === 'stunt-justen-handtekening'
      ? {
          tag: 'BUURT-STUNT · ARCHIEF 2016–2027',
          title: 'Wie is de Afzender? (Dossier-Sprint)',
          accent: 'border-fuchsia-400',
          icon: <FileSearch className="h-5 w-5 text-fuchsia-300" aria-hidden="true" />,
        }
      : stuntId === 'stunt-hageman-scheuren'
      ? {
          tag: 'BUURT-STUNT · DOSSIER 10079 (25 JAN 2019)',
          title: 'Hageman Scheurwijzer & Zink-KB Lab',
          accent: 'border-teal-400',
          icon: <Ruler className="h-5 w-5 text-teal-300" aria-hidden="true" />,
        }
      : stuntId === 'stunt-race-geert-bolsenbroek'
      ? {
          tag: 'BUURT-STUNT · STRAATRACE LUCELLESTRAAT',
          title: 'Race vs. Geert Bolsenbroek',
          accent: 'border-red-500',
          icon: <Flag className="h-5 w-5 text-red-400" aria-hidden="true" />,
        }
      : {
          tag: 'BUURT-STUNT · DAK & SCHOTEL 2022',
          title: 'Verjaag de Slachtafval-Meeuwen!',
          accent: 'border-purple-400',
          icon: <Feather className="h-5 w-5 text-purple-300" aria-hidden="true" />,
        };

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-transparent safe-p-2 sm:p-4 [@media(max-height:520px)]:py-1.5">
      <div
        className={`max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-xl border-4 ${headerMeta.accent} bg-[#141821] p-4 sm:p-6 [@media(max-height:520px)]:max-w-2xl [@media(max-height:520px)]:max-h-[96dvh] [@media(max-height:520px)]:p-2.5 text-white shadow-[8px_8px_0px_#000] transition-transform ${
          screwShake ||
          hagemanShake ||
          standShake ||
          bingoShake ||
          quorumShake ||
          ledgerShake ||
          contraShake ||
          labShake
            ? 'translate-x-1.5 -rotate-1'
            : ''
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3 [@media(max-height:520px)]:items-center [@media(max-height:520px)]:pb-1.5">
          <div className="flex items-center gap-2.5 [@media(max-height:520px)]:gap-2">
            {headerMeta.icon}
            <div>
              <p className="font-mono text-[11px] font-bold text-amber-300 [@media(max-height:520px)]:hidden">{headerMeta.tag}</p>
              <h2 className="font-[var(--font-display)] text-xl font-bold leading-tight [@media(max-height:520px)]:text-base">
                {headerMeta.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancelSafe}
            className="inline-flex shrink-0 items-center gap-1 rounded border border-white/20 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Stop</span>
          </button>
        </div>

        {/* STUNT 1: DEURDRANGER */}
        {stuntId === 'actie-deurdranger' && (
          <div className="mt-5 space-y-4 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:space-y-2">
            <p className="text-sm text-slate-200 [@media(max-height:520px)]:text-xs">
              In nov 2025 <strong>unaniem</strong> besloten, in dec 2026 nog steeds los. Raak de
              groene zone <strong>3x</strong> met <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs">SPATIE</kbd> of klik!
            </p>

            <div className="flex items-center justify-center gap-3 py-1 font-mono text-xs [@media(max-height:520px)]:py-0">
              {[0, 1, 2].map((idx) => (
                <span
                  key={idx}
                  className={`rounded-md border-2 px-3 py-1 font-bold [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[11px] ${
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
            <div className="relative h-12 w-full overflow-hidden rounded-lg border-2 border-white/25 bg-slate-900 [@media(max-height:520px)]:h-10">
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
              className="w-full rounded-lg border-2 border-black bg-emerald-500 py-3 text-base font-black uppercase tracking-wide text-black shadow-[4px_4px_0px_#000] transition-transform active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-60 [@media(max-height:520px)]:py-2 [@media(max-height:520px)]:text-sm"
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
          <div className="mt-5 space-y-4 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:space-y-2">
            <p className="text-sm text-slate-200 [@media(max-height:520px)]:text-xs">
              JVB verbiedt stroom in de berging! Zwengel razendsnel je eigen{' '}
              <strong>AA-batterijlamp</strong> naar <strong>100%</strong> met{' '}
              <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs">SPATIE</kbd> of klikken.
            </p>

            {/* Dark cellar lighting stage */}
            <div
              className="relative flex flex-col items-center gap-4 overflow-hidden rounded-xl border border-white/15 p-4 transition-colors duration-150 sm:flex-row [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:gap-3 [@media(max-height:520px)]:p-2.5"
              style={{
                background: `radial-gradient(circle at 22% 50%, rgba(253,224,71,${Math.min(
                  0.36,
                  0.04 + charge / 300
                )}) 0%, rgba(15,23,42,0.95) 72%)`,
              }}
            >
              {/* Glowing bulb + rotating dynamo handle */}
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center [@media(max-height:520px)]:h-16 [@media(max-height:520px)]:w-16">
                <div
                  className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white/25 transition-all duration-100 [@media(max-height:520px)]:h-14 [@media(max-height:520px)]:w-14"
                  style={{
                    backgroundColor:
                      charge >= 100
                        ? '#fde047'
                        : `rgba(250, 204, 21, ${0.1 + charge / 130})`,
                    boxShadow:
                      charge > 20
                        ? `0 0 ${Math.round(charge * 0.55)}px rgba(253,224,71,0.85)`
                        : 'none',
                  }}
                >
                  <span className="font-mono text-lg font-black text-slate-950 [@media(max-height:520px)]:text-sm">
                    {Math.round(charge)}%
                  </span>
                </div>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-1 -top-1 flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/60 bg-[#0b1019] text-amber-300 shadow transition-transform duration-150"
                  style={{ transform: `rotate(${crankAngle}deg)` }}
                >
                  <span className="h-1 w-4 rounded bg-amber-300" />
                </span>
              </div>

              <div className="w-full space-y-2 [@media(max-height:520px)]:space-y-1">
                <div className="flex items-center justify-between font-mono text-[10px] text-slate-300">
                  <span>{charge >= 100 ? 'VOL LICHT!' : crankTurbo ? 'TURBO-ZWENGEL!' : 'HOUD TEMPO'}</span>
                  <span className={crankTurbo ? 'font-bold text-amber-300' : 'text-slate-400'}>
                    {crankTurbo ? '+14,5% / klik' : '+11,5% / klik'}
                  </span>
                </div>
                <div className="relative h-5 w-full overflow-hidden rounded-full border-2 border-white/25 bg-slate-950 [@media(max-height:520px)]:h-4">
                  <div
                    className={`h-full transition-all duration-75 ${
                      charge >= 100 ? 'bg-emerald-400' : 'bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-200'
                    }`}
                    style={{ width: `${charge}%` }}
                  />
                  {[25, 50, 75].map((tick) => (
                    <span
                      key={tick}
                      aria-hidden="true"
                      className="absolute inset-y-0 w-px bg-black/45"
                      style={{ left: `${tick}%` }}
                    />
                  ))}
                </div>
                <p className="text-center font-mono text-[11px] text-slate-300 sm:text-left">
                  VvE-stroom verbruikt: <strong className="text-emerald-300">0,00 Watt</strong> · Zwengels: {taps}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDynamoTap}
              disabled={won}
              className="w-full cursor-pointer rounded-lg border-2 border-black bg-amber-400 py-3.5 text-base font-black uppercase tracking-wide text-black shadow-[4px_4px_0px_#000] transition-transform hover:bg-amber-300 active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-60 [@media(max-height:520px)]:py-2 [@media(max-height:520px)]:text-sm"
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
          <div className="mt-4 space-y-3 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:space-y-1.5">
            <p className="text-sm text-slate-200 [@media(max-height:520px)]:text-xs">
              Verboden in 2022: meeuwen voeren met slachtafval op de tv-schotel. Klik alle{' '}
              <strong>5 meeuwen</strong> weg! ({shooedCount}/5)
            </p>

            <div className="relative h-64 w-full overflow-hidden rounded-lg border-2 border-white/20 bg-gradient-to-b from-sky-700 via-sky-500 to-slate-700 [@media(max-height:520px)]:h-48">
              {/* Roof parapet line */}
              <div className="absolute inset-x-0 bottom-0 h-14 border-t-4 border-stone-400 bg-stone-800 [@media(max-height:520px)]:h-10" />
              <div className="pointer-events-none absolute bottom-12 left-1/2 -translate-x-1/2 rounded-t-full border-4 border-slate-200 bg-slate-500 px-8 py-2 text-[11px] font-black text-slate-900 [@media(max-height:520px)]:bottom-8 [@media(max-height:520px)]:py-1">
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
                      className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border-2 border-black bg-white px-3 py-1.5 text-xs font-black text-slate-900 shadow-[3px_3px_0px_#000] transition-all duration-500 hover:scale-110 hover:bg-amber-200 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1"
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
          <div className="mt-4 space-y-4 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:space-y-2">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-sky-300">
              <span>
                Woning {Math.min(hagemanIdx + 1, HAGEMAN_FINDINGS.length)} / {HAGEMAN_FINDINGS.length}
              </span>
              <a
                href={assetUrl(HAGEMAN_PDF_PATH)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-amber-300 underline underline-offset-2 hover:text-amber-200"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>Open PDF (13 blz.)</span>
              </a>
            </div>

            <AnimatePresence mode="wait" initial={false}>
            {!won ? (
              <motion.div
                key={`hag-${hagemanIdx}`}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4 [@media(max-height:520px)]:space-y-2"
              >
                <div className="rounded-lg border-2 border-white/15 bg-slate-900 p-4 [@media(max-height:520px)]:p-2.5">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    {HAGEMAN_FINDINGS[hagemanIdx].ref}
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-white [@media(max-height:520px)]:mt-0.5 [@media(max-height:520px)]:text-sm">
                    {HAGEMAN_FINDINGS[hagemanIdx].unit}
                  </h3>
                  <p className="mt-1 text-sm text-slate-200 [@media(max-height:520px)]:mt-0.5 [@media(max-height:520px)]:text-xs">
                    {HAGEMAN_FINDINGS[hagemanIdx].issue}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5 [@media(max-height:520px)]:grid-cols-3 [@media(max-height:520px)]:gap-1.5">
                  {HAGEMAN_FINDINGS[hagemanIdx].options.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleHagemanAnswer(idx)}
                      className="w-full cursor-pointer rounded-lg border-2 border-white/20 bg-white/5 px-4 py-3 text-left text-sm font-semibold text-white transition-all duration-150 hover:border-sky-400 hover:bg-sky-500/20 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-2 [@media(max-height:520px)]:text-xs [@media(max-height:520px)]:leading-snug"
                    >
                      <span className="mr-2 font-mono text-xs text-sky-300 [@media(max-height:520px)]:mr-1">[{idx + 1}]</span>
                      {opt}
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="hag-won"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-2 rounded-lg border-2 border-emerald-400 bg-emerald-600/25 p-5 text-center [@media(max-height:520px)]:p-3"
              >
                <p className="text-xl font-black text-emerald-200 [@media(max-height:520px)]:text-lg">
                  {alreadyCompleted
                    ? 'DOSSIER 10079 GECONTROLEERD! (OEFENRONDE)'
                    : 'DOSSIER 10079 VRIJGESPEELD! +220 BONUS!'}
                </p>
                <p className="text-xs text-slate-200">
                  Hageman (ir. G.W.J. van Drie): geen overdrijving over instorting, maar wél
                  roestende stalen liggers in gevels &amp; balkons (o.a. bij 23-I) aanpakken!
                </p>
              </motion.div>
            )}
            </AnimatePresence>

            <p className="text-center text-xs font-semibold text-amber-200">{hagemanFeedback}</p>
          </div>
        )}

        {/* STUNT 5: STANDLEIDING & DE ENKELE BAKSTEEN */}
        {stuntId === 'stunt-standleiding-baksteen' && (
          <div className="mt-4 space-y-4 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:space-y-2">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-orange-300">
              <div className="flex items-center gap-2">
                <span>
                  Afwijking {Math.min(standIdx + 1, STANDLEIDING_FINDINGS.length)} /{' '}
                  {STANDLEIDING_FINDINGS.length}
                </span>
                <span className="flex gap-1" aria-hidden="true">
                  {STANDLEIDING_FINDINGS.map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-2 w-5 rounded-full transition-colors ${
                        won || idx < standIdx
                          ? 'bg-emerald-400'
                          : idx === standIdx
                          ? 'bg-orange-400'
                          : 'bg-white/15'
                      }`}
                    />
                  ))}
                </span>
              </div>
              <span>Offerte vs. Schacht 23-1</span>
            </div>

            <AnimatePresence mode="wait" initial={false}>
            {!won ? (
              <motion.div
                key={`stand-${standIdx}`}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4 [@media(max-height:520px)]:space-y-2"
              >
                <div className="flex flex-col gap-3 rounded-xl border border-orange-400/45 bg-slate-900/95 p-3 sm:flex-row sm:items-center [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:items-center [@media(max-height:520px)]:gap-2.5 [@media(max-height:520px)]:p-2">
                  <button
                    type="button"
                    onClick={() => setStandPhotoZoom((z) => !z)}
                    title={standPhotoZoom ? 'Klik om te verkleinen' : 'Klik om in te zoomen op IMG_6829'}
                    className={`relative shrink-0 cursor-pointer overflow-hidden rounded-lg border border-white/20 transition-all ${
                      standPhotoZoom ? 'h-48 w-full sm:h-44 sm:w-44' : 'h-32 w-full sm:w-28 [@media(max-height:520px)]:h-20 [@media(max-height:520px)]:w-20'
                    }`}
                  >
                    <img
                      src={assetUrl('/assets/aistudio/IMG_6829_296e93d1.JPG')}
                      alt="Opengehakte standleiding-schacht bij 23-1 met enkele rode baksteen"
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full object-cover transition-transform duration-200 ${
                        standPhotoZoom ? 'scale-125' : 'scale-100 hover:scale-105'
                      }`}
                    />
                    <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                      {standPhotoZoom ? '−' : 'ZOOM'}
                    </span>
                  </button>
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-orange-300">
                      {STANDLEIDING_FINDINGS[standIdx].ref}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-white [@media(max-height:520px)]:mt-0.5 [@media(max-height:520px)]:text-sm">
                      {STANDLEIDING_FINDINGS[standIdx].unit}
                    </h3>
                    <p className="mt-1 text-sm text-slate-200 [@media(max-height:520px)]:mt-0.5 [@media(max-height:520px)]:text-xs [@media(max-height:520px)]:leading-snug">
                      {STANDLEIDING_FINDINGS[standIdx].issue}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 [@media(max-height:520px)]:grid-cols-3 [@media(max-height:520px)]:gap-1.5">
                  {STANDLEIDING_FINDINGS[standIdx].options.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleStandAnswer(idx)}
                      className="w-full cursor-pointer rounded-lg border-2 border-white/20 bg-white/5 px-4 py-3 text-left text-sm font-semibold text-white transition-all duration-150 hover:border-orange-400 hover:bg-orange-500/20 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-2 [@media(max-height:520px)]:text-xs [@media(max-height:520px)]:leading-snug"
                    >
                      <span className="mr-2 font-mono text-xs text-orange-300 [@media(max-height:520px)]:mr-1">[{idx + 1}]</span>
                      {opt}
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="stand-won"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-2 rounded-lg border-2 border-emerald-400 bg-emerald-600/25 p-5 text-center [@media(max-height:520px)]:p-3"
              >
                <p className="text-xl font-black text-emerald-200 [@media(max-height:520px)]:text-lg">
                  {alreadyCompleted
                    ? 'SCHACHT GECONTROLEERD! (OEFENRONDE)'
                    : 'SCHACHT VASTGELEGD! +220 BONUS!'}
                </p>
                <p className="text-xs text-slate-200">
                  De eenzame rode baksteen mag met vervroegd pensioen — onafhankelijke toetsing
                  tegen de oorspronkelijke offerte blijft keihard op de agenda!
                </p>
              </motion.div>
            )}
            </AnimatePresence>

            <p className="rounded-lg border border-white/10 bg-black/35 px-3 py-1.5 text-center text-xs font-semibold text-amber-200">
              {standFeedback}
            </p>
          </div>
        )}

        {/* STUNT 6: GORDIJNRAIL-BALANS 23-1 */}
        {stuntId === 'stunt-gordijnrail-23-1' && (() => {
          const isLevel = Math.abs(rodAngle) <= 13;
          const isWarning = !isLevel && Math.abs(rodAngle) <= 26;
          const bubblePct = Math.max(8, Math.min(92, 50 + (rodAngle / 42) * 42));
          return (
            <div className="mt-4 space-y-4 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:space-y-2">
              <p className="text-sm text-slate-200 [@media(max-height:520px)]:text-xs">
                Gebruik <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs">←</kbd>{' '}
                / <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs">→</kbd> (of de
                knoppen) om de gordijnrail <strong>5,0 seconden</strong> binnen de groene zone
                waterpas te houden!
              </p>

              {/* Visual window cutout + real photo backdrop + spirit level + tilting curtain rod */}
              <div
                className={`relative flex h-48 w-full flex-col items-center justify-center overflow-hidden rounded-xl border-2 bg-stone-900 transition-colors [@media(max-height:520px)]:h-28 ${
                  isLevel
                    ? 'border-emerald-400/75'
                    : isWarning
                    ? 'border-amber-400/75'
                    : 'border-rose-500/85'
                }`}
              >
                <img
                  src={assetUrl('/assets/aistudio/IMG_6834_4deccd60.JPG')}
                  alt="Gestripte betonstrook en gordijnroede boven het kozijn bij 23-1"
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
                />
                <div className="pointer-events-none absolute inset-0 bg-black/38" />

                {/* Live Spirit-Level (Waterpas) Tube */}
                <div className="absolute top-3 left-1/2 z-10 w-52 -translate-x-1/2 rounded-full border border-white/25 bg-[#0b1019]/88 px-2 py-1 backdrop-blur-sm">
                  <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-0 left-1/2 w-[31%] -translate-x-1/2 border-x border-emerald-300/70 bg-emerald-500/25"
                    />
                    <div
                      className={`absolute top-0.5 h-2 w-4 -translate-x-1/2 rounded-full transition-all duration-75 ${
                        isLevel ? 'bg-emerald-300 shadow-[0_0_8px_#6ee7b7]' : 'bg-rose-400'
                      }`}
                      style={{ left: `${bubblePct}%` }}
                    />
                  </div>
                </div>

                {/* Orange lintel strip */}
                <div className="absolute inset-x-0 bottom-8 h-2.5 bg-orange-600/90 [@media(max-height:520px)]:bottom-6 [@media(max-height:520px)]:h-2" />
                <div className="absolute inset-x-0 bottom-0 h-8 border-t-4 border-white bg-slate-200/95 text-center text-[11px] font-black leading-7 text-slate-800 [@media(max-height:520px)]:h-6 [@media(max-height:520px)]:border-t-2 [@media(max-height:520px)]:leading-5">
                  KUNSTSTOF KOZIJN 23-1
                </div>

                {/* Tilting curtain rod */}
                <div
                  className={`relative z-10 flex w-4/5 items-center justify-between rounded-full bg-slate-950 px-3 py-2 shadow-lg ring-2 transition-transform duration-75 ${
                    isLevel ? 'ring-emerald-400/75' : isWarning ? 'ring-amber-400/75' : 'ring-rose-500/80'
                  }`}
                  style={{ transform: `rotate(${rodAngle}deg)` }}
                >
                  <span className="h-3 w-3 rounded-full bg-amber-300" />
                  <span className={`font-mono text-[11px] font-bold ${isLevel ? 'text-emerald-200' : 'text-rose-200'}`}>
                    {Math.round(rodAngle)}° {isLevel ? '· WATERPAS!' : '· SCHEEF!'}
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
                  <strong className={isLevel ? 'text-emerald-300' : 'text-rose-300'}>
                    {rodHoldSec.toFixed(1)}s / 5.0s
                  </strong>
                </div>
                <div className="h-4 w-full overflow-hidden rounded-full border-2 border-white/20 bg-slate-900 [@media(max-height:520px)]:h-3">
                  <div
                    className={`h-full transition-all duration-75 ${
                      isLevel ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${Math.min(100, (rodHoldSec / 5) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 [@media(max-height:520px)]:gap-2">
                <button
                  type="button"
                  onClick={() => handleRodNudge(-1)}
                  disabled={won}
                  className={`cursor-pointer rounded-lg border-2 border-black py-3 text-sm font-black uppercase text-black shadow-[3px_3px_0px_#000] transition active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-60 [@media(max-height:520px)]:py-2 ${
                    rodNudgeFlash === -1 ? 'bg-emerald-300' : 'bg-rose-400 hover:bg-rose-300'
                  }`}
                >
                  ← Duw Links
                </button>
                <button
                  type="button"
                  onClick={() => handleRodNudge(1)}
                  disabled={won}
                  className={`cursor-pointer rounded-lg border-2 border-black py-3 text-sm font-black uppercase text-black shadow-[3px_3px_0px_#000] transition active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-60 [@media(max-height:520px)]:py-2 ${
                    rodNudgeFlash === 1 ? 'bg-emerald-300' : 'bg-rose-400 hover:bg-rose-300'
                  }`}
                >
                  Duw Rechts →
                </button>
              </div>
            </div>
          );
        })()}

        {/* STUNT 7: JVB ANTWOORD-BINGO */}
        {stuntId === 'stunt-pet-en-website' && (
          <div className="mt-4 space-y-3 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:space-y-1.5">
            {!won ? (
              <>
                <div className="rounded-lg border-2 border-yellow-400/50 bg-slate-900 p-3 text-center [@media(max-height:520px)]:p-2">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-yellow-300 [@media(max-height:520px)]:hidden">
                    Inkomende bewonersvraag:
                  </p>
                  <p className="mt-1 text-sm font-bold text-white [@media(max-height:520px)]:mt-0 [@media(max-height:520px)]:text-xs">
                    {bingoPrompts[bingoPromptIdx]?.prompt}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 [@media(max-height:520px)]:gap-1.5">
                  {BINGO_SQUARES.map((sq) => {
                    const marked = bingoMarks.includes(sq.id);
                    return (
                      <button
                        key={sq.id}
                        type="button"
                        onClick={() => handleBingoClick(sq.id)}
                        disabled={marked}
                        className={`flex min-h-[76px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 p-2 text-center transition-colors [@media(max-height:520px)]:min-h-[52px] [@media(max-height:520px)]:p-1.5 ${
                          marked
                            ? 'border-emerald-300 bg-emerald-500/30 text-emerald-100'
                            : 'border-white/20 bg-white/5 text-white hover:border-yellow-400 hover:bg-yellow-500/15'
                        }`}
                      >
                        <span className="text-xs font-black leading-tight [@media(max-height:520px)]:text-[11px]">{sq.label}</span>
                        <span className="mt-0.5 font-mono text-[11px] leading-tight text-slate-300 [@media(max-height:520px)]:text-[10px]">{sq.sub}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="space-y-2 rounded-lg border-2 border-emerald-400 bg-emerald-600/25 p-5 text-center [@media(max-height:520px)]:p-3">
                <p className="text-2xl font-black text-emerald-200 [@media(max-height:520px)]:text-lg">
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

        {/* STUNT 8: QUORUM-CHECK (721 STEMMEN) */}
        {stuntId === 'stunt-quorum-volmacht' && (
          <div className="mt-4 space-y-3 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:space-y-2">
            <AnimatePresence mode="wait" initial={false}>
            {!won ? (
              <motion.div
                key={`quorum-${quorumIdx}`}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-3 [@media(max-height:520px)]:space-y-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[11px] text-cyan-200">
                    <span>
                      Kaart {quorumIdx + 1}/{QUORUM_CARDS.length}
                    </span>
                    <span>Quorum-meter (basis 339): {quorumVotes}/721 (361 nodig)</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full transition-all duration-300 ${
                        quorumVotes >= 361 ? 'bg-emerald-400' : 'bg-cyan-400'
                      }`}
                      style={{ width: `${Math.min(100, Math.round((quorumVotes / 721) * 100))}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-lg border-2 border-cyan-400/50 bg-slate-900 p-4 space-y-1.5 [@media(max-height:520px)]:space-y-1 [@media(max-height:520px)]:p-2.5">
                  <p className="font-mono text-[11px] font-bold uppercase text-cyan-300">
                    {QUORUM_CARDS[quorumIdx].votes} stemmen op tafel
                  </p>
                  <p className="text-sm font-black text-white">
                    {QUORUM_CARDS[quorumIdx].label}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-300 [@media(max-height:520px)]:leading-snug">
                    {QUORUM_CARDS[quorumIdx].detail}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 [@media(max-height:520px)]:gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuorumDecision(true)}
                    className="cursor-pointer rounded-lg border-2 border-emerald-400 bg-emerald-600/25 px-3 py-3 text-sm font-black text-emerald-100 transition-colors hover:bg-emerald-600/40 [@media(max-height:520px)]:py-2"
                  >
                    [1] Geldig ✓
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuorumDecision(false)}
                    className="cursor-pointer rounded-lg border-2 border-rose-400 bg-rose-600/25 px-3 py-3 text-sm font-black text-rose-100 transition-colors hover:bg-rose-600/40 [@media(max-height:520px)]:py-2"
                  >
                    [2] Ongeldig ✗
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="quorum-won"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-2 rounded-lg border-2 border-emerald-400 bg-emerald-600/25 p-5 text-center [@media(max-height:520px)]:p-3"
              >
                <p className="text-2xl font-black text-emerald-200 [@media(max-height:520px)]:text-lg">
                  {alreadyCompleted ? 'QUORUM GECORRIGEERD! (OEFENRONDE)' : 'QUORUM-CHECK GEHAALD! +240!'}
                </p>
                <p className="text-xs text-slate-200">
                  Alle 5 stemkaarten en volmachten juist beoordeeld — zonder spookstemmen!
                </p>
              </motion.div>
            )}
            </AnimatePresence>
            <p className="text-center text-xs font-semibold text-cyan-200">{quorumFeedback}</p>
          </div>
        )}

        {/* STUNT 9: KASCONTROLE DUBBELE € 392,48 */}
        {stuntId === 'stunt-dubbele-uitbetaling' && (
          <div className="mt-4 space-y-3 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:space-y-2">
            {!won ? (
              <>
                <div className="flex items-center justify-between font-mono text-[11px] text-lime-200">
                  <span>Specificatie d.d. 21-12-2026</span>
                  <span>Gevonden fouten: {foundErrors.length}/3</span>
                </div>
                <div className="space-y-2 [@media(max-height:520px)]:grid [@media(max-height:520px)]:grid-cols-2 [@media(max-height:520px)]:gap-1.5 [@media(max-height:520px)]:space-y-0">
                  {LEDGER_LINES.map((line) => {
                    const found = foundErrors.includes(line.id);
                    return (
                      <button
                        key={line.id}
                        type="button"
                        disabled={found}
                        onClick={() => handleLedgerClick(line)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border-2 px-3 py-2.5 text-left transition-colors [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-2 ${
                          found
                            ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100'
                            : 'border-white/15 bg-white/5 text-white hover:border-lime-400 hover:bg-lime-500/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-[10px] text-slate-400">{line.date}</p>
                          <p className="truncate text-xs font-bold">{line.desc}</p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-bold text-amber-200 [@media(max-height:520px)]:text-[11px]">
                          {found ? '✓ FOUT' : line.amount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="space-y-2 rounded-lg border-2 border-emerald-400 bg-emerald-600/25 p-5 text-center [@media(max-height:520px)]:p-3">
                <p className="text-2xl font-black text-emerald-200 [@media(max-height:520px)]:text-lg">
                  {alreadyCompleted ? 'KASCONTROLE OK! (OEFENRONDE)' : 'AANMANING ONTMASKERD! +250!'}
                </p>
                <p className="text-xs text-slate-200">
                  Alle reguliere bijdragen waren betaald; € 392,48 ontstond door twee uitbetalingen op 24-09-2026.
                </p>
              </div>
            )}
            <p className="text-center text-xs font-semibold text-lime-200">{ledgerFeedback}</p>
          </div>
        )}

        {/* STUNT 10: WIE IS DE AFZENDER? (TEGENSTRIJDIGHEDEN-SPRINT) */}
        {stuntId === 'stunt-justen-handtekening' && (
          <div className="mt-4 space-y-3 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:space-y-1.5">
            <AnimatePresence mode="wait" initial={false}>
            {!won ? (
              <motion.div
                key={`contra-${contraIdx}`}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-3 [@media(max-height:520px)]:space-y-1.5"
              >
                <div className="flex items-center justify-between font-mono text-[11px] text-fuchsia-200">
                  <span>
                    Ronde {contraIdx + 1}/{CONTRADICTION_ROUNDS.length}
                  </span>
                  <span>Toetsen: 1 / 2 / 3</span>
                </div>
                <div className="space-y-2 rounded-lg border-2 border-fuchsia-400/50 bg-slate-900 p-3.5 text-xs leading-relaxed [@media(max-height:520px)]:space-y-1 [@media(max-height:520px)]:p-2 [@media(max-height:520px)]:text-[11px] [@media(max-height:520px)]:leading-snug">
                  <p className="text-amber-200">📄 {CONTRADICTION_ROUNDS[contraIdx].docA}</p>
                  <p className="text-sky-200">📎 {CONTRADICTION_ROUNDS[contraIdx].docB}</p>
                </div>
                <p className="text-xs font-bold text-white">
                  {CONTRADICTION_ROUNDS[contraIdx].question}
                </p>
                <div className="space-y-2 [@media(max-height:520px)]:grid [@media(max-height:520px)]:grid-cols-3 [@media(max-height:520px)]:gap-1.5 [@media(max-height:520px)]:space-y-0">
                  {CONTRADICTION_ROUNDS[contraIdx].options.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleContraAnswer(idx)}
                      className="w-full cursor-pointer rounded-lg border-2 border-white/20 bg-white/5 px-3 py-2.5 text-left text-xs font-semibold text-white transition-all duration-150 hover:border-fuchsia-400 hover:bg-fuchsia-500/15 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:text-[11px] [@media(max-height:520px)]:leading-snug"
                    >
                      <span className="mr-2 font-mono text-fuchsia-300 [@media(max-height:520px)]:mr-1">[{idx + 1}]</span>
                      {opt}
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="contra-won"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-2 rounded-lg border-2 border-emerald-400 bg-emerald-600/25 p-5 text-center [@media(max-height:520px)]:p-3"
              >
                <p className="text-2xl font-black text-emerald-200 [@media(max-height:520px)]:text-lg">
                  {alreadyCompleted ? '4/4 GESPOT! (OEFENRONDE)' : 'DOSSIER OP ORDE! +260!'}
                </p>
                <p className="text-xs text-slate-200">
                  Alle 4 de tegenstrijdigheden uit de notulen, brieven en e-mails feilloos gespot!
                </p>
              </motion.div>
            )}
            </AnimatePresence>
            <p className="text-center text-xs font-semibold text-fuchsia-200">{contraFeedback}</p>
          </div>
        )}

        {/* STUNT 11: HAGEMAN SCHEURWIJZER & ZINK-KB LAB */}
        {stuntId === 'stunt-hageman-scheuren' && (() => {
          const round = HAGEMAN_LAB_ROUNDS[labIdx];
          return (
            <div className="mt-4 space-y-3 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-teal-300">
                <span>
                  Stap {Math.min(labIdx + 1, HAGEMAN_LAB_ROUNDS.length)} / {HAGEMAN_LAB_ROUNDS.length} · {round.unit}
                </span>
                <a
                  href={assetUrl(HAGEMAN_PDF_PATH)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-amber-300 underline underline-offset-2 hover:text-amber-200"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  <span>Open PDF (13 blz.)</span>
                </a>
              </div>

              <AnimatePresence mode="wait" initial={false}>
              {!won ? (
                <motion.div
                  key={`lab-${labIdx}`}
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3 [@media(max-height:520px)]:space-y-1.5"
                >
                  {/* Interactive SVG Crack Diagram / Scheurwijzer / Steel I-Beam */}
                  <div className="rounded-lg border-2 border-teal-400/50 bg-slate-900 p-2.5 [@media(max-height:520px)]:p-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:items-center">
                      <svg
                        viewBox="0 0 220 96"
                        className="h-24 w-full shrink-0 rounded border border-white/15 bg-stone-200 sm:w-48 [@media(max-height:520px)]:h-20 [@media(max-height:520px)]:w-44"
                        role="img"
                        aria-label={round.unit}
                      >
                        {round.crackType === 'hairline' && (
                          <>
                            <rect width="220" height="96" fill="#e7e5e4" />
                            <path d="M 38 14 L 84 36 L 122 52 L 178 82" fill="none" stroke="#1c1917" strokeWidth="1.2" />
                            {/* Movable scheurwijzer gauge overlay */}
                            <g transform={`translate(${Math.round(((gaugeMm - 0.05) / 0.35) * 34)}, 0)`}>
                              <rect x="64" y="20" width="66" height="54" rx="4" fill="rgba(255,255,255,0.88)" stroke="#0284c7" strokeWidth="2" />
                              <line x1="78" y1="26" x2="78" y2="52" stroke="#0f172a" strokeWidth="0.6" />
                              <line x1="92" y1="26" x2="92" y2="52" stroke="#0f172a" strokeWidth="1.2" />
                              <line x1="106" y1="26" x2="106" y2="52" stroke="#0f172a" strokeWidth="2.1" />
                              <line x1="120" y1="26" x2="120" y2="52" stroke="#0f172a" strokeWidth="3.2" />
                              <text x="97" y="67" textAnchor="middle" fontSize="8" fontFamily="monospace" fill="#0369a1" fontWeight="bold">
                                {gaugeMm.toFixed(2).replace('.', ',')} mm
                              </text>
                            </g>
                          </>
                        )}
                        {round.crackType === 'ceiling' && (
                          <>
                            <rect width="220" height="96" fill="#d6d3d1" />
                            <rect x="0" y="0" width="220" height="18" fill="#57534e" />
                            <rect x="0" y="70" width="220" height="26" fill="#a8a29e" />
                            <path d="M 108 18 L 104 34 L 112 52 L 106 70" fill="none" stroke="#1c1917" strokeWidth="5" strokeLinejoin="round" />
                            <path d="M 108 26 L 142 46" fill="none" stroke="#1c1917" strokeWidth="3" />
                            <text x="110" y="86" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#1c1917" fontWeight="bold">
                              VERLAAGD PLAFOND · 3-II
                            </text>
                          </>
                        )}
                        {round.crackType === 'diagonal' && (
                          <>
                            <rect width="220" height="96" fill="#e7e5e4" />
                            <path d="M 32 10 L 66 28 L 96 48 L 138 64 L 172 88" fill="none" stroke="#1c1917" strokeWidth="4.2" strokeLinejoin="round" />
                            <rect x="82" y="34" width="28" height="28" fill="none" stroke="#dc2626" strokeWidth="2.2" />
                            <text x="110" y="90" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#991b1b" fontWeight="bold">
                              WONING-SCHEIDING · 7-III
                            </text>
                          </>
                        )}
                        {round.crackType === 'vertical' && (
                          <>
                            <rect width="220" height="96" fill="#f5f5f4" />
                            <rect x="0" y="78" width="220" height="18" fill="#78716c" />
                            <path d="M 110 8 L 108 24 L 113 40 L 109 56" fill="none" stroke="#1c1917" strokeWidth="2.6" />
                            <line x1="116" y1="56" x2="152" y2="56" stroke="#0d9488" strokeWidth="1.5" strokeDasharray="3 2" />
                            <text x="156" y="59" fontSize="8" fontFamily="monospace" fill="#0f766e" fontWeight="bold">~1m</text>
                            <text x="110" y="90" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#f5f5f4" fontWeight="bold">
                              VLOER · 31-hs
                            </text>
                          </>
                        )}
                        {round.crackType === 'beam' && (
                          <>
                            <rect width="220" height="96" fill="#334155" />
                            <rect x="0" y="0" width="220" height="20" fill="#94a3b8" />
                            <rect x="10" y="26" width="200" height="10" fill="#0f172a" />
                            <rect x="10" y="36" width="200" height="26" fill="#1e293b" />
                            <rect x="10" y="62" width="200" height="10" fill="#0f172a" />
                            <text x="110" y="13" textAnchor="middle" fontSize="8" fontFamily="monospace" fill="#0f172a" fontWeight="bold">
                              BALKONPLAAT 23-I
                            </text>
                            <rect x="44" y="34" width="38" height="30" rx="3" fill={weldedNodes.includes(0) ? '#38bdf8' : '#c2410c'} stroke="#f8fafc" strokeWidth="1.5" />
                            <rect x="138" y="34" width="38" height="30" rx="3" fill={weldedNodes.includes(1) ? '#38bdf8' : '#c2410c'} stroke="#f8fafc" strokeWidth="1.5" />
                            <text x="63" y="52" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#0f172a" fontWeight="bold">
                              {weldedNodes.includes(0) ? 'KB ✓' : 'ROEST'}
                            </text>
                            <text x="157" y="52" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#0f172a" fontWeight="bold">
                              {weldedNodes.includes(1) ? 'KB ✓' : 'ROEST'}
                            </text>
                          </>
                        )}
                      </svg>
                      <div className="min-w-0 space-y-1">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-teal-300">
                          {round.ref}
                        </p>
                        <p className="text-sm font-bold leading-snug text-white [@media(max-height:520px)]:text-xs">
                          {round.prompt}
                        </p>
                        {round.kind === 'gauge' && (
                          <div className="flex items-center gap-2 pt-0.5">
                            <span className="font-mono text-[10px] text-slate-400">0,05</span>
                            <input
                              type="range"
                              min="0.05"
                              max="0.40"
                              step="0.05"
                              value={gaugeMm}
                              onChange={(e) => setGaugeMm(Number(e.target.value))}
                              aria-label="Scheurwijzer stand in millimeter"
                              className="h-2 w-full cursor-pointer accent-teal-400"
                            />
                            <span className="font-mono text-[10px] text-slate-400">0,40</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {round.kind !== 'weld' && round.options ? (
                    <div className="grid grid-cols-1 gap-2 [@media(max-height:520px)]:grid-cols-3 [@media(max-height:520px)]:gap-1.5">
                      {round.options.map((opt, idx) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleLabOption(idx)}
                          className="w-full cursor-pointer rounded-lg border-2 border-white/20 bg-white/5 px-3 py-2.5 text-left text-xs font-semibold text-white transition-colors hover:border-teal-400 hover:bg-teal-500/20 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-2 [@media(max-height:520px)]:text-[11px] [@media(max-height:520px)]:leading-snug"
                        >
                          <span className="mr-1.5 font-mono text-teal-300">[{idx + 1}]</span>
                          {opt}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 [@media(max-height:520px)]:gap-2">
                      <button
                        type="button"
                        disabled={weldedNodes.includes(0)}
                        onClick={() => handleLabWeld(0)}
                        className={`rounded-lg border-2 py-2.5 text-sm font-black uppercase shadow-[3px_3px_0px_#000] transition-colors [@media(max-height:520px)]:py-2 [@media(max-height:520px)]:text-xs ${
                          weldedNodes.includes(0)
                            ? 'border-sky-300 bg-sky-500/30 text-sky-100'
                            : 'cursor-pointer border-black bg-amber-400 text-black hover:bg-amber-300'
                        }`}
                      >
                        {weldedNodes.includes(0) ? '✓ Zink-KB Links Gelast' : 'Las Zink-KB Links'}
                      </button>
                      <button
                        type="button"
                        disabled={weldedNodes.includes(1)}
                        onClick={() => handleLabWeld(1)}
                        className={`rounded-lg border-2 py-2.5 text-sm font-black uppercase shadow-[3px_3px_0px_#000] transition-colors [@media(max-height:520px)]:py-2 [@media(max-height:520px)]:text-xs ${
                          weldedNodes.includes(1)
                            ? 'border-sky-300 bg-sky-500/30 text-sky-100'
                            : 'cursor-pointer border-black bg-amber-400 text-black hover:bg-amber-300'
                        }`}
                      >
                        {weldedNodes.includes(1) ? '✓ Zink-KB Rechts Gelast' : 'Las Zink-KB Rechts'}
                      </button>
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="lab-won"
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-2 rounded-lg border-2 border-emerald-400 bg-emerald-600/25 p-5 text-center [@media(max-height:520px)]:p-3"
                >
                  <p className="text-2xl font-black text-emerald-200 [@media(max-height:520px)]:text-lg">
                    {alreadyCompleted ? '5/5 BEHAALD! (OEFENRONDE)' : 'HAGEMAN KB-LAB VOLTOOID! +240!'}
                  </p>
                  <p className="text-xs text-slate-200">
                    Van de 0,1 mm haarscheur tot de gelaste zinkblokjes (KB) onder balkon 23-I —
                    volledig conform Dossier 10079 van ir. G.W.J. van Drie!
                  </p>
                </motion.div>
              )}
              </AnimatePresence>

              <p className="text-center text-xs font-semibold text-teal-200">{labFeedback}</p>
            </div>
          );
        })()}

        {/* STUNT 12: STRAATRACE VS. GEERT BOLSENBROEK */}
        {stuntId === 'stunt-race-geert-bolsenbroek' && (
          <div className="mt-4">
            <GeertRaceMiniGame
              onWin={(bonus) => {
                if (!wonRef.current && mountedRef.current) {
                  wonRef.current = true;
                  onComplete(stuntId, bonus);
                }
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
