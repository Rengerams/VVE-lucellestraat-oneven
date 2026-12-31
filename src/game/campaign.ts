import { EXPLORE_RADIUS_METERS } from './amsterdamGeo';
import { WORLD_ITEMS } from './gameData';
import type { QuestCategory } from './gameData';
import type { GameMood, GamePhase } from './GameCanvas';

export type EndingId = 'slecht' | 'normaal' | 'goed' | 'geheim';
export type QualityMode = 'auto' | 'hoog' | 'bespaar';
export type RenderScale = 0.5 | 0.75 | 1 | 1.25;
export const RENDER_SCALE_OPTIONS: RenderScale[] = [0.5, 0.75, 1, 1.25];

const SAVEGAME_STORAGE_KEY = 'vve-lucellestraat-savegame-v1';
const VALID_COLLECTIBLE_IDS = new Set(WORLD_ITEMS.map((item) => item.id));
const MAX_SCORE = 10_000_000;
const MAX_ELAPSED_SECONDS = 31_536_000; // 1 year
const MAX_COMBO = 10_000;
const PLAYER_MIN_Y = -2;
const PLAYER_MAX_Y = 25;
const MIN_VALID_SAVE_TIMESTAMP_MS = Date.UTC(2020, 0, 1);

export interface SavedGameState {
  version: 1;
  collectedIds: string[];
  score: number;
  health: number;
  elapsedSeconds: number;
  maxCombo: number;
  carMissionWon: boolean;
  carBonusEarned: boolean;
  greetedResidents: string[];
  mood: GameMood;
  playerPos: { x: number; y: number; z: number; yaw: number };
  savedAt: string;
}

function normalizeYaw(yaw: unknown): number {
  if (typeof yaw !== 'number' || !Number.isFinite(yaw)) return 0.8;
  return Math.atan2(Math.sin(yaw), Math.cos(yaw));
}

function sanitizeCollectedIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const validUnique = new Set<string>();
  for (const id of ids) {
    if (typeof id === 'string' && VALID_COLLECTIBLE_IDS.has(id)) {
      validUnique.add(id);
    }
  }
  return Array.from(validUnique);
}

function sanitizeResidentIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const unique = new Set<string>();
  for (const id of ids) {
    if (typeof id === 'string' && id.length > 0 && id.length <= 64) {
      unique.add(id);
      if (unique.size >= 64) break;
    }
  }
  return Array.from(unique);
}

function parseValidSavedAt(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsedMs = Date.parse(trimmed);
  if (
    !Number.isFinite(parsedMs) ||
    parsedMs < MIN_VALID_SAVE_TIMESTAMP_MS ||
    parsedMs > Date.now() + 86_400_000
  ) {
    return null;
  }
  return new Date(parsedMs).toISOString();
}

function isWithinWorldBounds(x: number, y: number, z: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return false;
  if (y < PLAYER_MIN_Y || y > PLAYER_MAX_Y) return false;
  return Math.hypot(x, z) <= EXPLORE_RADIUS_METERS;
}

