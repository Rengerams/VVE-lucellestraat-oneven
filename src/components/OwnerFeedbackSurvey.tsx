import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Cloud,
  Download,
  ExternalLink,
  FileText,
  LogIn,
  LogOut,
  Mail,
  MessageSquareQuote,
  RotateCcw,
  Send,
  ShieldAlert,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useFirebaseAuth } from '../contexts/FirebaseContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DIPLOMA_TIERS, getDiplomaForScore } from '../data/diplomaData';

const SURVEY_STORAGE_KEY = 'vve-owner-survey-v1';
const GOOGLE_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSdwq5-guCKMj937aFbhQKv1UUlXjY7Gdf7MvUzsUbI0IxDtsQ/viewform?usp=dialog';
const GOOGLE_FORM_EMBED_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSdwq5-guCKMj937aFbhQKv1UUlXjY7Gdf7MvUzsUbI0IxDtsQ/viewform?embedded=true';

interface LocalizedText {
  en: string;
  nl: string;
}

interface SurveyOption {
  id: string;
  label: LocalizedText;
  roastTag: LocalizedText;
}

interface SurveyQuestion {
  id: 'ubo' | 'quorum' | 'justen' | 'speed' | 'quote' | 'priority';
  code: string;
  prompt: LocalizedText;
  context: LocalizedText;
  options: SurveyOption[];
}

interface SurveySubmission {
  id: string;
  submittedAt: string;
  unit: string;
  answers: Record<string, string>;
  appSatireRating: number;
  comment: string;
  source?: 'cloud' | 'local';
}

