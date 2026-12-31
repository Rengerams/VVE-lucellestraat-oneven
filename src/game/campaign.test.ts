import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { EXPLORE_RADIUS_METERS } from './amsterdamGeo';
import {
  ENDING_DETAILS,
  clearSavedGame,
  computeAlvPerks,
  getActCue,
  getCampaignProgress,
  getEndingDetails,
  loadSavedGame,
  resolveEnding,
  saveSavedGame,
  type SavedGameState,
} from './campaign';
import { WORLD_ITEMS } from './gameData';

const ROOF_IDS = WORLD_ITEMS.filter((i) => i.category === 'dakinspectie').map((i) => i.id);
const PROOF_IDS = WORLD_ITEMS.filter((i) => i.category === 'bewijs').map((i) => i.id);
const STORY_IDS = WORLD_ITEMS.filter((i) => i.category === 'verhaal').map((i) => i.id);
const CORE_DOSSIER_IDS = [...ROOF_IDS, ...PROOF_IDS];

const ALL_FIVE_PERK_IDS = [
  'story-hageman-2019',
  'actie-deurdranger',
  'actie-berging',
  'dak-gevolgschade',
  'bw-volmacht',
];

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
  };
}

function makeBaseSave(overrides: Partial<SavedGameState> = {}): SavedGameState {
  return {
    version: 1,
    collectedIds: ['dak-plooivorming', 'bw-volmacht'],
    score: 450,
    health: 100,
    elapsedSeconds: 120,
    maxCombo: 3,
    carMissionWon: false,
    carBonusEarned: true,
    greetedResidents: ['win-23-2'],
    mood: 'zon',
    playerPos: { x: 3, y: 0, z: 8.2, yaw: 0.8 },
    savedAt: '2026-12-30T12:00:00.000Z',
    ...overrides,
  };
}

