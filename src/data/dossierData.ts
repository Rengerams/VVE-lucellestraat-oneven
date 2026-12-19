import {
  CorrespondenceLogEntry,
  NoticeFields,
  QuorumCalculation,
  RequestedDocument,
  TextImprovement,
} from '../types/dossier';

export const ORIGINAL_NOTICE_FIELDS: NoticeFields = {
  subject:
    'ALV 9 december 2026 | Formele betwisting quorum en vertegenwoordiging – Ingebrekestelling ex art. 5:126 BW en eis uitschrijven Tweede ALV',
  salutation: 'Geachte heer Geert Bolsenbroek, geachte heer T. Soomers,',
  recipientEmails: '',
  sendDate: '2026-12-14',
  alvDate: '2026-12-09',
  senderName: 'Renger Vegting',
  senderUnit: 'Eigenaar Lucellestraat 23-1',
  managerEntity: 'Jansen VvE Beheer B.V.',
  courtName: 'Kantonrechter van de Rechtbank Amsterdam',
  agendaFocus: 'verzekeringsuitkering/schadeafhandeling',
  introParagraph:
    'Tijdens de Algemene Ledenvergadering van 9 december 2026 heeft u beiden ter vergadering geconstateerd en medegedeeld dat de aanwezigheid van de grooteigenaar noodzakelijk was ter behaling van het statutaire quorum, alsmede dat er op het moment van opening van de vergadering geen geldige volmacht van de grooteigenaar voorhanden was.',
  legalBasisParagraph:
    "Het alsnog verwerken van stemmen en het presenteren van besluiten als 'goedgekeurd' zonder dat het vereiste quorum bij de opening aanwezig was, levert strijd op met de wet en het reglement van splitsing. Besluiten die unter deze omstandigheden zijn genomen, zijn rechtens nietig ex artikel 2:14 BW, althans vernietigbaar ex artikel 5:130 BW jo. artikel 2:15 BW.",
  item1Title: 'Presentielijst',
  item1Body:
    'De bij opening van de ALV opgemaakte en ondertekende presentielijst met vermelding van de aanwezige en vertegenwoordigde stemmen per appartementsrecht.',
  item2Title: 'Volmachten en ontvangstbewijs',
  item2Body:
    'Alle meegetelde volmachten, waaronder de volmacht van de grooteigenaar, inclusief het schriftelijke/digitale bewijs van het exacte tijdstip van ontvangst en controle vóór opening van de vergadering.',
  item3Title: 'Stemtellingen',
  item3Body:
    'De gespecificeerde stemtelling per agendapunt (in het bijzonder het besluit inzake de verzekeringsuitkering/schadeafhandeling), met vermelding van het getelde quorum en het aantal stemmen voor, tegen, blanco en onthoudingen, inclusief de berekening mét en zonder de stemmen van de grooteigenaar.',
  item4Title: 'Vertegenwoordigingsbevoegdheid',
  item4Body:
    'Het schriftelijke besluit of de machtiging waaruit uw beiden bevoegdheid blijkt om de ALV te leiden, alsmede de bescheiden waaruit blijkt op welke grond u beiden bevoegd bent de in het KvK-uittreksel vermelde rechtspersoon-bestuurder en beheerder (Jansen VvE Beheer B.V.) te vertegenwoordigen.',
  escalationPara1:
    'Indien u beiden nalaat de rechtsgeldigheid van het quorum en de vertegenwoordiging binnen de gestelde termijn met bovenstaande bescheiden te onderbouwen, stel ik vast dat de ALV van 9 december 2026 niet rechtsgeldig is geweest en dat er geen rechtsgeldige besluiten zijn genomen.',
  escalationPara2:
    'In dat geval sommeer ik u om de voorgenomen besluiten niet uit te voeren en per omgaande een nieuwe (Tweede) ALV uit te schrijven, conform de statutaire regels en eerdere VvE-precedenten. Indien u persisteert bij de uitvoering van de ongeldige besluiten, zal ik mij genoodzaakt zien een verzoekschrift in te dienen bij de Kantonrechter van de Rechtbank Amsterdam ex artikel 5:130 BW, waarbij de VvE in de proceskosten zal worden gesproken.',
};

export const TEXT_IMPROVEMENTS: TextImprovement[] = [
  {
    id: 'fix-unter',
    field: 'legalBasisParagraph',
    label: 'Typfout in nietigheidsclausule',
    category: 'Typfout',
    originalSnippet: 'unter deze omstandigheden',
    improvedSnippet: 'onder deze omstandigheden',
    explanation:
      'Vervangt het Duitse woord "unter" door het correcte Nederlandse "onder".',
  },
  {
    id: 'fix-beiden',
    field: 'item4Body',
    label: 'Bezittelijk voornaamwoord bij "bevoegdheid"',
    category: 'Grammatica',
    originalSnippet: 'waaruit uw beiden bevoegdheid blijkt',
    improvedSnippet: 'waaruit uw beider bevoegdheid blijkt',
    explanation:
      'In formeel juridisch Nederlands is de genitiefconstructie "uw beider bevoegdheid" grammaticaal juist.',
  },
  {
    id: 'fix-proceskosten',
    field: 'escalationPara2',
    label: 'Processuele terminologie proceskosten',
    category: 'Juridisch',
    originalSnippet: 'in de proceskosten zal worden gesproken',
    improvedSnippet: 'in de proceskosten zal worden veroordeeld',
    explanation:
      'In verzoekschriftprocedures bij de kantonrechter wordt gevraagd de wederpartij in de proceskosten te "veroordelen" (of te "verwijzen").',
  },
];