const SURVEY_QUESTIONS: SurveyQuestion[] = [
  {
    id: 'ubo',
    code: 'Q1',
    prompt: {
      en: 'How believable is JVB’s “completely independent from the contractor” story?',
      nl: 'Hoe geloofwaardig is het verhaal dat JVB “volledig onafhankelijk” is van de aannemer?',
    },
    context: {
      en: 'Both Jansen VvE Beheer B.V. and Consilium Total Care B.V. trace to the same 100% UBO.',
      nl: 'Zowel Jansen VvE Beheer B.V. als Consilium Total Care B.V. herleiden tot dezelfde 100%-UBO.',
    },
    options: [
      {
        id: 'coincidence',
        label: {
          en: 'Pure coincidence — just like finding two identical twins running opposite halves of the same spreadsheet',
          nl: 'Puur toeval — net als twee identieke tweelingen die elk de andere helft van dezelfde spreadsheet runnen',
        },
        roastTag: { en: 'UBO-Blinded Optimist', nl: 'UBO-Blinde Optimist' },
      },
      {
        id: 'invisible',
        label: {
          en: 'Totally normal for a sole director to “never present himself publicly” since 2015',
          nl: 'Volkomen normaal dat een enig bestuurder zich sinds 2015 “naar buiten nooit presenteerde”',
        },
        roastTag: { en: 'Stealth Governance Fan', nl: 'Schaduwbestuur-Fan' },
      },
      {
        id: 'suspicious',
        label: {
          en: 'Slightly fishy — my goldfish could spot that org chart in 3 seconds',
          nl: 'Behoorlijk verdacht — zelfs een goudvis prikt in 3 seconden door dat organogram',
        },
        roastTag: { en: 'Goldfish-Level Auditor', nl: 'Goudvis-Auditor' },
      },
      {
        id: 'unacceptable',
        label: {
          en: 'Unacceptable — full conflict-of-interest disclosure or new manager immediately',
          nl: 'Onacceptabel — directe openheid over belangenverstrengeling of een andere beheerder',
        },
        roastTag: { en: 'Zero-Spin Owner', nl: 'Zero-Spin Eigenaar' },
      },
    ],
  },
  {
    id: 'quorum',
    code: 'Q2',
    prompt: {
      en: 'How much confidence do you have in Team VvE Managers’ quorum math?',
      nl: 'Hoeveel vertrouwen heb je in de quorumrekenkunde van Team VvE Managers?',
    },
    context: {
      en: 'The Dec 9 ALV was later declared invalid after a late proxy; its minutes reappeared in past tense for Jan 11.',
      nl: 'ALV 9 dec bleek ongeldig door een te late volmacht; de notulen keerden in verleden tijd terug voor 11 jan.',
    },
    options: [
      {
        id: 'time_travel',
        label: {
          en: 'Impressive! Who knew voting outcomes could be “unanimously approved” before the vote opens?',
          nl: 'Knap hoor! Wie wist dat besluiten al “unaniem akkoord” waren vóórdat de stemming opende?',
        },
        roastTag: { en: 'Proxy Time-Traveler', nl: 'Volmacht-Tijdreiziger' },
      },
      {
        id: 'napkin',
        label: {
          en: 'About as solid as doing VvE accounting on the back of a wet beer coaster',
          nl: 'Ongeveer zo solide als VvE-boekhouding op de achterkant van een nat bierviltje',
        },
        roastTag: { en: 'Coaster Accountant', nl: 'Bierviltjes-Boekhouder' },
      },
      {
        id: 'show_list',
        label: {
          en: 'Zero confidence until we actually see the attendance list and signed proxies',
          nl: 'Nul vertrouwen totdat we de getekende presentielijst en volmachten daadwerkelijk zien',
        },
        roastTag: { en: 'Show-Me-The-Proxies', nl: 'Eerst-De-Volmachten' },
      },
      {
        id: 'fine',
        label: {
          en: 'Fine as long as nobody reads past page 1',
          nl: 'Prima, zolang maar niemand voorbij pagina 1 leest',
        },
        roastTag: { en: 'Head-In-The-Sand', nl: 'Kop-In-Het-Zand' },
      },
    ],
  },
  {
    id: 'justen',
    code: 'Q3',
    prompt: {
      en: 'How would you classify Justen van Leeuwen’s employment status (Dec 9 → Dec 22, 2026)?',
      nl: 'Hoe zou je het dienstverband van Justen van Leeuwen typeren (9 dec → 22 dec 2026)?',
    },
    context: {
      en: 'Minutes on Dec 9 said he no longer works at JVB. Brief 7020 on Dec 22 was signed by him as “VvE Manager.”',
      nl: 'Notulen 9 dec meldden dat hij niet meer bij JVB werkt. Brief 7020 (22 dec) droeg zijn handtekening als “VvE Manager”.',
    },
    options: [
      {
        id: 'schrodinger',
        label: {
          en: 'Schrödinger’s VvE Manager — simultaneously resigned and signing formal letters',
          nl: 'Schrödingers VvE Manager — tegelijk uit dienst én formele oproepen ondertekenend',
        },
        roastTag: { en: 'Quantum HR Specialist', nl: 'Quantum-HR-Expert' },
      },
      {
        id: 'ghostwriter',
        label: {
          en: 'Seasonal guest appearance for the holiday special edition of Brief 7020',
          nl: 'Een eenmalige gastrol voor de kersteditie van Brief 7020',
        },
        roastTag: { en: 'Holiday-Special Critic', nl: 'Kerstspecial-Criticus' },
      },
      {
        id: 'copy_paste',
        label: {
          en: 'Classic JVB template recycling — why update a letterhead when you can send it twice?',
          nl: 'Klassiek sjabloon-recyclen — waarom een briefhoofd aanpassen als je oud werk kunt hersturen?',
        },
        roastTag: { en: 'Template Realist', nl: 'Sjabloon-Realist' },
      },
      {
        id: 'needs_answer',
        label: {
          en: 'I genuinely just want to know who actually works there',
          nl: 'Ik wil oprecht gewoon weten wie er nu daadwerkelijk bevoegd werkt',
        },
        roastTag: { en: 'Basic-Transparency Voter', nl: 'Transparantie-Zoeker' },
      },
    ],
  },
  {
    id: 'speed',
    code: 'Q4',
    prompt: {
      en: 'What does Jansen VvE Beheer deliver fastest at Lucellestraat 1–35?',
      nl: 'Wat levert Jansen VvE Beheer het snelst aan de Lucellestraat 1–35?',
    },
    context: {
      en: 'Compare years of deferred roof warnings vs. a 15-day €463.71 debt-collection threat caused by their own double payout.',
      nl: 'Vergelijk jarenlange dakwaarschuwingen met een 15-daagse incassodreiging van € 463,71 door eigen dubbele betaling.',
    },
    options: [
      {
        id: 'incasso',
        label: {
          en: 'Debt-collection threats for their own double-payout typo',
          nl: 'Incassodreigingen wegens een door henzelf dubbel overgemaakt bedrag',
        },
        roastTag: { en: 'Fast-Track Incasso Target', nl: 'Flits-Incasso Slachtoffer' },
      },
      {
        id: 'review_email',
        label: {
          en: '“Please remove your Google Review” emails',
          nl: 'E-mails met “wilt u uw Google Review verwijderen?”',
        },
        roastTag: { en: '5-Star-Or-Else Survivor', nl: '5-Sterren-Overlever' },
      },
      {
        id: 'roof_excuse',
        label: {
          en: 'Saying the roof is “fine” until it’s suddenly a €75,000 emergency',
          nl: 'Zeggen dat het dak “goed” is totdat het ineens € 75.000 spoed kost',
        },
        roastTag: { en: 'Blister-Roof Veteran', nl: 'Blaardak-Veteraan' },
      },
      {
        id: 'apology_demand',
        label: {
          en: 'Demanding a written apology before answering a question',
          nl: 'Eerst een schriftelijk excuus eisen voordat er antwoord komt',
        },
        roastTag: { en: 'Apology-Pending Resident', nl: 'Excuus-Wachter' },
      },
    ],
  },
  {
    id: 'quote',
    code: 'Q5',
    prompt: {
      en: 'Which classic JVB customer-service line deserves a gold plaque in the hallway?',
      nl: 'Welke klassieke JVB-uitspraak verdient een gouden plaquette in het portiek?',
    },
    context: {
      en: 'Parody awards based on real correspondence themes archived in the dossier.',
      nl: 'Satire-awards gebaseerd op echte correspondentiethema’s uit het dossier.',
    },
    options: [
      {
        id: 'stemmingmakend',
        label: {
          en: '“We consider your email inflammatory (stemmingmakend)”',
          nl: '“Wij achten uw e-mail stemmingmakend”',
        },
        roastTag: { en: 'Officially Stemmingmakend', nl: 'Officieel Stemmingmakend' },
      },
      {
        id: 'spelling',
        label: {
          en: 'Misspelling an owner’s name while demanding respect',
          nl: 'De naam van een eigenaar verkeerd spellen terwijl je om respect vraagt',
        },
        roastTag: { en: 'Mr./Ms. Vechting Club', nl: 'Club “Vechting”' },
      },
      {
        id: 'no_comment',
        label: {
          en: '“No further discussion without a written apology”',
          nl: '“Geen inhoudelijk overleg zonder voorafgaand schriftelijk excuus”',
        },
        roastTag: { en: 'Silent-Treatment VIP', nl: 'Stilte-VIP' },
      },
      {
        id: 'sustainability',
        label: {
          en: '“Great point for next year’s sustainability committee!”',
          nl: '“Goed punt voor de duurzaamheidscommissie van volgend jaar!”',
        },
        roastTag: { en: 'Committee Purgatory', nl: 'Commissie-Vagevuur' },
      },
    ],
  },
  {
    id: 'priority',
    code: 'Q6',
    prompt: {
      en: 'Serious vote: What should owners push first at the next ALV?',
      nl: 'Serieuze stem: Wat moeten eigenaren als eerste agenderen bij de volgende ALV?',
    },
    context: {
      en: 'This one feeds straight into real meeting prep — no sarcasm required.',
      nl: 'Dit punt gaat rechtstreeks naar de echte ALV-voorbereiding — zonder sarcasme.',
    },
    options: [
      {
        id: 'tender',
        label: {
          en: 'Get independent quotes & evaluate replacing Jansen VvE Beheer B.V.',
          nl: 'Onafhankelijke offertes opvragen & opzegging van Jansen VvE Beheer B.V. voorbereiden',
        },
        roastTag: { en: 'Change-The-Manager', nl: 'Andere Beheerder' },
      },
      {
        id: 'ubo_audit',
        label: {
          en: 'Mandatory written disclosure of all UBO & vendor ties',
          nl: 'Verplichte schriftelijke openbaarmaking van alle UBO- & aannemersbanden',
        },
        roastTag: { en: 'Sunshine-Rules Advocate', nl: 'Volledige UBO-Openheid' },
      },
      {
        id: 'quorum_proof',
        label: {
          en: 'Full verification of attendance lists, proxies & voting power',
          nl: 'Volledige controle van presentielijsten, volmachten & stemverhoudingen',
        },
        roastTag: { en: 'By-The-Book Voter', nl: 'Statutair-Correct' },
      },
      {
        id: 'roof_repairs',
        label: {
          en: 'Independent structural & roof inspection before approving €75,000',
          nl: 'Onafhankelijke bouwkundige & dakinspectie vóór goedkeuring € 75.000-mandaat',
        },
        roastTag: { en: 'Fix-The-Building First', nl: 'Eerst-Goed-Inspecteren' },
      },
    ],
  },
];

