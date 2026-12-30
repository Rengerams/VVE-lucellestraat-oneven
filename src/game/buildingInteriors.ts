import { assetUrl } from '../utils/assetUrl';

export type InteriorUnitId =
  | 'souterrain'
  | 'house-13-1'
  | 'house-23-1'
  | 'house-3h'
  | 'house-31-1'
  | 'house-35-3';

export type PortiekId =
  | 'portiek-1-3'
  | 'portiek-5-7'
  | 'portiek-9-11'
  | 'portiek-13-15'
  | 'portiek-17-19'
  | 'portiek-21-23'
  | 'portiek-25-27'
  | 'portiek-29-31'
  | 'portiek-33-35';

export type BuildingEntranceId = InteriorUnitId | PortiekId;

export interface PortiekDefinition {
  id: PortiekId;
  number: number; // 1..9
  leftHouse: number; // e.g. 1
  rightHouse: number; // e.g. 3
  label: string; // e.g. '1 & 3'
  shortLabel: string; // e.g. 'P1 · 1/3'
  doorX: number;
  doorPos: [number, number, number];
  accentHex: string;
  accentInt: number;
  note: string;
  featuredUnits: Partial<Record<string, InteriorUnitId>>;
  hasCellarAccess?: boolean;
}

export interface BuildingEntranceConfig {
  id: InteriorUnitId;
  shortLabel: string;
  floorBadge: string;
  title: string;
  subtitle: string;
  portiekId: PortiekId;
  addressLabel: string;
  doorPos: [number, number, number];
  doorX: number;
  signLine1: string;
  signLine2: string;
  accentHex: string;
  accentInt: number;
  bgGradient: string;
  residentName: string;
  quote: string;
  kind: 'cellar' | 'photos' | 'apartment';
}

export interface RoomHotspot {
  id: string;
  label: string;
  x: number; // %
  y: number; // %
  icon:
    | 'lamp'
    | 'bike'
    | 'pipe'
    | 'doc'
    | 'wrench'
    | 'box'
    | 'fan'
    | 'battery'
    | 'boiler'
    | 'art'
    | 'chair'
    | 'calendar'
    | 'printer'
    | 'brick'
    | 'valve'
    | 'key';
  title: string;
  badge: string;
  detail: string;
  sarcasm: string;
  photoSrc?: string;
  photoCaption?: string;
  sound?: 'drip' | 'switch' | 'stamp' | 'bell' | 'paper' | 'pop';
  points: number;
}

export interface BuildingRoom {
  id: string;
  name: string;
  subtitle: string;
  theme: 'berging' | 'meterkast' | 'kruipruimte' | 'scandi131' | 'battery3h' | 'lucky311' | 'tc353';
  ambiance: string;
  darkByDefault?: boolean;
  hotspots: RoomHotspot[];
}

export function getHouseUnits(houseNumber: number): string[] {
  return [`${houseNumber}HS`, `${houseNumber}-1`, `${houseNumber}-2`, `${houseNumber}-3`];
}

