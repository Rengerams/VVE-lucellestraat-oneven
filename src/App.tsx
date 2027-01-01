import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Check, Copy, Download, ExternalLink, Link2, MessageSquareQuote, Search, Shield, Upload, X } from 'lucide-react';
import { useFirebaseAuth } from './contexts/FirebaseContext';
import { CinematicOverlay } from './components/CinematicOverlay';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameHud } from './components/GameHud';
import { LiveArenaHubModal, useLiveArenaSync } from './components/LiveArenaHubModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { VVE_ARCHIVE_TIMELINE } from './data/archiveStories';
import { DAMAGE_PHOTOS } from './data/damagePhotos';
import { assetUrl } from './utils/assetUrl';
import {
  INITIAL_CORRESPONDENCE_LOG,
  INITIAL_DOCUMENTS,
  INITIAL_QUORUM_CALC,
  ORIGINAL_NOTICE_FIELDS,
  TEXT_IMPROVEMENTS,
} from './data/dossierData';
import { gameAudio, MusicTrackId } from './game/audio';
import {
  clearSavedGame,
  computeAlvPerks,
  getCampaignProgress,
  loadSavedGame,
  type EndingId,
  type QualityMode,
  type RenderScale,
} from './game/campaign';
import type {
  BossResultPayload,
  CameraPreset,
  CompleteStuntPayload,
  GameActionQueue,
  GameHudSnapshot,
  GameMood,
  VirtualInputState,
} from './game/GameCanvas';
import { WORLD_ITEMS } from './game/gameData';

function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    const delays = [350, 900];
    let lastError: unknown;
    for (let attempt = 0; attempt <= delays.length; attempt += 1) {
      try {
        return await importer();
      } catch (err) {
        lastError = err;
        if (attempt < delays.length) {
          await new Promise((resolve) => window.setTimeout(resolve, delays[attempt]));
        }
      }
    }
    throw lastError;
  });
}

const GameCanvas = lazyWithRetry(() =>
  import('./game/GameCanvas').then((m) => ({ default: m.GameCanvas }))
);
const LucellestraatMap = lazyWithRetry(() =>
  import('./components/LucellestraatMap').then((m) => ({ default: m.LucellestraatMap }))
);
const AlvBossFight = lazyWithRetry(() =>
  import('./components/AlvBossFight').then((m) => ({ default: m.AlvBossFight }))
);
const BuurtStuntModal = lazyWithRetry(() =>
  import('./components/BuurtStuntModal').then((m) => ({ default: m.BuurtStuntModal }))
);
const DocumentsTracker = lazyWithRetry(() =>
  import('./components/DocumentsTracker').then((m) => ({ default: m.DocumentsTracker }))
);
const TimelineCalendar = lazyWithRetry(() =>
  import('./components/TimelineCalendar').then((m) => ({ default: m.TimelineCalendar }))
);
const QuorumCalculator = lazyWithRetry(() =>
  import('./components/QuorumCalculator').then((m) => ({ default: m.QuorumCalculator }))
);
const EpicIntro = lazyWithRetry(() =>
  import('./components/EpicIntro').then((m) => ({ default: m.EpicIntro }))
);
const ForensicAuditView = lazyWithRetry(() =>
  import('./components/ForensicAuditView').then((m) => ({ default: m.ForensicAuditView }))
);
const OwnerFeedbackSurvey = lazyWithRetry(() =>
  import('./components/OwnerFeedbackSurvey').then((m) => ({ default: m.OwnerFeedbackSurvey }))
);
const DossierGallery = lazyWithRetry(() =>
  import('./components/DossierGallery').then((m) => ({ default: m.DossierGallery }))
);
const JustenReentranceOverlay = lazyWithRetry(() =>
  import('./components/JustenReentranceOverlay').then((m) => ({ default: m.JustenReentranceOverlay }))
);
const MiniGamePickerModal = lazyWithRetry(() =>
  import('./components/MiniGamePickerModal').then((m) => ({ default: m.MiniGamePickerModal }))
);
const BuildingInteriorExplorer = lazyWithRetry(() =>
  import('./components/BuildingInteriorExplorer').then((m) => ({
    default: m.BuildingInteriorExplorer,
  }))
);
const NpcAiDialog = lazyWithRetry(() =>
  import('./components/NpcAiDialog').then((m) => ({
    default: m.NpcAiDialog,
  }))
);
const SecurityAuditModal = lazyWithRetry(() =>
  import('./components/SecurityAuditModal').then((m) => ({
    default: m.SecurityAuditModal,
  }))
);
import {
  ALL_INTERIOR_CLUE_IDS,
  type BuildingEntranceId,
} from './game/buildingInteriors';
import {
  CorrespondenceLogEntry,
  NoticeFields,
  QuorumCalculation,
  RequestedDocument,
  ViewTab,
} from './types/dossier';

const STORAGE_KEY = 'vve-dossier-lucellestraat-23-1-v1';
const MODE_PREF_KEY = 'vve-preferred-mode-v1';
const DOSSIER_LANG_KEY = 'vve-dossier-lang-v2';

interface PersistedState {
  fields: NoticeFields;
  appliedFixIds: string[];
  documents: RequestedDocument[];
  logs: CorrespondenceLogEntry[];
  quorumCalc: QuorumCalculation;
}

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        fields: { ...ORIGINAL_NOTICE_FIELDS, ...(parsed.fields || {}) },
        appliedFixIds: Array.isArray(parsed.appliedFixIds)
          ? parsed.appliedFixIds
          : TEXT_IMPROVEMENTS.map((t) => t.id),
        documents: Array.isArray(parsed.documents) ? parsed.documents : INITIAL_DOCUMENTS,
        logs: Array.isArray(parsed.logs) ? parsed.logs : INITIAL_CORRESPONDENCE_LOG,
        quorumCalc: { ...INITIAL_QUORUM_CALC, ...(parsed.quorumCalc || {}) },
      };
    }
  } catch {
    // Fallback
  }

  return {
    fields: ORIGINAL_NOTICE_FIELDS,
    appliedFixIds: TEXT_IMPROVEMENTS.map((t) => t.id),
    documents: INITIAL_DOCUMENTS,
    logs: INITIAL_CORRESPONDENCE_LOG,
    quorumCalc: INITIAL_QUORUM_CALC,
  };
}