const JVB_EXCUSES: { stamp: string; title: LocalizedText; body: LocalizedText }[] = [
  {
    stamp: 'STEMMINGMAKEND',
    title: {
      en: 'Auto-Reply from Team VvE Managers',
      nl: 'Automatisch antwoord van Team VvE Managers',
    },
    body: {
      en: 'Thank you for your constructive feedback. After a thorough 12-second review, our legal department (which shares zero coffee mugs with our contractor, we promise) has classified this survey as “inflammatory.” Please mail a written apology before requesting the roof photos.',
      nl: 'Dank voor uw opbouwende feedback. Na een grondige beoordeling van 12 seconden heeft onze juridische afdeling (die écht geen koffiekopjes deelt met onze aannemer) deze enquête aangemerkt als “stemmingmakend”. Stuur eerst een schriftelijk excuus voordat u dakfoto’s opvraagt.',
    },
  },
  {
    stamp: 'QUORUM: MAYBE',
    title: {
      en: 'Official Response (Drafted Yesterday)',
      nl: 'Officiële reactie (gisteren al opgesteld)',
    },
    body: {
      en: 'We are pleased to announce your feedback was unanimously rejected in advance during last year’s invalid meeting. A revised invitation signed by someone who may or may not still work here will arrive within 15 business days — along with a reminder for €392.48.',
      nl: 'Wij delen u verheugd mede dat uw reactie tijdens de ongeldige vergadering van vorig jaar alvast unaniem is verworpen. Een aangepaste uitnodiging ondertekend door iemand die hier misschien nog werkt volgt binnen 15 werkdagen — inclusief aanmaning van € 392,48.',
    },
  },
  {
    stamp: '1-STAR ALERT',
    title: {
      en: 'Urgent Reputation Request',
      nl: 'Dringend reputatieverzoek',
    },
    body: {
      en: 'We noticed you did not rate our administration five stars. Could you please remove your honesty immediately? Our sole director — who never presents himself publicly as an officer — finds transparency exhausting.',
      nl: 'Het viel ons op dat u ons beheer geen vijf sterren gaf. Wilt u uw eerlijkheid per omgaande verwijderen? Onze enig aandeelhouder — die zich naar buiten nooit als functionaris presenteerde — vindt transparantie nogal vermoeiend.',
    },
  },
  {
    stamp: 'NEXT YEAR',
    title: {
      en: 'Added to Action List (Item #404)',
      nl: 'Geplaatst op actielijst (punt #404)',
    },
    body: {
      en: 'Great point! We have filed your response between the 2022 “OK” roof report and the missing proxy list. Expect a cheerful follow-up once the hallway door closer closes itself by sheer willpower.',
      nl: 'Goed punt! Uw reactie is opgeborgen tussen het “Oke”-dakrapport uit 2022 en de spoorloze volmachtenlijst. Verwacht een vrolijke terugkoppeling zodra de deurdranger van nr. 1 zichzelf sluit.',
    },
  },
];

function loadSubmissions(): SurveySubmission[] {
  try {
    const raw = window.localStorage.getItem(SURVEY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function buildShareToken(sub: SurveySubmission): string {
  return `[VVESURVEY]${JSON.stringify(sub)}`;
}

function formatReadableSummary(sub: SurveySubmission, lang: 'en' | 'nl'): string {
  const header = `Lucellestraat 1–35 ${
    lang === 'en' ? 'Owner Feedback' : 'Eigenarenpeiling'
  } (${sub.unit.trim() || (lang === 'en' ? 'Anonymous' : 'Anoniem')}) — ${new Date(
    sub.submittedAt
  ).toLocaleDateString(lang === 'en' ? 'en-GB' : 'nl-NL')}`;
  const lines = SURVEY_QUESTIONS.map((q) => {
    const picked = q.options.find((o) => o.id === sub.answers[q.id]);
    return `${q.code}: ${picked ? picked.roastTag[lang] : lang === 'en' ? 'Skipped' : 'Overgeslagen'}`;
  });
  const commentLine = sub.comment.trim()
    ? `${lang === 'en' ? 'Note' : 'Opmerking'}: "${sub.comment.trim()}"`
    : '';
  return [
    header,
    ...lines,
    `${lang === 'en' ? 'Keep the 3D satire?' : 'Satire behouden?'} ${sub.appSatireRating}/5`,
    commentLine,
    '',
    buildShareToken(sub),
  ]
    .filter(Boolean)
    .join('\n');
}

function parseImportedSubmissions(text: string): SurveySubmission[] {
  const results: SurveySubmission[] = [];
  const trimmed = text.trim();
  if (!trimmed) return results;

  const isValid = (obj: unknown): obj is SurveySubmission => {
    if (!obj || typeof obj !== 'object') return false;
    const candidate = obj as Partial<SurveySubmission>;
    return (
      typeof candidate.id === 'string' &&
      typeof candidate.submittedAt === 'string' &&
      typeof candidate.answers === 'object' &&
      candidate.answers !== null
    );
  };

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter(isValid);
      }
      if (isValid(parsed)) return [parsed];
    } catch {
      // Fall through to token scan
    }
  }

  const tokenRegex = /\[VVESURVEY\](\{.*?\})/g;
  let match: RegExpExecArray | null = tokenRegex.exec(trimmed);
  while (match !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      if (isValid(parsed)) results.push(parsed);
    } catch {
      // Skip malformed token
    }
    match = tokenRegex.exec(trimmed);
  }
  return results;
}