export const LUCELLESTRAAT_PORTIEKEN: PortiekDefinition[] = [
  {
    id: 'portiek-1-3',
    number: 1,
    leftHouse: 1,
    rightHouse: 3,
    label: '1 & 3',
    shortLabel: 'P1 · 1/3',
    doorX: -12,
    doorPos: [-12, 0, 6.75],
    accentHex: '#10b981',
    accentInt: 0x10b981,
    note: 'Toegang tot het souterrain/kelder, de ontbrekende deurdranger (nr. 1) en woning 3HS (batterij-pionier & HR++ plan).',
    featuredUnits: { '3HS': 'house-3h' },
    hasCellarAccess: true,
  },
  {
    id: 'portiek-5-7',
    number: 2,
    leftHouse: 5,
    rightHouse: 7,
    label: '5 & 7',
    shortLabel: 'P2 · 5/7',
    doorX: -9,
    doorPos: [-9, 0, 6.75],
    accentHex: '#38bdf8',
    accentInt: 0x0ea5e9,
    note: 'Het beroemde trappenhuis van het “vuil-water-gevecht” (2021) — later vers geschilderd voor € 67.056,25.',
    featuredUnits: {},
  },
  {
    id: 'portiek-9-11',
    number: 3,
    leftHouse: 9,
    rightHouse: 11,
    label: '9 & 11',
    shortLabel: 'P3 · 9/11',
    doorX: -6,
    doorPos: [-6, 0, 6.75],
    accentHex: '#94a3b8',
    accentInt: 0x64748b,
    note: 'Rustig middenportiek: de bewoners wachten geduldig tot de bergingen en VanMoofs worden opgeruimd.',
    featuredUnits: {},
  },
  {
    id: 'portiek-13-15',
    number: 4,
    leftHouse: 13,
    rightHouse: 15,
    label: '13 & 15',
    shortLabel: 'P4 · 13/15',
    doorX: -3,
    doorPos: [-3, 0, 6.75],
    accentHex: '#38bdf8',
    accentInt: 0x0ea5e9,
    note: 'Locatie van de geldige Tweede ALV (2019), gerenoveerde standleiding (2020) en 13-1 (Niko & Vilma).',
    featuredUnits: { '13-1': 'house-13-1' },
  },
  {
    id: 'portiek-17-19',
    number: 5,
    leftHouse: 17,
    rightHouse: 19,
    label: '17 & 19',
    shortLabel: 'P5 · 17/19',
    doorX: 0,
    doorPos: [0, 0, 6.75],
    accentHex: '#94a3b8',
    accentInt: 0x64748b,
    note: 'Midden in het blok! De bewoners kijken hier schuin naar het dak van nr. 23-1.',
    featuredUnits: {},
  },
  {
    id: 'portiek-21-23',
    number: 6,
    leftHouse: 21,
    rightHouse: 23,
    label: '21 & 23',
    shortLabel: 'P6 · 21/23',
    doorX: 3,
    doorPos: [3, 0, 6.75],
    accentHex: '#f59e0b',
    accentInt: 0xf59e0b,
    note: 'Het hart van het dossier! Woning 23-1 op de 1e verdieping heeft 7 echte inspectiefoto’s klaarliggen.',
    featuredUnits: { '23-1': 'house-23-1' },
  },
  {
    id: 'portiek-25-27',
    number: 7,
    leftHouse: 25,
    rightHouse: 27,
    label: '25 & 27',
    shortLabel: 'P7 · 25/27',
    doorX: 6,
    doorPos: [6, 0, 6.75],
    accentHex: '#94a3b8',
    accentInt: 0x64748b,
    note: 'Hier werd de standleiding al in 2020 gerenoveerd met de BRAWO-liner® kousmethode.',
    featuredUnits: {},
  },
  {
    id: 'portiek-29-31',
    number: 8,
    leftHouse: 29,
    rightHouse: 31,
    label: '29 & 31',
    shortLabel: 'P8 · 29/31',
    doorX: 9,
    doorPos: [9, 0, 6.75],
    accentHex: '#22c55e',
    accentInt: 0x22c55e,
    note: 'Thuisbasis van Buurman 31-1 — bekend van de omgekeerde CV-ketel en “achteraf direct akkoord”.',
    featuredUnits: { '31-1': 'house-31-1' },
  },
  {
    id: 'portiek-33-35',
    number: 9,
    leftHouse: 33,
    rightHouse: 35,
    label: '33 & 35',
    shortLabel: 'P9 · 33/35',
    doorX: 12,
    doorPos: [12, 0, 6.75],
    accentHex: '#f43f5e',
    accentInt: 0xf43f5e,
    note: 'Eerste standleidingsegment (2017), referentie 33HS, afgewezen dakterras en TC-Kamer 35-3.',
    featuredUnits: { '35-3': 'house-35-3' },
  },
];

const PORTIEK_BY_ID: Record<PortiekId, PortiekDefinition> = LUCELLESTRAAT_PORTIEKEN.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<PortiekId, PortiekDefinition>
);

