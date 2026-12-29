export type NpcKind = 'bewoner' | 'beheerder' | 'spook';

export interface NpcWaypoint {
  x: number;
  z: number;
}

export interface NpcDefinition {
  id: string;
  name: string;
  role: string;
  kind: NpcKind;
  coatColor: number;
  pantsColor: number;
  accentColor: number; // tie / scarf / cap
  hairColor: number;
  skinColor: number;
  hat?: 'cap' | 'beret' | 'none' | 'glasses';
  prop?: 'stamp' | 'lamp' | 'bread' | 'boiler' | 'briefcase' | 'clipboard';
  speed: number;
  waypoints: NpcWaypoint[];
  quotes: string[];
  /** If true, NPC teleports near the player and pops up unexpectedly! */
  popup: boolean;
  /** Offset from top of head for crisp speech bubble */
  headHeight: number;
  /** Badge hex color for the speech bubble header */
  badgeColor: string;
}

export const WORLD_NPCS: NpcDefinition[] = [
  {
    id: 'bewoner-31-1',
    name: 'Buurman 31-1',
    role: 'Geluksvogel',
    kind: 'bewoner',
    coatColor: 0x15803d,
    pantsColor: 0x1f2937,
    accentColor: 0xfde047,
    hairColor: 0x451a03,
    skinColor: 0xf0c9a5,
    hat: 'cap',
    prop: 'boiler',
    speed: 1.85,
    waypoints: [
      { x: 4.5, z: 9.0 },
      { x: 11.2, z: 9.2 },
      { x: 11.8, z: 12.2 },
      { x: 5.2, z: 11.9 },
    ],
    quotes: [
      'CV-ketel gewoon verplaatst hoor! Achteraf direct akkoord! Haha!',
      'Geen idee waarom 23-1 niks krijgt, ik vroeg het gewoon lief bij de rondvraag!',
      'Mijn ketel hangt op z’n kop, voorzitter zei: prima, doen meer mensen!',
      'Heb je die lege blz. 4 gezien? Moderne kunst van de notulist!',
      'Psst… wil je mijn achteraf-toestemming lenen?',
    ],
    popup: false,
    headHeight: 2.25,
    badgeColor: '#15803d',
  },
  {
    id: 'bewoner-13-1',
    name: 'Buren 13-1',
    role: 'Ventilatie-fan',
    kind: 'bewoner',
    coatColor: 0x0284c7,
    pantsColor: 0x334155,
    accentColor: 0xf8fafc,
    hairColor: 0x713f12,
    skinColor: 0xe6b896,
    hat: 'none',
    prop: 'clipboard',
    speed: 2.05,
    waypoints: [
      { x: -13.0, z: 8.8 },
      { x: -6.5, z: 8.8 },
      { x: -6.2, z: 12.0 },
      { x: -12.6, z: 11.8 },
    ],
    quotes: [
      'Unaniem ja voor ons onderzoek! Sorry 23-1, verkeerde huisnummer!',
      'Ik hoorde weer fietsen in het souterrain… waren het 85 of 40 VanMoofs?',
      'Onze deurdranger bij nr. 1? Die komt vast in 2034!',
      'De schoonmaker? Die woont volgens mij op “de website”!',
      'Hé, ik zie mijn naam op een volmacht die ik nooit tekende… grapje!',
    ],
    popup: false,
    headHeight: 2.25,
    badgeColor: '#0284c7',
  },
  {
    id: 'bewoner-3h',
    name: 'Bewoner 3H',
    role: 'Batterij-pionier',
    kind: 'bewoner',
    coatColor: 0x7e22ce,
    pantsColor: 0x1e293b,
    accentColor: 0xf59e0b,
    hairColor: 0x111827,
    skinColor: 0xdca884,
    hat: 'glasses',
    prop: 'lamp',
    speed: 1.7,
    waypoints: [
      { x: -3.2, z: 8.6 },
      { x: 3.4, z: 8.6 },
      { x: 3.8, z: 11.6 },
      { x: -3.0, z: 11.4 },
    ],
    quotes: [
      'Lamp in de berging! Ik trap gewoon op mijn hometrainer voor licht!',
      '0 Watt VvE-stroom! Ik heb 12 AA-batterijen in m’n broekzak!',
      'Kozijnen vervangen? “Goed punt voor de duurzaamheidscommissie!”',
      'Wil je een waxinelichtje lenen? Alleen niet te dicht bij de gangspullen!',
      'Volgens de voorzitter mag mijn glas erin… op eigen risico en kosten!',
    ],
    popup: false,
    headHeight: 2.25,
    badgeColor: '#7e22ce',
  },
  {
    id: 'bewoner-meeuw',
    name: 'Mevrouw Meeuw',
    role: 'Dak-watcher',
    kind: 'bewoner',
    coatColor: 0xbe123c,
    pantsColor: 0x1f2937,
    accentColor: 0xfecdd3,
    hairColor: 0x9ca3af,
    skinColor: 0xf1ccb0,
    hat: 'beret',
    prop: 'bread',
    speed: 1.65,
    waypoints: [
      { x: -7.5, z: 3.6 },
      { x: 6.5, z: 3.8 },
      { x: 6.2, z: -2.0 },
      { x: -6.8, z: -2.2 },
    ],
    quotes: [
      'Kraak! Geen zorgen, dit dak is pas binnen 1 jaar kapot!',
      'Slachtafval voor de meeuwen? Nee joh, dat was in 2022!',
      'Pas op voor die schoorsteen — die lekt al sinds 2021 met karakter!',
      'Portiek 5/7 had ooit een vuil-water-gevecht. Ik miste alles!',
      'Ik hoorde dat de VvE-bijdragen “pet” 1 januari 2027 ingaan. Woef!',
    ],
    popup: false,
    headHeight: 2.25,
    badgeColor: '#be123c',
  },
  {
    id: 'jvb-bolsenbroek',
    name: 'G. Bolsenbroek (JVB)',
    role: '“Stel mij beschikbaar”',
    kind: 'beheerder',
    coatColor: 0x0f172a,
    pantsColor: 0x0f172a,
    accentColor: 0xdc2626,
    hairColor: 0x94a3b8,
    skinColor: 0xe6bc9a,
    hat: 'glasses',
    prop: 'stamp',
    speed: 2.35,
    waypoints: [
      { x: -0.5, z: 12.2 },
      { x: 4.0, z: 12.6 },
      { x: -4.8, z: 12.5 },
    ],
    quotes: [
      'BOE! Alles staat op de website. Prettige dag verder!',
      'Goed punt! Ik schuif hem door naar de duurzaamheidscommissie!',
      'Met algemene stemmen… VERWORPEN! *KLAP!*',
      'Wij hebben geen stem. Alleen een héle grote rode stempel!',
      'Bladzijde 4 van de notulen? Die is bewust minimalistisch leeg!',
      'Uw verzoek? Binnen 2 jaar herstel met voor- en nafoto’s, graag!',
      'Excuseer ons voor Justen — hij werkt hier niet meer! (Oeps, niet naar 22 dec kijken.)',
      'Mailkop: ikzelf! Handtekening onderaan: Justen! Kopieer-plakken is óók een vak!',
      'De bijdragen gaan “pet” 1 januari 2027 in. Geen typefout, is beleid!',
      '24 december alvast schrijven dat de vergadering van 11 januari “geweest” is — lekker vooruitwerken!',
      '€ 392,48 twee keer uitbetalen op één dag? Da’s gewoon creatief boekhouden!',
      'Drie vragen in één mail? Ik nummer ze in Word alle drie als “1.”, klaar!',
      'Heeft u al gebeld met (medewerker kantoor)? Zijn stoel staat sinds 2025 leeg bij hek nr. 1!',
    ],
    popup: true,
    headHeight: 2.38,
    badgeColor: '#b91c1c',
  },
  {
    id: 'jvb-justen',
    name: 'Justen van Leeuwen',
    role: 'Ex-medewerker (Verkeerd briefpapier!)',
    kind: 'spook',
    coatColor: 0x0f766e,
    pantsColor: 0x134e4a,
    accentColor: 0xfbbf24,
    hairColor: 0x3f2e21,
    skinColor: 0xead0b8,
    hat: 'glasses',
    prop: 'briefcase',
    speed: 2.6,
    waypoints: [
      { x: -4.0, z: 0.4 },
      { x: 4.0, z: 0.6 },
      { x: 0.0, z: -2.8 },
    ],
    quotes: [
      'KOEKOEK! Niet écht terug — Geert pakte gewoon mijn oude briefpapier van 22 december!',
      '9 dec: ontslagen. 22 dec: weer VvE Manager dankzij Geerts sjabloon! Snelle doorstart, hè?',
      'Beloftes gedaan? Ik werk hier niet eens meer… behalve onderaan de uitnodiging!',
      'Geert zette mij bovenaan als zichzelf en onderaan als mij. Teamwork!',
      '€ 75.000 voor het dak? Da’s gewoon… ehm… seizoensslijtage!',
      'Deurdranger op hek nr. 1? Echt waar, morgen geregeld!',
      'Niet op mij letten, ik ben slechts een kopieer-plakfoutje van Geert!',
      'Help, ik sta wéér onderaan de uitnodiging van 22 december! Hoe zet ik Ctrl+V uit?!',
      'Op het dak ligt nog zilveren duct-tape uit 2024 — dat redt die € 75.000 makkelijk!',
      'Mijn contract liep af op 9 dec, maar mijn e-mailhandtekening werkt overuren!',
    ],
    popup: true,
    headHeight: 2.38,
    badgeColor: '#0f766e',
  },
];