export const OwnerFeedbackSurvey: React.FC<{ lang?: 'en' | 'nl' }> = ({ lang = 'en' }) => {
  const en = lang === 'en';
  const { user, signingIn, authError, signIn, signOut } = useFirebaseAuth();

  const [localSubmissions, setLocalSubmissions] = useState<SurveySubmission[]>(loadSubmissions);
  const [cloudSubmissions, setCloudSubmissions] = useState<SurveySubmission[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [unit, setUnit] = useState('');
  const [comment, setComment] = useState('');
  const [appSatireRating, setAppSatireRating] = useState(5);
  const [lastSubmitted, setLastSubmitted] = useState<SurveySubmission | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [googleFormOpen, setGoogleFormOpen] = useState(true);
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [diplomaCopied, setDiplomaCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(SURVEY_STORAGE_KEY, JSON.stringify(localSubmissions));
    } catch {
      // Ignore storage quota / private mode
    }
  }, [localSubmissions]);

  // Live Firestore pollVotes subscription when signed in
  useEffect(() => {
    if (!user) {
      setCloudSubmissions([]);
      return;
    }
    setCloudError(null);
    const q = query(
      collection(db, 'pollVotes'),
      where('visibility', '==', 'shared'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: SurveySubmission[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          const ts =
            data.updatedAt instanceof Timestamp
              ? data.updatedAt.toDate().toISOString()
              : typeof data.submittedAt === 'string'
                ? data.submittedAt
                : new Date().toISOString();
          list.push({
            id: docSnap.id,
            submittedAt: ts,
            unit: typeof data.unit === 'string' ? data.unit : '',
            answers: {
              ubo: String(data.ubo ?? ''),
              quorum: String(data.quorum ?? ''),
              justen: String(data.justen ?? ''),
              speed: String(data.speed ?? ''),
              quote: String(data.quote ?? ''),
              priority: String(data.priority ?? ''),
            },
            appSatireRating:
              typeof data.appSatireRating === 'number'
                ? Math.min(5, Math.max(1, Math.round(data.appSatireRating)))
                : 5,
            comment: typeof data.comment === 'string' ? data.comment : '',
            source: 'cloud',
          });
        });
        list.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
        setCloudSubmissions(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'pollVotes');
        } catch (wrapped) {
          setCloudError(
            en
              ? 'Could not read live cloud votes right now; local poll stays available.'
              : 'Kon live cloudstemmen niet laden; lokale peiling blijft beschikbaar.'
          );
          console.warn(wrapped);
        }
      }
    );
    return () => unsub();
  }, [user, en]);

  const myCloudVote = useMemo(
    () => (user ? cloudSubmissions.find((s) => s.id === user.uid) ?? null : null),
    [cloudSubmissions, user]
  );

  // Merge cloud votes + local/imported fallback votes cleanly (deduped by id)
  const submissions = useMemo(() => {
    const map = new Map<string, SurveySubmission>();
    for (const c of cloudSubmissions) {
      map.set(c.id, c);
    }
    for (const l of localSubmissions) {
      if (!map.has(l.id)) {
        map.set(l.id, { ...l, source: 'local' });
      }
    }
    return [...map.values()].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }, [cloudSubmissions, localSubmissions]);

  const answeredCount = SURVEY_QUESTIONS.filter((q) => Boolean(answers[q.id])).length;
  const allAnswered = answeredCount === SURVEY_QUESTIONS.length;

  const activeExcuse = useMemo(() => {
    if (!lastSubmitted) return JVB_EXCUSES[0];
    const hash = Object.values(lastSubmitted.answers).join('').length + lastSubmitted.id.charCodeAt(0);
    return JVB_EXCUSES[hash % JVB_EXCUSES.length];
  }, [lastSubmitted]);

  const mergeSubmissions = (incoming: SurveySubmission[]) => {
    if (incoming.length === 0) {
      setImportNotice(
        en
          ? 'No valid survey entries found. Paste a [VVESURVEY] line or JSON export.'
          : 'Geen geldige antwoorden gevonden. Plak een [VVESURVEY]-regel of JSON-export.'
      );
      return;
    }
    let added = 0;
    setLocalSubmissions((prev) => {
      const seen = new Set([...prev.map((s) => s.id), ...cloudSubmissions.map((c) => c.id)]);
      const next = [...prev];
      for (const item of incoming) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          next.push(item);
          added += 1;
        }
      }
      return next;
    });
    setImportNotice(
      added > 0
        ? en
          ? `Imported ${added} new owner response${added === 1 ? '' : 's'}.`
          : `${added} nieuw${added === 1 ? ' antwoord' : 'e antwoorden'} geïmporteerd.`
        : en
          ? 'All entries in that file/message were already tallied.'
          : 'Alle antwoorden in dat bestand of bericht stonden al in de telling.'
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allAnswered) return;
    setCloudError(null);
    setImportNotice(null);

    const cleanUnit = unit.trim().slice(0, 24);
    const cleanComment = comment.trim().slice(0, 400);
    const cleanRating = Math.min(5, Math.max(1, Math.round(appSatireRating)));

    if (user) {
      setSubmitting(true);
      const docRef = doc(db, 'pollVotes', user.uid);
      const hadExisting = Boolean(myCloudVote);
      try {
        if (hadExisting) {
          await updateDoc(docRef, {
            unit: cleanUnit,
            ubo: answers.ubo,
            quorum: answers.quorum,
            justen: answers.justen,
            speed: answers.speed,
            quote: answers.quote,
            priority: answers.priority,
            appSatireRating: cleanRating,
            comment: cleanComment,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            voteId: user.uid,
            ownerUid: user.uid,
            unit: cleanUnit,
            ubo: answers.ubo,
            quorum: answers.quorum,
            justen: answers.justen,
            speed: answers.speed,
            quote: answers.quote,
            priority: answers.priority,
            appSatireRating: cleanRating,
            comment: cleanComment,
            visibility: 'shared',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        const entry: SurveySubmission = {
          id: user.uid,
          submittedAt: new Date().toISOString(),
          unit: cleanUnit,
          answers: { ...answers },
          appSatireRating: cleanRating,
          comment: cleanComment,
          source: 'cloud',
        };
        setLastSubmitted(entry);
        setImportNotice(
          hadExisting
            ? en
              ? 'Your verified vote has been updated in the live building tally.'
              : 'Uw geverifieerde stem is bijgewerkt in de live gebouwpeiling.'
            : en
              ? 'Your verified vote is now live in the shared Lucellestraat tally.'
              : 'Uw geverifieerde stem staat nu live in de gedeelde Lucellestraat-peiling.'
        );
      } catch (err) {
        try {
          handleFirestoreError(
            err,
            hadExisting ? OperationType.UPDATE : OperationType.CREATE,
            `pollVotes/${user.uid}`
          );
        } catch {
          setCloudError(
            en
              ? 'Could not publish vote to cloud; saved locally instead.'
              : 'Kon stem niet in de cloud opslaan; lokaal bewaard.'
          );
          const fallbackEntry: SurveySubmission = {
            id: `resp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            submittedAt: new Date().toISOString(),
            unit: cleanUnit,
            answers: { ...answers },
            appSatireRating: cleanRating,
            comment: cleanComment,
            source: 'local',
          };
          setLocalSubmissions((prev) => [fallbackEntry, ...prev]);
          setLastSubmitted(fallbackEntry);
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const entry: SurveySubmission = {
      id: `resp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      submittedAt: new Date().toISOString(),
      unit: cleanUnit,
      answers: { ...answers },
      appSatireRating: cleanRating,
      comment: cleanComment,
      source: 'local',
    };
    setLocalSubmissions((prev) => [entry, ...prev]);
    setLastSubmitted(entry);
  };

  const handleDeleteMyCloudVote = async () => {
    if (!user || !myCloudVote) return;
    setCloudError(null);
    try {
      await deleteDoc(doc(db, 'pollVotes', user.uid));
      if (lastSubmitted?.id === user.uid) {
        setLastSubmitted(null);
      }
      setImportNotice(
        en ? 'Your cloud vote was removed.' : 'Uw cloudstem is verwijderd.'
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `pollVotes/${user.uid}`);
      } catch {
        setCloudError(
          en ? 'Could not remove your vote from cloud.' : 'Kon uw cloudstem niet verwijderen.'
        );
      }
    }
  };

  const handleEditMyCloudVote = () => {
    if (!myCloudVote) return;
    setAnswers({ ...myCloudVote.answers });
    setUnit(myCloudVote.unit);
    setComment(myCloudVote.comment);
    setAppSatireRating(myCloudVote.appSatireRating);
    setLastSubmitted(null);
  };

  const handleCopySummary = (sub: SurveySubmission) => {
    navigator.clipboard?.writeText(formatReadableSummary(sub, lang)).catch(() => undefined);
    setCopiedId(sub.id);
    window.setTimeout(() => setCopiedId((curr) => (curr === sub.id ? null : curr)), 2200);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(submissions, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vve-lucellestraat-owner-survey.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      mergeSubmissions(parseImportedSubmissions(String(reader.result ?? '')));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetFormForNeighbor = () => {
    setAnswers({});
    setUnit('');
    setComment('');
    setAppSatireRating(5);
    setLastSubmitted(null);
  };

  const avgSatireRating = useMemo(() => {
    if (submissions.length === 0) return null;
    const sum = submissions.reduce((acc, s) => acc + (s.appSatireRating || 0), 0);
    return (sum / submissions.length).toFixed(1);
  }, [submissions]);

  const activeDiploma = quizScore !== null ? getDiplomaForScore(quizScore) : null;

  const handleCopyDiploma = () => {
    if (quizScore === null || !activeDiploma) return;
    const text = en
      ? `VvE Lucellestraat Quiz Qualification: ${quizScore}/26 — ${activeDiploma.title.en}`
      : `VvE Lucellestraat Diplomering: ${quizScore}/26 — ${activeDiploma.title.nl}`;
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setDiplomaCopied(true);
    window.setTimeout(() => setDiplomaCopied(false), 2200);
  };

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-lg border border-amber-300 bg-white p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 top-4 rotate-12 rounded border-2 border-red-700/70 bg-red-50/90 px-3 py-1 font-mono text-[10px] font-black uppercase tracking-widest text-red-800 sm:right-6"
        >
          Certified Stemmingmakend
        </div>
        <div className="max-w-3xl pr-0 sm:pr-44">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-800">
            {en ? 'Real Owner Poll · Live Sync & Satire' : 'Echte Eigenarenpeiling · Live Sync & Satire'}
          </p>
          <h2 className="mt-1.5 font-[var(--font-display)] text-2xl font-medium text-stone-900 sm:text-3xl">
            {en
              ? 'Owner Feedback & VvE Manager Roast Survey'
              : 'Eigenarenpeiling & VvE-Beheerder Satire-Enquête'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            {en ? (
              <>
                No fake “72-owner averages” here. Sign in with Google to cast one verified vote
                into the live building tally for Lucellestraat 1–35, or vote locally and share
                replies via WhatsApp/JSON before the ALV.
              </>
            ) : (
              <>
                Geen verzonnen “72-eigenarengemiddelden” meer. Log in met Google om één
                geverifieerde stem in de live gebouwpeiling uit te brengen, of stem lokaal en deel
                uw samenvatting via WhatsApp of JSON vóór de ALV.
              </>
            )}
          </p>
        </div>

        {/* Live Cloud Sync Bar + Tally Count */}
        <div className="mt-4 flex flex-col gap-3 rounded-md border border-stone-200 bg-stone-50 px-3.5 py-3 text-xs text-stone-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-bold text-stone-900">
              {submissions.length}{' '}
              {en
                ? submissions.length === 1
                  ? 'real response'
                  : 'real responses'
                : submissions.length === 1
                  ? 'echte reactie'
                  : 'echte reacties'}
            </span>
            <span className="text-stone-400">·</span>
            {user ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {en
                    ? `Live cloud tally (${cloudSubmissions.length} verified)`
                    : `Live cloudtelling (${cloudSubmissions.length} geverifieerd)`}
                </span>
              </span>
            ) : (
              <span>
                {en
                  ? 'Local browser storage active — sign in with Google for live multi-owner sync.'
                  : 'Lokale opslag actief — log in met Google voor live peiling met alle eigenaren.'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {user ? (
              <>
                {myCloudVote && (
                  <>
                    <button
                      type="button"
                      onClick={handleEditMyCloudVote}
                      className="cursor-pointer rounded border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-800 hover:bg-stone-100"
                    >
                      {en ? 'Edit my vote' : 'Stem aanpassen'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteMyCloudVote()}
                      className="cursor-pointer rounded border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-800 hover:bg-red-100"
                    >
                      {en ? 'Remove my vote' : 'Stem intrekken'}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-800 hover:bg-stone-100"
                >
                  <LogOut className="h-3 w-3" aria-hidden="true" />
                  <span>{en ? 'Sign out' : 'Uitloggen'}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signIn()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#172D6E] disabled:opacity-60"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {signingIn
                    ? en
                      ? 'Connecting...'
                      : 'Verbinden...'
                    : en
                      ? 'Sign in with Google (Live Poll)'
                      : 'Inloggen met Google (Live Peiling)'}
                </span>
              </button>
            )}
          </div>
        </div>

        {(cloudError || authError) && (
          <div className="mt-3 flex flex-col gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-900 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{cloudError || authError}</span>
            </div>
            {authError && authError.includes('Authorized domains') && (
              <a
                href="https://console.firebase.google.com/project/gen-lang-client-0233521277/authentication/settings"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-900 hover:bg-red-100"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>{en ? 'Open Firebase Settings' : 'Firebase-instellingen'}</span>
              </a>
            )}
          </div>
        )}
      </section>

      {/* External Google Form */}
      <section className="rounded-lg border border-blue-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-blue-800">
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{en ? 'Google Form · External Survey' : 'Google Formulier · Externe Enquête'}</span>
            </p>
            <h3 className="mt-1 font-[var(--font-display)] text-xl font-medium text-stone-900">
              {en ? 'Direct Owner Form (No Login Required)' : 'Direct Formulier voor Eigenaren'}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-stone-600">
              {en
                ? 'Fill in the Google Form right below or open it in a new tab to share directly with neighbors.'
                : 'Vul het Google Formulier direct hieronder in of open het in een nieuw tabblad om eenvoudig met buren te delen.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setGoogleFormOpen((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-800 transition-colors hover:bg-stone-100"
            >
              {googleFormOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {googleFormOpen
                  ? en
                    ? 'Hide form'
                    : 'Verberg formulier'
                  : en
                    ? 'Show form'
                    : 'Toon formulier'}
              </span>
            </button>
            <a
              href={GOOGLE_FORM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172D6E]"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{en ? 'Open Google Form' : 'Open Google Formulier'}</span>
            </a>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {googleFormOpen && (
            <motion.div
              key="google-form-embed"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="mt-4 overflow-hidden rounded-md border border-stone-200 bg-stone-50">
                <iframe
                  src={GOOGLE_FORM_EMBED_URL}
                  title={en ? 'VvE Lucellestraat Google Form' : 'VvE Lucellestraat Google Formulier'}
                  className="block h-[760px] w-full border-0"
                  loading="lazy"
                >
                  {en ? 'Loading Google Form…' : 'Google Formulier laden…'}
                </iframe>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Diplomering / Kwalificatieschaal (0–26) */}
        <div className="mt-5 border-t border-stone-200 pt-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-amber-800">
                <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{en ? 'Qualification Ladder · 0–26' : 'Diplomering · Score 0–26'}</span>
              </p>
              <h4 className="mt-1 font-[var(--font-display)] text-lg font-medium text-stone-900">
                {en
                  ? 'Check Your Quiz Qualification'
                  : 'Bekijk jouw kwalificatie na de quiz'}
              </h4>
              <p className="mt-0.5 text-xs text-stone-600">
                {en
                  ? 'Enter your score out of 26 from the Google Form to reveal your official title.'
                  : 'Vul je behaalde score uit het Google Formulier in (0 t/m 26) om je titel te zien.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="quiz-diploma-score"
                className="text-xs font-medium text-stone-700"
              >
                {en ? 'Score:' : 'Score:'}
              </label>
              <input
                id="quiz-diploma-score"
                type="number"
                min={0}
                max={26}
                step={1}
                value={quizScore ?? ''}
                placeholder="0–26"
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '') {
                    setQuizScore(null);
                    return;
                  }
                  const num = Number(val);
                  if (Number.isFinite(num)) {
                    setQuizScore(Math.max(0, Math.min(26, Math.round(num))));
                  }
                }}
                className="w-20 rounded-md border border-stone-300 bg-stone-50 px-2.5 py-1.5 font-mono text-sm font-semibold text-stone-900 focus:border-stone-600 focus:bg-white focus:outline-none"
              />
              <span className="font-mono text-xs text-stone-500">/ 26</span>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={26}
              step={1}
              aria-label={en ? 'Quiz score slider' : 'Score schuifbalk'}
              value={quizScore ?? 0}
              onChange={(e) => setQuizScore(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-stone-200 accent-amber-500"
            />
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {activeDiploma && quizScore !== null && (
              <motion.div
                key={activeDiploma.id}
                initial={{ opacity: 0, y: 8, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.99 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className={`mt-4 flex flex-col gap-3 rounded-lg border-2 p-4 sm:flex-row sm:items-center sm:justify-between ${activeDiploma.accentClass}`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${activeDiploma.badgeClass}`}
                    >
                      <Award className="h-3 w-3" aria-hidden="true" />
                      {quizScore}/26
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-stone-600">
                      {en ? 'Official Qualification' : 'Behaalde Kwalificatie'}
                    </span>
                  </div>
                  <p className="font-[var(--font-display)] text-xl font-semibold text-stone-950">
                    {activeDiploma.title[lang]}
                  </p>
                  <p className="text-xs leading-relaxed text-stone-700">
                    {activeDiploma.blurb[lang]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyDiploma}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 self-start rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-stone-800 sm:self-center"
                >
                  {diplomaCopied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {diplomaCopied
                      ? en
                        ? 'Copied!'
                        : 'Gekopieerd!'
                      : en
                        ? 'Copy Diploma'
                        : 'Kopieer uitslag'}
                  </span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-4 overflow-hidden rounded-md border border-stone-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-stone-100 text-[11px] uppercase tracking-wider text-stone-600">
                <tr>
                  <th className="w-24 border-b border-stone-200 px-3.5 py-2 font-mono">
                    {en ? 'Score' : 'Score'}
                  </th>
                  <th className="border-b border-stone-200 px-3.5 py-2">
                    {en ? 'Qualification' : 'Kwalificatie'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 bg-white">
                {DIPLOMA_TIERS.map((tier) => {
                  const isActive = activeDiploma?.id === tier.id;
                  return (
                    <tr
                      key={tier.id}
                      className={`transition-colors duration-200 ${
                        isActive ? 'bg-amber-50/90 font-semibold text-stone-950' : 'text-stone-700'
                      }`}
                    >
                      <td className="px-3.5 py-2 font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${tier.badgeClass}`}
                        >
                          {tier.rangeLabel}
                        </span>
                      </td>
                      <td className="px-3.5 py-2">
                        <span className="flex items-center gap-2">
                          <span>{tier.title[lang]}</span>
                          {isActive && (
                            <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                              {en ? 'Your rank' : 'Jouw niveau'}
                            </span>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Post-Submit Satirical Certificate OR Survey Form */}
      {lastSubmitted ? (
        <section className="rounded-lg border-2 border-red-700 bg-amber-50/60 p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <span className="inline-block -rotate-2 rounded border-2 border-red-800 bg-white px-2.5 py-0.5 font-mono text-[11px] font-black uppercase tracking-widest text-red-800">
                {activeExcuse.stamp}
              </span>
              <h3 className="mt-3 font-[var(--font-display)] text-2xl font-medium text-stone-950">
                {activeExcuse.title[lang]}
              </h3>
              <p className="mt-2 max-w-2xl text-sm italic leading-relaxed text-stone-800">
                “{activeExcuse.body[lang]}”
              </p>
              <p className="mt-2 font-mono text-[11px] text-stone-500">
                {en
                  ? `— Fictional parody auto-reply · Your real response (${lastSubmitted.unit || 'Anonymous'}) is saved below.`
                  : `— Fictief parodie-antwoord · Uw echte reactie (${lastSubmitted.unit || 'Anoniem'}) staat hieronder in de telling.`}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => handleCopySummary(lastSubmitted)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
            >
              {copiedId === lastSubmitted.id ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {copiedId === lastSubmitted.id
                  ? en
                    ? 'Copied! Paste into WhatsApp or Email'
                    : 'Gekopieerd! Plak in WhatsApp of e-mail'
                  : en
                    ? 'Copy My Response (WhatsApp / Email)'
                    : 'Kopieer mijn reactie (WhatsApp / e-mail)'}
              </span>
            </button>

            <a
              href={`mailto:?subject=${encodeURIComponent(
                `Lucellestraat 1-35 ${en ? 'Owner Poll' : 'Eigenarenpeiling'} (${
                  lastSubmitted.unit || (en ? 'Anonymous' : 'Anoniem')
                })`
              )}&body=${encodeURIComponent(formatReadableSummary(lastSubmitted, lang))}`}
              className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-900 hover:bg-stone-50"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{en ? 'Send via Email' : 'Verstuur per e-mail'}</span>
            </a>

            <button
              type="button"
              onClick={user && myCloudVote ? handleEditMyCloudVote : handleResetFormForNeighbor}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-400 bg-amber-100 px-4 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-200"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {user && myCloudVote
                  ? en
                    ? 'Update My Vote'
                    : 'Mijn stem wijzigen'
                  : en
                    ? 'Add Another Neighbor'
                    : 'Volgende buur toevoegen'}
              </span>
            </button>
          </div>
        </section>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {SURVEY_QUESTIONS.map((q) => {
              const selected = answers[q.id];
              return (
                <fieldset
                  key={q.id}
                  className="rounded-lg border border-stone-200 bg-white p-4 sm:p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <legend className="text-sm font-semibold leading-snug text-stone-900">
                      <span className="mr-1.5 font-mono text-xs font-bold text-amber-700">
                        {q.code}
                      </span>
                      {q.prompt[lang]}
                    </legend>
                  </div>
                  <p className="mt-1 text-xs text-stone-500">{q.context[lang]}</p>
                  <div className="mt-3 space-y-2">
                    {q.options.map((opt) => {
                      const active = selected === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: opt.id,
                            }))
                          }
                          className={`flex w-full cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5 text-left text-xs transition-colors ${
                            active
                              ? 'border-stone-900 bg-stone-900 text-white'
                              : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-stone-400 hover:bg-stone-100'
                          }`}
                        >
                          <span
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full border ${
                              active ? 'border-amber-400 bg-amber-400' : 'border-stone-400 bg-white'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="leading-relaxed">{opt.label[lang]}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
          </div>

          {/* App Satire Rating + Optional Unit / Roast Line */}
          <div className="rounded-lg border border-stone-200 bg-white p-5 sm:p-6">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                  {en ? 'Keep the satire in the app?' : 'Satire in de game houden?'}
                </p>
                <div
                  className="mt-2 flex items-center gap-1.5"
                  role="group"
                  aria-label={en ? 'Rate satire' : 'Beoordeel satire'}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setAppSatireRating(star)}
                      aria-label={en ? `${star} out of 5 stars` : `${star} van de 5 sterren`}
                      className="cursor-pointer rounded p-1 hover:bg-amber-50"
                    >
                      <Star
                        className={`h-6 w-6 ${
                          star <= appSatireRating
                            ? 'fill-amber-400 text-amber-500'
                            : 'text-stone-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-1 font-mono text-xs font-bold text-stone-700">
                    {appSatireRating}/5
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-stone-500">
                  {en
                    ? '1 = strictly boring PDFs · 5 = roast Team VvE Managers relentlessly'
                    : '1 = alleen saaie PDF’s · 5 = beheerders genadeloos blijven roasten'}
                </p>
              </div>

              <div>
                <label
                  htmlFor="survey-unit"
                  className="block text-xs font-semibold uppercase tracking-wider text-stone-600"
                >
                  {en ? 'Apartment # (optional)' : 'Huisnummer (optioneel)'}
                </label>
                <input
                  id="survey-unit"
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder={en ? 'Leave blank to stay anonymous' : 'Leeg laten om anoniem te blijven'}
                  maxLength={24}
                  className="mt-2 w-full rounded-md border border-stone-300 bg-stone-50 px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="survey-comment"
                  className="block text-xs font-semibold uppercase tracking-wider text-stone-600"
                >
                  {en ? 'ALV Note or Best Roast Line (optional)' : 'ALV-noot of beste grap (optioneel)'}
                </label>
                <input
                  id="survey-comment"
                  type="text"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={en ? 'Keep it sharp and truthful...' : 'Houd het scherp en feitelijk...'}
                  maxLength={400}
                  className="mt-2 w-full rounded-md border border-stone-300 bg-stone-50 px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4">
              <p className="text-xs text-stone-600">
                {en ? (
                  <>
                    Answered <strong>{answeredCount}</strong> of{' '}
                    <strong>{SURVEY_QUESTIONS.length}</strong> questions.
                    {!allAnswered &&
                      ' Answer all 6 to unlock Team VvE Managers’ official excuse memo.'}
                  </>
                ) : (
                  <>
                    <strong>{answeredCount}</strong> van{' '}
                    <strong>{SURVEY_QUESTIONS.length}</strong> vragen beantwoord.
                    {!allAnswered &&
                      ' Beantwoord alle 6 vragen voor het officiële smoesjes-memo van de beheerder.'}
                  </>
                )}
              </p>
              <button
                type="submit"
                disabled={!allAnswered || submitting}
                className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold transition-colors ${
                  allAnswered && !submitting
                    ? 'cursor-pointer bg-amber-400 text-stone-950 hover:bg-amber-300'
                    : 'cursor-not-allowed bg-stone-200 text-stone-500'
                }`}
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {submitting
                    ? en
                      ? 'Publishing vote...'
                      : 'Stem versturen...'
                    : user
                      ? en
                        ? 'Publish Live Vote & Get JVB Excuse'
                        : 'Plaats live stem & ontvang JVB-smoes'
                      : en
                        ? 'Submit & Receive Official JVB Excuse'
                        : 'Verstuur & ontvang JVB-smoes'}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Live Tally & Collector Tools */}
      <section className="space-y-4 rounded-lg border border-stone-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-[var(--font-display)] text-xl font-medium text-stone-900">
              <MessageSquareQuote className="h-5 w-5 text-stone-600" aria-hidden="true" />
              <span>
                {en
                  ? `Real Collected Tally (${submissions.length})`
                  : `Echte Verzamelde Peiling (${submissions.length})`}
              </span>
            </h3>
            <p className="mt-0.5 text-xs text-stone-600">
              {en
                ? 'Zero simulated filler — only verified cloud votes, browser votes, or imported owner replies appear below.'
                : 'Geen nepstatistieken — alleen echte cloudstemmen, browserstemmen of geïmporteerde burenreacties tellen mee.'}
              {avgSatireRating &&
                (en
                  ? ` Average “Keep the satire” score: ${avgSatireRating}/5.`
                  : ` Gemiddelde “Satire behouden”-score: ${avgSatireRating}/5.`)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPasteOpen((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
            >
              <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{en ? 'Paste Replies' : 'Plak reacties'}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{en ? 'Import JSON' : 'Importeer JSON'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
            {submissions.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{en ? 'Export JSON' : 'Exporteer JSON'}</span>
                </button>
                {localSubmissions.length > 0 &&
                  (confirmClear ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setLocalSubmissions([]);
                          setLastSubmitted(null);
                          setConfirmClear(false);
                        }}
                        className="cursor-pointer rounded-lg bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
                      >
                        {en ? 'Confirm clear local' : 'Wis lokale stemmen'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="cursor-pointer rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs text-stone-700 hover:bg-stone-50"
                      >
                        {en ? 'Cancel' : 'Annuleer'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{en ? 'Clear local' : 'Wis lokaal'}</span>
                    </button>
                  ))}
              </>
            )}
          </div>
        </div>

        {pasteOpen && (
          <div className="space-y-2 rounded-md border border-stone-200 bg-stone-50 p-3.5">
            <label htmlFor="paste-replies" className="block text-xs font-medium text-stone-700">
              {en
                ? 'Paste one or more copied owner replies (containing [VVESURVEY]) or raw JSON:'
                : 'Plak één of meer gekopieerde reacties (met [VVESURVEY]) of ruwe JSON:'}
            </label>
            <textarea
              id="paste-replies"
              rows={3}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder='[VVESURVEY]{"id":"resp-...","submittedAt":"...","answers":{...}}'
              className="w-full rounded-md border border-stone-300 bg-white p-2 font-mono text-[11px] text-stone-800 focus:border-stone-600 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasteOpen(false);
                  setPasteText('');
                }}
                className="cursor-pointer rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-100"
              >
                {en ? 'Close' : 'Sluit'}
              </button>
              <button
                type="button"
                onClick={() => {
                  mergeSubmissions(parseImportedSubmissions(pasteText));
                  setPasteText('');
                  setPasteOpen(false);
                }}
                className="cursor-pointer rounded-md bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
              >
                {en ? 'Add to Tally' : 'Voeg toe aan peiling'}
              </button>
            </div>
          </div>
        )}

        {importNotice && (
          <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
            {importNotice}
          </p>
        )}

        {submissions.length === 0 ? (
          <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-stone-600">
            {en ? (
              <>
                No responses tallied yet. Fill in the 6 questions above to cast the first real vote,
                or import neighbors’ replies using <strong>Paste Replies</strong> or{' '}
                <strong>Import JSON</strong>.
              </>
            ) : (
              <>
                Nog geen reacties geteld. Vul de 6 vragen hierboven in om de eerste echte stem uit te
                brengen, of importeer reacties via <strong>Plak reacties</strong> of{' '}
                <strong>Importeer JSON</strong>.
              </>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {SURVEY_QUESTIONS.map((q) => (
                <div key={q.id} className="rounded-md border border-stone-200 bg-stone-50 p-4">
                  <p className="text-xs font-semibold text-stone-900">
                    <span className="mr-1 font-mono text-amber-700">{q.code}</span>
                    {q.prompt[lang]}
                  </p>
                  <ul className="mt-3 space-y-2">
                    {q.options.map((opt) => {
                      const count = submissions.filter((s) => s.answers[q.id] === opt.id).length;
                      const pct = Math.round((count / submissions.length) * 100);
                      return (
                        <li key={opt.id} className="text-[11px]">
                          <div className="flex justify-between gap-2 text-stone-700">
                            <span className="font-medium">{opt.roastTag[lang]}</span>
                            <span className="font-mono tabular-nums text-stone-600">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-200">
                            <div
                              className="h-full rounded-full bg-amber-500 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>

            {submissions.some((s) => s.comment.trim()) && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                  {en ? 'Owner Notes & Roast Lines' : 'Opmerkingen & Quotes van Eigenaren'}
                </h4>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {submissions
                    .filter((s) => s.comment.trim())
                    .map((s) => (
                      <blockquote
                        key={s.id}
                        className="rounded-md border border-stone-200 bg-stone-50 p-3 text-xs text-stone-800"
                      >
                        <p className="italic">“{s.comment}”</p>
                        <footer className="mt-1 flex items-center justify-between font-mono text-[10px] text-stone-500">
                          <span>
                            — {s.unit || (en ? 'Anonymous' : 'Anoniem')} ·{' '}
                            {new Date(s.submittedAt).toLocaleDateString(en ? 'en-GB' : 'nl-NL')}
                          </span>
                          {s.source === 'cloud' && (
                            <span className="text-emerald-700">
                              {en ? 'Verified Cloud' : 'Geverifieerd Cloud'}
                            </span>
                          )}
                        </footer>
                      </blockquote>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