const BUILDING_ENTRANCES: BuildingEntranceConfig[] = [
  {
    id: 'souterrain',
    shortLabel: 'Kelder (-1)',
    floorBadge: '-1',
    title: 'Souterrain & Kelder',
    subtitle: 'Bergingen, VanMoofs, 0-Watt lamp & kruipruimte',
    portiekId: 'portiek-1-3',
    addressLabel: 'Onder 1–35',
    doorPos: [-12, 0, 6.75],
    doorX: -12,
    signLine1: 'KELDER & SOUTERRAIN',
    signLine2: 'BERGINGEN · KRUIPRUIMTE [E]',
    accentHex: '#10b981',
    accentInt: 0x10b981,
    bgGradient: 'from-emerald-950 via-slate-950 to-black',
    residentName: 'Beheerder (0 Watt budget)',
    quote: '“Licht in de berging mag! Alleen geen elektriciteit van de VvE.”',
    kind: 'cellar',
  },
  {
    id: 'house-3h',
    shortLabel: '3HS',
    floorBadge: 'HS',
    title: 'Woning 3HS — Batterij-pionier',
    subtitle: 'Portiek 1 (1/3) · Hometrainer-dynamo & HR++',
    portiekId: 'portiek-1-3',
    addressLabel: 'Portiek 1 · 3HS',
    doorPos: [-12, 0, 6.75],
    doorX: -12,
    signLine1: 'ENTREE NR. 3HS',
    signLine2: 'PORTIEK 1 (1 & 3) [E]',
    accentHex: '#a855f7',
    accentInt: 0xa855f7,
    bgGradient: 'from-purple-950 via-slate-950 to-black',
    residentName: 'Bewoner 3HS',
    quote: '“Ik trap even twee rondjes, dan zie je de koelkast weer!”',
    kind: 'apartment',
  },
  {
    id: 'house-13-1',
    shortLabel: '13-1',
    floorBadge: '1e',
    title: 'Woning 13-1 — Niko & Vilma',
    subtitle: 'Portiek 4 (13/15) · Ventilatie Ø 150 mm',
    portiekId: 'portiek-13-15',
    addressLabel: 'Portiek 4 · 13-1',
    doorPos: [-3, 0, 6.75],
    doorX: -3,
    signLine1: 'ENTREE NR. 13-1',
    signLine2: 'PORTIEK 4 (13 & 15) [E]',
    accentHex: '#38bdf8',
    accentInt: 0x0ea5e9,
    bgGradient: 'from-sky-950 via-slate-900 to-slate-950',
    residentName: 'Niko & Vilma',
    quote: '“Wij leverden gewoon een bouwtekening in. Unaniem akkoord!”',
    kind: 'apartment',
  },
  {
    id: 'house-23-1',
    shortLabel: '23-1',
    floorBadge: '1e',
    title: 'Woning 23-1 — Dossierwoning',
    subtitle: 'Portiek 6 (21/23) · 7 echte schadefoto’s',
    portiekId: 'portiek-21-23',
    addressLabel: 'Portiek 6 · 23-1',
    doorPos: [3, 0, 6.75],
    doorX: 3,
    signLine1: 'ENTREE NR. 23-1',
    signLine2: 'PORTIEK 6 (21 & 23) [E]',
    accentHex: '#f59e0b',
    accentInt: 0xf59e0b,
    bgGradient: 'from-amber-950 via-slate-950 to-black',
    residentName: 'Dossier-eigenaar 23-1',
    quote: '“Op dit moment geen gebreken? Loop maar even mee naar binnen…”',
    kind: 'photos',
  },
  {
    id: 'house-31-1',
    shortLabel: '31-1',
    floorBadge: '1e',
    title: 'Woning 31-1 — Geluksvogel',
    subtitle: 'Portiek 8 (29/31) · Omgekeerde CV-ketel',
    portiekId: 'portiek-29-31',
    addressLabel: 'Portiek 8 · 31-1',
    doorPos: [9, 0, 6.75],
    doorX: 9,
    signLine1: 'ENTREE NR. 31-1',
    signLine2: 'PORTIEK 8 (29 & 31) [E]',
    accentHex: '#22c55e',
    accentInt: 0x22c55e,
    bgGradient: 'from-green-950 via-slate-900 to-slate-950',
    residentName: 'Buurman 31-1',
    quote: '“Gewoon lief vragen bij de rondvraag, werkt als een trein!”',
    kind: 'apartment',
  },
  {
    id: 'house-35-3',
    shortLabel: '35-3',
    floorBadge: '3e',
    title: 'Woning 35-3 — TC & Archief',
    subtitle: 'Portiek 9 (33/35) · Lege stoel & Ctrl+V-printer',
    portiekId: 'portiek-33-35',
    addressLabel: 'Portiek 9 · 35-3',
    doorPos: [12, 0, 6.75],
    doorX: 12,
    signLine1: 'ENTREE NR. 35-3',
    signLine2: 'PORTIEK 9 (33 & 35) [E]',
    accentHex: '#f43f5e',
    accentInt: 0xf43f5e,
    bgGradient: 'from-rose-950 via-slate-950 to-black',
    residentName: 'Technische Commissie / JVB',
    quote: '“Alles staat op de website. Niet onderaan de brief kijken.”',
    kind: 'apartment',
  },
];

