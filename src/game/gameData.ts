import { assetUrl } from '../utils/assetUrl';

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
  pdfPath?: string;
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

// Ramp connecting courtyard (z = 11.5, y = 0) up to top landing bridge (z = 0.5, y = 6.4) along east side
export const STAIR_RAMP = {
  minX: 14.2,
  maxX: 17.6,
  startZ: 11.5,
  endZ: 0.5,
  bridgeMinX: 13.0,
  bridgeMaxX: 17.6,
  bridgeMinZ: -2.5,
  bridgeMaxZ: 0.5,
};

// Front doorway portal underneath Lucellestraat 23-1 window for interior photo inspection
export const HOUSE_231_DOOR_POS: [number, number, number] = [3.0, 0, 6.75];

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
        src: assetUrl('/assets/aistudio/IMG_0271_3ad549ca.JPG'),
        caption: 'Rietplafond open boven de CV-ketel — tijdelijk "hersteld" met een losse plank en tape.',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_0274_991e35ab.JPG'),
        caption: 'Totaaloverzicht CV-ruimte 23-1: open plafondgat, afgeplakte ketel en losse planken (18 dec 2026).',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_0281_12e81c02.JPG'),
        caption: 'Diepe horizontale scheur en afbrokkelend stucwerk direct onder het kozijn.',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_6829_296e93d1.JPG'),
        caption: 'Opengehakte schacht met oude gietijzeren standleiding, groene schuimflarden en één losse rode baksteen.',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_6834_4deccd60.JPG'),
        caption: 'Kaal beton, oranje lateistrip, houten klosjes en zwarte gordijnroede boven het kunststof kozijn.',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_0284_2938464f.JPG'),
        caption: 'Breder overzicht langs de gescheurde dagkant met zichtbare mortel en afbladderende verf (18 dec 2026).',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_6831_cc59f23c.JPG'),
        caption: 'Vochtsporen, gebarsten houtwerk en afbladderende verf in de raamhoek bij de gordijnrail.',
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

  // 19 Chronologische Kroniek-verhalen & stunts (2016–2027) uit het VvE-dossier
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
        src: assetUrl('/assets/aistudio/IMG_0271_3ad549ca.JPG'),
        caption: 'Open plafondgat met zichtbaar riet en balken boven de afgeplakte CV-ketel.',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_0274_991e35ab.JPG'),
        caption: 'Overzicht CV-kast 23-1 met verwijderde aftimmering, expansievat en open plafond (18 dec 2026).',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_0281_12e81c02.JPG'),
        caption: 'Afbladderende verf en diepe muurscheur direct onder het witte raamkozijn.',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_6829_296e93d1.JPG'),
        caption: 'Standleiding-schacht: gietijzeren buis, bimsblokken, oranje vochtplek en één rode baksteen in het gat.',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_6834_4deccd60.JPG'),
        caption: 'Gestripte betonstrook en oranje strip boven het kunststof kozijn (met zwarte gordijnroede).',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_0284_2938464f.JPG'),
        caption: 'Breder overzicht langs de dagkant: afgebroken stucrand, zichtbaar metselwerk en losse verf (18 dec 2026).',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_6831_cc59f23c.JPG'),
        caption: 'Vochtplekken en scheurvorming in de kozijnhoek direct naast de gordijnrail.',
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
      'Op dezelfde ALV van 9 dec 2026: nr. 31-1 krijgt achteraf gewoon toestemming voor het verplaatsen van de CV-ketel; 13-1 unaniem onderzoek; 3H & kozijnen worden doorgeschoven naar de Duurzaamheidscommissie; schoonmaakklachten? "Programma staat op de website." En nr. 23-1? Schade € 4.906,36 en onderzoek met overgrote meerderheid weggestemd! (De notulen zelf bevatten zelfs een lege pagina 4 en "pet 1 januari 2027".)',
    points: 250,
    position: [-2.2, 0, 7.6],
    actionLabel: 'Bekijk 23-1 vs. besluitenlijst',
    pdfPath: assetUrl('/assets/aistudio/Ingekomen_lucellestraat_23-1_d488a9a3.pdf'),
  },
  {
    id: 'story-hageman-2019',
    code: 'DOSSIER 10079',
    category: 'verhaal',
    year: '25 jan 2019',
    title: 'Hageman-rapport: Stalen Liggers & Scheuren',
    subtitle: 'ir. G.W.J. van Drie · Inspectie 3-II, 7-III, 23-I & 31-hs',
    detail:
      'Officieel 13-paginarapport (okt 2018) opgedragen door THJB (R. Damen). Constructief geen spoed voor de scheuren zelf, behalve de wijde scheur in 7-III (lucht/geluid). Maar de stalen liggers in de gevels en balkons (o.a. foto 8 bij 23-I & lasreparatie foto 10) corroderen en drukken het beton omhoog! Advies: voegwerk vernieuwen, gevel hydrofoberen of passieve kathodische bescherming (zinkblokjes).',
    points: 250,
    position: [4.2, 0, 8.6],
    actionLabel: 'Open Hageman-inspectie (10079)',
    pdfPath: assetUrl('/assets/aistudio/7020_-_Rapport_bevindingen_en_advies_Hageman_10079_25-01-2019_822bac50.pdf'),
  },
  {
    id: 'story-ingekomen-3h-13-1-2026',
    code: 'STUKKEN 3H & 13-1',
    category: 'verhaal',
    year: 'nov 2026',
    title: 'Ventilatie 13-1 & Verduurzaming 3H vs. 23-1',
    subtitle: 'Schut/Uittenbosch (3H) · Kettunen/Heimonen (13-1, De Goede Bouw)',
    detail:
      'Op dezelfde ALV van 9 dec 2026 dienden 3H (vloerisolatie + HR++ glas op eigen kosten, ref. 33HS) en 13-1 (2 opties badkamerventilatie incl. RVS gevelkap Ø 150 mm) keurige verzoeken in — net als 23-1 (waar de 3 punten in de mail overigens per ongeluk alle drie "1." waren genummerd). Het contrast op de ALV: 13-1 en 3H kregen constructief gehoor; 23-1 ving bot!',
    points: 200,
    position: [-9.2, 0, 12.6],
    actionLabel: 'Bekijk bouwtekening 13-1 & stuk 3H',
    pdfPath: assetUrl('/assets/aistudio/Ingekomen_stuk_13-1_bd91cc4b.pdf'),
    photos: [
      {
        src: assetUrl('/assets/aistudio/Ingekomen_stuk_13-1_Foto_6510ea8c.png'),
        caption: 'DGB / De Goede Bouwgroep: ventilatiekanaal Ø 150 mm (of 170×80 mm) naar het balkon met RVS gevelkap.',
      },
    ],
  },
  {
    id: 'stunt-standleiding-baksteen',
    code: 'STUNT · STANDLEIDING',
    category: 'verhaal',
    year: '2019–2026',
    title: 'De Enkele Baksteen & Standleiding-Check',
    subtitle: 'Offerte vs. werkelijkheid in de schacht (mini-game)',
    detail:
      'In de opengehakte schacht bij 23-1 kom je alles tegen: de oude gietijzeren standleiding, brokkelig bimsbeton, groene schuimflarden, een verdwaalde leiding én… één losse rode baksteen als "vakkundig herstel". Zoek de 3 afwijkingen!',
    points: 220,
    position: [11.4, 0, 8.6],
    actionLabel: 'Inspecteer de schacht (mini-game)',
    photos: [
      {
        src: assetUrl('/assets/aistudio/IMG_6829_296e93d1.JPG'),
        caption: 'Echte foto van de schacht 23-1: oude gietijzeren standleiding, groene schuimflarden, vochtplek & één rode baksteen.',
      },
    ],
  },
  {
    id: 'stunt-gordijnrail-23-1',
    code: 'STUNT · KOZIJN 23-1',
    category: 'verhaal',
    year: 'dec 2026',
    title: 'Gordijnrail-Balans boven het Kozijn',
    subtitle: 'Houd de loshangende zwarte roede 5 sec waterpas (mini-game)',
    detail:
      'Boven het kunststof kozijn kijk je recht op kaal beton, een oranje strip en houten klosjes — terwijl de notulen volhouden dat er "op dit moment geen gebreken" zijn. Houd de gordijnrail recht tijdens VvE-trillingen!',
    points: 200,
    position: [-13.4, 0, 8.4],
    actionLabel: 'Balanceer de gordijnrail (mini-game)',
    photos: [
      {
        src: assetUrl('/assets/aistudio/IMG_6834_4deccd60.JPG'),
        caption: 'Echte foto: zwarte gordijnroede op kaal beton en oranje strip boven het kunststof kozijn 23-1.',
      },
      {
        src: assetUrl('/assets/aistudio/IMG_6831_cc59f23c.JPG'),
        caption: 'Raamhoek naast de gordijnrail met vochtsporen en afgebladderde verf.',
      },
    ],
  },
  {
    id: 'stunt-pet-en-website',
    code: 'STUNT · ALV-BINGO',
    category: 'verhaal',
    year: '2022–2027',
    title: 'JVB Antwoord-Bingo: "Staat op de Website!"',
    subtitle: '3 op een rij met klassieke VvE-afpoeierzinnen (mini-game)',
    detail:
      'Van "Zie de website" tot "Wij hebben geen stem", lege pagina 4 en "pet 1 januari 2027": scoor razendsnel 3 op een rij op de officiële ALV-bingokaart zodra de bewonersvragen binnenrollen!',
    points: 240,
    position: [-0.8, 0, 10.6],
    actionLabel: 'Speel ALV Antwoord-Bingo',
  },
  {
    id: 'stunt-quorum-volmacht',
    code: 'STUNT · QUORUM-CHECK',
    category: 'verhaal',
    year: '2016–2027',
    title: 'Quorum-Check: Tel de 721 Stemmen!',
    subtitle: 'Keur stemkaarten & volmachten goed of af (mini-game)',
    detail:
      'De VvE telt 721 stemmen (9 per woning, 1 per berging). Voor een geldig quorum zijn minstens 361 stemmen nodig — met geldige volmachten vóór aanvang. Op 21 dec 2026 moest JVB erkennen dat de volmacht een dag te laat was!',
    points: 240,
    position: [-16.2, 0, 8.8],
    actionLabel: 'Start Quorum-Check (mini-game)',
    pdfPath: assetUrl('/assets/aistudio/Gmail_-_ALV_9_december_2026__verzoek_om_presentielijst__volmachten_en_onderbouwing_quorum_eebbe736.pdf'),
  },
  {
    id: 'stunt-dubbele-uitbetaling',
    code: 'STUNT · KASCONTROLE',
    category: 'verhaal',
    year: 'dec 2026',
    title: 'Kascontrole: Zoek de Dubbele € 392,48!',
    subtitle: 'Ontmasker 3 fouten op de aanmaning-specificatie (mini-game)',
    detail:
      'Volgens Brief 7020 (21 dec 2026) zijn alle reguliere VvE-bijdragen jul–dec 2026 (€ 139,05/mnd) betaald. De aanmaning van € 392,48 (dreiging incasso € 463,71) ontstond door twee uitbetalingen op 24-09-2026 door JVB zelf!',
    points: 250,
    position: [14.6, 0, 11.8],
    actionLabel: 'Controleer de specificatie (mini-game)',
    pdfPath: assetUrl('/assets/aistudio/Brief_7020_20261221_61607380_fcb2162f.pdf'),
  },
  {
    id: 'stunt-justen-handtekening',
    code: 'STUNT · DOSSIER-SPRINT',
    category: 'verhaal',
    year: '2016–2027',
    title: 'Wie is de Afzender? (Tegenstrijdigheden-Sprint)',
    subtitle: 'Spot 4 echte VvE-tegenstrijdigheden uit het archief (mini-game)',
    detail:
      'Op 9 dec meldt Geert plechtig dat Justen weg is — 13 dagen later (22 dec) tekent Justen “per ongeluk” tóch de hele uitnodiging voor de 2e ALV (mailkop: G. Bolsenbroek, handtekening: Justen!). En op 24 dec staat alles alvast in de verleden tijd. Vind alle 4 de kronkels!',
    points: 260,
    position: [7.8, 0, 13.8],
    actionLabel: 'Start Dossier-Sprint (mini-game)',
    pdfPath: assetUrl('/assets/aistudio/354_4b02c03e.pdf'),
  },
  {
    id: 'stunt-hageman-scheuren',
    code: 'STUNT · SCHEUR- & KB-LAB',
    category: 'verhaal',
    year: 'jan 2019',
    title: 'Hageman Scheurwijzer & Zink-KB Lab',
    subtitle: 'Meet scheuren (0,1 mm), spot de oorzaak & las zinkblokjes (mini-game)',
    detail:
      'In Dossier 10079 (25 jan 2019) inspecteerde ir. G.W.J. van Drie woningen 3-II, 7-III, 23-I en 31-hs (16 & 24 okt 2018). Meet de diagonale haarscheur (max. 0,1 mm), beoordeel elke scheur uit foto 1–9 en las op 23-I zinkblokjes (KB) tegen de roestende balkonligger (foto 10)!',
    points: 240,
    position: [1.5, 0, 14.2],
    actionLabel: 'Open Scheurwijzer & KB-Lab (mini-game)',
    pdfPath: assetUrl('/assets/aistudio/7020_-_Rapport_bevindingen_en_advies_Hageman_10079_25-01-2019_822bac50.pdf'),
  },
  {
    id: 'stunt-race-geert-bolsenbroek',
    code: 'STUNT · VVE-RACE',
    category: 'verhaal',
    year: '2026',
    title: 'Straatrace vs. Geert Bolsenbroek',
    subtitle: 'Hij speelt vals met spookvolmachten & Excel-trucs (mini-game)',
    detail:
      'Stap in de Rode Leasebak en race over de Lucellestraat tegen Geert Bolsenbroek (JVB-00-1). Natuurlijk begint hij 2,5% voor en gooit hij er spookvolmachten, lege pagina 4-mist en dubbele € 392,48-boetes tegenaan. Ontmasker zijn trucs met [B]/[F]!',
    points: 280,
    position: [12.4, 0, 14.0],
    actionLabel: 'Daag Geert uit voor een race!',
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
