import { WORLD_ITEMS } from './gameData';
import type { QuestCategory } from './gameData';
import type { GamePhase } from './GameCanvas';

export interface CategoryProgress {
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

/** The current story act, based on the same canonical progress counters the HUD shows. */
export function getActCue(progress: CampaignProgress, phase: GamePhase): ActCue | null {
  if (phase === 'victory') {
    return {
      id: 'finale',
      kicker: 'FINALE',
      title: 'QUORUM ONTMASKERD',
      subtitle: 'De spookvolmacht is verslagen. De Tweede ALV kan beginnen.',
      accent: 'emerald',
    };
  }
  if (phase === 'defeat') {
    return {
      id: 'afloop',
      kicker: 'DE AFLOOP',
      title: 'GEDULD OFFICIEEL OP',
      subtitle: 'Even diep ademhalen. De VvE wacht geduldig op uw volgende poging.',
      accent: 'red',
    };
  }
  if (phase !== 'playing') return null;

  if (!progress.readyForAlv) {
    if (progress.roof.collected >= progress.roof.total && progress.proof.collected < progress.proof.total) {
      return {
        id: 'act-2',
        kicker: 'AKTE II · HET BEWIJS',
        title: 'DE SPOOKVOLMACHT',
        subtitle: 'Het dak is vastgelegd. Nu de vier 5:126 BW-stukken verzamelen.',
        accent: 'sky',
      };
    }
    return {
      id: 'act-1',
      kicker: 'AKTE I · HET DAK',
      title: 'ALLES IN GOEDE STAAT',
      subtitle: 'Vijf gebreken, nul excuses. Fotografeer de waarheid.',
      accent: 'amber',
    };
  }

  return {
    id: 'act-3',
    kicker: 'AKTE III · DE TWEEDE ALV',
    title: 'TIJD VOOR QUORUM',
    subtitle: 'Daal af via de oosttrap en daag Bolsenbroek uit.',
    accent: 'sky',
  };
}

export const AUTO_CINEMA_CUE: ActCue = {
  id: 'auto-cinema',
  kicker: 'AUTO-CINEMA',
  title: 'DE RODE LEASEBAK',
  subtitle: 'Hij staat op de stoep, hij heeft gevoelens en hij wil rijden.',
  accent: 'amber',
};
