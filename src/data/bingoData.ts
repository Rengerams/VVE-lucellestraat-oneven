export interface BingoTile {
  id: string;
  quote: string;
  source: string;
  reality: string;
  unlockedBy: string[]; // World item IDs that tick this square automatically
}

export const JVB_BINGO_TILES: BingoTile[] = [
  {
    id: 'dak-ok',
    quote: '"Het dak verkeert in goede staat"',
    source: 'ALV 3 dec 2024 (Van Leeuwen)',
    reality: '2 jaar later: doorgeschroefd kaal bitumen & € 75.000 spoedmandaat.',
    unlockedBy: ['dak-plooivorming', 'story-vanleeuwen-2024'],
  },
  {
    id: 'geen-gebreken',
    quote: '"Welke er op dit moment niet zijn"',
    source: 'Notulen 9 dec 2026 (23-1)',
    reality: 'Echte foto’s: gapend gat in het rietplafond & diepe muurscheuren.',
    unlockedBy: ['dak-gevolgschade', 'story-gebreken-23-1'],
  },
  {
    id: 'website',
    quote: '"Staat op de website"',
    source: 'E-mail jul 2022 & ALV dec 2026',
    reality: 'Dé standaardreactie op begrotingsvragen én schoonmaakklachten.',
    unlockedBy: ['story-email-2022', 'story-meten-twee-maten-2026'],
  },
  {
    id: 'lamp-0w',
    quote: '"Lamp mag, geen VvE-elektriciteit"',
    source: 'Rondvraag 9 dec 2026',
    reality: 'Verlichting toegestaan op voorwaarde van 0 watt en pure wilskracht.',
    unlockedBy: ['actie-berging'],
  },
  {
    id: 'medewerker-kantoor',
    quote: '"(Bestuurder/Beheerder) (medewerker kantoor)"',
    source: 'Actielijst deurdranger (2025–2026)',
    reality: 'Na 125 gestolen VanMoofs nog steeds een jaar lang op "Vastgelegd".',
    unlockedBy: ['actie-deurdranger', 'story-vanmoof-2025'],
  },
  {
    id: 'duurzaamheid',
    quote: '"Goed punt voor de duurzaamheidscommissie"',
    source: 'ALV 9 dec 2026 (3H, kozijnen, 2025)',
    reality: 'De magische parkeerhaven voor alles waar JVB zelf geen zin in heeft.',
    unlockedBy: ['story-meten-twee-maten-2026'],
  },
  {
    id: 'volmacht',
    quote: '"Eerst stemmen, volmacht komt ooit wel"',
    source: 'ALV 2018 & ALV 9 dec 2026',
    reality: 'Zowel in 2018 (Woonfonds) als in 2026 erkend dat het papier ontbrak.',
    unlockedBy: ['bw-volmacht', 'story-precedent-2019'],
  },
  {
    id: 'pet-2027',
    quote: '"Pet 1 januari 2027" + lege blz. 4',
    source: 'Notulen 9 dec 2026',
    reality: 'Beheer op topniveau: één lege pagina cadeau én bijdragen "pet 1 jan".',
    unlockedBy: ['bw-presentielijst', 'story-meten-twee-maten-2026'],
  },
  {
    id: 'hageman-staal',
    quote: '"Scheuren? Vast oude binnenmuurtjes!"',
    source: 'Hageman 10079 (25 jan 2019)',
    reality: 'Ook corrosie van stalen liggers in gevel & balkon (o.a. bij 23-I, foto 8 & 10) — advies: hydrofoberen / zink-KB.',
    unlockedBy: ['story-hageman-2019', 'story-precedent-2019', 'story-gebreken-23-1'],
  },
  {
    id: 'jvb-kas-380',
    quote: '"Alles keurig geregeld via KvK & JVB"',
    source: 'Samenvatting structuur 2024 (te verifiëren)',
    reality: 'Volgens aangeleverde samenvatting: JVB eigen vermogen –€ 21.906 en kas € 380 (31-12-2024); bewijst op zichzelf geen fraude.',
    unlockedBy: ['bw-kvk'],
  },
];

export const JVB_EXCUSE_GENERATOR: string[] = [
  '"Justen is niet meer in dienst. Sorry!" — (13 dagen later tekent hij tóch gewoon de 2e ALV-brief.)',
  '"Mailkop: Geert Bolsenbroek. Handtekening onderaan: Justen! Copy-paste gaat bij ons sneller dan lezen."',
  '"De vergadering is pas op 11 januari, maar op 24 december staat alles alvast in de verleden tijd. Efficiënt!"',
  '"€ 392,48 dubbel overgemaakt op één dag? Geen fout, gewoon een spontane incassodreiging van € 463,71!"',
  '"Wij geven alleen advies en hebben geen stem — dus wij kunnen er helaas niets aan doen."',
  '"Die onderbouwing? Staat vermeld in het MJOP. En dat staat op de website."',
  '"Uitstekend idee! Leg dat maar voor aan de duurzaamheidscommissie."',
  '"De extra maart-vergadering met spaarscenario’s? We komen er bij het volgend MJOP op terug."',
  '"U mag gerust een lamp in de berging hangen — maar waag het niet één watt VvE-stroom te pakken."',
  '"Gebreken in 23-1? Volgens onze notulen zijn die er bij navraag op dit moment niet."',
  '"31-1 krijgt achteraf akkoord voor de CV-ketel; voor 23-1 stemmen we eerst even alles weg."',
  '"Het schoonmaakprogramma staat op de website. Stuur maar foto’s direct na vertrek van de schoonmaker."',
  '"De deurdranger uit november 2025 staat keurig op status Vastgelegd bij (medewerker kantoor)."',
  '"Drie agendapunten ingestuurd? Wij nummeren ze gewoon alle drie als 1., dan telt er maar één!"',
  '"Volmacht met tijdstempel opsturen? Sorry, onze fax uit 1998 heeft helaas geen klokje."',
  '"De nieuwe bijdragen gaan \'pet\' 1 januari 2027 in — bladzijde 4 van de notulen blijft intussen leeg."',
  '"In 2024 was het dak in goede staat, in 2026 plots € 75.000 spoed. Wat vliegt de tijd hè!"',
  '"Bedankt voor uw mail. Bij doorvragen blijft het hier even aangenaam stil."',
];