export function loadSavedGame(): SavedGameState | null {
  try {
    const raw = window.localStorage.getItem(SAVEGAME_STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<SavedGameState>;
    if (
      !p ||
      typeof p !== 'object' ||
      p.version !== 1 ||
      !Array.isArray(p.collectedIds) ||
      typeof p.score !== 'number' ||
      !Number.isFinite(p.score) ||
      p.score < 0 ||
      typeof p.health !== 'number' ||
      !Number.isFinite(p.health) ||
      p.health <= 0 ||
      !p.playerPos ||
      typeof p.playerPos !== 'object' ||
      typeof p.playerPos.x !== 'number' ||
      typeof p.playerPos.y !== 'number' ||
      typeof p.playerPos.z !== 'number' ||
      !isWithinWorldBounds(p.playerPos.x, p.playerPos.y, p.playerPos.z)
    ) {
      console.warn('[campaign] Ongeldige of beschadigde savegame genegeerd.');
      return null;
    }

    const validSavedAt = parseValidSavedAt(p.savedAt);
    if (p.savedAt !== undefined && validSavedAt === null) {
      console.warn('[campaign] Ongeldige savedAt-datum in savegame vervangen door huidige tijd.');
    }

    return {
      version: 1,
      collectedIds: sanitizeCollectedIds(p.collectedIds),
      score: Math.min(MAX_SCORE, Math.max(0, Math.round(p.score))),
      health: Math.max(1, Math.min(125, Math.round(p.health))),
      elapsedSeconds:
        typeof p.elapsedSeconds === 'number' && Number.isFinite(p.elapsedSeconds)
          ? Math.min(MAX_ELAPSED_SECONDS, Math.max(0, p.elapsedSeconds))
          : 0,
      maxCombo:
        typeof p.maxCombo === 'number' && Number.isFinite(p.maxCombo)
          ? Math.min(MAX_COMBO, Math.max(0, Math.round(p.maxCombo)))
          : 0,
      carMissionWon: Boolean(p.carMissionWon),
      carBonusEarned: Boolean(p.carBonusEarned),
      greetedResidents: sanitizeResidentIds(p.greetedResidents),
      mood: p.mood === 'schemer' || p.mood === 'regen' ? p.mood : 'zon',
      playerPos: {
        x: p.playerPos.x,
        y: p.playerPos.y,
        z: p.playerPos.z,
        yaw: normalizeYaw(p.playerPos.yaw),
      },
      savedAt: validSavedAt ?? new Date().toISOString(),
    };
  } catch (err) {
    console.warn('[campaign] Kon opgeslagen spel niet laden uit localStorage:', err);
    return null;
  }
}

export function saveSavedGame(data: SavedGameState): boolean {
  if (
    !Number.isFinite(data.score) ||
    !Number.isFinite(data.health) ||
    !Number.isFinite(data.playerPos.x) ||
    !Number.isFinite(data.playerPos.y) ||
    !Number.isFinite(data.playerPos.z)
  ) {
    console.warn('[campaign] Savegame bevat ongeldige numerieke waarden en is niet opgeslagen.');
    return false;
  }

  let clampedX = data.playerPos.x;
  let clampedZ = data.playerPos.z;
  const dist = Math.hypot(clampedX, clampedZ);
  if (dist > EXPLORE_RADIUS_METERS && dist > 1e-4) {
    const scale = EXPLORE_RADIUS_METERS / dist;
    clampedX = Number((clampedX * scale).toFixed(2));
    clampedZ = Number((clampedZ * scale).toFixed(2));
  }

  const sanitized: SavedGameState = {
    version: 1,
    collectedIds: sanitizeCollectedIds(data.collectedIds),
    score: Math.min(MAX_SCORE, Math.max(0, Math.round(data.score))),
    health: Math.max(1, Math.min(125, Math.round(data.health))),
    elapsedSeconds: Number.isFinite(data.elapsedSeconds)
      ? Math.min(MAX_ELAPSED_SECONDS, Math.max(0, data.elapsedSeconds))
      : 0,
    maxCombo: Number.isFinite(data.maxCombo)
      ? Math.min(MAX_COMBO, Math.max(0, Math.round(data.maxCombo)))
      : 0,
    carMissionWon: Boolean(data.carMissionWon),
    carBonusEarned: Boolean(data.carBonusEarned),
    greetedResidents: sanitizeResidentIds(data.greetedResidents),
    mood: data.mood === 'schemer' || data.mood === 'regen' ? data.mood : 'zon',
    playerPos: {
      x: clampedX,
      y: Math.min(PLAYER_MAX_Y, Math.max(PLAYER_MIN_Y, data.playerPos.y)),
      z: clampedZ,
      yaw: normalizeYaw(data.playerPos.yaw),
    },
    savedAt: parseValidSavedAt(data.savedAt) ?? new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(SAVEGAME_STORAGE_KEY, JSON.stringify(sanitized));
    return true;
  } catch (err) {
    console.warn('[campaign] Kon voortgang niet opslaan in localStorage:', err);
    return false;
  }
}

export function clearSavedGame(): boolean {
  try {
    window.localStorage.removeItem(SAVEGAME_STORAGE_KEY);
    return true;
  } catch (err) {
    console.warn('[campaign] Kon opgeslagen spel niet wissen uit localStorage:', err);
    return false;
  }
}

interface CategoryProgress {
  collected: number;
  total: number;
}

export interface CampaignProgress {
  roof: CategoryProgress;
  proof: CategoryProgress;
  action: CategoryProgress;
  story: CategoryProgress;
  readyForAlv: boolean;
}

export interface AlvPerks {
  hageman: boolean; // story-hageman-2019 -> Extra krachtige tegenaanval
  deurdranger: boolean; // actie-deurdranger -> Extra steun van bewoners
  berging: boolean; // actie-berging -> Meer geduld (125% start/max)
  schadefotos: boolean; // dak-gevolgschade -> Eén aanval automatisch weerleggen
  spookvolmacht: boolean; // bw-volmacht -> Quorum-bluf direct verzwakken
  leasebakMission: boolean; // Operatie Spookvolmacht voltooid -> extra verzwakking & geheim-einde sleutel
}

export interface EndingDetails {
  id: EndingId;
  kicker: string;
  title: string;
  epilogue: string;
  accent: 'red' | 'sky' | 'emerald' | 'amber';
}

export const ENDING_DETAILS: Record<EndingId, EndingDetails> = {
  slecht: {
    id: 'slecht',
    kicker: 'SLECHT EINDE · VERZOEKEN VERWORPEN',
    title: 'Doorgeschoven naar 2028',
    epilogue:
      'Bolsenbroek slaat het rode stempel dwars door het dossier. Je verzoek belandt bij de Duurzaamheidscommissie van 2028, pagina 4 blijft maagdelijk wit en de daktrim blijft officieel “Niet Oke”.',
    accent: 'red',
  },
  normaal: {
    id: 'normaal',
    kicker: 'NORMAAL EINDE · STATUTAIR PRECEDENT',
    title: 'Een Tweede ALV Wordt Afgedwongen!',
    epilogue:
      'Net als in november 2019 stort het kaartenhuis zonder tijdige volmacht in. Jansen VvE Beheer moet een rechtsgeldige Tweede ALV uitschrijven met gecontroleerde presentielijst — al is de € 4.906,36 schadevergoeding nog onderwerp van debat.',
    accent: 'sky',
  },
  goed: {
    id: 'goed',
    kicker: 'GOED EINDE · VOLLE OVERWINNING',
    title: 'Schadevergoeding (€ 4.906,36) Vrijgegeven!',
    epilogue:
      'Met alle 7 echte schadefoto’s van 23-1, Hageman 10079 en sluitend 5:126 BW-bewijs geeft de vergadering de € 4.906,36 Lengkeek-uitkering direct vrij, start onafhankelijk onderzoek én herstelt de standleidingen volgens offerte.',
    accent: 'emerald',
  },
  geheim: {
    id: 'geheim',
    kicker: 'GEHEIM EINDE · DE NIEUWE EINDBAAS',
    title: 'Je Wordt Zelf VvE-Beheerder!',
    epilogue:
      'Bolsenbroek geeft het stokje verslagen aan jou over! Drie weken later betrap je jezelf in clubhuis Blauw Wit op een verdacht bekende zin: “Dat staat op de website, en laten we dat doorschuiven naar de commissie van 2028…”',
    accent: 'amber',
  },
};

export function getEndingDetails(endingId: EndingId, perks?: AlvPerks): EndingDetails {
  const base = ENDING_DETAILS[endingId];
  if (endingId !== 'goed' || !perks) return base;

  const evidenceParts = ['het volledige dakdossier', 'sluitend 5:126 BW-bewijs'];
  if (perks.schadefotos) evidenceParts.push('de schadefoto’s van 23-1');
  if (perks.hageman) evidenceParts.push('Hageman-rapport 10079');
  const last = evidenceParts.pop();
  const evidenceText = evidenceParts.length
    ? `${evidenceParts.join(', ')} én ${last}`
    : last ?? 'het volledige dossier';

  return {
    ...base,
    epilogue: `Met ${evidenceText} geeft de vergadering de € 4.906,36 Lengkeek-uitkering direct vrij, start onafhankelijk onderzoek én herstelt de standleidingen volgens offerte.`,
  };
}

export function computeAlvPerks(
  collectedIds: readonly string[],
  leasebakMissionWon = false
): AlvPerks {
  const set = new Set(collectedIds);
  return {
    hageman: set.has('story-hageman-2019'),
    deurdranger: set.has('actie-deurdranger'),
    berging: set.has('actie-berging'),
    schadefotos: set.has('dak-gevolgschade'),
    spookvolmacht: set.has('bw-volmacht'),
    leasebakMission: leasebakMissionWon,
  };
}

export function resolveEnding(params: {
  won: boolean;
  perks: AlvPerks;
  collectedIds: readonly string[];
  bossPlayerHp: number;
  practice?: boolean;
}): EndingId {
  const { won, perks, collectedIds, bossPlayerHp, practice = false } = params;
  if (!won) return 'slecht';
  if (practice) return 'normaal';

  const progress = getCampaignProgress(collectedIds);
  if (!progress.readyForAlv) {
    return 'normaal';
  }

  const perkCount = [
    perks.hageman,
    perks.deurdranger,
    perks.berging,
    perks.schadefotos,
    perks.spookvolmacht,
  ].filter(Boolean).length;

  // Geheim einde: volledig kerndossier (Dak 5/5 & 5:126 BW 4/4) + alle 5 ALV-voordelen + Operatie Spookvolmacht (of vrijwel alle Kroniek-verhalen),
  // óf ongeschonden gewonnen (100%+ Geduld) met minstens 4 voordelen + Leasebak-missie.
  if (
    (perkCount === 5 && (perks.leasebakMission || progress.story.collected >= progress.story.total - 2)) ||
    (perkCount >= 4 && perks.leasebakMission && bossPlayerHp >= 100)
  ) {
    return 'geheim';
  }

  // Goed einde: volledig kerndossier én minstens 3 voltooide ALV-voordelen
  if (perkCount >= 3) {
    return 'goed';
  }

  return 'normaal';
}

export interface ActCue {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  accent: 'amber' | 'sky' | 'violet' | 'emerald' | 'red';
}

/** One source of truth for the collectible counters used by the HUD and the director overlay. */
export function getCampaignProgress(collectedIds: readonly string[]): CampaignProgress {
  const collected = new Set(collectedIds);
  const count = (category: QuestCategory): CategoryProgress => {
    let total = 0;
    let found = 0;
    for (const item of WORLD_ITEMS) {
      if (item.category !== category) continue;
      total += 1;
      if (collected.has(item.id)) found += 1;
    }
    return { collected: found, total };
  };

  const roof = count('dakinspectie');
  const proof = count('bewijs');
  const action = count('actiepunt');
  const story = count('verhaal');

  return {
    roof,
    proof,
    action,
    story,
    readyForAlv: roof.collected >= roof.total && proof.collected >= proof.total,
  };
}

const FINALE_CUE: ActCue = {
  id: 'finale',
  kicker: 'FINALE',
  title: 'QUORUM ONTMASKERD',
  subtitle: 'De spookvolmacht is verslagen. De Tweede ALV kan beginnen.',
  accent: 'emerald',
};

const DEFEAT_CUE: ActCue = {
  id: 'afloop',
  kicker: 'DE AFLOOP',
  title: 'GEDULD OFFICIEEL OP',
  subtitle: 'Even diep ademhalen. De VvE wacht geduldig op uw volgende poging.',
  accent: 'red',
};

const ACT_1_CUE: ActCue = {
  id: 'act-1',
  kicker: 'AKTE I · HET DAK',
  title: 'ALLES IN GOEDE STAAT',
  subtitle: 'Vijf gebreken, nul excuses. Fotografeer de waarheid.',
  accent: 'amber',
};

const ACT_2_CUE: ActCue = {
  id: 'act-2',
  kicker: 'AKTE II · HET BEWIJS',
  title: 'DE SPOOKVOLMACHT',
  subtitle: 'Het dak is vastgelegd. Nu de vier 5:126 BW-stukken verzamelen.',
  accent: 'sky',
};

const ACT_3_CUE: ActCue = {
  id: 'act-3',
  kicker: 'AKTE III · DE TWEEDE ALV',
  title: 'TIJD VOOR QUORUM',
  subtitle: 'Daal af via de oosttrap en daag Bolsenbroek uit.',
  accent: 'sky',
};

/** The current story act, based on the same canonical progress counters the HUD shows. */
export function getActCue(progress: CampaignProgress, phase: GamePhase): ActCue | null {
  if (phase === 'victory') return FINALE_CUE;
  if (phase === 'defeat') return DEFEAT_CUE;
  if (phase !== 'playing') return null;

  if (!progress.readyForAlv) {
    if (progress.roof.collected >= progress.roof.total && progress.proof.collected < progress.proof.total) {
      return ACT_2_CUE;
    }
    return ACT_1_CUE;
  }

  return ACT_3_CUE;
}

export const AUTO_CINEMA_CUE: ActCue = {
  id: 'auto-cinema',
  kicker: 'AUTO-CINEMA',
  title: 'DE RODE LEASEBAK',
  subtitle: 'Hij staat op de stoep, hij heeft gevoelens en hij wil rijden.',
  accent: 'amber',
};