export const ENTRANCE_BY_ID: Record<InteriorUnitId, BuildingEntranceConfig> =
  BUILDING_ENTRANCES.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<InteriorUnitId, BuildingEntranceConfig>);

export function isPortiekId(id: BuildingEntranceId): id is PortiekId {
  return id.startsWith('portiek-');
}

export function getPortiekForEntrance(id: BuildingEntranceId): PortiekDefinition {
  if (isPortiekId(id)) return PORTIEK_BY_ID[id];
  return PORTIEK_BY_ID[ENTRANCE_BY_ID[id].portiekId];
}

const GENERIC_INTERCOM_LINES = [
  '“Wie is daar? Als het Geert is met een volmacht: we zijn niet thuis!”',
  '“Momentje… we zijn even de website aan het verversen of de notulen er al staan.”',
  '“Kraak… ja hoor, loop maar door naar het dak of de kelder!”',
  '“Sorry, mijn deurdranger doet raar. O nee, die hadden we helemaal niet!”',
  '“Stuur maar een e-mail — nummer alle vragen wel even als ‘1.’ hè!”',
  '“We zitten midden in een discussie over de 40… eh… 85 VanMoofs beneden.”',
];

export function getIntercomReply(address: string, portiek: PortiekDefinition): string {
  if (address === '1HS') {
    return '“TRING! Hallo! Let bij het naar buiten gaan even op de voordeur — die deurdranger komt vast in 2034!”';
  }
  if (address === '33HS') {
    return '“TRING! Ja, ons HR++-glas was inderdaad het grote voorbeeld voor 3HS! Fijn dat jullie even aanbellen.”';
  }
  if (address === '23-2' || address === '23-3') {
    return '“TRING! Wij wonen recht boven 23-1. Geloof me: die schacht en dat dak hoor je hier in de regen ook!”';
  }
  if (address === '21-1' || address === '21HS') {
    return '“TRING! Buren van 23-1! Succes met de foto’s — als JVB langskomt houden we de deur wel open.”';
  }
  if (portiek.number === 2) {
    return `“TRING! (${address}) Hier herinnert iedereen zich nog het legendarische vuil-water-gevecht van 2021!”`;
  }
  if (portiek.number === 4 && address !== '13-1') {
    return `“TRING! (${address}) Wij hebben de Tweede ALV van 2019 gewoon hier in het trappenhuis beleefd.”`;
  }
  if (portiek.number === 7) {
    return `“TRING! (${address}) Onze BRAWO-liner standleiding uit 2020 zit er nog strak in!”`;
  }
  if (portiek.number === 9 && address !== '35-3') {
    return `“TRING! (${address}) Bij ons begon de standleidingrenovatie al in mei 2017. De rest wacht nog…”`;
  }
  let hash = 0;
  for (let i = 0; i < address.length; i++) {
    hash = (hash * 31 + address.charCodeAt(i)) >>> 0;
  }
  return `“TRING! (${address}) ${GENERIC_INTERCOM_LINES[hash % GENERIC_INTERCOM_LINES.length].replace(/^“|”$/g, '')}”`;
}

