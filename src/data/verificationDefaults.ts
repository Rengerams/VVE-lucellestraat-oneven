export type VerificationStatus = 'pending_delivery' | 'unverified' | 'verified' | 'disputed';

export type VerificationCategory = 'kvk_governance' | 'financial_claim' | 'art_5_126_bw';

export interface DossierVerificationItem {
  recordId: string;
  category: VerificationCategory;
  code: string;
  titleEn: string;
  titleNl: string;
  basisEn: string;
  basisNl: string;
  defaultStatus: VerificationStatus;
  defaultReferenceCode: string;
  defaultSourceUrl: string;
  defaultNoteEn: string;
  defaultNoteNl: string;
}

export interface StoredVerificationRecord {
  recordId: string;
  ownerUid?: string;
  status: VerificationStatus;
  referenceCode: string;
  sourceUrl: string;
  verifierLabel: string;
  note: string;
  updatedAtIso: string;
  syncedFromCloud?: boolean;
}

export const VERIFICATION_STORAGE_KEY = 'vve-dossier-verifications-v1';

export const DOSSIER_VERIFICATION_ITEMS: DossierVerificationItem[] = [
  {
    recordId: 'kvk-jvb-2025',
    category: 'kvk_governance',
    code: 'KVK-01',
    titleEn: 'KvK Extract Jansen VvE Beheer B.V. (2025 UBO Ref.)',
    titleNl: 'KvK-uittreksel Jansen VvE Beheer B.V. (UBO-peildatum 2025)',
    basisEn: 'KvK 85147850 · Company.info / Official Registry',
    basisNl: 'KvK 85147850 · Company.info / Handelsregister',
    defaultStatus: 'unverified',
    defaultReferenceCode: 'KvK 85147850 · UBO ref 20-10-2025',
    defaultSourceUrl: '/assets/aistudio/Eigendom_en_bestuur_VvE_Lucellestraat_a867add6.png',
    defaultNoteEn: 'Verify live KvK extract & sole/joint signing authority of G. Bolsenbroek and R. Damen.',
    defaultNoteNl: 'Controleer actueel KvK-uittreksel en zelfstandige/gezamenlijke tekenbevoegdheid G. Bolsenbroek & R. Damen.',
  },
  {
    recordId: 'kvk-cavides-consilium',
    category: 'kvk_governance',
    code: 'KVK-02',
    titleEn: 'Cavides Holding, Contalca & Consilium UBO Chain',
    titleNl: 'KvK-keten Cavides Holding, Contalca & Consilium Total Care',
    basisEn: 'Deed 49661 (26-11-2015) · KvK 64648656',
    basisNl: 'Akte 49661 (26-11-2015) · KvK 64648656',
    defaultStatus: 'unverified',
    defaultReferenceCode: 'Deed 49661 · Group ref 25-03-2026',
    defaultSourceUrl: '/assets/aistudio/Eigendom_en_bestuur_VvE_Lucellestraat_a867add6.png',
    defaultNoteEn: 'Independent KvK extract check required beyond supplied Company.info summary.',
    defaultNoteNl: 'Onafhankelijke controle op basis van officieel KvK-uittreksel vereist naast aangeleverde samenvatting.',
  },
  {
    recordId: 'jvb-accounts-2024',
    category: 'financial_claim',
    code: 'FIN-01',
    titleEn: 'JVB Annual Accounts FY 2024 (Equity –€21,906 / Cash €380)',
    titleNl: 'Jaarrekening JVB 2024 (Eigen vermogen –€ 21.906 / Kas € 380)',
    basisEn: 'Filed Financial Statements 31-12-2024',
    basisNl: 'Gedeponeerde jaarrekening 31-12-2024',
    defaultStatus: 'unverified',
    defaultReferenceCode: 'FY2024 Balance Sheet 31-12-2024',
    defaultSourceUrl: '/assets/aistudio/Eigendom_en_bestuur_VvE_Lucellestraat_a867add6.png',
    defaultNoteEn: 'Confirm original PDF filing at KvK; liquidity figures require VvE trust-account separation check.',
    defaultNoteNl: 'Verifieer gedeponeerde PDF bij KvK; controleer scheiding derdengeldenrekening van de VvE.',
  },
  {
    recordId: 'taxatie-23-1-2026',
    category: 'financial_claim',
    code: 'SCH-01',
    titleEn: 'Damage Valuation 23-1 (€4,906.36 Lengkeek Claim)',
    titleNl: 'Taxatierapport 23-1 (€ 4.906,36 Lengkeek-uitkering)',
    basisEn: 'Kitchen €4,513.88 + Emergency €392.48',
    basisNl: 'Keuken € 4.513,88 + Beredding € 392,48',
    defaultStatus: 'disputed',
    defaultReferenceCode: 'Brief 7020 (21-12-2026) · €392.48 double payout',
    defaultSourceUrl: '/assets/aistudio/Brief_7020_20261221_61607380_fcb2162f.pdf',
    defaultNoteEn: 'Bank trace & insurer settlement confirmation needed; €392.48 was paid twice on 24-09-2026 by JVB.',
    defaultNoteNl: 'Bankafschrift en verzekeraarspecificatie opvragen; € 392,48 op 24-09-2026 tweemaal door JVB uitgekeerd.',
  },
  {
    recordId: 'hageman-10079',
    category: 'financial_claim',
    code: 'TEC-01',
    titleEn: 'Hageman Structural Report 10079 (25-01-2019)',
    titleNl: 'Hageman-rapport Scheurvorming 10079 (25-01-2019)',
    basisEn: 'Inspectors Report 13 pp. · Photos 8 & 10',
    basisNl: 'Adviesbureau ir. J.G. Hageman B.V. (13 blz.)',
    defaultStatus: 'verified',
    defaultReferenceCode: 'Dossier 10079 · 25-01-2019',
    defaultSourceUrl: '/assets/aistudio/7020_-_Rapport_bevindingen_en_advies_Hageman_10079_25-01-2019_822bac50.pdf',
    defaultNoteEn: 'Primary engineering PDF archived in dossier; steel beam corrosion and cathodic protection advice verified.',
    defaultNoteNl: 'Originele constructeurs-PDF gearchiveerd; corrosie stalen liggers en kathodische bescherming geverifieerd.',
  },
  {
    recordId: 'doc-presentie',
    category: 'art_5_126_bw',
    code: 'BW-01',
    titleEn: 'AGM Opening Attendance List (9 Dec 2026)',
    titleNl: 'Presentielijst bij opening ALV (9 dec 2026)',
    basisEn: 'Art. 5:126 BW · Requested 19 Dec 2026',
    basisNl: 'Art. 5:126 BW · Gevorderd 19 dec 2026',
    defaultStatus: 'pending_delivery',
    defaultReferenceCode: 'Demand Dec 19 / Deadline Dec 24, 2026',
    defaultSourceUrl: '/assets/aistudio/Gmail_-_ALV_9_december_2026__verzoek_om_presentielijst__volmachten_en_onderbouwing_quorum_eebbe736.pdf',
    defaultNoteEn: 'Awaiting signed opening attendance sheet showing exact votes present at start of meeting.',
    defaultNoteNl: 'Wacht op ondertekende presentielijst bij aanvang met exacte stemmen per appartementsrecht.',
  },
  {
    recordId: 'doc-volmacht',
    category: 'art_5_126_bw',
    code: 'BW-02',
    titleEn: 'Proxies & Pre-Opening Timestamps (Large Owner)',
    titleNl: 'Volmachten & ontvangsttijdstip (grooteigenaar)',
    basisEn: 'Art. 5:126 BW · Art. 2:14 / 2:15 BW',
    basisNl: 'Art. 5:126 BW · Art. 2:14 / 2:15 BW',
    defaultStatus: 'disputed',
    defaultReferenceCode: 'Bolsenbroek email 21-12-2026 (late proxy admitted)',
    defaultSourceUrl: '/assets/aistudio/Gmail_-_ALV_9_december_2026__verzoek_om_presentielijst__volmachten_en_onderbouwing_quorum_eebbe736.pdf',
    defaultNoteEn: 'Manager admitted Dec 21 that large-owner proxy arrived one day late; signed proxies & headers still withheld.',
    defaultNoteNl: 'Beheerder erkende 21 dec dat volmacht grooteigenaar dag te laat was; onderliggende volmachten nog niet verstrekt.',
  },
  {
    recordId: 'doc-stemtelling',
    category: 'art_5_126_bw',
    code: 'BW-03',
    titleEn: 'Itemized Vote Tally (With & Without Large Owner)',
    titleNl: 'Gespecificeerde stemtelling per agendapunt',
    basisEn: 'Art. 5:126 BW · Twinq 354 & Minutes 9 Dec',
    basisNl: 'Art. 5:126 BW · Twinq 354 & Notulen 9 dec',
    defaultStatus: 'pending_delivery',
    defaultReferenceCode: 'Minutes 09-12-2026 vs Twinq 354',
    defaultSourceUrl: '/assets/aistudio/354_4b02c03e.pdf',
    defaultNoteEn: 'Twinq summary 354 recycled past-tense 9 Dec outcomes prior to Jan 11 vote; raw per-item tally requested.',
    defaultNoteNl: 'Twinq-overzicht 354 nam besluiten van 9 dec in verleden tijd over vóór 11 jan; ruwe stemtelling gevorderd.',
  },
  {
    recordId: 'doc-bevoegdheid',
    category: 'art_5_126_bw',
    code: 'BW-04',
    titleEn: 'Representation Authority (Bolsenbroek / Soomers / Van Leeuwen)',
    titleNl: 'Vertegenwoordigingsbevoegdheid (Bolsenbroek / Soomers / Van Leeuwen)',
    basisEn: 'Art. 5:126 BW · Letter 7020 (22 Dec 2026)',
    basisNl: 'Art. 5:126 BW · Brief 7020 (22 dec 2026)',
    defaultStatus: 'disputed',
    defaultReferenceCode: 'Brief 7020 22-12-2026 · Signed by J. van Leeuwen',
    defaultSourceUrl: '/assets/aistudio/Brief_7020_20261222_61617113_cdadc82d.pdf',
    defaultNoteEn: 'Dec 9 minutes stated J. van Leeuwen left JVB, yet Dec 22 Letter 7020 bears his signature as VvE Manager.',
    defaultNoteNl: 'Notulen 9 dec vermeldden dat J. van Leeuwen uit dienst was, maar Brief 7020 (22 dec) draagt zijn handtekening.',
  },
];

