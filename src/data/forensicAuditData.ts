export type CorporateBranch = 'ubo' | 'contractor' | 'management';

export interface SourceRef {
  label: string;
  href?: string;
}

export interface CorporateEntityRow {
  id: string;
  branch: CorporateBranch;
  branchLabel: string;
  name: string;
  locationAndKvk: string;
  role: string;
  source: SourceRef;
}

export interface DeceptionComparisonRow {
  claim: string;
  registryFact: string;
  legalAnalysis: string;
  evidenceType: 'Documented Fact' | 'Governance Assessment';
  source: SourceRef;
}

export interface AuditTimelineEvent {
  id: string;
  date: string;
  title: string;
  category: 'inspection' | 'refusal' | 'error' | 'pressure' | 'disclosure';
  summary: string;
  quote?: string;
  translation?: string;
  quoteAuthor?: string;
  source: SourceRef;
}

export interface AlvRecommendation {
  number: string;
  title: string;
  legalTag: string;
  description: string;
}

export interface AlvChecklistItem {
  id: string;
  label: string;
  detail: string;
}

export const FORENSIC_REPORT_META = {
  title: 'Evidentiary Report: Conflict of Interest & Alleged Deception by Jansen VvE Beheer B.V.',
  reportDate: 'May 24, 2024',
  subject: 'Jansen VvE Beheer B.V. (KvK 85147850, Arnhem)',
  property: 'VvE Lucellestraat 1–35, Amsterdam',
  deedSummary:
    'Deed of Incorporation (document 49661), executed November 26, 2015 before notary Johny Boy Heldoorn in Almere. Robert Lucas has held uninterrupted authority as sole shareholder and director of Contalca Holding B.V., while statutory records note: “hij zich naar buiten nooit als functionaris presenteerde” (“he never presented himself publicly as an officer”).',
  extractionDates:
    'Company.info / KvK extract: 25-09-2024 · UBO reference date: 20-10-2025 · Group relations: 25-03-2026 / 20-08-2026',
  factDisclaimer:
    'This Formal Legal Dossier is separated from the satirical 3D game. Statements labeled “Documented Fact” cite corporate registry records, deeds, or verbatim correspondence; statements labeled “Governance Assessment” reflect legal interpretations under Dutch Civil Code (Articles 2:9, 2:239, 2:240, and 5:126 BW) prepared for owner review prior to an ALV. Independent legal counsel should verify claims before formal filing.',
  unitCountNote:
    'Unit count note: Historical VvE minutes consistently list “VvE Lucellestraat 1–35” with 721 statutory votes. If referencing 72 apartment units in owner communications, verify exact unit-to-vote ratios against the official Deed of Division (Akte van Splitsing).',
};

export const FINANCIAL_HIGHLIGHTS = [
  {
    value: '> €10,000',
    label: 'Annual management fee',
    detail: 'approx. 12% of total VvE budget',
  },
  {
    value: '€110 / mo',
    label: 'Owner contribution',
    detail: 'approx. €12/mo toward management',
  },
  {
    value: '100%',
    label: 'Shared UBO control',
    detail: 'Robert Lucas across both branches',
  },
  {
    value: 'Nov 26, 2015',
    label: 'Deed of Incorporation',
    detail: 'No. 49661 · Notary J.B. Heldoorn',
  },
];

