export type QuestCategory = 'dakinspectie' | 'bewijs' | 'actiepunt' | 'verhaal';

export interface WorldItemPhoto {
  src: string;
  caption: string;
}

export interface WorldItemConfig {
  id: string;
  code: string;
  category: QuestCategory;
  year?: string;
  title: string;
  subtitle: string;
  detail: string;
  points: number;
  position: [number, number, number]; // x, y (surface), z
  actionLabel: string;
  photos?: WorldItemPhoto[];
}

export interface HazardConfig {
  id: string;
  label: string;
  type: 'belofte' | 'lekkage';
  position: [number, number, number];
  patrolRadius: number;
  speed: number;
  damage: number;
}

// Playable world bounds & elevation constants
export const BUILDING_BOUNDS = {
  minX: -14,
  maxX: 14,
  minZ: -6,
  maxZ: 6,
  roofY: 6.4,
};

export const WORLD_LIMITS = {
  minX: -24,
  maxX: 24,
  minZ: -18,
  maxZ: 18,
};

// Ramp connecting courtyard (z = 11.5, y = 0) up to roof edge (z = -1.5, y = 6.4) along east side
export const STAIR_RAMP = {
  minX: 14.2,
  maxX: 17.6,
  startZ: 11.5,
  endZ: -1.5,
  bridgeMinX: 13.0,
  bridgeMaxX: 17.6,
  bridgeMinZ: -2.5,
  bridgeMaxZ: 0.5,
};