export function buildInitialVerifications(lang: 'en' | 'nl'): Record<string, StoredVerificationRecord> {
  const out: Record<string, StoredVerificationRecord> = {};
  for (const item of DOSSIER_VERIFICATION_ITEMS) {
    out[item.recordId] = {
      recordId: item.recordId,
      status: item.defaultStatus,
      referenceCode: item.defaultReferenceCode,
      sourceUrl: item.defaultSourceUrl,
      verifierLabel: 'Dossier Baseline',
      note: lang === 'en' ? item.defaultNoteEn : item.defaultNoteNl,
      updatedAtIso: '2026-12-24T12:00:00.000Z',
    };
  }
  return out;
}

export function loadLocalVerifications(lang: 'en' | 'nl'): Record<string, StoredVerificationRecord> {
  const base = buildInitialVerifications(lang);
  try {
    const raw = window.localStorage.getItem(VERIFICATION_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<string, Partial<StoredVerificationRecord>>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return base;
    for (const item of DOSSIER_VERIFICATION_ITEMS) {
      const saved = parsed[item.recordId];
      if (saved && typeof saved === 'object') {
        base[item.recordId] = {
          ...base[item.recordId],
          status:
            saved.status === 'pending_delivery' ||
            saved.status === 'unverified' ||
            saved.status === 'verified' ||
            saved.status === 'disputed'
              ? saved.status
              : base[item.recordId].status,
          referenceCode:
            typeof saved.referenceCode === 'string'
              ? saved.referenceCode.slice(0, 120)
              : base[item.recordId].referenceCode,
          sourceUrl:
            typeof saved.sourceUrl === 'string'
              ? saved.sourceUrl.slice(0, 240)
              : base[item.recordId].sourceUrl,
          verifierLabel:
            typeof saved.verifierLabel === 'string'
              ? saved.verifierLabel.slice(0, 48)
              : base[item.recordId].verifierLabel,
          note:
            typeof saved.note === 'string' ? saved.note.slice(0, 500) : base[item.recordId].note,
          updatedAtIso:
            typeof saved.updatedAtIso === 'string'
              ? saved.updatedAtIso
              : base[item.recordId].updatedAtIso,
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return base;
}

export function mapDocumentStatusToVerification(
  docStatus: 'openstaand' | 'deels' | 'ontvangen' | 'geweigerd'
): VerificationStatus {
  if (docStatus === 'ontvangen') return 'verified';
  if (docStatus === 'geweigerd') return 'disputed';
  if (docStatus === 'deels') return 'unverified';
  return 'pending_delivery';
}

export function mapVerificationToDocumentStatus(
  status: VerificationStatus
): 'openstaand' | 'deels' | 'ontvangen' | 'geweigerd' {
  if (status === 'verified') return 'ontvangen';
  if (status === 'disputed') return 'geweigerd';
  if (status === 'unverified') return 'deels';
  return 'openstaand';
}