export const INITIAL_DOCUMENTS: RequestedDocument[] = [
  {
    id: 'doc-presentie',
    code: '01',
    title: 'Presentielijst bij opening ALV',
    legalBasis: 'Art. 5:126 BW · Reglement van Splitsing',
    description:
      'De bij opening van de ALV van 9 december 2026 opgemaakte en ondertekende presentielijst met aanwezige en vertegenwoordigde stemmen per appartementsrecht.',
    status: 'openstaand',
    receivedAt: '',
    completenessNotes:
      'Controleren op handtekeningen en exact aantal stemmen bij aanvang vóór opening.',
  },
  {
    id: 'doc-volmacht',
    code: '02',
    title: 'Volmachten & ontvangstbewijs (incl. grooteigenaar)',
    legalBasis: 'Art. 5:126 BW · Art. 2:14 / 2:15 BW',
    description:
      'Alle meegetelde volmachten plus schriftelijk/digitaal bewijs (e-mailheaders / timestamp) van ontvangst en controle vóór opening vergadering.',
    status: 'openstaand',
    receivedAt: '',
    completenessNotes:
      'Ter vergadering is medegedeeld dat bij opening geen geldige volmacht van de grooteigenaar voorhanden was.',
  },
  {
    id: 'doc-stemtelling',
    code: '03',
    title: 'Gespecificeerde stemtellingen per agendapunt',
    legalBasis: 'Art. 5:126 BW · Besluit verzekeringsuitkering',
    description:
      'Uitslag voor, tegen, blanco en onthoudingen per agendapunt, inclusief berekening mét en zonder de stemmen van de grooteigenaar.',
    status: 'openstaand',
    receivedAt: '',
    completenessNotes:
      'Specifieke focus op agendapunt verzekeringsuitkering / schadeafhandeling.',
  },
  {
    id: 'doc-bevoegdheid',
    code: '04',
    title: 'Vertegenwoordigingsbevoegdheid voorzitter & beheerder',
    legalBasis: 'Art. 5:126 BW · KvK-uittreksel Jansen VvE Beheer B.V.',
    description:
      'Schriftelijk besluit of machtiging om de ALV te leiden, plus onderbouwing bevoegdheid Geert Bolsenbroek en T. Soomers namens Jansen VvE Beheer B.V.',
    status: 'openstaand',
    receivedAt: '',
    completenessNotes:
      'Toetsen aan KvK-uittreksel (zelfstandig of gezamenlijk bevoegd / ondervolmacht).',
  },
];

export const INITIAL_CORRESPONDENCE_LOG: CorrespondenceLogEntry[] = [
  {
    id: 'log-1',
    date: '2026-12-09',
    direction: 'Notitie',
    counterparty: 'ALV 9 december 2026',
    summary:
      'Geert Bolsenbroek en T. Soomers constateren ter vergadering dat grooteigenaar noodzakelijk is voor quorum en dat bij opening geen geldige volmacht voorhanden is.',
  },
  {
    id: 'log-2',
    date: '2026-12-14',
    direction: 'Uitgaand',
    counterparty: 'Geert Bolsenbroek & T. Soomers (Jansen VvE Beheer B.V.)',
    summary:
      'Concept ingebrekestelling ex art. 5:126 BW en eis uitschrijven Tweede ALV voorbereid (5 werkdagen termijn).',
  },
];

export const INITIAL_QUORUM_CALC: QuorumCalculation = {
  totalVotes: 721,
  quorumPercentage: 50,
  largeOwnerVotes: 171,
  presentAtOpeningWithoutLargeOwner: 220,
  votesForWithout: 80,
  votesAgainstWithout: 120,
  votesBlankWithout: 10,
  votesAbstainWithout: 10,
  largeOwnerVoteChoice: 'voor',
};

export const LEGAL_REFERENCES = [
  {
    article: 'Art. 5:126 BW',
    title: 'Inzagerecht & bestuurstaak',
    summary:
      'Het bestuur bewaart de boeken, bescheiden en gegevensdragers en geeft appartementseigenaren desgevraagd inzage en afschrift. Weigering levert verzuim op.',
  },
  {
    article: 'Art. 2:14 BW',
    title: 'Nietigheid van besluiten',
    summary:
      'Een besluit van een orgaan van een rechtspersoon in strijd met de wet of de statuten (waaronder de splitsingsakte/reglement) is van rechtswege nietig, tenzij uit de wet anders voortvloeit.',
  },
  {
    article: 'Art. 5:130 BW jo. 2:15 BW',
    title: 'Vernietigbaarheid & 1-maandstermijn',
    summary:
      'Verzoek tot vernietiging moet worden ingediend bij de kantonrechter binnen één maand na de dag waarop de verzoeker van het besluit kennis heeft genomen of heeft kunnen nemen.',
  },
];