describe('Eindscenario’s (resolveEnding, computeAlvPerks & getEndingDetails)', () => {
  it('geeft altijd slecht einde bij verlies, zelfs met volledig dossier, alle perks en 125% geduld', () => {
    const collectedIds = [...CORE_DOSSIER_IDS, ...ALL_FIVE_PERK_IDS, ...STORY_IDS];
    const perks = computeAlvPerks(collectedIds, true);
    const ending = resolveEnding({
      won: false,
      perks,
      collectedIds,
      bossPlayerHp: 125,
      practice: false,
    });
    assert.equal(ending, 'slecht');
  });

  it('blokkeert goed en geheim einde in oefenmodus (altijd normaal bij winst)', () => {
    const collectedIds = [...CORE_DOSSIER_IDS, ...ALL_FIVE_PERK_IDS, ...STORY_IDS];
    const perks = computeAlvPerks(collectedIds, true);
    const ending = resolveEnding({
      won: true,
      perks,
      collectedIds,
      bossPlayerHp: 125,
      practice: true,
    });
    assert.equal(ending, 'normaal');
  });

  it('geeft normaal einde als het kerndossier (Dak 5/5 & 5:126 BW 4/4) niet compleet is', () => {
    // Mis 1 dak-item ondanks alle overige perks en 125 HP
    const incompleteRoof = ROOF_IDS.filter((id) => id !== 'dak-gevolgschade');
    const collectedIds = [
      ...incompleteRoof,
      ...PROOF_IDS,
      'story-hageman-2019',
      'actie-deurdranger',
      'actie-berging',
      ...STORY_IDS,
    ];
    const perks = computeAlvPerks(collectedIds, true);
    assert.equal(getCampaignProgress(collectedIds).readyForAlv, false);
    assert.equal(
      resolveEnding({ won: true, perks, collectedIds, bossPlayerHp: 125 }),
      'normaal'
    );

    // Mis 1 bewijs-item ondanks compleet dak
    const incompleteProof = PROOF_IDS.slice(0, PROOF_IDS.length - 1);
    const missingProofIds = [...ROOF_IDS, ...incompleteProof, 'story-hageman-2019', 'actie-deurdranger', 'actie-berging'];
    assert.equal(getCampaignProgress(missingProofIds).readyForAlv, false);
    assert.equal(
      resolveEnding({
        won: true,
        perks: computeAlvPerks(missingProofIds, true),
        collectedIds: missingProofIds,
        bossPlayerHp: 125,
      }),
      'normaal'
    );
  });

  it('geeft normaal einde bij compleet kerndossier maar minder dan 3 ALV-voordelen', () => {
    const collectedIds = [...CORE_DOSSIER_IDS]; // bevat alleen dak-gevolgschade + bw-volmacht => 2 perks
    const perks = computeAlvPerks(collectedIds, true);
    assert.equal(getCampaignProgress(collectedIds).readyForAlv, true);
    assert.equal(
      resolveEnding({ won: true, perks, collectedIds, bossPlayerHp: 125 }),
      'normaal'
    );
  });

  it('geeft goed einde bij compleet kerndossier en minstens 3 ALV-voordelen (zonder geheim-drempel)', () => {
    const threePerks = [...CORE_DOSSIER_IDS, 'story-hageman-2019']; // 3 perks
    assert.equal(
      resolveEnding({
        won: true,
        perks: computeAlvPerks(threePerks, true),
        collectedIds: threePerks,
        bossPlayerHp: 125,
      }),
      'goed'
    );

    // Grensgeval: 4 perks + leasebak-missie maar 99 HP (< 100) => nog steeds goed, niet geheim
    const fourPerks = [...CORE_DOSSIER_IDS, 'story-hageman-2019', 'actie-deurdranger'];
    assert.equal(
      resolveEnding({
        won: true,
        perks: computeAlvPerks(fourPerks, true),
        collectedIds: fourPerks,
        bossPlayerHp: 99,
      }),
      'goed'
    );

    // Grensgeval: alle 5 perks zonder leasebak-missie en net te weinig kroniek-verhalen => goed
    // Zorg dat story-hageman-2019 maar 1x telt binnen STORY_IDS grens
    const exactLowStoryIds = [
      ...CORE_DOSSIER_IDS,
      'actie-deurdranger',
      'actie-berging',
      'story-hageman-2019',
      ...STORY_IDS.filter((id) => id !== 'story-hageman-2019').slice(0, Math.max(0, STORY_IDS.length - 4)),
    ];
    const progressLow = getCampaignProgress(exactLowStoryIds);
    assert.equal(progressLow.story.collected, progressLow.story.total - 3);
    assert.equal(
      resolveEnding({
        won: true,
        perks: computeAlvPerks(exactLowStoryIds, false),
        collectedIds: exactLowStoryIds,
        bossPlayerHp: 125,
      }),
      'goed'
    );
  });

  it('geeft geheim einde via alle drie geldige ontgrendelpaden', () => {
    // Pad 1: alle 5 perks + Operatie Spookvolmacht (ook bij 1 HP)
    const fivePerksIds = [...CORE_DOSSIER_IDS, ...ALL_FIVE_PERK_IDS];
    assert.equal(
      resolveEnding({
        won: true,
        perks: computeAlvPerks(fivePerksIds, true),
        collectedIds: fivePerksIds,
        bossPlayerHp: 1,
      }),
      'geheim'
    );

    // Pad 2: alle 5 perks + vrijwel alle kroniekverhalen (total - 2) zonder leasebak-missie
    const otherStories = STORY_IDS.filter((id) => id !== 'story-hageman-2019');
    const enoughStoriesIds = [
      ...CORE_DOSSIER_IDS,
      'actie-deurdranger',
      'actie-berging',
      'story-hageman-2019',
      ...otherStories.slice(0, STORY_IDS.length - 3),
    ];
    const progress = getCampaignProgress(enoughStoriesIds);
    assert.equal(progress.story.collected, progress.story.total - 2);
    assert.equal(
      resolveEnding({
        won: true,
        perks: computeAlvPerks(enoughStoriesIds, false),
        collectedIds: enoughStoriesIds,
        bossPlayerHp: 50,
      }),
      'geheim'
    );

    // Pad 3: minimaal 4 perks + leasebak-missie + ongeschonden (>= 100 HP)
    const fourPerksIds = [...CORE_DOSSIER_IDS, 'story-hageman-2019', 'actie-deurdranger'];
    assert.equal(
      resolveEnding({
        won: true,
        perks: computeAlvPerks(fourPerksIds, true),
        collectedIds: fourPerksIds,
        bossPlayerHp: 100,
      }),
      'geheim'
    );
  });

  it('stemt de epiloog van getEndingDetails af op de verzamelde bewijzen voor het goede einde', () => {
    const basePerks = computeAlvPerks([], false);
    assert.equal(getEndingDetails('slecht', basePerks), ENDING_DETAILS.slecht);
    assert.equal(getEndingDetails('normaal', basePerks), ENDING_DETAILS.normaal);
    assert.equal(getEndingDetails('geheim', basePerks), ENDING_DETAILS.geheim);
    assert.equal(getEndingDetails('goed'), ENDING_DETAILS.goed);

    const both = getEndingDetails('goed', computeAlvPerks(['dak-gevolgschade', 'story-hageman-2019'], false));
    assert.match(both.epilogue, /schadefoto’s van 23-1/);
    assert.match(both.epilogue, /Hageman-rapport 10079/);

    const onlyHageman = getEndingDetails('goed', computeAlvPerks(['story-hageman-2019'], false));
    assert.doesNotMatch(onlyHageman.epilogue, /schadefoto’s van 23-1/);
    assert.match(onlyHageman.epilogue, /Hageman-rapport 10079/);

    const noneExtra = getEndingDetails('goed', basePerks);
    assert.match(noneExtra.epilogue, /het volledige dakdossier én sluitend 5:126 BW-bewijs/);
  });

  it('berekent campagnevoortgang en akte-cues zonder dubbele of onbekende IDs', () => {
    const duped = ['dak-plooivorming', 'dak-plooivorming', 'onbekend-item'];
    const partial = getCampaignProgress(duped);
    assert.equal(partial.roof.collected, 1);
    assert.equal(partial.readyForAlv, false);
    assert.equal(getActCue(partial, 'intro'), null);
    assert.equal(getActCue(partial, 'playing')?.id, 'act-1');

    const roofOnly = getCampaignProgress(ROOF_IDS);
    assert.equal(getActCue(roofOnly, 'playing')?.id, 'act-2');

    const ready = getCampaignProgress(CORE_DOSSIER_IDS);
    assert.equal(ready.readyForAlv, true);
    assert.equal(getActCue(ready, 'playing')?.id, 'act-3');
    assert.equal(getActCue(ready, 'victory')?.id, 'finale');
    assert.equal(getActCue(ready, 'defeat')?.id, 'afloop');
  });
});