export const BUILDING_ROOMS: Record<Exclude<InteriorUnitId, 'house-23-1'>, BuildingRoom[]> = {
  souterrain: [
    {
      id: 'kelder-berging',
      name: '1. Bergingengang',
      subtitle: 'Fietsenkelder, dozen & 0-Watt lamp',
      theme: 'berging',
      ambiance: 'Koud beton, natte fietsbanden en één dappere batterijlamp.',
      darkByDefault: true,
      hotspots: [
        {
          id: 'kelder-vanmoofs',
          label: 'Berg VanMoofs',
          x: 22,
          y: 66,
          icon: 'bike',
          title: '40 of 85 VanMoof-fietsen?',
          badge: 'SOU · NOTULEN 2025',
          detail:
            'In de krappe gang staan tientallen verlaten e-bikes tegen elkaar gepropt. In de stukken wisselt het aantal mysterieus tussen 40 en 85 stuks.',
          sarcasm: 'TRING-TRING! Even tellen… 39, 40, eh… de rest is digitaal geparkeerd op de website!',
          sound: 'bell',
          points: 20,
        },
        {
          id: 'kelder-lamp',
          label: '0-Watt Bergingslamp',
          x: 52,
          y: 22,
          icon: 'lamp',
          title: '“Lamp mag — stroom niet!”',
          badge: 'ALV 9 DEC 2026 · PUNT 8',
          detail:
            'Bewoners mogen volgens de ALV een lamp ophangen in hun berging, zolang deze maar géén enkele watt VvE-elektriciteit verbruikt.',
          sarcasm: 'KLIK! Op pure goede wil en een half-lege penlite straalt hij 0,04 lumen uit.',
          sound: 'switch',
          points: 20,
        },
        {
          id: 'kelder-dozen',
          label: 'Geblokkeerde dozen',
          x: 76,
          y: 68,
          icon: 'box',
          title: 'Vluchtroute vol karton',
          badge: 'ACTIEPUNT · BERGING #14',
          detail:
            'Stapels natte verhuisdozen blokkeren de doorgang naar de nooduitgang. De bezem is al sinds 2021 “in bestelling”.',
          sarcasm: 'Brandveiligheid? Nee joh, dat karton absorbeert juist het lekwater!',
          sound: 'pop',
          points: 15,
        },
      ],
    },
    {
      id: 'kelder-meterkast',
      name: '2. Meterkast & Buizen',
      subtitle: 'Hoofdleidingen, 0,00 kWh & oud archief',
      theme: 'meterkast',
      ambiance: 'Zacht gedruppel, roestig gietijzer en geur van oud papier.',
      darkByDefault: true,
      hotspots: [
        {
          id: 'kelder-standleiding',
          label: 'Lekkende standleiding',
          x: 30,
          y: 48,
          icon: 'pipe',
          title: 'Gietijzeren slagader (1930s)',
          badge: 'LEKKAGE · GRONDLAAG',
          detail:
            'Onder de woningen komt dezelfde oude standleiding uit als bij 23-1. De emmer eronder wordt trouw elk jaar een keer in de notulen genoemd.',
          sarcasm: 'PLOP… PLOP… Dit geluid is inmiddels beschermd dorpsgezicht in de Lucellestraat.',
          sound: 'drip',
          points: 20,
        },
        {
          id: 'kelder-afsluiter',
          label: 'Geheimzinnige afsluiter',
          x: 56,
          y: 62,
          icon: 'valve',
          title: '“NIET DRAAIEN — 2019”',
          badge: 'TECHNISCH ARCHIEF',
          detail:
            'Een verroeste rode kraan met een vergeeld label uit 2019. Niemand weet nog of deze voor water, verwarming of het quorum is.',
          sarcasm: 'Draai je hem dicht, dan valt de hele jaarrekening van blz. 4 in het water.',
          sound: 'switch',
          points: 15,
        },
        {
          id: 'kelder-offerte',
          label: 'Natte map E&E 2020',
          x: 78,
          y: 38,
          icon: 'doc',
          title: 'Offerte E&E EE2020004 (2020)',
          badge: 'DOSSIER · ARCHIEF',
          detail:
            'Op een vochtige plank ligt een vergeten offerte uit mei 2020 — jarenlang bleef structureel dak- en gevelherstel op de plank liggen.',
          sarcasm: 'Zes jaar gerijpt in de kelder. Nu met extra schimmelrandje!',
          sound: 'paper',
          points: 20,
        },
      ],
    },
    {
      id: 'kelder-kruipruimte',
      name: '3. Kruipruimte',
      subtitle: 'Fundering recht onder woning 23-1',
      theme: 'kruipruimte',
      ambiance: 'Bukken! Hier zie je de achterkant van alle beloftes.',
      darkByDefault: true,
      hotspots: [
        {
          id: 'kelder-baksteen',
          label: 'Rode baksteen (onderkant)',
          x: 42,
          y: 32,
          icon: 'brick',
          title: 'Zicht op de beroemde schacht',
          badge: 'BEWIJS · ONDERZIJDE 23-1',
          detail:
            'Zelfs van onderaf in de kruipruimte zie je vochtsporen langs de muur rond de losse baksteenconstructie van nr. 23-1.',
          sarcasm: 'Van boven: “vakkundig herstel”. Van onderen: zwaartekracht wint altijd!',
          photoSrc: assetUrl('/assets/aistudio/IMG_6829_296e93d1.JPG'),
          photoCaption: 'Vergelijkingsfoto schacht 23-1: gietijzeren leiding, groene schuimflarden en losse rode baksteen.',
          sound: 'stamp',
          points: 25,
        },
        {
          id: 'kelder-klembord',
          label: 'Vergeten klembord',
          x: 72,
          y: 72,
          icon: 'doc',
          title: 'Klembord: “Geen gebreken”',
          badge: 'VONDST · KRUIPRUIMTE',
          detail:
            'Een keurig geplastificeerde sticker in het stof: “Op dit moment geen gebreken waargenomen.” Datumveld bewust leeg gelaten.',
          sarcasm: 'Handig! Die plakken we gewoon op elk nat plafond in de hele straat.',
          sound: 'paper',
          points: 20,
        },
      ],
    },
  ],
  'house-13-1': [
    {
      id: '131-badkamer',
      name: '1. Badkamer & Ventilatie',
      subtitle: 'De gevierde Ø 150 mm RVS gevelkap',
      theme: 'scandi131',
      ambiance: 'Frisse lucht, strakke tegels en een winnende bouwtekening.',
      hotspots: [
        {
          id: '131-fan',
          label: 'RVS Gevelkap Ø 150 mm',
          x: 34,
          y: 34,
          icon: 'fan',
          title: 'Badkamerventilatie (Optie 1 & 2)',
          badge: 'INGEKOMEN STUK 13-1',
          detail:
            'Niko & Vilma dienden netjes twee opties met bouwtekening in. Op de ALV kregen ze constructief gehoor en bijval.',
          sarcasm: 'Zoeffff! Het ruikt hier naar gezonde ventilatie én gelijke behandeling… oké, dat eerste vooral.',
          photoSrc: assetUrl('/assets/aistudio/Ingekomen_stuk_13-1_Foto_6510ea8c.png'),
          photoCaption: 'Echte bijlage uit het dossier: Ingekomen stuk 13-1 badkamerventilatie.',
          sound: 'pop',
          points: 20,
        },
        {
          id: '131-tekening',
          label: 'Goedgekeurde tekening',
          x: 68,
          y: 52,
          icon: 'doc',
          title: 'Keurig dossier met tekening',
          badge: 'ALV 2026 · METEN MET 2 MATEN',
          detail:
            'Vergelijk de respons met 23-1: waar 13-1 direct inhoudelijk wordt besproken, kreeg 23-1 vooral ontwijkende opmerkingen.',
          sarcasm: 'Pro-tip voor 23-1: schrijf de volgende keer gewoon “13-1” op de envelop!',
          sound: 'paper',
          points: 20,
        },
      ],
    },
    {
      id: '131-hal',
      name: '2. Woonkamer & Deurdranger',
      subtitle: 'Uitzicht op de voordeur & burenpost',
      theme: 'scandi131',
      ambiance: 'Koffie op tafel en een notitieblok vol VvE-verbazing.',
      hotspots: [
        {
          id: '131-brief',
          label: 'Volmacht-memo',
          x: 48,
          y: 66,
          icon: 'key',
          title: '“Onze naam op een volmacht?”',
          badge: 'QUORUM · CHECKLIST',
          detail:
            'Op tafel ligt een briefje om toch maar even de presentielijst en volmachten van 9 december 2026 na te vragen.',
          sarcasm: 'Altijd handig om zelf bij te houden of je eigenlijk wel “gestemd” hebt!',
          sound: 'stamp',
          points: 15,
        },
      ],
    },
  ],
  'house-3h': [
    {
      id: '3h-energie',
      name: '1. Hometrainer-Hoek',
      subtitle: 'Groene stroom voor de bergingslamp',
      theme: 'battery3h',
      ambiance: 'Zacht gezoem van trappers en een knipperend peertje.',
      hotspots: [
        {
          id: '3h-dynamo',
          label: 'Hometrainer & lamp',
          x: 36,
          y: 58,
          icon: 'battery',
          title: '100% Eigen Stroomvoorziening',
          badge: 'PIONIER · 0 WATT VvE',
          detail:
            'Bewoner 3HS fietst elke avond drie kilometer om het lampje in de berging op te laden zonder een cent VvE-stroom aan te raken.',
          sarcasm: 'Conditie top, licht matig, penningmeester dolgelukkig!',
          sound: 'switch',
          points: 20,
        },
        {
          id: '3h-batterijen',
          label: 'Doos met 12 AA’s',
          x: 70,
          y: 44,
          icon: 'lamp',
          title: 'Fluweelzachte batterijkist',
          badge: 'BACK-UP PLAN',
          detail:
            'Voor de wintermaanden ligt een heilig bewaard doosje AA-batterijen klaar. “Noodverlichting” volgens de duurzaamheidscommissie.',
          sarcasm: 'Tip: bij 200 volt zelf opwekken mag je misschien eindelijk een stekkerdoos huren.',
          sound: 'pop',
          points: 15,
        },
      ],
    },
    {
      id: '3h-kozijn',
      name: '2. Raam & HR++ Hoek',
      subtitle: 'Isolatieplan op eigen kosten',
      theme: 'battery3h',
      ambiance: 'Avondlicht over de binnentuin, dubbelglas op schragen.',
      hotspots: [
        {
          id: '3h-hrpp',
          label: 'HR++ Monsterstuk',
          x: 52,
          y: 38,
          icon: 'doc',
          title: 'Ingekomen stuk 3HS (ref. 33HS)',
          badge: 'DUURZAAMHEID',
          detail:
            'Netjes ingediend verzoek voor kozijnisolatie en HR++ glas op eigen kosten. Schuift vlotjes door naar de duurzaamheidscommissie.',
          sarcasm: '“Goed punt! Ik schuif hem door!” — de officiële VvE-sport van het decennium.',
          sound: 'paper',
          points: 20,
        },
      ],
    },
  ],
  'house-31-1': [
    {
      id: '311-keuken',
      name: '1. Keuken & CV-Muur',
      subtitle: 'De legendarische omgekeerde ketel',
      theme: 'lucky311',
      ambiance: 'Zonnige muren, warme thee en een verdacht soepel bestuur.',
      hotspots: [
        {
          id: '311-ketel',
          label: 'Omgekeerde CV-ketel',
          x: 34,
          y: 40,
          icon: 'boiler',
          title: 'CV-ketel achteraf direct akkoord!',
          badge: 'PRECEDENT · 31-1',
          detail:
            'Zelfs een verplaatste CV-ketel kreeg bij 31-1 achteraf direct toestemming tijdens de rondvraag. Voor 23-1 golden plots hele andere spelregels.',
          sarcasm: 'Gouden strik erop! “Prima hoor, doen meer mensen!”',
          sound: 'bell',
          points: 20,
        },
        {
          id: '311-wespen',
          label: 'Potje “Wespen 2018”',
          x: 72,
          y: 62,
          icon: 'box',
          title: 'Souvenir van de wespenplaag',
          badge: 'ARCHIEF · 2018',
          detail:
            'Op de vensterbank staat een nostalgisch glazen potje uit het beroemde wespenjaar 2018 — inclusief knip- en plaknotulen.',
          sarcasm: 'Bzzz! Die wespen hadden sneller door hoe het dak werkte dan de beheerder.',
          sound: 'pop',
          points: 15,
        },
      ],
    },
    {
      id: '311-galerie',
      name: '2. Woonkamer-Galerie',
      subtitle: 'Moderne kunst uit de notulen',
      theme: 'lucky311',
      ambiance: 'Een strak witte lijst aan de muur trekt meteen alle aandacht.',
      hotspots: [
        {
          id: '311-blz4',
          label: 'Ingelijste lege blz. 4',
          x: 52,
          y: 36,
          icon: 'art',
          title: '“Notulen Bladzijde 4 — Zonder Titel”',
          badge: 'MINIMALISTISCHE KUNST',
          detail:
            'Een volledig leeg wit vel in een dure eikenhouten lijst: exacte replica van de blanco bladzijde 4 uit de officiële VvE-notulen.',
          sarcasm: 'Taxatiewaarde: € 75.000 (of ongeveer één schatting voor dakherstel).',
          sound: 'stamp',
          points: 20,
        },
      ],
    },
  ],
  'house-35-3': [
    {
      id: '353-tc',
      name: '1. TC-Kamer',
      subtitle: 'De beroemde lege stoel & kalender',
      theme: 'tc353',
      ambiance: 'Tikkende klok, stapels mappen en één opvallend lege bureaustoel.',
      hotspots: [
        {
          id: '353-stoel',
          label: 'Lege bureaustoel',
          x: 30,
          y: 62,
          icon: 'chair',
          title: 'Stoel van (medewerker kantoor)',
          badge: 'VACANT SINDS 2025',
          detail:
            'Brieven verwijzen vrolijk naar “(medewerker kantoor)”. De stoel staat hier al maanden geduldig te wachten tot iemand het haakje invult.',
          sarcasm: 'Hij is even koffie halen. Begonnen in maart 2025.',
          sound: 'pop',
          points: 20,
        },
        {
          id: '353-kalender',
          label: 'Tijdreis-kalender',
          x: 68,
          y: 32,
          icon: 'calendar',
          title: '24 dec: “11 jan 2027 al geweest!”',
          badge: 'TIJDREIS · BRIEVEN',
          detail:
            'Op de muurkalender staat 11 januari 2027 al in december met dikke rode stift doorgekruist als “afgeronde vergadering”.',
          sarcasm: 'Handig man, zo’n glazen bol bij het uitschrijven van een stemming!',
          sound: 'stamp',
          points: 20,
        },
      ],
    },
    {
      id: '353-archief',
      name: '2. Kopieer-Plak Kantoor',
      subtitle: 'Printer, handtekeningen & eigendomsschema',
      theme: 'tc353',
      ambiance: 'Warme toner, ronkende printer en de eeuwige Ctrl+V-knop.',
      hotspots: [
        {
          id: '353-printer',
          label: 'Ctrl+V Handtekeningenprinter',
          x: 36,
          y: 56,
          icon: 'printer',
          title: 'Kop: Geert · Onderkant: Justen!',
          badge: 'BRIEF 22 DEC 2026',
          detail:
            'De printer spuugt brieven uit waarop bovenaan staat dat Justen hier niet meer werkt, terwijl hij ze onderaan toch weer vriendelijk ondertekent.',
          sarcasm: 'BRRRRT! Niemand kan tippen aan de werkethiek van een oud e-mailsjabloon.',
          sound: 'paper',
          points: 20,
        },
        {
          id: '353-schema',
          label: 'Eigendomsschema aan muur',
          x: 70,
          y: 36,
          icon: 'doc',
          title: 'Eigendom & Bestuur Lucellestraat',
          badge: 'UBO · FORENSISCH OVERZICHT',
          detail:
            'Een keurige poster met het overzicht van eigendom en bestuur rond Lucellestraat 1–35.',
          sarcasm: 'Kijk maar rustig mee — als de stemmen kloppen, past iedereen op één blaadje!',
          photoSrc: assetUrl('/assets/aistudio/Eigendom_en_bestuur_VvE_Lucellestraat_a867add6.png'),
          photoCaption: 'Dossierdiagram: Eigendom en bestuur VvE Lucellestraat.',
          sound: 'stamp',
          points: 25,
        },
      ],
    },
  ],
};

export const ALL_INTERIOR_CLUE_IDS: string[] = Object.values(BUILDING_ROOMS).flatMap((rooms) =>
  rooms.flatMap((room) => room.hotspots.map((h) => h.id))
);

export function getUnitClueIds(entranceId: Exclude<InteriorUnitId, 'house-23-1'>): string[] {
  return BUILDING_ROOMS[entranceId].flatMap((room) => room.hotspots.map((h) => h.id));
}