export const WORLD_ITEMS: WorldItemConfig[] = [
  // 5 Dakinspectie items (Total Top Care 2022 & 2026 + 23-1 € 4.906,36)
  {
    id: 'dak-plooivorming',
    code: 'DAK-01',
    category: 'dakinspectie',
    year: '2026',
    title: 'Kaal bitumen & plooivorming ("Prima staat!")',
    subtitle: 'Rapport TTC 20000132 · 25 nov 2026',
    detail:
      'In 2024 volgens beheerder Van Leeuwen nog "in goede staat", in 2026 plotseling € 75.000 waard wegens doorgeschroefd kaal bitumen en plooivorming. Wonderbaarlijk hoe snel een dak oud wordt!',
    points: 200,
    position: [-8.5, BUILDING_BOUNDS.roofY, -1.5],
    actionLabel: 'Fotografeer dit "prima" dak',
  },
  {
    id: 'dak-daktrim',
    code: 'DAK-02',
    category: 'dakinspectie',
    year: '2026',
    title: 'Verouderde daktrim ("Niet Oke")',
    subtitle: 'Randafwerking noordzijde · Binnen 1 jaar vervangen',
    detail:
      'De huidige daktrim is officieel "Niet Oke". Maar geen paniek: voor maximaal € 75.000 exclusief btw komt er ooit een glimmende aluminium daktrim op.',
    points: 200,
    position: [-2.0, BUILDING_BOUNDS.roofY, -5.0],
    actionLabel: 'Inspecteer daktrim',
  },
  {
    id: 'dak-schoorsteen',
    code: 'DAK-03',
    category: 'dakinspectie',
    year: '2021–2026',
    title: 'Schoorsteen: vijf jaar gerijpt lek',
    subtitle: 'Al sinds 2021 gemeld · Diverse lekkages',
    detail:
      'Al in de ALV van 2 november 2021 werd keurig gewaarschuwd voor lekkende schoorstenen. Na vijf jaar zorgvuldig negeren in 2026 eindelijk weer "Niet Oke" verklaard.',
    points: 200,
    position: [5.5, BUILDING_BOUNDS.roofY, -2.2],
    actionLabel: 'Controleer monumentaal lek',
  },
  {
    id: 'dak-hwa',
    code: 'DAK-04',
    category: 'dakinspectie',
    year: '2022',
    title: 'HWA Stads-/Onderuitloop',
    subtitle: 'Foto 3 (19 dec 2022) · Zolang het niet regent: Oke',
    detail:
      'In 2017 al te klein bevonden, in 2022 en 2026 als "Oke" bestempeld — zolang er geen bladeren, ijs of Nederlandse regenbuien in de buurt komen.',
    points: 150,
    position: [9.8, BUILDING_BOUNDS.roofY, 3.6],
    actionLabel: 'Maak hemelwaterafvoer vrij',
  },
  {
    id: 'dak-gevolgschade',
    code: '23-1',
    category: 'dakinspectie',
    year: '16 nov 2026',
    title: 'Schadedossier 23-1 (€ 4.906,36)',
    subtitle: 'Lengkeek: € 4.513,88 herstel + € 392,48 kosten',
    detail:
      'De ALV noteerde doodleuk dat er "op dit moment geen gebreken" zouden zijn en eiste eerst foto’s. Alsjeblieft: één gapend gat in het rietplafond boven de CV-ketel en diep gescheurd stucwerk naast het kozijn.',
    points: 250,
    position: [-10.8, BUILDING_BOUNDS.roofY, 3.4],
    actionLabel: 'Leg schadefoto’s 23-1 vast',
    photos: [
      {
        src: '/assets/aistudio/IMG_0271_3ad549ca.JPG',
        caption: 'Rietplafond open boven de CV-ketel — tijdelijk "hersteld" met een losse plank en tape.',
      },
      {
        src: '/assets/aistudio/IMG_0281_12e81c02.JPG',
        caption: 'Diepe verticale scheur en afbrokkelend stucwerk direct naast het kozijn.',
      },
      {
        src: '/assets/aistudio/IMG_0280_6e55636d.JPG',
        caption: 'Close-up van de losgekomen pleisterlaag ("op dit moment geen vocht of gebreken").',
      },
    ],
  },

  // 4 Bewijsstukken ex art. 5:126 BW
  {
    id: 'bw-presentielijst',
    code: '5:126-1',
    category: 'bewijs',
    year: '9 dec 2026',
    title: 'Presentielijst bij opening ALV',
    subtitle: '391 van 721 stemmen (54,23% — op papier)',
    detail:
      'De ondertekende presentielijst moet bewijzen of die 391 stemmen er bij opening ook écht zaten, of pas op magische wijze na het openingswoord zijn bijgeteld.',
    points: 300,
    position: [1.5, BUILDING_BOUNDS.roofY, 2.2],
    actionLabel: 'Vorder presentielijst',
  },
  {
    id: 'bw-volmacht',
    code: '5:126-2',
    category: 'bewijs',
    year: '2018 / 2026',
    title: 'De Spookvolmacht + Tijdstempel',
    subtitle: 'RVG Vastgoed / Woonfonds Nederland 5B B.V.',
    detail:
      'Bij opening ter ALV vrolijk melden dat de onmisbare volmacht ontbreekt, maar alle besluiten tóch als "goedgekeurd" notuleren — net als in 2018 bij Woonfonds. Nu graag dat tijdstempel!',
    points: 350,
    position: [-5.2, BUILDING_BOUNDS.roofY, 2.6],
    actionLabel: 'Verzamel spookvolmacht',
  },
  {
    id: 'bw-stemtelling',
    code: '5:126-3',
    category: 'bewijs',
    year: '9 dec 2026',
    title: 'Gespecificeerde stemtellingen',
    subtitle: 'Mét en zonder stemmen grooteigenaar',
    detail:
      'Graag even zwart-op-wit: voor, tegen, blanco en onthoudingen per punt — én de rekensom zonder de mysterieus ingevlogen grooteigenaar-volmacht.',
    points: 300,
    position: [-11.5, 0, 10.2],
    actionLabel: 'Pak stemtelling',
  },
  {
    id: 'bw-kvk',
    code: '5:126-4',
    category: 'bewijs',
    year: '9 dec 2026',
    title: 'KvK-Machtiging Jansen VvE Beheer',
    subtitle: 'Bevoegdheid G. Bolsenbroek & T. Soomers',
    detail:
      'Na de uitgebreide excuses over ex-medewerker Van Leeuwen is een simpele machtiging waaruit blijkt wie de beheerder nu eigenlijk mag vertegenwoordigen toch niet te veel gevraagd?',
    points: 300,
    position: [10.5, 0, 10.8],
    actionLabel: 'Pak KvK-machtiging',
  },

  // 2 Bonus Actiepunten
  {
    id: 'actie-deurdranger',
    code: 'ACT-1',
    category: 'actiepunt',
    year: '2025–2026',
    title: 'Deurdranger hek Nr. 1 ("Wordt opgepakt")',
    subtitle: '26 nov 2025 besloten · Behandeld door: (medewerker kantoor)',
    detail:
      'Na 125 gestolen VanMoofs in 2025 unaniem besloten om een deurdranger te plaatsen. Volgens de actielijst van 9 dec 2026 nog steeds "Vastgelegd" — en let op de functietitel: "Jansen VvE Beheer (Bestuurder/Beheerder) (medewerker kantoor)".',
    points: 200,
    position: [-15.8, 0, 12.2],
    actionLabel: 'Monteer eindelijk deurdranger',
  },
  {
    id: 'actie-berging',
    code: 'ACT-2 · RONDVRAAG',
    category: 'actiepunt',
    year: '9 dec 2026',
    title: 'Lamp in de berging (0 Watt VvE-stroom!)',
    subtitle: 'Notulen punt 8: "Mag, maar geen elektriciteit van de VvE"',
    detail:
      'Letterlijk uit de ALV van 9 december 2026: "De ALV vraagt naar de mogelijkheid voor een lamp in de berging. De voorzitter geeft aan dat dit mag, maar er mag geen elektriciteit van de VvE gebruikt worden." Neem dus vooral een losse AA-batterij, fietsdynamo of kaarsje mee — en ruim de gang erachter gelijk even op!',
    points: 200,
    position: [3.2, 0, 11.4],
    actionLabel: 'Schakel AA-batterijlamp aan',
  },

  // 8 Chronologische Kroniek-verhalen (2016–2026) uit alle 24 PDF-bestanden!
  {
    id: 'story-vanmoof-2025',
    code: 'KRONIEK 2025',
    category: 'verhaal',
    year: '26 nov 2025',
    title: 'Het Mystieke VanMoof-Souterrain (125 fietsen!)',
    subtitle: 'Ingekomen stuk R.A. Vegting · Politie kwam 2x winkelen',
    detail:
      'Blijkbaar fungeerde het souterrain stiekem als distributiecentrum voor gestolen VanMoofs. De politie kwam tweemaal langs: eerst 85 e-bikes afgevoerd, en omdat het zo gezellig was nog eens 40 stuks!',
    points: 150,
    position: [-7.3, 0, 8.2],
    actionLabel: 'Lees VanMoof-dossier (2025)',
  },
  {
    id: 'story-vanleeuwen-2024',
    code: 'KRONIEK 2024',
    category: 'verhaal',
    year: '3 dec 2024',
    title: 'De Grote Verdwijntruc van Van Leeuwen',
    subtitle: '2024: "Dak in goede staat" → 2026: € 75.000 spoed & excuses',
    detail:
      'In 2024 verzekerde J. van Leeuwen dat het dak nog jaren meeging. In 2026 bleek hij "niet meer bij JVB in dienst", volgden plechtige excuses én een factuur van € 75.000. Toch knap.',
    points: 150,
    position: [-1.5, BUILDING_BOUNDS.roofY, -0.5],
    actionLabel: 'Lees dakrapport-wending (2024)',
  },
  {
    id: 'story-meeuwen-2022',
    code: 'KRONIEK 2022',
    category: 'verhaal',
    year: '23 nov 2022',
    title: 'Meeuwen, Slachtafval & Schotels aan de Gevel',
    subtitle: 'Ingekomen stuk dhr. Beijer · Art. 13 Modelreglement',
    detail:
      'Wie had kunnen voorspellen dat het voeren van meeuwen met slachtafval vanaf het balkon ongedierte aantrekt? In 2022 moest de ALV hier zowaar een officieel verbod op aannemen — naast het verbod op gevelschotels.',
    points: 150,
    position: [3.8, BUILDING_BOUNDS.roofY, 5.2],
    actionLabel: 'Inspecteer schotel & meeuw (2022)',
  },
  {
    id: 'story-vuilwater-2021',
    code: 'KRONIEK 2021',
    category: 'verhaal',
    year: '2 nov 2021',
    title: 'Het Vuil-Water-Gevecht in Portiek 5/7',
    subtitle: 'Verzoek mevr. Lankester (LU 7-3) · € 67.056 schilderwerk',
    detail:
      'Volgens de officiële notulen leek het trappenhuis van portiek 5/7 op het strijdtoneel van een "vuil-water-gevecht". Oplossing van de VvE: € 67.056,25 aan vers schilderwerk.',
    points: 150,
    position: [-4.5, 0, 6.7],
    actionLabel: 'Bekijk portiek 5/7 (2021)',
  },
  {
    id: 'story-wespen-2018',
    code: 'KRONIEK 2018',
    category: 'verhaal',
    year: '17 okt 2018',
    title: 'Wespennest 15/17 & Verboden Binnenmuurtjes',
    subtitle: 'Melding dhr. Heijmans · Scheurenonderzoek Hageman',
    detail:
      'Een gezellig wespennest tussen nr. 15 en 17 in de berging (6 nov 2018 geruimd). En uit het echte Hageman-rapport (2019, Dossier 10079) bleek dat naast het verwijderen van niet-dragende binnenwanden vooral corrosie van de stalen liggers in gevels en balkons (o.a. bij 23-I) de scheuren veroorzaakt!',
    points: 150,
    position: [6.8, 0, 6.7],
    actionLabel: 'Bekijk wespennest (2018)',
  },
  {
    id: 'story-ceder-2017',
    code: 'KRONIEK 2017',
    category: 'verhaal',
    year: '9 okt 2017',
    title: 'De Ceder van Granidastraat & Piggelmee-Overpad',
    subtitle: '€ 1.288,65 snoeikosten · Liander-claim zonder bewijs',
    detail:
      '€ 1.288,65 voor één cederboom en een overpad-verdrag voor de "Piggelmee"-woningen. En de schadeclaim tegen Liander wegens verdwenen struiken? Afgewezen omdat niemand een foto had gemaakt.',
    points: 150,
    position: [-19.2, 0, 5.0],
    actionLabel: 'Lees tuin- & cederverhaal (2017)',
  },
  {
    id: 'story-standleiding-2019',
    code: 'KRONIEK 2017–2026',
    category: 'verhaal',
    year: '2017–2026',
    title: 'Standleidingen: Het Eeuwige "Grijze Gebied"',
    subtitle: 'E&E onderzoek (€ 6.000) vs. afwijkende uitvoering',
    detail:
      'Verticaal is van de VvE, horizontaal van de eigenaar, en de bocht ertussen heet officieel "grijs gebied". Al in 2017 begonnen, en negen jaar later vraagt 23-1 nog steeds waarom de uitvoering afwijkt van de offerte.',
    points: 150,
    position: [13.5, 0, 6.8],
    actionLabel: 'Inspecteer standleiding (2019)',
  },
  {
    id: 'story-precedent-2019',
    code: 'KRONIEK 2018–2019',
    category: 'verhaal',
    year: '2018 / 2019',
    title: 'Het Tweede ALV-Precedent (23,72% → 54,23%)',
    subtitle: '14 okt 2019 (171/721) → Tweede ALV 25 nov 2019 (391/721)',
    detail:
      'In 2019 kon de VvE het wél: bij 23,72% opkomst netjes om 11:00 uur in portiek 13/15 een Tweede ALV beleggen! En in 2018 werd een ontbrekende Woonfonds-volmacht keurig in de notulen ontmaskerd.',
    points: 200,
    position: [-5.5, 0, 14.2],
    actionLabel: 'Bekijk juridisch precedent (2019)',
  },
  {
    id: 'story-gebreken-23-1',
    code: 'KRONIEK 23-1',
    category: 'verhaal',
    year: '9 dec 2026',
    title: 'Volgens JVB: "Op dit moment geen gebreken"',
    subtitle: 'Echte foto’s uit Lucellestraat 23-1 vs. de ALV-notulen',
    detail:
      'Letterlijk uit de notulen van 9 dec 2026: "resterende gebreken en vochtproblemen (welke er bij navraag op dit moment niet zijn)". Ondertussen kijk je boven de CV-ketel recht door het rietplafond naar de balklaag en valt het stucwerk naast het kozijn naar beneden.',
    points: 250,
    position: [1.5, 0, 7.6],
    actionLabel: 'Bekijk echte schadefoto’s 23-1',
    photos: [
      {
        src: '/assets/aistudio/IMG_0271_3ad549ca.JPG',
        caption: 'Open plafondgat met zichtbaar riet en balken boven de afgeplakte CV-ketel.',
      },
      {
        src: '/assets/aistudio/IMG_0281_12e81c02.JPG',
        caption: 'Afbladderende verf en diepe muurscheur langs het witte raam-/deurkozijn.',
      },
      {
        src: '/assets/aistudio/IMG_0280_6e55636d.JPG',
        caption: 'Zijaanzicht van de opengebarsten pleisterlaag bij Lucellestraat 23-1.',
      },
    ],
  },
  {
    id: 'story-email-2022',
    code: 'KRONIEK JUL–SEP 2022',
    category: 'verhaal',
    year: '4 jul – 18 sep 2022',
    title: '"Zie de Website" & de Verdwenen Maart-ALV',
    subtitle: 'Renger (23-1) & Coen (35-3, TC) vs. Geert Bolsenbroek (JVB)',
    detail:
      'Op vragen over een Excel-planning voor standleidingen, verduurzaming (F→A zoals aan de overkant) en de begroting antwoordde JVB legendarisch kort: "Wij hebben geen stem" en "Staat op de website." TC-lid Coen Borren (35-3) bevestigde bovendien dat de beloofde extra maart-vergadering over verduurzaming spoorloos was verdwenen — net als de Zonnepanelencommissie.',
    points: 200,
    position: [6.5, 0, 11.4],
    actionLabel: 'Lees e-mailreeks 2022 ("Zie de website")',
  },
  {
    id: 'story-meten-twee-maten-2026',
    code: 'KRONIEK 23-1 VS. DE REST',
    category: 'verhaal',
    year: '9 dec 2026',
    title: '31-1 krijgt achteraf akkoord, 23-1 nul op rekest',
    subtitle: 'Besluitenlijst: 3H, 13-1, 31-1, schoonmaak & "pet 1 jan 2027"',
    detail:
      'Op dezelfde ALV van 9 dec 2026: nr. 31-1 krijgt achteraf gewoon toestemming voor het verplaatsen van de CV-ketel; 13-1 unaniem onderzoek; 3H & kozijnen worden doorgeschoven naar de Duurzaamheidscommissie; schoonmaakklachten? "Programma staat op de website." En uw woning 23-1? Schade € 4.906,36 en onderzoek met overgrote meerderheid weggestemd! (De notulen zelf bevatten zelfs een lege pagina 4 en "pet 1 januari 2027".)',
    points: 250,
    position: [-2.2, 0, 7.6],
    actionLabel: 'Bekijk 23-1 vs. besluitenlijst',
  },
];