describe('Savegame-validatie & foutafhandeling', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const originalWarn = console.warn;
  let mockStorage: ReturnType<typeof createMemoryStorage>;
  let warnings: unknown[][];

  beforeEach(() => {
    mockStorage = createMemoryStorage();
    warnings = [];
    console.warn = (...args: unknown[]) => {
      warnings.push(args);
    };
    (globalThis as { window?: unknown }).window = { localStorage: mockStorage };
  });

  afterEach(() => {
    console.warn = originalWarn;
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  it('slaat een geldige savegame op en laadt die ongeschonden terug', () => {
    const save = makeBaseSave();
    assert.equal(saveSavedGame(save), true);
    const loaded = loadSavedGame();
    assert.deepEqual(loaded, save);
  });

  it('weigert oneindige of NaN coördinaten in opgeslagen speldata', () => {
    const rawInfinite = JSON.stringify({
      ...makeBaseSave(),
      playerPos: { x: 1e309, y: 0, z: 0, yaw: 0.5 },
    });
    // JSON.stringify(Infinity) geeft null; test zowel JSON-null als direct string-geval / geparsed object
    mockStorage.setItem('vve-lucellestraat-savegame-v1', rawInfinite);
    assert.equal(loadSavedGame(), null);

    // Simuleer een saveSavedGame-aanroep met Infinity / NaN
    assert.equal(
      saveSavedGame(makeBaseSave({ playerPos: { x: Infinity, y: 0, z: 0, yaw: 0 } })),
      false
    );
    assert.equal(
      saveSavedGame(makeBaseSave({ playerPos: { x: 0, y: Number.NaN, z: 0, yaw: 0 } })),
      false
    );
  });

  it('controleert score en gezondheid strikt op eindige, geldige getallen', () => {
    assert.equal(saveSavedGame(makeBaseSave({ score: Infinity })), false);
    assert.equal(saveSavedGame(makeBaseSave({ health: Number.NaN })), false);

    mockStorage.setItem(
      'vve-lucellestraat-savegame-v1',
      JSON.stringify({ ...makeBaseSave(), score: -50 })
    );
    assert.equal(loadSavedGame(), null);

    mockStorage.setItem(
      'vve-lucellestraat-savegame-v1',
      JSON.stringify({ ...makeBaseSave(), health: 0 })
    );
    assert.equal(loadSavedGame(), null);
  });

  it('valideert spelerpositie tegen de 5 km wereldgrenzen en hoogtebereik', () => {
    mockStorage.setItem(
      'vve-lucellestraat-savegame-v1',
      JSON.stringify(makeBaseSave({ playerPos: { x: EXPLORE_RADIUS_METERS + 50, y: 0, z: 0, yaw: 0 } }))
    );
    assert.equal(loadSavedGame(), null);

    mockStorage.setItem(
      'vve-lucellestraat-savegame-v1',
      JSON.stringify(makeBaseSave({ playerPos: { x: 0, y: -10, z: 0, yaw: 0 } }))
    );
    assert.equal(loadSavedGame(), null);

    mockStorage.setItem(
      'vve-lucellestraat-savegame-v1',
      JSON.stringify(makeBaseSave({ playerPos: { x: 0, y: 40, z: 0, yaw: 0 } }))
    );
    assert.equal(loadSavedGame(), null);

    // Geldige randpositie binnen 5 km wordt wel geaccepteerd
    assert.equal(
      saveSavedGame(makeBaseSave({ playerPos: { x: 3000, y: 6.4, z: 3000, yaw: 1.2 } })),
      true
    );
    assert.ok(loadSavedGame());
  });

  it('filtert onbekende collectible-IDs weg en ontdubbelt duplicaten', () => {
    mockStorage.setItem(
      'vve-lucellestraat-savegame-v1',
      JSON.stringify(
        makeBaseSave({
          collectedIds: ['dak-plooivorming', 'dak-plooivorming', 'nep-id', 'bw-volmacht', 'nep-2'],
          greetedResidents: ['win-23-2', 'win-23-2', ''],
        })
      )
    );
    const loaded = loadSavedGame();
    assert.deepEqual(loaded?.collectedIds, ['dak-plooivorming', 'bw-volmacht']);
    assert.deepEqual(loaded?.greetedResidents, ['win-23-2']);
  });

  it('vervangt ongeldige savedAt-datums door een geldige ISO-datum', () => {
    mockStorage.setItem(
      'vve-lucellestraat-savegame-v1',
      JSON.stringify(makeBaseSave({ savedAt: 'geen-geldige-datum' }))
    );
    const loadedInvalid = loadSavedGame();
    assert.ok(loadedInvalid);
    assert.ok(Number.isFinite(Date.parse(loadedInvalid.savedAt)));
    assert.notEqual(loadedInvalid.savedAt, 'geen-geldige-datum');

    mockStorage.setItem(
      'vve-lucellestraat-savegame-v1',
      JSON.stringify(makeBaseSave({ savedAt: '1999-01-01T00:00:00.000Z' }))
    );
    const loadedAncient = loadSavedGame();
    assert.ok(loadedAncient);
    assert.notEqual(loadedAncient.savedAt, '1999-01-01T00:00:00.000Z');
  });

  it('logt opslagfouten expliciet in plaats van ze stilzwijgend te negeren', () => {
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: () => {
          throw new Error('SecurityError');
        },
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
        removeItem: () => {
          throw new Error('StorageDisabled');
        },
      },
    };

    assert.equal(loadSavedGame(), null);
    assert.equal(saveSavedGame(makeBaseSave()), false);
    assert.equal(clearSavedGame(), false);
    assert.equal(warnings.length, 3);
  });
});