export const CORPORATE_ENTITIES: CorporateEntityRow[] = [
  {
    id: 'ubo-lucas',
    branch: 'ubo',
    branchLabel: 'Top UBO',
    name: 'Robert Lucas (born June 14, 1959)',
    locationAndKvk: 'Amsterdam · Ref. date 20-10-2025',
    role: 'Single 100% Ultimate Beneficial Owner (Enig Aandeelhouder) across all entities in both operational branches.',
    source: {
      label: 'Ownership & Board Chart (PNG)',
      href: '/assets/aistudio/Eigendom_en_bestuur_VvE_Lucellestraat_a867add6.png',
    },
  },
  {
    id: 'consilium-bv',
    branch: 'contractor',
    branchLabel: 'Contractor Branch',
    name: 'Consilium B.V.',
    locationAndKvk: 'Almere',
    role: 'Asset management holding (Vermogensbeheer), 100% owned by Robert Lucas. Parent of the operating contractors.',
    source: { label: 'Company.info / KvK extract (25-09-2024)' },
  },
  {
    id: 'consilium-lease',
    branch: 'contractor',
    branchLabel: 'Contractor Branch',
    name: 'Consilium Lease B.V.',
    locationAndKvk: 'Lemmer',
    role: 'Operating subsidiary under Consilium B.V. — leasing of commercial vehicles.',
    source: { label: 'Company.info / KvK extract (25-09-2024)' },
  },
  {
    id: 'consilium-tit',
    branch: 'contractor',
    branchLabel: 'Contractor Branch',
    name: 'Consilium T.I.T. Total Installation Technology B.V.',
    locationAndKvk: 'Almere',
    role: 'Operating subsidiary under Consilium B.V. — electrical and installation services.',
    source: { label: 'Company.info / KvK extract (25-09-2024)' },
  },
  {
    id: 'consilium-total-care',
    branch: 'contractor',
    branchLabel: 'Contractor Branch',
    name: 'Consilium Total Care B.V.',
    locationAndKvk: 'Almere',
    role: 'Commercial contractor, installation firm, and advisor engaged for VvE maintenance work.',
    source: {
      label: 'Hageman / Total Care context (PDF)',
      href: '/assets/aistudio/7020_-_Offerte_E_E_EE2020004_-_VvE_Lucellestraat_1-35_te_Amsterdam_-_Th_Jansen_Beheer_BV_07052020__2__679ccb05.pdf',
    },
  },
  {
    id: 'contalca',
    branch: 'management',
    branchLabel: 'Management Branch',
    name: 'Contalca Holding B.V.',
    locationAndKvk: 'Lemmer / Rutten',
    role: 'Financial holding (100% owned by Robert Lucas), managed by R.H. Damen. Intermediate holding over management firms.',
    source: { label: 'Deed of Incorporation no. 49661 (26-11-2015)' },
  },
  {
    id: 'contoca',
    branch: 'management',
    branchLabel: 'Management Branch',
    name: 'Contoca B.V.',
    locationAndKvk: 'Almere',
    role: 'Intermediate financial holding beneath Contalca Holding B.V.',
    source: { label: 'Company.info / KvK extract (25-03-2026)' },
  },
  {
    id: 'cavides',
    branch: 'management',
    branchLabel: 'Management Branch',
    name: 'Cavides Holding B.V. (trading as Cavera)',
    locationAndKvk: 'KvK 64648656 · Almere',
    role: 'Managed by Contalca Holding B.V. (rep. by R.H. Damen). Parent holding over the VvE management companies.',
    source: {
      label: 'Ownership & Board Chart (PNG)',
      href: '/assets/aistudio/Eigendom_en_bestuur_VvE_Lucellestraat_a867add6.png',
    },
  },
  {
    id: 'jansen-vve',
    branch: 'management',
    branchLabel: 'Management Branch',
    name: 'Jansen VvE Beheer B.V.',
    locationAndKvk: 'KvK 85147850 · Arnhem',
    role: '100% subsidiary of Cavides Holding B.V. Formal property manager for VvE Lucellestraat 1–35 (G. Bolsenbroek & R. Damen).',
    source: {
      label: 'JVB Evaluation Request (PDF)',
      href: '/assets/aistudio/Gmail_-_verzoek_tot_evaluatie_JVB_3c2554b6.pdf',
    },
  },
  {
    id: 'cavera-pm',
    branch: 'management',
    branchLabel: 'Management Branch',
    name: 'Cavera Property Management B.V.',
    locationAndKvk: 'KvK 73592110 · Almere',
    role: '100% subsidiary of Cavides Holding B.V. Sister entity in property management.',
    source: { label: 'Company.info / KvK extract (25-09-2024)' },
  },
  {
    id: 'viridis',
    branch: 'management',
    branchLabel: 'Management Branch',
    name: 'VvE Beheer Viridis Nederland B.V.',
    locationAndKvk: 'KvK 63070057 · Almere',
    role: '100% subsidiary of Cavides Holding B.V. Sister entity in VvE property management.',
    source: { label: 'Company.info / KvK extract (25-09-2024)' },
  },
];

export const DECEPTION_QUOTES = {
  ownerQuery: {
    date: 'October 30, 2022 · 09:28',
    author: 'Renger Vegting (owner, unit 23-1)',
    original:
      '“Het is allemaal erg vreemd als het installatiebureau Consilium total care grootaandeelhouder is in Janssen VVE beheer. Hoe garanderen jullie onafhankelijkheid? Weten de overige leden van de VVE dit? Tevens ook de diverse holdings en bv’s die jullie hebben geeft mij een malafide indruk.”',
    translation:
      '“It is very strange if installation firm Consilium Total Care is a major shareholder in Jansen VvE Beheer. How do you guarantee independence? Do the other VvE members know? The various holdings and B.V.s also give me an untrustworthy impression.”',
  },
  managerReply: {
    date: 'October 31, 2022 · 10:40',
    author: 'Geert Bolsenbroek (Jansen VvE Beheer B.V. / Team VvE Managers)',
    original:
      '“Uw opmerking over dat Consilium Total Care grootaandeelhouder is binnen Jansen VvE Beheer BV berust op een onwaarheid. Dit bedrijf is geen aandeelhouder van Jansen VvE Beheer BV of de holding welke hierboven hangt.”',
    translation:
      '“Your remark that Consilium Total Care is a major shareholder in Jansen VvE Beheer B.V. is based on an untruth. This company is not a shareholder of Jansen VvE Beheer B.V. or the holding directly above it.”',
  },
};