export const WORLD_HAZARDS: HazardConfig[] = [
  {
    id: 'haz-belofte-1',
    label: 'Loze belofte ("Komt helemaal goed" - Van Leeuwen)',
    type: 'belofte',
    position: [-4.5, BUILDING_BOUNDS.roofY, 0.2],
    patrolRadius: 3.4,
    speed: 1.5,
    damage: 20,
  },
  {
    id: 'haz-belofte-2',
    label: 'Spookvolmacht zonder tijdstempel',
    type: 'belofte',
    position: [4.2, BUILDING_BOUNDS.roofY, 1.0],
    patrolRadius: 3.0,
    speed: 1.75,
    damage: 20,
  },
  {
    id: 'haz-lekkage-1',
    label: 'Vijfjaarlijkse schoorsteenlekkage',
    type: 'lekkage',
    position: [0.5, BUILDING_BOUNDS.roofY, -2.5],
    patrolRadius: 2.4,
    speed: 1.15,
    damage: 15,
  },
  {
    id: 'haz-belofte-3',
    label: 'Bergings-lampjespolitie ("Geen VvE-stroom!")',
    type: 'belofte',
    position: [-3.5, 0, 11.0],
    patrolRadius: 4.0,
    speed: 1.6,
    damage: 15,
  },
];

export const ALV_PODIUM_POS: [number, number, number] = [-0.5, 0, 14.0];
