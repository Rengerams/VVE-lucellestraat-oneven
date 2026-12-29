export interface DiplomaLocalizedText {
  en: string;
  nl: string;
}

export interface DiplomaTier {
  id: string;
  min: number;
  max: number;
  rangeLabel: string;
  title: DiplomaLocalizedText;
  blurb: DiplomaLocalizedText;
  badgeClass: string;
  accentClass: string;
  darkBadgeClass: string;
}

export const DIPLOMA_MAX_SCORE = 26;

export const DIPLOMA_TIERS: DiplomaTier[] = [
  {
    id: 'kantoor',
    min: 0,
    max: 5,
    rangeLabel: '0–5',
    title: { nl: 'Medewerker kantoor', en: 'Office Staff' },
    blurb: {
      nl: 'Je weet waar het koffieapparaat staat en waar het woord “stemmingmakend” wordt afgedrukt.',
      en: 'You know where the coffee machine is and where the “inflammatory” stamp is stored.',
    },
    badgeClass: 'border-stone-300 bg-stone-100 text-stone-800',
    accentClass: 'bg-stone-50 border-stone-300',
    darkBadgeClass: 'border-slate-400/40 bg-slate-500/20 text-slate-200',
  },
  {
    id: 'manager',
    min: 6,
    max: 10,
    rangeLabel: '6–10',
    title: { nl: 'VvE-manager', en: 'HOA Manager' },
    blurb: {
      nl: 'Je beheerst de basisprincipes van sjabloonbrieven en uitstelgedrag richting het volgende boekjaar.',
      en: 'You master template letters and postponing decisions to the next fiscal year.',
    },
    badgeClass: 'border-sky-300 bg-sky-100 text-sky-900',
    accentClass: 'bg-sky-50 border-sky-300',
    darkBadgeClass: 'border-sky-400/45 bg-sky-500/20 text-sky-200',
  },
  {
    id: 'regio',
    min: 11,
    max: 15,
    rangeLabel: '11–15',
    title: { nl: 'Regiomanager', en: 'Regional Manager' },
    blurb: {
      nl: 'Je leest notulen diagonaal, prikt door de eerste volmacht heen en kent het verschil tussen een dak en een blaar.',
      en: 'You spot shaky proxies and know the difference between a roof and a blister.',
    },
    badgeClass: 'border-indigo-300 bg-indigo-100 text-indigo-900',
    accentClass: 'bg-indigo-50 border-indigo-300',
    darkBadgeClass: 'border-indigo-400/45 bg-indigo-500/20 text-indigo-200',
  },
  {
    id: 'tc',
    min: 16,
    max: 20,
    rangeLabel: '16–20',
    title: { nl: 'Technische commissie', en: 'Technical Committee' },
    blurb: {
      nl: 'Bouwkundige rapporten, Hageman-scheuren en dakinspecties hebben geen geheimen meer voor jou.',
      en: 'Structural reports, crack gauges, and roof inspections hold no secrets for you.',
    },
    badgeClass: 'border-amber-300 bg-amber-100 text-amber-950',
    accentClass: 'bg-amber-50 border-amber-300',
    darkBadgeClass: 'border-amber-400/50 bg-amber-500/20 text-amber-200',
  },
  {
    id: 'forensisch',
    min: 21,
    max: 25,
    rangeLabel: '21–25',
    title: { nl: 'Forensisch VvE-onderzoeker', en: 'Forensic HOA Investigator' },
    blurb: {
      nl: 'Scherp op KvK-uittreksels, UBO-lijnen, quorumrekenkunde en 5:126 BW-inzagerecht.',
      en: 'Razor-sharp on registry extracts, UBO chains, quorum math, and statutory inspection rights.',
    },
    badgeClass: 'border-emerald-300 bg-emerald-100 text-emerald-950',
    accentClass: 'bg-emerald-50 border-emerald-300',
    darkBadgeClass: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
  },
  {
    id: 'renger',
    min: 26,
    max: 26,
    rangeLabel: '26/26',
    title: { nl: 'Renger Vegting', en: 'Renger Vegting' },
    blurb: {
      nl: 'Volledige dossierkennis. De complete 3D-wijk, alle notulen en elk uittreksel zitten paraat.',
      en: 'Total dossier mastery. Every memo, inspection, and registry line is locked in.',
    },
    badgeClass: 'border-red-700 bg-red-50 text-red-900',
    accentClass: 'bg-amber-50/90 border-amber-500',
    darkBadgeClass: 'border-red-400/60 bg-amber-500/25 text-amber-100',
  },
];

export function getDiplomaForScore(score: number): DiplomaTier {
  const clamped = Math.max(0, Math.min(DIPLOMA_MAX_SCORE, Math.round(score)));
  return (
    DIPLOMA_TIERS.find((tier) => clamped >= tier.min && clamped <= tier.max) ?? DIPLOMA_TIERS[0]
  );
}

/**
 * Maps collected 3D world items onto the 0–26 qualification scale.
 * Only 100% completion (all items collected) unlocks 26/26 — Renger Vegting.
 */
export function getGameDiplomaProgress(collectedCount: number, totalCount: number): {
  score: number;
  tier: DiplomaTier;
  nextTier: DiplomaTier | null;
  itemsToNext: number;
} {
  const safeTotal = Math.max(1, totalCount);
  const clampedCollected = Math.max(0, Math.min(safeTotal, collectedCount));
  const score =
    clampedCollected >= safeTotal
      ? DIPLOMA_MAX_SCORE
      : Math.min(DIPLOMA_MAX_SCORE - 1, Math.floor((clampedCollected / safeTotal) * DIPLOMA_MAX_SCORE));
  const tier = getDiplomaForScore(score);
  const tierIdx = DIPLOMA_TIERS.findIndex((t) => t.id === tier.id);
  const nextTier = tierIdx >= 0 && tierIdx < DIPLOMA_TIERS.length - 1 ? DIPLOMA_TIERS[tierIdx + 1] : null;
  const itemsForNext = nextTier ? Math.ceil((nextTier.min / DIPLOMA_MAX_SCORE) * safeTotal) : safeTotal;
  const itemsToNext = nextTier ? Math.max(1, itemsForNext - clampedCollected) : 0;

  return { score, tier, nextTier, itemsToNext };
}