export const DECEPTION_COMPARISON: DeceptionComparisonRow[] = [
  {
    claim: '“Your remark that Consilium Total Care is a major shareholder… is based on an untruth.”',
    registryFact:
      'KvK records show Consilium Total Care B.V. is a sister entity under 100% ownership of UBO Robert Lucas (ref. date 20-10-2025).',
    legalAnalysis:
      'Technical diversion: cites subsidiary separation while omitting that both entities share identical ultimate beneficial ownership.',
    evidenceType: 'Documented Fact',
    source: {
      label: 'Ownership & Board Chart (PNG)',
      href: '/assets/aistudio/Eigendom_en_bestuur_VvE_Lucellestraat_a867add6.png',
    },
  },
  {
    claim: '“This company is not a shareholder of Jansen VvE Beheer B.V. or the holding above it.”',
    registryFact:
      'Contalca Holding B.V. (Lucas, director since 26-11-2015) controls Cavides Holding B.V., which owns 100% of Jansen VvE Beheer B.V.',
    legalAnalysis:
      'Omits the upper holding tier linking both the property manager and the maintenance contractor.',
    evidenceType: 'Documented Fact',
    source: { label: 'Deed of Incorporation no. 49661' },
  },
  {
    claim: 'Implied assurance of independent, arm’s-length VvE management.',
    registryFact:
      'One natural person receives profits from both the management fee (~12% of budget) and affiliated contractor work.',
    legalAnalysis:
      'Potential conflict of interest (Arts. 2:239 / 2:240 BW) and breach of proper performance duty (Art. 2:9 BW).',
    evidenceType: 'Governance Assessment',
    source: {
      label: 'JVB Evaluation Request (PDF)',
      href: '/assets/aistudio/Gmail_-_verzoek_tot_evaluatie_JVB_3c2554b6.pdf',
    },
  },
];

export const NEGLIGENCE_TIMELINE: AuditTimelineEvent[] = [
  {
    id: 'sep-18',
    date: 'Sep 18, 2022 · 21:24 & 21:28',
    title: 'Formal contract inspection request (inzagerecht)',
    category: 'inspection',
    summary:
      'Owner Renger Vegting formally requests access to active maintenance contracts (cleaning, window washing, gardening, minor repairs) and notes portal records had not been updated since 2017.',
    source: { label: 'Email Archive (Sep 18, 2022)' },
  },
  {
    id: 'sep-19',
    date: 'Sep 19, 2022 · 13:04',
    title: 'Labeled “troublemaking email” & refusal to reply substantively',
    category: 'refusal',
    summary:
      'Bolsenbroek & Damen respond to the Technical and Audit Committees blaming low reserves and 2017/2018 balcony coating, and announce they will not answer the remaining emails substantively.',
    quote:
      '“Met deze reactie… zullen wij op de overige afgelopen weekend verzonden mails van dhr. Vegting niet inhoudelijk reageren.”',
    translation:
      '“With this reply… we will not respond substantively to Mr. Vegting’s remaining emails from this weekend.”',
    quoteAuthor: 'Jansen VvE Beheer B.V.',
    source: { label: 'Email Archive (Sep 19, 2022)' },
  },
  {
    id: 'sep-20',
    date: 'Sep 19–20, 2022',
    title: 'Phone call refused — written apology demanded first',
    category: 'pressure',
    summary:
      'After the owner offers a de-escalating phone call, management declines oral discussion unless a written apology is sent first.',
    quote:
      '“Ons lijkt een schriftelijk c.q. digitaal per email verzonden excuus vanuit uw zijde eerder op zijn plaats, alvorens mondeling met elkaar te overleggen.”',
    translation:
      '“A written email apology from your side seems more appropriate before we speak verbally.”',
    quoteAuthor: 'Jansen VvE Beheer B.V. (Sep 20, 10:27)',
    source: { label: 'Email Archive (Sep 20, 2022)' },
  },
  {
    id: 'sep-21',
    date: 'Sep 21, 2022 · 08:15',
    title: 'Apology sent & unheld Jan 2022 extraordinary ALV noted',
    category: 'inspection',
    summary:
      'The owner sends a polite apology to keep dialogue open and notes that an extra ALV promised for January 2022 regarding budget deficits was never convened.',
    source: {
      label: '2022 ALV Minutes (PDF)',
      href: '/assets/aistudio/notulen_23_11_2022_5c1cea2a.pdf',
    },
  },
  {
    id: 'okt-20',
    date: 'Oct 5 & Oct 20, 2022 · 07:41',
    title: 'Ignored reminders & mismatched IBAN/BIC on official stationery',
    category: 'error',
    summary:
      'Official VvE letterhead displayed an IBAN from one bank and a BIC/SWIFT code from a different bank for multiple years, creating payment and reporting risks.',
    quote:
      '“Daarnaast adviseer ik jullie om eens goed naar jullie briefpapier te kijken, aangezien het rekeningnummer en de BIC code beide van een andere bank zijn. Dit staat overigens al jaren fout…”',
    translation:
      '“I also advise checking your letterhead carefully, since the account number and BIC code belong to different banks. This has been wrong for years…”',
    quoteAuthor: 'Renger Vegting',
    source: { label: 'Email Archive (Oct 20, 2022)' },
  },
  {
    id: 'okt-31',
    date: 'Oct 31, 2022 · 10:40',
    title: 'Vendors disclosed alongside Google Review request',
    category: 'pressure',
    summary:
      'Management discloses Zwaan Totaalreiniging (since 2017/2018), Van der Tol (since 2015), and RHN Services (since 2019), while requesting deletion/revision of a critical Google Review.',
    quote:
      '“…vertrouwend u hiermee geïnformeerd te hebben en hopend dat u uw Google Review wilt verwijderen c.q. herzien.”',
    translation:
      '“…trusting this informs you and hoping you will delete or revise your Google Review.”',
    quoteAuthor: 'Geert Bolsenbroek',
    source: { label: 'Email Archive (Oct 31, 2022)' },
  },
  {
    id: 'okt-31-late',
    date: 'Oct 31 (12:14 & 23:50) → Nov 1, 2022',
    title: 'Review deleted & acknowledged',
    category: 'disclosure',
    summary:
      'The owner removes the online review under pressure (“Zoals beloofd heb ik de review verwijderd.”). Management replies on Nov 1 (11:37): “Goedemorgen, Dankjewel.”',
    source: {
      label: 'Quorum & Notice Record (PDF)',
      href: '/assets/aistudio/Gmail_-_ALV_9_december_2026__verzoek_om_presentielijst__volmachten_en_onderbouwing_quorum_eebbe736.pdf',
    },
  },
];