const ATTACHED_PDFS = [
  {
    title: 'Agenda Tweede ALV / Schriftelijke stemming (11 jan 2027)',
    docNr: 'Digitaal via Twinq · 15:00 uur · Voorzitter G. Bolsenbroek',
    path: assetUrl('/assets/aistudio/Agenda_Schriftelijke_vergadering___stemming_11-01-2027_fad078c6.pdf'),
    summary:
      'Tweede verplichte ALV zonder video-ondersteuning ("er wordt niets inhoudelijk meer besproken"). Ingekomen stukken 3H/23-1/13-1, herhalingsbesluiten, € 75.000 dakmandaat en begroting 2026–2027 m.i.v. 1 jan 2027.',
  },
  {
    title: 'Stemoverzicht Twinq Tweede ALV (24 dec 2026)',
    docNr: '2 blz. · Voorstelteksten voor stemming 11 jan 2027 · Contactpersoon blanco',
    path: assetUrl('/assets/aistudio/354_4b02c03e.pdf'),
    summary:
      'Stemsamenvatting voor de schriftelijke Tweede ALV van 11-01-2027 (nr. 23-1). Opvallend: de voorstelteksten staan alvast in de verleden tijd met "unaniem akkoord" / "verworpen", letterlijk overgenomen uit de ongeldig verklaarde notulen van 9 dec 2026. Stemmen: 3.1/3.3/7.d.1 Voor, 5.1 Blanco, 3.2/4.1/6.1/7.b.1/7.c.1 Tegen.',
  },
  {
    title: 'Uitnodiging schriftelijke Tweede ALV (22 dec 2026)',
    docNr: 'Brief 7020 · Ondertekend door Justen van Leeuwen',
    path: assetUrl('/assets/aistudio/Brief_7020_20261222_61617113_cdadc82d.pdf'),
    summary:
      'Formele oproep voor de tweede ALV op 11 jan 2027 wegens onvoldoende quorum op 9 dec. Opvallend: ondertekend door Justen van Leeuwen ("VvE Manager"), terwijl de notulen van 9 dec stelden dat hij niet meer bij JVB werkt.',
  },
  {
    title: 'E-mail uitnodiging schriftelijke vergadering (22 dec 2026)',
    docNr: 'Gmail · info@jansenvvebeheer.nl (11:33 uur)',
    path: assetUrl('/assets/aistudio/Gmail_-_Uitnodiging_voor_schriftelijke_vergadering_b38ff6a6.pdf'),
    summary:
      'Companion-mail met de oproep tot inloggen op vergaderen.twinq.nl (contactpersoon G. Bolsenbroek, ondertekening Justen van Leeuwen) met bijlagen Agenda 11-01-2027 en Brief 7020.',
  },
  {
    title: 'E-mailreeks quorum & ongeldige ALV 9 dec (19–22 dec 2026)',
    docNr: 'Gmail · 5 berichten (10 blz.) · R. Vegting ↔ JVB',
    path: assetUrl('/assets/aistudio/Gmail_-_ALV_9_december_2026__verzoek_om_presentielijst__volmachten_en_onderbouwing_quorum_eebbe736.pdf'),
    summary:
      'Formeel verzoek om presentielijst, volmachten en legitimatieketen (termijn 24 dec). Op 21 dec erkent G. Bolsenbroek schriftelijk dat de volmacht van de grooteigenaar een dag te laat was → ALV 9 dec ongeldig. Op 22 dec breidt Vegting het inzageverzoek historisch uit.',
  },
  {
    title: 'Aanmaning € 392,48 & specificatie dubbele uitbetaling (21 dec 2026)',
    docNr: 'Brief 7020 · Jansen VvE Beheer · Dreiging incasso € 463,71',
    path: assetUrl('/assets/aistudio/Brief_7020_20261221_61607380_fcb2162f.pdf'),
    summary:
      'Aanmaning wegens openstaand saldo € 392,48 (dreiging incasso € 463,71 excl. rente binnen 15 dagen). Pagina 2 toont dat alle reguliere bijdragen jul–dec 2026 zijn betaald en dat JVB op 24-09-2026 zelf tweemaal € 392,48 uitbetaalde.',
  },
  {
    title: 'Ingekomen Agenderingsverzoek 23-1 (16 nov 2026)',
    docNr: 'R.A. Vegting · € 4.906,36, bouwkundig onderzoek & standleidingen',
    path: assetUrl('/assets/aistudio/Ingekomen_lucellestraat_23-1_d488a9a3.pdf'),
    summary:
      'Formeel verzoek tot drie afzonderlijke besluitpunten (in de mail alle drie genummerd "1."): Lengkeek-uitkering € 4.906,36, onafhankelijk onderzoek gebreken/vocht en onafhankelijke toetsing standleidingen-offerte vs. uitvoering.',
  },
  {
    title: 'Ingekomen Stuk 3H — Verduurzaming op eigen kosten (16 nov 2026)',
    docNr: 'Luke Schut & Hidde Uittenbosch · Vloerisolatie & HR++ glas',
    path: assetUrl('/assets/aistudio/Ingekomen_stuk_Lucellestraat_3H_f7510f1a.pdf'),
    summary:
      'Verzoek tot toestemming voor vloerisolatie boven de onverwarmde bergingen (cellulose/glaswol) en HR++-beglazing met behoud van kunststof kozijnen (verwijzend naar nr. 33HS in 2024).',
  },
  {
    title: 'Ingekomen Stuk 13-1 — Ventilatie badkamer & toilet (27 nov 2026)',
    docNr: 'Niko Kettunen & Vilma Heimonen · De Goede Bouw (incl. tekening)',
    path: assetUrl('/assets/aistudio/Ingekomen_stuk_13-1_bd91cc4b.pdf'),
    summary:
      'Verzoek om toestemming in één keer voor beide opties: (1) aansluiten op bestaand ventilatiekanaal (evt. dakuitmonding openen), of (2) eigen kanaal Ø 150 mm via slaapkamer & CV naar het balkon met RVS gevelkap.',
  },
  {
    title: 'Notulen & Besluitenlijst ALV (9 dec 2026)',
    docNr: 'VvE Lucellestraat 1 t/m 35 · Jansen VvE Beheer',
    path: assetUrl('/assets/aistudio/Notulen_Algemene_ledenvergadering_09-12-2026_aeea9b5d.pdf'),
    summary:
      '391 van 721 stemmen (54,23%). Voorzitter G. Bolsenbroek, notulist T. Soomers. € 75.000 dakmandaat en schoorsteenonderhoud aangenomen; 23-1 verzoeken verworpen.',
  },
  {
    title: 'Notulen ALV 9 dec 2026 — extra kopie (notulen2026)',
    docNr: '6 blz. · incl. blanco blz. 4, Besluitenlijst & Actiepuntenlijst',
    path: assetUrl('/assets/aistudio/notulen2026_41ee20c7.pdf'),
    summary:
      'Tweede exemplaar van de notulen, besluitenlijst en actiepuntenlijst (deurdranger hek en rondschrijven spullen bergingsgang) van de later ongeldig verklaarde ALV van 9 december 2026.',
  },
  {
    title: 'Agenda ALV (9 dec 2026)',
    docNr: 'Clubhuis Blauw Wit · 19:30 uur',
    path: assetUrl('/assets/aistudio/Agenda_09_12_2026_d4e0951a.pdf'),
    summary:
      'Oorspronkelijke agenda met ingekomen stukken 3H, 23-1, 13-1 en voorstel € 75.000 dakafwerking.',
  },
  {
    title: 'Dakinspectie VvE Lucellestraat (25 nov 2026)',
    docNr: 'TTC 20000132 · R. Lucas',
    path: assetUrl('/assets/aistudio/Dak_Inspectie_VvE_Lucellestraat_8de1c1a9.pdf'),
    summary:
      'Doorgeschroefd kaal bitumen en schoorstenen "Verouderd / plooivorming / Niet Oke". Advies: dakbedekking, isolatie en daktrim binnen 1 jaar vervangen.',
  },
  {
    title: 'Dakinspectie Total Top Care (19 dec 2022)',
    docNr: 'TTC 20000038 · Krzysztof Tomkowski',
    path: assetUrl('/assets/aistudio/Dakinspectie__2__ee66f922.pdf'),
    summary:
      'Lucellestraat 1–35, niet gemineraliseerd bitumen zonder grind. Alle onderdelen in 2022 beoordeeld als "Oke".',
  },
  {
    title: 'Notulen & Agenda ALV 2025 (26 nov 2025)',
    docNr: '381 / 721 stemmen (52,84%) · 125 gestolen VanMoofs',
    path: assetUrl('/assets/aistudio/Notulen_26_11_2025_09afc9c9.pdf'),
    summary:
      'Politie voert tweemaal gestolen VanMoof-fietsen uit souterrain af (85 + 40); unaniem besluit voor deurdranger hek nr. 1.',
  },
  {
    title: 'Notulen & Agenda ALV 2024 (3 dec 2024)',
    docNr: '472 / 721 stemmen (65,46%) · Dak "in goede staat"',
    path: assetUrl('/assets/aistudio/Notulen_03_12_2024_86772e08.pdf'),
    summary:
      'Justen van Leeuwen verklaart het dak nog in goede staat en schuift dakonderhoud door; mandaat standleidingen 29/31 en 33/35.',
  },
  {
    title: 'Notulen & Agenda ALV 2023 (29 nov 2023)',
    docNr: '402 / 721 stemmen (55,76%) · Intercom & LED',
    path: assetUrl('/assets/aistudio/Notulen_29_11_2023_129ea8d6.pdf'),
    summary:
      'Aftreden dhr. Vegting uit Technische Commissie; € 50.000 nieuw intercomsysteem en € 12.000 LED-verlichting.',
  },
  {
    title: 'Notulen & Agenda ALV 2022 (23 nov 2022)',
    docNr: '450 / 721 stemmen (62,41%) · Meeuwen, schotels & glasvezel',
    path: assetUrl('/assets/aistudio/notulen_23_11_2022_5c1cea2a.pdf'),
    summary:
      'Verbod op meeuwen voeren met slachtafval en tv-schotels aan de voorgevel; goedkeuring glasvezel dhr. Vegting; € 67.056 schilderwerk.',
  },
  {
    title: 'E-mailreeks verzoek tot evaluatie JVB (17–21 sep 2022)',
    docNr: 'Gmail · 6 berichten · TC, kascommissie & JVB',
    path: assetUrl('/assets/aistudio/Gmail_-_verzoek_tot_evaluatie_JVB_3c2554b6.pdf'),
    summary:
      'R. Vegting vraagt om evaluatie van JVB (> € 10.000/jr, gemiste extra ALV, balkoncoating/betonrot). JVB noemt de mail "stemmingmakend", spelt "Vechting" en weigert overleg zonder schriftelijk excuus.',
  },
  {
    title: 'E-mailreeks Agendapunten ALV — TC & JVB (4 jul – 18 sep 2022)',
    docNr: 'Gmail · 7 blz. · R. Vegting, C. Borren & JVB',
    path: assetUrl('/assets/aistudio/Gmail_-_Agendapunten_ALV_-_Lucellestraat_VVE_6191223f.pdf'),
    summary:
      'Glasvezel, zonnepanelencommissie, planning standleidingen (2 portieken in 2020, 1 in 2021, 1 gepland in 2022), duurzaamheids-MJOP (F→A) en uitblijvende extra maart-ALV met spaarscenario’s.',
  },
  {
    title: 'Notulen & Agenda ALV 2021 (2 nov 2021)',
    docNr: '450 / 721 stemmen (62,41%) · Portiek 5/7 & dakterras',
    path: assetUrl('/assets/aistudio/notulen_02_11_2021_60cf9f96.pdf'),
    summary:
      'Aanstelling G. Bolsenbroek als accountmanager; "vuil-water-gevecht" portiek 5/7; afwijzing dakterras LU 35-3 i.v.m. zonnepanelen.',
  },
  {
    title: 'Notulen & Agenda Corona-ALV (21 mei 2021)',
    docNr: '461 / 721 stemmen (63,94%) · Benoeming Vegting in TC',
    path: assetUrl('/assets/aistudio/Notulen_21_05_2021_d922fc8d.pdf'),
    summary:
      'Schriftelijke digitale ALV via Twinq; benoeming R.A. Vegting als technisch commissielid.',
  },
  {
    title: 'Offerte E&E Leidingrenovatie EE2020004 (7 mei 2020)',
    docNr: '5 blz. · € 15.500 excl. btw/portiek · 36 standleidingen',
    path: assetUrl('/assets/aistudio/7020_-_Offerte_E_E_EE2020004_-_VvE_Lucellestraat_1-35_te_Amsterdam_-_Th_Jansen_Beheer_BV_07052020__2__679ccb05.pdf'),
    summary:
      'Renovatie 36 gietijzeren standleidingen (9 portieken, ca. 12 m) met BRAWO-liner® kousmethode en PVC-liggende leidingen in bergingen. Meerwerk € 100/inlaat, € 395/reparatie; indexering 3%/jr na 01-01-2022.',
  },
  {
    title: 'Notulen Tweede ALV (25 nov 2019)',
    docNr: '391 / 721 stemmen (54,23%) · Portiek 13/15 om 11:00 uur',
    path: assetUrl('/assets/aistudio/Notulen_25_11_2019_b03550dc.pdf'),
    summary:
      'Statutair precedent: Tweede ALV na onvoldoende quorum op 14 okt 2019 ter bekrachtiging van jaarrekening, MJOP en standleidingen.',
  },
  {
    title: 'Notulen Eerste ALV (14 okt 2019)',
    docNr: '171 / 721 stemmen (23,72%) · Géén quorum',
    path: assetUrl('/assets/aistudio/Notulen_14_10_2019_3b5ee5bf.pdf'),
    summary:
      'Ongeldig quorum (23,72%); Hageman-rapport binnenmuurtjes; standleidingen "grijs gebied".',
  },
  {
    title: 'Hageman-rapport Scheurvorming (25 jan 2019)',
    docNr: 'Dossier 10079 · Adviesbureau ir. J.G. Hageman B.V. (13 blz.)',
    path: assetUrl('/assets/aistudio/7020_-_Rapport_bevindingen_en_advies_Hageman_10079_25-01-2019_822bac50.pdf'),
    summary:
      'Inspectie 3-II, 7-III, 23-I en 31-hs (okt 2018). Constatering corrosie stalen liggers in gevels/balkons (o.a. foto 8 bij 23-I en foto 10 lasreparatie) en advies tot hydrofoberen of passieve kathodische bescherming (zinkblokjes).',
  },
  {
    title: 'Notulen ALV 2018 (17 okt 2018)',
    docNr: '481 / 721 stemmen (66,71%) · Woonfonds-volmacht & wespennest',
    path: assetUrl('/assets/aistudio/Notulen_17_10_2018_cbbd1ed2.pdf'),
    summary:
      'Klein Tuente noteert dat Woonfonds-volmacht bij vergadering ontbrak; wespennest tussen 15 en 17; scheurenonderzoek.',
  },
  {
    title: 'Notulen ALV 2017 (9 okt 2017)',
    docNr: '471 / 721 stemmen (65,33%) · Ceder, Piggelmee & Liander',
    path: assetUrl('/assets/aistudio/Notulen_09_10_2017_7740cc1c.pdf'),
    summary:
      'Ceder Granidastraat € 1.288,65 gedeeld; recht van overpad Piggelmee; Liander-claim struiken afgewezen.',
  },
  {
    title: 'Notulen Tweede ALV 2016 (14 nov 2016)',
    docNr: '411 / 721 stemmen (57%) · 6 blz. incl. Besluiten- & Actiepuntenlijst',
    path: assetUrl('/assets/aistudio/notulen2016-2_a8f8c19b.pdf'),
    summary:
      'Tweede ALV na onvoldoende 2/3-quorum op 10 okt 2016; bekrachtiging Jaarplan 2017. Actielijst vermeldt afwijzing garantie balkoncoating door Almex (24-09-2018), rookgasafvoeren Ø 50 mm en eerste standleidingsegment portiek 33/35.',
  },
  {
    title: 'Notulen Eerste ALV 2016 (10 okt 2016)',
    docNr: '441 / 721 stemmen (61,17%) · 6 blz. incl. Besluiten- & Actiepuntenlijst',
    path: assetUrl('/assets/aistudio/notulen2016_e8fcc1e4.pdf'),
    summary:
      'Te weinig stemmen voor 2/3-quorum → Tweede ALV op 14 nov 2016. Illegale stroomaftap in bergingen, ratten/Rentokil, tuinhekslot, € 710 camera-onderzoek rookgasafvoeren (te klein bevonden) en boekjaar ongewijzigd (art. 45.3 AvS).',
  },
  {
    title: 'Agenda ALV 2016 (10 okt 2016)',
    docNr: 'Oudste stuk in dossier · Waternet & boekjaar',
    path: assetUrl('/assets/aistudio/Agenda_10_10_2016_6e763fa2.pdf'),
    summary:
      'Overstap naar rechtstreekse Waternet-incasso en toetsing boekjaar vs. art. 45.3 Akte van Splitsing.',
  },
];

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  // 3D Game State
  const [phase, setPhase] = useState<'intro' | 'playing' | 'victory' | 'defeat'>('intro');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('chase');
  const [mood, setMood] = useState<GameMood>('zon');
  const [resetToken, setResetToken] = useState(0);
  const [summonNpcToken, setSummonNpcToken] = useState(0);
  const [muted, setMuted] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [musicTrack, setMusicTrack] = useState<MusicTrackId>('bossa');
  const [dossierOpen, setDossierOpen] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('mode') === 'dossier';
    } catch {
      return false;
    }
  });
  const [gameActivated, setGameActivated] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('mode') !== 'dossier';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    if (!dossierOpen) {
      setGameActivated(true);
    }
  }, [dossierOpen]);
  const [showEpicIntro, setShowEpicIntro] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('mode') !== 'dossier';
    } catch {
      return true;
    }
  });
  const [formalLinkCopied, setFormalLinkCopied] = useState(false);
  const [cinematicMode, setCinematicMode] = useState(() => {
    try {
      return window.localStorage.getItem('vve-cinematic-mode') !== 'off';
    } catch {
      return true;
    }
  });
  const [qualityMode, setQualityMode] = useState<QualityMode>(() => {
    try {
      const saved = window.localStorage.getItem('vve-quality-mode');
      return saved === 'hoog' || saved === 'bespaar' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [renderScale, setRenderScale] = useState<RenderScale>(() => {
    try {
      const saved = Number(window.localStorage.getItem('vve-render-scale'));
      if (saved === 0.5 || saved === 0.75 || saved === 1 || saved === 1.25) return saved;
      return 1;
    } catch {
      return 1;
    }
  });
  const [savedGame, setSavedGame] = useState(() => loadSavedGame());
  const [miniGamePickerOpen, setMiniGamePickerOpen] = useState(false);
  const [activeEntranceId, setActiveEntranceId] = useState<BuildingEntranceId | null>(null);
  const [npcDialogContext, setNpcDialogContext] = useState<{
    npcId?: string;
    portiekLabel?: string;
  } | null>(null);
  const [capturedHouse231Photos, setCapturedHouse231Photos] = useState<number[]>([]);
  const [inspectedClueIds, setInspectedClueIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('vve-building-clues-v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 60)
        : [];
    } catch {
      return [];
    }
  });
  const [bonusScorePulse, setBonusScorePulse] = useState<{
    points: number;
    label: string;
    token: number;
  } | null>(null);
  const house231Open = activeEntranceId !== null;
  const setHouse231Open = (open: boolean) => setActiveEntranceId(open ? 'house-23-1' : null);
  const pickerLaunchTimerRef = useRef<number | null>(null);
  const [justenReentranceOpen, setJustenReentranceOpen] = useState(false);
  const justenAutoShownRef = useRef(false);
  const [confirmRestartMode, setConfirmRestartMode] = useState<'game' | 'intro-new' | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [bingoOpen, setBingoOpen] = useState(false);
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [arenaModalTab, setArenaModalTab] = useState<'scores' | 'shouts' | null>(null);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [hudPhotoOpen, setHudPhotoOpen] = useState(false);
  const [hudFindingCardOpen, setHudFindingCardOpen] = useState(false);
  const [activeStuntId, setActiveStuntId] = useState<string | null>(null);
  const [completeStuntItem, setCompleteStuntItem] = useState<CompleteStuntPayload | null>(null);
  const [bossState, setBossState] = useState<{ open: boolean; practice: boolean }>({
    open: false,
    practice: false,
  });
  const [bossResult, setBossResult] = useState<BossResultPayload | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    src: string;
    title: string;
    caption?: string;
  } | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const prevTrackBeforeBossRef = useRef<MusicTrackId>('bossa');

  useEffect(() => {
    if (!pollModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setPollModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pollModalOpen]);

  useEffect(() => {
    if (!arenaModalTab) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setArenaModalTab(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [arenaModalTab]);

  useEffect(() => {
    if (!lightboxPhoto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setLightboxPhoto(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxPhoto]);

  const [snapshot, setSnapshot] = useState<GameHudSnapshot>({
    health: 100,
    score: 0,
    collectedIds: [],
    nearbyItem: null,
    latestCollected: null,
    nearAlvPodium: false,
    nextGoalLabel: 'Dakinspectie starten',
    nextGoalDist: 0,
    lastEvent: 'Inspecteer het dak van Lucellestraat 1–35.',
    phase: 'intro',
    elapsedSeconds: 0,
    contextLost: false,
    combo: 0,
    comboRatio: 0,
    maxCombo: 0,
    dashReady: true,
    dashCooldownRatio: 1,
    bestScore: 0,
    bestTimeSeconds: null,
    isNewRecord: false,
    nearCar: null,
    drivingCar: null,
    carMission: null,
    carMissionWon: false,
    endingId: null,
  });

  const virtualInputRef = useRef<VirtualInputState>({ moveX: 0, moveY: 0, sprint: false });
  const actionQueueRef = useRef<GameActionQueue>({
    jump: false,
    interact: false,
    dashOrHorn: false,
    startCarMission: false,
  });

  const handleCycleMood = useCallback(() => {
    setMood((prev) => (prev === 'zon' ? 'schemer' : prev === 'schemer' ? 'regen' : 'zon'));
  }, []);

  const handleCycleQuality = useCallback(() => {
    setQualityMode((prev) => (prev === 'auto' ? 'hoog' : prev === 'hoog' ? 'bespaar' : 'auto'));
  }, []);

  const handleSnapshot = useCallback((next: GameHudSnapshot) => {
    setSnapshot(next);
    if (next.phase === 'victory' || next.phase === 'defeat') {
      setPhase(next.phase);
      setSavedGame(null);
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('vve-cinematic-mode', cinematicMode ? 'on' : 'off');
    } catch {
      // Storage can be unavailable in private browsing; the in-memory toggle still works.
    }
  }, [cinematicMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem('vve-quality-mode', qualityMode);
    } catch {
      // Ignore storage restrictions
    }
  }, [qualityMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem('vve-render-scale', String(renderScale));
    } catch {
      // Ignore storage restrictions
    }
  }, [renderScale]);

  useEffect(() => {
    return () => {
      if (pickerLaunchTimerRef.current !== null) {
        window.clearTimeout(pickerLaunchTimerRef.current);
      }
      gameAudio.stopMusic();
    };
  }, []);

  // Dramatic one-time re-entrance of Justen van Leeuwen ~2.6s after entering play (only when idle)
  useEffect(() => {
    if (
      justenAutoShownRef.current ||
      phase !== 'playing' ||
      showEpicIntro ||
      dossierOpen ||
      !!activeStuntId ||
      bossState.open ||
      miniGamePickerOpen ||
      house231Open ||
      !!npcDialogContext ||
      bingoOpen ||
      pollModalOpen ||
      !!arenaModalTab ||
      hudPhotoOpen ||
      !!lightboxPhoto
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      justenAutoShownRef.current = true;
      setJustenReentranceOpen(true);
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [
    activeStuntId,
    arenaModalTab,
    bingoOpen,
    bossState.open,
    dossierOpen,
    house231Open,
    npcDialogContext,
    hudPhotoOpen,
    lightboxPhoto,
    miniGamePickerOpen,
    phase,
    pollModalOpen,
    showEpicIntro,
  ]);

  const handleStartGame = () => {
    if (musicOn && !muted) {
      gameAudio.startTrack(musicTrack);
    }
    setPhase('playing');
  };

  const hasSavedProgress = useCallback(() => {
    const persisted = savedGame ?? loadSavedGame();
    return (
      !!(persisted && (persisted.collectedIds.length > 0 || persisted.score > 0)) ||
      snapshot.collectedIds.length > 0 ||
      snapshot.score > 0
    );
  }, [savedGame, snapshot.collectedIds.length, snapshot.score]);

  const executeRestart = useCallback(
    (fromIntro: boolean) => {
      clearSavedGame();
      if (musicOn && !muted) {
        gameAudio.startTrack(musicTrack);
      }
      setActiveStuntId(null);
      setBossState({ open: false, practice: false });
      setSavedGame(null);
      setCapturedHouse231Photos([]);
      setHouse231Open(false);
      setResetToken((t) => t + 1);
      setPhase('playing');
      setConfirmRestartMode(null);
      if (fromIntro) {
        gameAudio.playFanfare();
        setShowEpicIntro(false);
      }
    },
    [musicOn, musicTrack, muted]
  );

  useEffect(() => {
    if (!confirmRestartMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmRestartMode(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmRestartMode]);

  const handleRestart = () => {
    if (hasSavedProgress()) {
      setConfirmRestartMode('game');
      return;
    }
    executeRestart(false);
  };

  const handleStartNew = () => {
    if (hasSavedProgress()) {
      setConfirmRestartMode('intro-new');
      return;
    }
    executeRestart(true);
  };

  const handleToggleMute = () => {
    const next = !muted;
    gameAudio.muted = next;
    setMuted(next);
  };

  const handleToggleMusic = () => {
    const next = gameAudio.toggleMusic();
    setMusicOn(next);
    setMusicTrack(gameAudio.currentTrack);
  };

  const handleCycleTrack = () => {
    const next = gameAudio.cycleTrack();
    setMusicTrack(next);
    setMusicOn(true);
  };

  const handleTriggerStunt = useCallback((itemId: string) => {
    setActiveStuntId(itemId);
  }, []);

  const handleStuntComplete = useCallback((stuntId: string, bonusPoints: number) => {
    setActiveStuntId(null);
    setCompleteStuntItem((prev) => ({
      id: stuntId,
      bonusPoints,
      token: (prev?.token ?? 0) + 1,
    }));
  }, []);

  const handleTriggerBoss = useCallback(
    (practice: boolean) => {
      prevTrackBeforeBossRef.current = gameAudio.currentTrack;
      if (musicOn && !muted) {
        gameAudio.startTrack('sloopjazz');
        setMusicTrack('sloopjazz');
      }
      setBossState({ open: true, practice });
    },
    [musicOn, muted]
  );

  const restoreTrackAfterBoss = useCallback(() => {
    if (musicOn && !muted) {
      gameAudio.startTrack(prevTrackBeforeBossRef.current);
      setMusicTrack(prevTrackBeforeBossRef.current);
    }
  }, [musicOn, muted]);

  const handleBossVictory = useCallback(
    (bonusPoints: number, endingId: EndingId) => {
      const practice = bossState.practice;
      setBossState({ open: false, practice: false });
      restoreTrackAfterBoss();
      setBossResult((prev) => ({
        outcome: 'victory',
        bonusPoints,
        practice,
        endingId,
        token: (prev?.token ?? 0) + 1,
      }));
    },
    [bossState.practice, restoreTrackAfterBoss]
  );

  const handleBossDefeat = useCallback(() => {
    const practice = bossState.practice;
    setBossState({ open: false, practice: false });
    restoreTrackAfterBoss();
    setBossResult((prev) => ({
      outcome: 'defeat',
      bonusPoints: 0,
      practice,
      endingId: 'slecht',
      token: (prev?.token ?? 0) + 1,
    }));
  }, [bossState.practice, restoreTrackAfterBoss]);

  // Streamlined Legal Dossier State (4 concise overview tabs; supports ?tab= deep links)
  type DossierTabId = 'kroniek' | 'stukken' | 'ubo' | 'bronnen';
  const [activeTab, setActiveTab] = useState<DossierTabId>(() => {
    try {
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab === 'kroniek' || tab === 'stukken' || tab === 'ubo' || tab === 'bronnen') {
        return tab;
      }
      if (tab === 'termijnen' || tab === 'quorum') return 'stukken';
      if (tab === 'kaart') return 'bronnen';
      if (new URLSearchParams(window.location.search).get('mode') === 'dossier') {
        return 'ubo';
      }
      return 'kroniek';
    } catch {
      return 'kroniek';
    }
  });
  const { user: authUser } = useFirebaseAuth();
  const isSecurityAdmin =
    Boolean(authUser?.emailVerified) &&
    authUser?.email?.toLowerCase() === 'renger.vegting@gmail.com';
  const [securityLogOpen, setSecurityLogOpen] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [gtaLocked, setGtaLocked] = useState(false);
  const [dossierLang, setDossierLang] = useState<'en' | 'nl'>(() => {
    try {
      return window.localStorage.getItem(DOSSIER_LANG_KEY) === 'en' ? 'en' : 'nl';
    } catch {
      return 'nl';
    }
  });
  const en = dossierLang === 'en';
  const liveArena = useLiveArenaSync(!dossierOpen, dossierLang);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTickerIdx((i) => i + 1);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const activeTickerShout = useMemo(() => {
    if (liveArena.shouts.length > 0) {
      const s = liveArena.shouts[tickerIdx % liveArena.shouts.length];
      return { callsign: s.callsign, message: s.message, isLive: true };
    }
    const fallbacks = [
      {
        callsign: 'Dak 1–35',
        message: '2024: “in goede staat” · 2026: € 75.000 factuur — Klik om je spandoek op te hangen!',
      },
      {
        callsign: 'Art. 5:126 BW',
        message: 'Waar zijn de presentielijst, volmachten & stemtelling? Hang jouw live kreet op!',
      },
      {
        callsign: 'Renger 26/26',
        message: 'Log in met Google & zet jouw score in de live Hall of Fame!',
      },
    ];
    const item = fallbacks[tickerIdx % fallbacks.length];
    return { ...item, isLive: false };
  }, [liveArena.shouts, tickerIdx]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DOSSIER_LANG_KEY, dossierLang);
    } catch {
      // Ignore storage restrictions
    }
  }, [dossierLang]);

  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);
  const [fields, setFields] = useState<NoticeFields>(initial.fields);
  const [appliedFixIds, setAppliedFixIds] = useState<string[]>(initial.appliedFixIds);
  const [documents, setDocuments] = useState<RequestedDocument[]>(initial.documents);
  const [logs, setLogs] = useState<CorrespondenceLogEntry[]>(initial.logs);
  const [quorumCalc, setQuorumCalc] = useState<QuorumCalculation>(initial.quorumCalc);
  const [headerCopied, setHeaderCopied] = useState(false);
  const [storyFilter, setStoryFilter] = useState<'alle' | 'gevonden' | 'open'>('alle');
  const [storyQuery, setStoryQuery] = useState('');
  const [pdfCategory, setPdfCategory] = useState<'alle' | 'notulen' | 'inspectie' | 'correspondentie' | 'ingekomen'>('alle');
  const [pdfQuery, setPdfQuery] = useState('');

  const handleSetPreferredMode = useCallback((mode: 'dossier' | 'game') => {
    try {
      window.localStorage.setItem(MODE_PREF_KEY, mode);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const handleExportBackup = useCallback(() => {
    const payload: PersistedState = {
      fields,
      appliedFixIds,
      documents,
      logs,
      quorumCalc,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vve-dossier-23-1-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice(en ? 'Backup downloaded as JSON.' : 'Back-up gedownload als JSON.');
    window.setTimeout(() => setBackupNotice(null), 3000);
  }, [fields, appliedFixIds, documents, logs, quorumCalc, en]);

  const handleImportBackup = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setBackupNotice(en ? 'Backup file is too large (max 1 MB).' : 'Back-upbestand is te groot (max 1 MB).');
      window.setTimeout(() => setBackupNotice(null), 3500);
      return;
    }
    const stripUnsafeKeys = <T extends Record<string, unknown>>(obj: T, allowedKeys: string[]): Partial<T> => {
      const out: Partial<T> = {};
      for (const key of allowedKeys) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
          (out as Record<string, unknown>)[key] = obj[key];
        }
      }
      return out;
    };
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          setBackupNotice(en ? 'Invalid backup file.' : 'Ongeldig back-upbestand.');
          window.setTimeout(() => setBackupNotice(null), 3500);
          return;
        }
        const data = parsed as Partial<PersistedState>;
        if (!Array.isArray(data.documents)) {
          setBackupNotice(en ? 'Invalid backup file.' : 'Ongeldig back-upbestand.');
          window.setTimeout(() => setBackupNotice(null), 3500);
          return;
        }
        if (data.fields && typeof data.fields === 'object' && !Array.isArray(data.fields)) {
          const safeFields = stripUnsafeKeys(
            data.fields as unknown as Record<string, unknown>,
            Object.keys(ORIGINAL_NOTICE_FIELDS)
          );
          setFields({ ...ORIGINAL_NOTICE_FIELDS, ...safeFields });
        }
        if (Array.isArray(data.appliedFixIds)) {
          setAppliedFixIds(
            data.appliedFixIds.filter((id): id is string => typeof id === 'string').slice(0, 50)
          );
        }
        const safeDocs = data.documents
          .slice(0, 50)
          .filter(
            (d): d is RequestedDocument =>
              Boolean(d) && typeof d === 'object' && !Array.isArray(d) && typeof d.id === 'string'
          );
        setDocuments(safeDocs);
        if (Array.isArray(data.logs)) {
          const safeLogs = data.logs
            .slice(0, 200)
            .filter(
              (l): l is CorrespondenceLogEntry =>
                Boolean(l) && typeof l === 'object' && !Array.isArray(l) && typeof l.id === 'string'
            );
          setLogs(safeLogs);
        }
        if (data.quorumCalc && typeof data.quorumCalc === 'object' && !Array.isArray(data.quorumCalc)) {
          const safeQuorum = stripUnsafeKeys(
            data.quorumCalc as unknown as Record<string, unknown>,
            Object.keys(INITIAL_QUORUM_CALC)
          );
          setQuorumCalc({ ...INITIAL_QUORUM_CALC, ...safeQuorum });
        }
        setBackupNotice(
          en ? 'Dossier successfully restored from JSON.' : 'Dossier succesvol hersteld vanuit JSON.'
        );
      } catch {
        setBackupNotice(en ? 'Could not read JSON file.' : 'Kon JSON-bestand niet lezen.');
      }
      window.setTimeout(() => setBackupNotice(null), 3500);
    };
    reader.readAsText(file);
  }, [en]);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        fields,
        appliedFixIds,
        documents,
        logs,
        quorumCalc,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [fields, appliedFixIds, documents, logs, quorumCalc]);

  const effectiveFields = useMemo<NoticeFields>(() => {
    const next = { ...fields };
    for (const fix of TEXT_IMPROVEMENTS) {
      if (appliedFixIds.includes(fix.id)) {
        const currentVal = next[fix.field];
        if (typeof currentVal === 'string') {
          next[fix.field] = currentVal.replace(fix.originalSnippet, fix.improvedSnippet) as never;
        }
      }
    }
    return next;
  }, [fields, appliedFixIds]);

  const composedText = useMemo(() => {
    const f = effectiveFields;
    return [
      `Onderwerp: ${f.subject}`,
      '',
      f.salutation,
      '',
      f.introParagraph,
      '',
      f.legalBasisParagraph,
      '',
      'Formeel verzoek ex artikel 5:126 BW',
      'Op grond van artikel 5:126 BW (inzagerecht van appartementseigenaren in de boeken en bescheiden van de VvE) sommeer ik u beiden mij binnen 5 werkdagen na heden de volgende bescheiden digitaal per e-mail te verstrekken:',
      '',
      `1. ${f.item1Title}: ${f.item1Body}`,
      `2. ${f.item2Title}: ${f.item2Body}`,
      `3. ${f.item3Title}: ${f.item3Body}`,
      `4. ${f.item4Title}: ${f.item4Body}`,
      '',
      'Aanzegging en vervolgstappen',
      f.escalationPara1,
      '',
      f.escalationPara2,
      '',
      'Met vriendelijke groet,',
      f.senderName,
      f.senderUnit,
    ].join('\n');
  }, [effectiveFields]);

  const handleCopyFromHeader = async () => {
    try {
      await navigator.clipboard.writeText(composedText);
      setHeaderCopied(true);
      window.setTimeout(() => setHeaderCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleToggleFix = (fixId: string) => {
    setAppliedFixIds((prev) =>
      prev.includes(fixId) ? prev.filter((id) => id !== fixId) : [...prev, fixId]
    );
  };

  const handleApplyAllFixes = () => {
    setAppliedFixIds(TEXT_IMPROVEMENTS.map((t) => t.id));
  };

  const handleUpdateField = <K extends keyof NoticeFields>(key: K, value: NoticeFields[K]) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetDefaults = () => {
    setFields(ORIGINAL_NOTICE_FIELDS);
    setAppliedFixIds(TEXT_IMPROVEMENTS.map((t) => t.id));
  };

  const handleUpdateDocument = (id: string, patch: Partial<RequestedDocument>) => {
    setDocuments((prev) => prev.map((doc) => (doc.id === id ? { ...doc, ...patch } : doc)));
  };

  const handleAddLog = (entry: Omit<CorrespondenceLogEntry, 'id'>) => {
    const newItem: CorrespondenceLogEntry = {
      ...entry,
      id: `log-${Date.now()}`,
    };
    setLogs((prev) => [...prev, newItem].sort((a, b) => a.date.localeCompare(b.date)));
  };

  const handleDeleteLog = (id: string) => {
    setLogs((prev) => prev.filter((item) => item.id !== id));
  };

  const navItems: {
    id: DossierTabId;
    label: string;
  }[] = en
    ? [
        { id: 'kroniek', label: 'Overview (2016–2027)' },
        { id: 'stukken', label: 'Records & Quorum' },
        { id: 'ubo', label: 'UBO Audit' },
        { id: 'bronnen', label: 'Sources & Map' },
      ]
    : [
        { id: 'kroniek', label: 'Overzicht (2016–2027)' },
        { id: 'stukken', label: 'Stukken & quorum' },
        { id: 'ubo', label: 'UBO-onderzoek' },
        { id: 'bronnen', label: 'Bronnen & kaart' },
      ];

  const storyItems = useMemo(
    () => WORLD_ITEMS.filter((item) => item.category === 'verhaal'),
    []
  );

  const filteredStories = useMemo(() => {
    const q = storyQuery.trim().toLowerCase();
    return storyItems.filter((story) => {
      const found = snapshot.collectedIds.includes(story.id);
      if (storyFilter === 'gevonden' && !found) return false;
      if (storyFilter === 'open' && found) return false;
      if (!q) return true;
      return (
        story.title.toLowerCase().includes(q) ||
        story.subtitle.toLowerCase().includes(q) ||
        story.detail.toLowerCase().includes(q) ||
        story.code.toLowerCase().includes(q) ||
        (story.year ?? '').toLowerCase().includes(q)
      );
    });
  }, [storyItems, storyFilter, storyQuery, snapshot.collectedIds]);

  const filteredPdfs = useMemo(() => {
    const q = pdfQuery.trim().toLowerCase();
    return ATTACHED_PDFS.filter((pdf) => {
      const titleLower = pdf.title.toLowerCase();
      if (
        pdfCategory === 'notulen' &&
        !(
          !titleLower.includes('e-mailreeks') &&
          (titleLower.includes('notulen') ||
            titleLower.includes('agenda') ||
            titleLower.includes('uitnodiging') ||
            titleLower.includes('stemoverzicht'))
        )
      ) {
        return false;
      }
      if (
        pdfCategory === 'inspectie' &&
        !titleLower.includes('inspectie') &&
        !titleLower.includes('hageman') &&
        !titleLower.includes('offerte')
      ) {
        return false;
      }
      if (
        pdfCategory === 'correspondentie' &&
        !titleLower.includes('e-mail') &&
        !titleLower.includes('aanmaning') &&
        !titleLower.includes('uitnodiging') &&
        !titleLower.includes('stemoverzicht')
      ) {
        return false;
      }
      if (pdfCategory === 'ingekomen' && !titleLower.includes('ingekomen')) {
        return false;
      }
      if (!q) return true;
      return (
        titleLower.includes(q) ||
        pdf.docNr.toLowerCase().includes(q) ||
        pdf.summary.toLowerCase().includes(q)
      );
    });
  }, [pdfCategory, pdfQuery]);

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#7bb2e8]">
      {gmpQuotaExceeded && dossierOpen && activeTab === 'bronnen' && (
        <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
          <button
            type="button"
            onClick={() => setGmpQuotaExceeded(false)}
            aria-label="Sluit melding"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-amber-300 bg-white/70 text-amber-900 hover:bg-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
      {/* Isolated Full-Viewport 3D WebGL Canvas (only mounted once user enters 3D mode) */}
      {gameActivated && (
        <ErrorBoundary
          fullScreen
          title="3D-wereld kon niet worden geladen"
          description="WebGL is niet beschikbaar of liep vast. Je kunt het VvE-dossier direct blijven gebruiken."
          retryLabel="3D opnieuw laden"
          secondaryActionLabel="Open VvE Dossier"
          onSecondaryAction={() => {
            setShowEpicIntro(false);
            setDossierOpen(true);
          }}
        >
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-[#0a0f18]" />
            }
          >
            <GameCanvas
              phase={phase}
              cameraPreset={cameraPreset}
              mood={mood}
              qualityMode={qualityMode}
              renderScale={renderScale}
              cinematicMode={cinematicMode}
              resetToken={resetToken}
              summonNpcToken={summonNpcToken}
              paused={dossierOpen}
              overlayActive={
                !!activeStuntId ||
                bossState.open ||
                dossierOpen ||
                showEpicIntro ||
                miniGamePickerOpen ||
                house231Open ||
                !!npcDialogContext ||
                bingoOpen ||
                pollModalOpen ||
                !!arenaModalTab ||
                hudPhotoOpen ||
                justenReentranceOpen ||
                !!lightboxPhoto
              }
              completeStuntItem={completeStuntItem}
              bossResult={bossResult}
              bonusScorePulse={bonusScorePulse}
              onTriggerStunt={handleTriggerStunt}
              onTriggerBoss={handleTriggerBoss}
              onEnterHouse231={() => setActiveEntranceId('house-23-1')}
              onEnterBuilding={(id) => setActiveEntranceId(id)}
              onRestoreMood={setMood}
              virtualInputRef={virtualInputRef}
              actionQueueRef={actionQueueRef}
              onSnapshot={handleSnapshot}
              onGtaLockChange={setGtaLocked}
              onReady={() => setSceneReady(true)}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      <CinematicOverlay
        enabled={cinematicMode && !showEpicIntro && !dossierOpen}
        suppressed={hudFindingCardOpen}
        snapshot={snapshot}
      />

      {/* Redesigned Instant-Start Opening Screen over live 3D scene */}
      <AnimatePresence>
        {showEpicIntro && !dossierOpen && (
          <Suspense fallback={null}>
            <EpicIntro
              key="epic-intro"
              muted={muted}
              sceneReady={sceneReady}
              savedGame={savedGame}
              lang={dossierLang}
              onToggleLang={() => setDossierLang((prev) => (prev === 'en' ? 'nl' : 'en'))}
              onToggleMute={handleToggleMute}
              onStart={() => {
                gameAudio.muted = false;
                setMuted(false);
                setMusicOn(true);
                gameAudio.playFanfare();
                gameAudio.startTrack(musicTrack);
                setShowEpicIntro(false);
                setPhase('playing');
              }}
              onStartNew={handleStartNew}
              onOpenPoll={() => setPollModalOpen(true)}
              onOpenArena={() => setArenaModalTab('scores')}
              onOpenDossier={() => {
                gameAudio.stopMusic();
                setActiveTab('ubo');
                setShowEpicIntro(false);
                setDossierOpen(true);
              }}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* Non-occluding Game HUD */}
      <AnimatePresence>
        {!dossierOpen && !showEpicIntro && (
          <motion.div
            key="game-hud"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-0 z-10"
          >
        <GameHud
          snapshot={snapshot}
          cameraPreset={cameraPreset}
          mood={mood}
          qualityMode={qualityMode}
          renderScale={renderScale}
          savedGame={savedGame}
          muted={muted}
          musicOn={musicOn}
          musicTrack={musicTrack}
          cinematicMode={cinematicMode}
          lang={dossierLang}
          onToggleLang={() => setDossierLang((prev) => (prev === 'en' ? 'nl' : 'en'))}
          onToggleCinematic={() => setCinematicMode((value) => !value)}
          onStartGame={handleStartGame}
          onRestart={handleRestart}
          onChangeCamera={setCameraPreset}
          onCycleMood={handleCycleMood}
          onCycleQuality={handleCycleQuality}
          onChangeRenderScale={setRenderScale}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onCycleTrack={handleCycleTrack}
          onOpenDossier={() => setDossierOpen(true)}
          onOpenKroniek={() => {
            setActiveTab('kroniek');
            setDossierOpen(true);
          }}
          onOpenMap={() => {
            setActiveTab('bronnen');
            setDossierOpen(true);
          }}
          onOpenPoll={() => setPollModalOpen(true)}
          onOpenArena={(tab = 'scores') => setArenaModalTab(tab)}
          liveScoresCount={liveArena.scores.length}
          liveShoutsCount={liveArena.shouts.length}
          activeTickerShout={activeTickerShout}
          onOpenMiniGamePicker={() => setMiniGamePickerOpen(true)}
          onEnterHouse231={() => setActiveEntranceId('house-23-1')}
          onEnterBuilding={(id) => setActiveEntranceId(id)}
          buildingProgress={{
            done: inspectedClueIds.length + capturedHouse231Photos.length,
            total: ALL_INTERIOR_CLUE_IDS.length + DAMAGE_PHOTOS.length,
          }}
          onOpenNpcTalk={(npcId, portiekLabel) => setNpcDialogContext({ npcId, portiekLabel })}
          onStartGeertRace={() => setActiveStuntId('stunt-race-geert-bolsenbroek')}
          onSummonManager={() => setSummonNpcToken((t) => t + 1)}
          onTriggerJustenComeback={() => setJustenReentranceOpen(true)}
          onStartBossPractice={() => {
            const { readyForAlv } = getCampaignProgress(snapshot.collectedIds);
            handleTriggerBoss(!readyForAlv);
          }}
          bingoOpen={bingoOpen}
          onBingoOpenChange={setBingoOpen}
          onPhotoLightboxChange={setHudPhotoOpen}
          onFindingCardOpenChange={setHudFindingCardOpen}
          gtaLocked={gtaLocked}
          onToggleGtaLock={() => {
            actionQueueRef.current.toggleGtaLock = true;
          }}
          virtualInputRef={virtualInputRef}
          actionQueueRef={actionQueueRef}
        />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Mini-game Replay Picker Modal */}
      <AnimatePresence>
        {miniGamePickerOpen && !dossierOpen && !activeStuntId && !bossState.open && (
          <motion.div
            key="minigame-picker"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto fixed inset-0 z-40 bg-black/80 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="h-full w-full"
            >
              <Suspense fallback={null}>
                <MiniGamePickerModal
                  collectedIds={snapshot.collectedIds}
                  onSelect={(stuntId) => {
                    setMiniGamePickerOpen(false);
                    if (pickerLaunchTimerRef.current !== null) {
                      window.clearTimeout(pickerLaunchTimerRef.current);
                    }
                    pickerLaunchTimerRef.current = window.setTimeout(() => {
                      pickerLaunchTimerRef.current = null;
                      setActiveStuntId(stuntId);
                    }, 240);
                  }}
                  onClose={() => setMiniGamePickerOpen(false)}
                />
              </Suspense>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Building Explorer: Souterrain/Kelder, House 23-1 & Neighbor Homes */}
      <AnimatePresence>
        {activeEntranceId && !dossierOpen && !activeStuntId && !bossState.open && (
          <motion.div
            key="building-interior-explorer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-auto fixed inset-0 z-50"
          >
            <Suspense fallback={null}>
              <BuildingInteriorExplorer
                initialEntranceId={activeEntranceId}
                capturedHouse231Photos={capturedHouse231Photos}
                inspectedClueIds={inspectedClueIds}
                onCaptureHouse231Photo={(photoIndex, allCaptured) => {
                  setCapturedHouse231Photos((prev) =>
                    prev.includes(photoIndex) ? prev : [...prev, photoIndex]
                  );
                  if (allCaptured) {
                    setCompleteStuntItem((prev) => ({
                      id: 'story-gebreken-23-1',
                      bonusPoints: 180,
                      token: (prev?.token ?? 0) + 1,
                    }));
                  }
                }}
                onInspectClue={(clueId, points, unitId, unitCompleted) => {
                  setInspectedClueIds((prev) => {
                    if (prev.includes(clueId)) return prev;
                    const next = [...prev, clueId];
                    try {
                      localStorage.setItem('vve-building-clues-v1', JSON.stringify(next));
                    } catch {
                      // ignore storage quota errors
                    }
                    return next;
                  });
                  setBonusScorePulse((prev) => ({
                    points: unitCompleted ? points + 80 : points,
                    label: unitCompleted ? `${unitId.toUpperCase()} verkend` : 'Gebouw-aanwijzing',
                    token: (prev?.token ?? 0) + 1,
                  }));
                }}
                onClose={() => setActiveEntranceId(null)}
              />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live AI NPC & Resident Dialogue */}
      <AnimatePresence>
        {npcDialogContext && !dossierOpen && (
          <motion.div
            key="npc-ai-dialog"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto fixed inset-0 z-[60]"
          >
            <Suspense fallback={null}>
              <NpcAiDialog
                initialNpcId={npcDialogContext.npcId}
                portiekLabel={npcDialogContext.portiekLabel}
                playerScore={snapshot.score}
                collectedCount={snapshot.collectedIds.length}
                lang={en ? 'en' : 'nl'}
                onClose={() => setNpcDialogContext(null)}
              />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Buurt-Stunt Minigame Modal */}
      <AnimatePresence>
        {activeStuntId && !dossierOpen && (
          <motion.div
            key={activeStuntId}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto fixed inset-0 z-40 bg-black/80 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="h-full w-full"
            >
              <ErrorBoundary
                title="Buurt-stunt kon niet worden geopend"
                description="Sluit dit venster om verder te spelen."
                secondaryActionLabel="Sluiten"
                onSecondaryAction={() => setActiveStuntId(null)}
              >
                <Suspense fallback={null}>
                  <BuurtStuntModal
                    key={activeStuntId}
                    stuntId={activeStuntId}
                    alreadyCompleted={snapshot.collectedIds.includes(activeStuntId)}
                    onComplete={handleStuntComplete}
                    onCancel={() => setActiveStuntId(null)}
                  />
                </Suspense>
              </ErrorBoundary>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ALV Eindbaasgevecht Modal */}
      <AnimatePresence>
        {bossState.open && !dossierOpen && (
          <motion.div
            key="alv-boss-fight"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto fixed inset-0 z-40 bg-black/85 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.93, y: 22 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              className="h-full w-full"
            >
              <ErrorBoundary
                title="ALV-confrontatie kon niet worden geladen"
                description="Sluit dit venster om terug te keren naar de Lucellestraat."
                secondaryActionLabel="Sluiten"
                onSecondaryAction={() => {
                  setBossState({ open: false, practice: false });
                  restoreTrackAfterBoss();
                }}
              >
                <Suspense fallback={null}>
                  <AlvBossFight
                    practice={bossState.practice}
                    perks={computeAlvPerks(snapshot.collectedIds, snapshot.carMissionWon)}
                    collectedIds={snapshot.collectedIds}
                    onVictory={handleBossVictory}
                    onDefeat={handleBossDefeat}
                    onClose={() => {
                      setBossState({ open: false, practice: false });
                      restoreTrackAfterBoss();
                    }}
                  />
                </Suspense>
              </ErrorBoundary>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Big Dramatic Justen van Leeuwen Re-entrance Overlay */}
      <AnimatePresence>
        {justenReentranceOpen && !dossierOpen && (
          <motion.div
            key="justen-reentrance"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto fixed inset-0 z-50 bg-black/85 backdrop-blur-sm"
          >
            <Suspense fallback={null}>
              <JustenReentranceOverlay
                muted={muted}
                onClose={() => setJustenReentranceOpen(false)}
                onStartDossierSprint={() => {
                  setJustenReentranceOpen(false);
                  if (pickerLaunchTimerRef.current !== null) {
                    window.clearTimeout(pickerLaunchTimerRef.current);
                  }
                  pickerLaunchTimerRef.current = window.setTimeout(() => {
                    pickerLaunchTimerRef.current = null;
                    setActiveStuntId('stunt-justen-handtekening');
                  }, 260);
                }}
              />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In-Game Eigenarenpeiling & Google Formulier Modal */}
      <AnimatePresence>
        {pollModalOpen && !dossierOpen && (
          <motion.div
            key="in-game-poll-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="in-game-poll-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setPollModalOpen(false)}
            className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 safe-p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-amber-400/50 bg-[#F8F7F4] text-[#1C1917] shadow-2xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-white px-4 py-3 sm:px-6">
                <div className="flex min-w-0 items-center gap-2.5">
                  <MessageSquareQuote className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
                  <div className="min-w-0">
                    <h2
                      id="in-game-poll-title"
                      className="truncate font-[var(--font-display)] text-base font-semibold text-stone-900 sm:text-lg"
                    >
                      {en
                        ? 'Owner Poll, Qualification & Google Form'
                        : 'Eigenarenpeiling, Diplomering & Google Formulier'}
                    </h2>
                    <p className="truncate text-[11px] text-stone-600">
                      {en
                        ? 'Vote & submit right inside the game — progress stays paused'
                        : 'Stem en vul het formulier direct in het spel in — je spel blijft gepauzeerd'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setPollModalOpen(false);
                      setShowEpicIntro(false);
                      setActiveTab('ubo');
                      setDossierOpen(true);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">
                      {en ? 'Open UBO Dossier' : 'Open UBO-dossier'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPollModalOpen(false)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#172D6E]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{en ? 'Back to Game' : 'Terug naar spel'}</span>
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                <ErrorBoundary
                  title="Eigenarenpeiling kon niet worden geladen"
                  description="Sluit dit venster om verder te spelen."
                  secondaryActionLabel="Sluiten"
                  onSecondaryAction={() => setPollModalOpen(false)}
                >
                  <Suspense
                    fallback={
                      <div className="rounded-lg border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">
                        {en ? 'Loading owner poll…' : 'Ledenpeiling laden…'}
                      </div>
                    }
                  >
                    <OwnerFeedbackSurvey lang={dossierLang} />
                  </Suspense>
                </ErrorBoundary>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Firebase Hall of Fame & Protest Banners Modal */}
      <AnimatePresence>
        {arenaModalTab && !dossierOpen && (
          <motion.div
            key="live-arena-modal"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setArenaModalTab(null)}
            className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 safe-p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="flex w-full max-w-4xl justify-center"
            >
              <LiveArenaHubModal
                lang={dossierLang}
                initialTab={arenaModalTab}
                snapshot={snapshot}
                scores={liveArena.scores}
                shouts={liveArena.shouts}
                cloudError={liveArena.cloudError}
                onClose={() => setArenaModalTab(null)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-Over Legal Dossier & Source PDFs Drawer */}
      <AnimatePresence>
      {dossierOpen && (
        <motion.div
          key="legal-dossier"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 14 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-30 flex flex-col bg-[#F8F7F4] text-[#1C1917] safe-pt-inset safe-pb-inset"
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
          <header className="no-print sticky top-0 z-10 border-b border-stone-200 bg-white">
            <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-6 py-4 safe-px-6">
              <span className="font-[var(--font-display)] text-lg font-semibold tracking-tight text-stone-900 whitespace-nowrap shrink-0">
                VvE Dossier
              </span>

              <nav aria-label="Dossieronderdelen" className="hidden lg:flex items-center gap-3.5 xl:gap-5">
                {navItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setActiveTab(item.id)}
                      className={`relative py-1 text-xs xl:text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                        isActive ? 'text-stone-900' : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      {item.label}
                      {isActive && (
                        <motion.span
                          layoutId="dossier-tab-indicator-desktop"
                          transition={{ type: 'spring', stiffness: 440, damping: 36 }}
                          className="absolute inset-x-0 -bottom-[1px] h-0.5 rounded-full bg-[#1E3A8A]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                <div
                  role="group"
                  aria-label={en ? 'Dossier language' : 'Dossiertaalschakelaar'}
                  className="inline-flex rounded-lg border border-stone-300 bg-stone-100 p-0.5 text-[11px] font-semibold"
                >
                  <button
                    type="button"
                    onClick={() => setDossierLang('en')}
                    className={`rounded-md px-2 py-1 transition-colors ${
                      en ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setDossierLang('nl')}
                    className={`rounded-md px-2 py-1 transition-colors ${
                      !en ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    NL
                  </button>
                </div>

                <PWAInstallButton />

                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 whitespace-nowrap hover:bg-stone-50"
                  title={en ? 'Export dossier state as JSON backup' : 'Exporteer dossierstatus als JSON-back-up'}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{en ? 'Export' : 'Exporteer'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 whitespace-nowrap hover:bg-stone-50"
                  title={en ? 'Import JSON backup' : 'Importeer JSON-back-up'}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{en ? 'Import' : 'Importeer'}</span>
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportBackup}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}${window.location.pathname}?mode=dossier&tab=${activeTab}`;
                    navigator.clipboard?.writeText(url).catch(() => undefined);
                    setFormalLinkCopied(true);
                    window.setTimeout(() => setFormalLinkCopied(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-950 whitespace-nowrap hover:bg-amber-100"
                  title={
                    en
                      ? 'Copy direct formal dossier link (skips game intro)'
                      : 'Kopieer directe formele dossierlink (zonder game-intro)'
                  }
                >
                  {formalLinkCopied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {formalLinkCopied
                      ? en
                        ? 'Link copied'
                        : 'Link gekopieerd'
                      : en
                        ? 'Formal Link'
                        : 'Formele link'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyFromHeader}
                  className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 whitespace-nowrap hover:bg-stone-50"
                >
                  {headerCopied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {headerCopied ? (en ? 'Copied' : 'Gekopieerd') : en ? 'Copy Email' : 'Kopieer e-mail'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleSetPreferredMode('game');
                    setShowEpicIntro(false);
                    setDossierOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white whitespace-nowrap hover:bg-[#172D6E]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{en ? 'Back to 3D Game' : 'Terug naar 3D-spel'}</span>
                </button>
              </div>
            </div>
            {backupNotice && (
              <div className="border-t border-emerald-200 bg-emerald-50 px-6 py-1.5 text-center text-xs font-medium text-emerald-900">
                {backupNotice}
              </div>
            )}

            <div className="flex lg:hidden overflow-x-auto border-t border-stone-200 gap-5 safe-px-6">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setActiveTab(item.id)}
                    className={`relative py-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      isActive ? 'text-stone-900' : 'text-stone-600'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <motion.span
                        layoutId="dossier-tab-indicator-mobile"
                        transition={{ type: 'spring', stiffness: 440, damping: 36 }}
                        className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#1E3A8A]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </header>

          <main className="mx-auto max-w-[1200px] py-5 safe-px-6">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
            <ErrorBoundary
              title={en ? 'Dossier module failed to load' : 'Dossieronderdeel kon niet worden geladen'}
              description={
                en
                  ? 'Try reopening this section or switch to another tab.'
                  : 'Probeer het onderdeel opnieuw te openen of kies een ander tabblad.'
              }
            >
              <Suspense
                fallback={
                  <div className="rounded-lg border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
                    {en ? 'Loading section…' : 'Onderdeel laden…'}
                  </div>
                }
              >
                {activeTab === 'stukken' && (
                  <div className="space-y-5">
                    <QuorumCalculator
                      calc={quorumCalc}
                      onChange={setQuorumCalc}
                      lang={dossierLang}
                    />
                    <DocumentsTracker
                      documents={documents}
                      onUpdateDocument={handleUpdateDocument}
                      logs={logs}
                      onAddLog={handleAddLog}
                      onDeleteLog={handleDeleteLog}
                      lang={dossierLang}
                    />
                    <TimelineCalendar
                      fields={effectiveFields}
                      onUpdateField={handleUpdateField}
                      lang={dossierLang}
                    />
                  </div>
                )}
              </Suspense>
            </ErrorBoundary>

            {activeTab === 'kroniek' && (
              <div className="space-y-8">
                <div>
                  <h2 className="font-[var(--font-display)] text-2xl font-medium text-stone-900">
                    {en
                      ? 'VvE Chronicle Lucellestraat 1–35 (2016–2027)'
                      : 'VvE-Kroniek Lucellestraat 1–35 (2016–2027)'}
                  </h2>
                  <p className="mt-1 text-sm text-stone-600">
                    {en
                      ? `All ${storyItems.length} archival stories from the 3D world, 23-1 damage photos, and the 10-year AGM minutes timeline (721 total votes).`
                      : `Alle ${storyItems.length} historische verhalen uit het 3D-spel, de schadefoto’s van 23-1 en de volledige tijdlijn van ruim 10 jaar ALV-notulen (721 stemmen totaal).`}
                  </p>
                </div>

                {/* Archival Facade Photo Reference */}
                <figure className="overflow-hidden rounded-lg border border-stone-200 bg-white">
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    <div className="md:col-span-7 bg-stone-100">
                      <img
                        src={assetUrl('/assets/aistudio/image_29e23d0b.png')}
                        alt={
                          en
                            ? 'Street facade VvE Lucellestraat 1 to 35 in Amsterdam'
                            : 'Straataanzicht VvE Lucellestraat 1 t/m 35 te Amsterdam'
                        }
                        className="h-64 w-full object-cover md:h-72"
                      />
                    </div>
                    <figcaption className="flex flex-col justify-center space-y-2 p-6 md:col-span-5">
                      <p className="font-mono text-xs uppercase tracking-wider text-stone-500">
                        {en ? 'Streetscape & Facade Reference' : 'Straatbeeld & Gevelreferentie'}
                      </p>
                      <h3 className="text-lg font-semibold text-stone-900">
                        VvE Lucellestraat 1–35 (Amsterdam)
                      </h3>
                      <p className="text-sm leading-relaxed text-stone-600">
                        {en
                          ? 'The 3D world is modeled directly on the actual portico block: sand-yellow brick, white window frames, basement piers, vertical stairwell glazing with arched portico canopies, cream eaves, facade greenery, and the brick street with speed-hump markings.'
                          : 'De 3D-wereld is gemodelleerd naar het werkelijke portiekcomplex: zandgele baksteen, witte kunststof kozijnen, souterrain-pijlers, verticale trappenhuisramen met gebogen portiekluifels, crèmekleurig dakoverstek, gevelgroen en de klinkerstraat met drempelmarkering.'}
                      </p>
                    </figcaption>
                  </div>
                </figure>

                {/* Ownership, Governance & Financial Focus Infographic */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-[#1E3A8A]">
                      {en
                        ? 'Ownership structure, governance & financial focus points'
                        : 'Eigendomsstructuur, bestuur & financiële aandachtspunten'}
                    </h3>
                    <span className="font-mono text-xs text-stone-500">
                      JVB KvK 85147850 · Cavides Holding KvK 64648656
                    </span>
                  </div>
                  <figure className="overflow-hidden rounded-lg border border-stone-200 bg-white">
                    <a
                      href={assetUrl('/assets/aistudio/Eigendom_en_bestuur_VvE_Lucellestraat_a867add6.png')}
                      target="_blank"
                      rel="noreferrer"
                      className="block bg-stone-50"
                    >
                      <img
                        src={assetUrl('/assets/aistudio/Eigendom_en_bestuur_VvE_Lucellestraat_a867add6.png')}
                        alt={
                          en
                            ? 'Ownership, governance and financial focus chart VvE Lucellestraat'
                            : 'Schema eigendomsstructuur, bestuur en financiële aandachtspunten VvE Lucellestraat'
                        }
                        className="w-full object-contain"
                      />
                    </a>
                    <figcaption className="space-y-2 border-t border-stone-200 p-5 text-xs leading-relaxed text-stone-700">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded border border-stone-200 bg-stone-50 p-3">
                          <p className="font-mono text-[11px] font-semibold uppercase text-stone-500">
                            {en ? 'JVB Financial Position (2024)' : 'Financiële positie JVB (2024)'}
                          </p>
                          <p className="mt-1 text-sm font-semibold text-stone-900">
                            {en ? 'Equity: –€21,906' : 'Eigen vermogen: –€ 21.906'}
                          </p>
                          <p className="text-stone-600">
                            {en ? 'Liquid cash (31-12-2024): €380' : 'Liquide middelen (31-12-2024): € 380'}
                          </p>
                        </div>
                        <div className="rounded border border-stone-200 bg-stone-50 p-3">
                          <p className="font-mono text-[11px] font-semibold uppercase text-stone-500">
                            {en ? '2026 Damage Claim' : 'Schadedossier 2026'}
                          </p>
                          <p className="mt-1 text-sm font-semibold text-stone-900">
                            {en ? 'Valuation: €4,906.36' : 'Taxatie: € 4.906,36'}
                          </p>
                          <p className="text-stone-600">
                            {en
                              ? 'Kitchen finishing €4,513.88 · Emergency works €392.48'
                              : 'Keukenafwerking € 4.513,88 · Beredding € 392,48'}
                          </p>
                        </div>
                        <div className="rounded border border-stone-200 bg-stone-50 p-3">
                          <p className="font-mono text-[11px] font-semibold uppercase text-stone-500">
                            {en ? 'Audit Questions' : 'Onderzoeksvragen'}
                          </p>
                          <p className="mt-1 text-stone-700">
                            {en
                              ? 'Contracting transparency, market-rate quotes, independent oversight, payout destination & potential conflicts of interest.'
                              : 'Transparantie opdrachtverlening, marktconformiteit offertes, onafhankelijk toezicht, bestemming uitkering & mogelijke belangenverstrengeling.'}
                          </p>
                        </div>
                      </div>
                      <p className="italic text-stone-500">
                        {en
                          ? 'Source & disclaimer: based on supplied text summaries; underlying KvK filings, financial statements, and valuations have not yet been independently audited. Corporate links and figures do not by themselves prove fraud or unlawful cash flows.'
                          : 'Bronvermelding & voorbehoud: op basis van aangeleverde tekstsamenvatting; onderliggende KvK-stukken, jaarrekening en taxatie zijn nog niet onafhankelijk gecontroleerd. Verwevenheid en financiële cijfers bewijzen op zichzelf geen fraude of onrechtmatige geldstromen.'}
                      </p>
                    </figcaption>
                  </figure>
                </section>

                {/* Real Damage Photos Gallery for 23-1 */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-red-800">
                      {en
                        ? 'Damage Photos 23-1 vs. Minutes “op dit moment geen gebreken”'
                        : 'Schadefoto’s 23-1 vs. Notulen “op dit moment geen gebreken”'}
                    </h3>
                    <span className="font-mono text-xs text-stone-500">
                      {en
                        ? 'AGM 9 Dec 2026 · Photos 18 Dec 2026 · €4,906.36 file'
                        : 'ALV 9 dec 2026 · Foto’s 18 dec 2026 · € 4.906,36 dossier'}
                    </span>
                  </div>
                  <Suspense fallback={null}>
                    <DossierGallery variant="detailed" onSelectPhoto={setLightboxPhoto} lang={dossierLang} />
                  </Suspense>
                </section>

                {/* In-Game 3D Chronicle Stories */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-stone-700">
                      {en
                        ? `${storyItems.length} Archival Stories in the 3D World`
                        : `${storyItems.length} Archiefverhalen in de 3D-wereld`}
                    </h3>
                    <span className="font-mono text-xs tabular-nums text-stone-500">
                      {storyItems.filter((s) => snapshot.collectedIds.includes(s.id)).length} /{' '}
                      {storyItems.length} {en ? 'discovered in 3D' : 'gevonden in 3D'}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="inline-flex rounded-lg bg-stone-200/70 p-1">
                      {(
                        [
                          { id: 'alle', label: `${en ? 'All' : 'Alle'} (${storyItems.length})` },
                          {
                            id: 'gevonden',
                            label: `${en ? 'Discovered' : 'Ontdekt'} (${
                              storyItems.filter((s) => snapshot.collectedIds.includes(s.id)).length
                            })`,
                          },
                          {
                            id: 'open',
                            label: `${en ? 'On map' : 'Nog op kaart'} (${
                              storyItems.filter((s) => !snapshot.collectedIds.includes(s.id)).length
                            })`,
                          },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setStoryFilter(opt.id)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                            storyFilter === opt.id
                              ? 'bg-white text-stone-900 shadow-sm'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={storyQuery}
                        onChange={(e) => setStoryQuery(e.target.value)}
                        placeholder={
                          en ? 'Search by year, code, or keyword...' : 'Zoek op jaar, code of trefwoord...'
                        }
                        aria-label={en ? 'Search archive stories' : 'Zoek archiefverhalen'}
                        className="w-full rounded-lg border border-stone-200 bg-white py-1.5 pl-8 pr-3 text-xs text-stone-800 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  {filteredStories.length === 0 ? (
                    <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-stone-200 bg-white p-5 sm:flex-row sm:items-center">
                      <p className="text-sm text-stone-600">
                        {en
                          ? 'No archival stories match this filter combination.'
                          : 'Geen archiefverhalen gevonden voor deze filtercombinatie.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setStoryFilter('alle');
                          setStoryQuery('');
                        }}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
                      >
                        {en ? 'Clear filters' : 'Filters wissen'}
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {filteredStories.map((story) => {
                        const found = snapshot.collectedIds.includes(story.id);
                        return (
                          <div
                            key={story.id}
                            className={`rounded-lg border p-5 ${
                              found
                                ? 'border-purple-300 bg-purple-50/40'
                                : 'border-stone-200 bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs tabular-nums text-purple-800">
                                {story.code} · {story.year}
                              </span>
                              <span
                                className={`font-mono text-xs font-medium ${
                                  found ? 'text-emerald-700' : 'text-stone-400'
                                }`}
                              >
                                {found
                                  ? en
                                    ? 'Discovered in 3D'
                                    : 'Ontdekt in 3D'
                                  : en
                                    ? 'Still on map'
                                    : 'Nog op de kaart'}
                              </span>
                            </div>
                            <h4 className="mt-1.5 text-base font-semibold text-stone-900">
                              {story.title}
                            </h4>
                            <p className="text-xs font-medium text-stone-600">{story.subtitle}</p>
                            <p className="mt-2 text-sm leading-relaxed text-stone-700">
                              {story.detail}
                            </p>
                            {story.photos && story.photos.length > 0 && (
                              <div className="mt-3 grid grid-cols-3 gap-2">
                                {story.photos.map((photo) => (
                                  <button
                                    key={photo.src}
                                    type="button"
                                    onClick={() =>
                                      setLightboxPhoto({
                                        src: photo.src,
                                        title: story.title,
                                        caption: photo.caption,
                                      })
                                    }
                                    className="group relative overflow-hidden rounded border border-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-400"
                                    title={`${en ? 'Enlarge' : 'Vergroot'}: ${photo.caption}`}
                                  >
                                    <img
                                      src={assetUrl(photo.src)}
                                      alt={photo.caption}
                                      className="h-20 w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                    />
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Complete 2016-2026 Chronological ALV Archive */}
                <section className="space-y-3">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-stone-700">
                    {en
                      ? 'Complete Minutes, Email & Quorum Timeline (2016–2027)'
                      : 'Volledige Notulen-, E-mail- & Quorumtijdlijn (2016–2027)'}
                  </h3>
                  <div className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
                    {VVE_ARCHIVE_TIMELINE.map((entry) => (
                      <div key={entry.id} className="p-6">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-stone-500">
                              <span className="font-semibold text-stone-800">{entry.date}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                Quorum: {entry.quorumVotes} ({entry.quorumPercent})
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{entry.chairAndScribe}</span>
                            </div>
                            <h4 className="mt-1 text-base font-semibold text-stone-900">
                              {entry.title}
                            </h4>
                          </div>

                          {entry.pdfPath && (
                            <a
                              href={assetUrl(entry.pdfPath)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 whitespace-nowrap shrink-0 hover:bg-stone-50"
                            >
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Open PDF</span>
                            </a>
                          )}
                        </div>

                        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed text-stone-700">
                          {entry.highlights.map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'ubo' && (
              <Suspense
                fallback={
                  <div className="flex h-64 items-center justify-center rounded-lg border border-stone-200 bg-white text-sm text-stone-500">
                    {en ? 'Loading forensic audit…' : 'Forensische audit laden…'}
                  </div>
                }
              >
                <ForensicAuditView onOpenSurvey={() => setPollModalOpen(true)} lang={dossierLang} />
              </Suspense>
            )}

            {activeTab === 'bronnen' && (
              <div className="space-y-8">
                <ErrorBoundary
                  title={en ? 'Google Maps failed to load' : 'Google Maps kon niet worden geladen'}
                  description={
                    en
                      ? 'Check whether VITE_GOOGLE_MAPS_API_KEY and quota are active.'
                      : 'Controleer of VITE_GOOGLE_MAPS_API_KEY en het quotum actief zijn.'
                  }
                >
                  <Suspense
                    fallback={
                      <div className="flex h-[360px] items-center justify-center rounded-lg border border-stone-200 bg-white text-sm text-stone-500">
                        {en ? 'Loading map…' : 'Kaart laden…'}
                      </div>
                    }
                  >
                    <LucellestraatMap onQuotaExceeded={() => setGmpQuotaExceeded(true)} />
                  </Suspense>
                </ErrorBoundary>
                <div>
                  <h2 className="font-[var(--font-display)] text-2xl font-medium text-stone-900">
                    {en ? 'Attached VvE Source Records (2016–2027)' : 'Bijgevoegde VvE-bronstukken (2016–2027)'}
                  </h2>
                  <p className="mt-1 text-sm text-stone-600">
                    {en
                      ? 'Every archival story, roof-inspection defect, and minutes citation in the 3D world comes directly from these VvE filings and reference photos.'
                      : 'Alle verhalen, dakinspectie-defecten en notulenfeiten in het 3D-spel zijn afkomstig uit deze VvE-documenten en het bijgevoegde straatbeeld.'}
                  </p>
                </div>

                <div className="flex flex-col gap-5 rounded-lg border border-stone-200 bg-white p-5 sm:flex-row sm:items-center">
                  <img
                    src={assetUrl('/assets/aistudio/image_29e23d0b.png')}
                    alt={
                      en
                        ? 'Lucellestraat 1 to 35 facade reference'
                        : 'Lucellestraat 1 t/m 35 gevelreferentie'
                    }
                    className="h-32 w-full rounded border border-stone-200 object-cover sm:w-52 shrink-0"
                  />
                  <div className="space-y-1">
                    <p className="font-mono text-xs text-stone-500">
                      {en
                        ? 'Photo · Lucellestraat 1–35, 1055 HV Amsterdam'
                        : 'Foto · Lucellestraat 1 t/m 35, 1055 HV Amsterdam'}
                    </p>
                    <h3 className="text-base font-semibold text-stone-900">
                      {en ? 'Facade & Street View VvE Lucellestraat' : 'Gevel- & Straatbeeld VvE Lucellestraat'}
                    </h3>
                    <p className="text-sm leading-relaxed text-stone-600">
                      {en
                        ? 'Reference photo used to model the 3D apartment block, basement piers, nine porticos (1/3–33/35), and cobblestone street.'
                        : 'Referentiefoto gebruikt voor de 3D-modellering van het complex, het souterrain, de negen portieken (1/3 t/m 33/35) en de klinkerweg.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-5 rounded-lg border border-stone-200 bg-white p-5 sm:flex-row sm:items-center">
                  <img
                    src={assetUrl('/assets/aistudio/Eigendom_en_bestuur_VvE_Lucellestraat_a867add6.png')}
                    alt={
                      en
                        ? 'Ownership, governance and financial focus chart VvE Lucellestraat'
                        : 'Eigendomsstructuur, bestuur en financiële aandachtspunten VvE Lucellestraat'
                    }
                    className="h-32 w-full rounded border border-stone-200 object-contain bg-stone-50 sm:w-52 shrink-0"
                  />
                  <div className="space-y-1.5 flex-1">
                    <p className="font-mono text-xs text-stone-500">
                      {en
                        ? 'Diagram · Ownership structure, governance & focus points (to be verified)'
                        : 'Overzicht · Eigendomsstructuur, bestuur & aandachtspunten (te verifiëren)'}
                    </p>
                    <h3 className="text-base font-semibold text-stone-900">
                      {en
                        ? 'Corporate Structure Chart: Cavides Holding, JVB & Consilium Total Care'
                        : 'Structuurschema Cavides Holding, JVB & Consilium Total Care'}
                    </h3>
                    <p className="text-xs leading-relaxed text-stone-600">
                      {en
                        ? 'Based on supplied text summaries; underlying KvK filings, accounts, and valuations have not yet been independently audited. Corporate links do not by themselves prove fraud.'
                        : 'Gebaseerd op aangeleverde tekstsamenvatting; onderliggende KvK-stukken, jaarrekening en taxatie niet onafhankelijk gecontroleerd. Verwevenheid en cijfers bewijzen op zichzelf geen fraude of geldstromen.'}
                    </p>
                  </div>
                  <a
                    href={assetUrl('/assets/aistudio/Eigendom_en_bestuur_VvE_Lucellestraat_a867add6.png')}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 whitespace-nowrap shrink-0 hover:bg-stone-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{en ? 'Open chart' : 'Open schema'}</span>
                  </a>
                </div>

                <div className="flex flex-col gap-5 rounded-lg border border-stone-200 bg-white p-5 sm:flex-row sm:items-center">
                  <img
                    src={assetUrl('/assets/aistudio/Ingekomen_stuk_13-1_Foto_6510ea8c.png')}
                    alt={
                      en
                        ? 'Technical drawing bathroom exhaust duct Lucellestraat 13-1 (De Goede Bouwgroep)'
                        : 'Technische bijlage ventilatiekanaal badkamer Lucellestraat 13-1 (De Goede Bouwgroep)'
                    }
                    className="h-32 w-full rounded border border-stone-200 object-contain bg-stone-50 sm:w-52 shrink-0"
                  />
                  <div className="space-y-1.5 flex-1">
                    <p className="font-mono text-xs text-stone-500">
                      {en
                        ? 'Technical drawing · Lucellestraat 13-1 · DGB / De Goede Bouwgroep'
                        : 'Technische tekening · Lucellestraat 13-1 · DGB / De Goede Bouwgroep'}
                    </p>
                    <h3 className="text-base font-semibold text-stone-900">
                      {en
                        ? 'Proposed Ventilation Duct Route (Option 2 via Balcony)'
                        : 'Voorgesteld tracé ventilatiekanaal (optie 2 via balkon)'}
                    </h3>
                    <p className="text-xs leading-relaxed text-stone-600">
                      {en
                        ? 'Ø 150 mm spiral duct (alternative 170 × 80 mm flat channel) from bathroom (2.4 m²) past bedroom & boiler to the balcony, fitted with backdraft dampers and stainless steel louvre cowl.'
                        : 'Spiralietbuis Ø 150 mm (alternatief plat instortkanaal 170 × 80 mm) vanuit de badkamer (2,4 m²) door plafond/wand langs slaapkamer & CV naar het balkon, met terugslagkleppen en RVS gevelkap met klep (Ø 150 mm).'}
                    </p>
                  </div>
                  <a
                    href={assetUrl('/assets/aistudio/Ingekomen_stuk_13-1_Foto_6510ea8c.png')}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 whitespace-nowrap shrink-0 hover:bg-stone-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{en ? 'Open drawing' : 'Open tekening'}</span>
                  </a>
                </div>

                <div className="rounded-lg border border-stone-200 bg-white p-5 space-y-4">
                  <div className="space-y-1">
                    <p className="font-mono text-xs text-stone-500">
                      {en
                        ? `Photos (${DAMAGE_PHOTOS.length}) · Lucellestraat 23-1 · Damage evidence ex AGM 9 Dec 2026`
                        : `Foto’s (${DAMAGE_PHOTOS.length}) · Lucellestraat 23-1 · Schadebewijs ex ALV 9 dec 2026`}
                    </p>
                    <h3 className="text-base font-semibold text-stone-900">
                      {en
                        ? 'Interior Damage: Lath Ceiling, Wall Cracks, Riser Shaft & Frames'
                        : 'Binnenschade: rietplafond, muurscheuren, standleiding-schacht & kozijnen'}
                    </h3>
                  </div>
                  <Suspense fallback={null}>
                    <DossierGallery variant="compact" onSelectPhoto={setLightboxPhoto} lang={dossierLang} />
                  </Suspense>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="inline-flex flex-wrap rounded-lg bg-stone-200/70 p-1">
                    {(en
                      ? ([
                          { id: 'alle', label: `All (${ATTACHED_PDFS.length})` },
                          { id: 'notulen', label: 'Minutes & Agendas' },
                          { id: 'inspectie', label: 'Inspections & Quotes' },
                          { id: 'correspondentie', label: 'Letters & Emails' },
                          { id: 'ingekomen', label: 'Incoming Items' },
                        ] as const)
                      : ([
                          { id: 'alle', label: `Alle (${ATTACHED_PDFS.length})` },
                          { id: 'notulen', label: 'Notulen & Agenda' },
                          { id: 'inspectie', label: 'Inspecties & offertes' },
                          { id: 'correspondentie', label: 'Brieven & e-mails' },
                          { id: 'ingekomen', label: 'Ingekomen stukken' },
                        ] as const)
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setPdfCategory(cat.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                          pdfCategory === cat.id
                            ? 'bg-white text-stone-900 shadow-sm'
                            : 'text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs tabular-nums text-stone-500">
                      {filteredPdfs.length} / {ATTACHED_PDFS.length} {en ? 'files' : 'stukken'}
                    </span>
                    <div className="relative w-full sm:w-64">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={pdfQuery}
                        onChange={(e) => setPdfQuery(e.target.value)}
                        placeholder={
                          en ? 'Search by year, topic, or file...' : 'Zoek op jaar, onderwerp of dossier...'
                        }
                        aria-label={en ? 'Search source PDFs' : 'Zoek bronstukken'}
                        className="w-full rounded-lg border border-stone-200 bg-white py-1.5 pl-8 pr-3 text-xs text-stone-800 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {filteredPdfs.length === 0 ? (
                  <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-stone-200 bg-white p-6 sm:flex-row sm:items-center">
                    <p className="text-sm text-stone-600">
                      {en
                        ? 'No source documents match this query or category.'
                        : 'Geen bronstukken gevonden voor deze zoekterm of categorie.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPdfCategory('alle');
                        setPdfQuery('');
                      }}
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
                    >
                      {en ? 'Clear filters' : 'Filters wissen'}
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
                    {filteredPdfs.map((pdf) => (
                      <div
                        key={pdf.path}
                        className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1 max-w-2xl">
                          <p className="font-mono text-xs text-stone-500">{pdf.docNr}</p>
                          <h3 className="text-base font-semibold text-stone-900">{pdf.title}</h3>
                          <p className="text-sm leading-relaxed text-stone-600">{pdf.summary}</p>
                        </div>
                        <a
                          href={assetUrl(pdf.path)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 whitespace-nowrap shrink-0 hover:bg-stone-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Open PDF</span>
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
              </motion.div>
            </AnimatePresence>
            <footer className="mt-8 flex flex-col gap-3 border-t border-stone-200 pt-4 text-xs leading-relaxed text-stone-500 sm:flex-row sm:items-start sm:justify-between">
              <div className="max-w-3xl">
                {en ? (
                  <>
                    <strong>Privacy / GDPR:</strong> Dossier edits are stored locally on this device
                    (export a JSON backup to transfer). For security and abuse prevention, the server
                    keeps short-lived, admin-only access logs (IP address, timestamp, coarse proxy
                    region, request path, browser info, and blocked script/CSP reports). Do not
                    publish source PDFs containing owner names or signatures to public repositories
                    without permission.
                  </>
                ) : (
                  <>
                    <strong>Privacy / AVG:</strong> Dossierstatus wordt lokaal op dit apparaat
                    opgeslagen (exporteer een JSON-back-up om over te zetten). Voor beveiliging en
                    misbruikpreventie houdt de server een tijdelijk, alleen voor de beheerder
                    toegankelijk toegangslogboek bij (IP-adres, datum/tijd, grove proxy-regio,
                    aangeroepen pad, browsertype en geblokkeerde script-/CSP-meldingen). Deel
                    archief-PDF&rsquo;s met namen of handtekeningen niet zonder toestemming in
                    openbare repositories.
                  </>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                {isSecurityAdmin && (
                  <button
                    type="button"
                    onClick={() => setSecurityLogOpen(true)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
                  >
                    <Shield className="h-3.5 w-3.5 text-stone-700" aria-hidden="true" />
                    <span>{en ? 'Security Log' : 'Beveiligingslog'}</span>
                  </button>
                )}
                <span className="font-mono text-[10px] text-stone-500 whitespace-nowrap">
                  v2.0.0 · © Renger Vegting
                </span>
              </div>
            </footer>
          </main>
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      <OfflineIndicator />

      <AnimatePresence>
      {lightboxPhoto && (
        <motion.div
          key="dossier-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 safe-p-4 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92dvh] w-full max-w-4xl overflow-hidden rounded-lg border border-white/20 bg-stone-950 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold">{lightboxPhoto.title}</h3>
                {lightboxPhoto.caption && (
                  <p className="text-xs text-stone-300">{lightboxPhoto.caption}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="inline-flex shrink-0 items-center gap-1 rounded border border-white/20 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{en ? 'Close (Esc)' : 'Sluit (Esc)'}</span>
              </button>
            </div>
            <div className="flex items-center justify-center bg-black p-2">
              <img
                src={assetUrl(lightboxPhoto.src)}
                alt={lightboxPhoto.title}
                className="max-h-[76vh] w-auto object-contain"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      <AnimatePresence>
      {confirmRestartMode && (
        <motion.div
          key="confirm-restart"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-restart-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => setConfirmRestartMode(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 safe-p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-amber-400/40 bg-slate-950 p-5 text-white shadow-2xl"
          >
            <h3 id="confirm-restart-title" className="text-base font-bold text-amber-200">
              Voortgang wissen en opnieuw starten?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              De opgeslagen spelvoortgang (verzamelde verhalen, foto&rsquo;s en score) wordt gewist
              om een nieuwe ronde te starten. Het Juridisch Dossier blijft bewaard.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmRestartMode(null)}
                className="cursor-pointer rounded-lg border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={() => executeRestart(confirmRestartMode === 'intro-new')}
                className="cursor-pointer rounded-lg border border-amber-300/60 bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400"
              >
                Wis &amp; herstart
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      <Suspense fallback={null}>
        <SecurityAuditModal
          open={securityLogOpen}
          onClose={() => setSecurityLogOpen(false)}
          lang={dossierLang}
        />
      </Suspense>
    </div>
    </MotionConfig>
  );
}