export const ALV_RECOMMENDATIONS: AlvRecommendation[] = [
  {
    number: '01',
    title: 'Contract termination review for serious cause (Gewichtige redenen)',
    legalTag: 'Art. 2:9 BW · Trust breach',
    description:
      'Place an extraordinary ALV motion to terminate the management contract with Jansen VvE Beheer B.V. citing breach of trust, undisclosed UBO ties, and inspection delays.',
  },
  {
    number: '02',
    title: 'Independent forensic audit of invoices since 2015',
    legalTag: 'Consilium & RHN Services',
    description:
      'Audit all historical maintenance, advisory, and service invoices paid to Consilium Total Care B.V., RHN Services, and affiliated entities against fair market benchmarks.',
  },
  {
    number: '03',
    title: 'Formal compliance filings to governance bodies',
    legalTag: 'Regulatory oversight',
    description:
      'Submit documented evidence of omitted UBO disclosures, misleading statements, letterhead banking errors, and review conditioning to relevant professional registries.',
  },
  {
    number: '04',
    title: 'Open competitive tender with mandatory UBO disclosure',
    legalTag: 'Independent manager',
    description:
      'Run a transparent tender requiring every bidding VvE manager to sign a sworn UBO independence declaration confirming zero shared control with maintenance contractors.',
  },
];

export const ALV_CHECKLIST_ITEMS: AlvChecklistItem[] = [
  {
    id: 'chk-attendance',
    label: 'Verify signed attendance list before the vote starts',
    detail: 'Confirm exact vote count per apartment right against the 721 statutory total.',
  },
  {
    id: 'chk-proxies',
    label: 'Inspect all proxy forms (volmachten) with timestamps',
    detail: 'Verify every proxy—especially any major-owner proxy—was received and logged prior to opening.',
  },
  {
    id: 'chk-ubo',
    label: 'Request written UBO independence declaration from manager',
    detail: 'Ask management to confirm or deny shared beneficial ownership with Consilium Total Care B.V.',
  },
  {
    id: 'chk-quotes',
    label: 'Demand at least 3 independent quotes for major roof/repair works',
    detail: 'Prevent single-vendor steering before approving any €75,000+ mandate.',
  },
  {
    id: 'chk-audit',
    label: 'Motion for independent review of invoices since 2015',
    detail: 'Have the Audit Committee (Kascommissie) or external auditor review related-party charges.',
  },
  {
    id: 'chk-minutes',
    label: 'Verify complete minutes (no blank pages or missing attachments)',
    detail: 'Confirm exact for/against/abstain counts per agenda item are recorded verbatim.',
  },
];
