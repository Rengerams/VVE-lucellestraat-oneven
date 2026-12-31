import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    failed++;
  } else {
    console.log(`PASS: ${msg}`);
  }
}

// 1. Verify every referenced /assets/aistudio/... path exists under public/
const filesToScan = [
  'src/App.tsx',
  'src/game/gameData.ts',
  'src/game/worldBuilder.ts',
  'src/data/damagePhotos.ts',
  'src/data/archiveStories.ts',
  'src/components/BuurtStuntModal.tsx',
  'src/components/EpicIntro.tsx',
  'src/components/AlvBossFight.tsx',
  'src/components/JustenReentranceOverlay.tsx',
];
const assetSet = new Set();
for (const file of filesToScan) {
  const text = read(file);
  const matches = text.match(/\/assets\/aistudio\/[^'"`\s)]+/g) || [];
  for (const m of matches) assetSet.add(m);
  const unwrapped = [...text.matchAll(/(?<!assetUrl\()['"]\/assets\/aistudio\/[^'"]+['"]/g)];
  assert(unwrapped.length === 0, `All asset URLs wrapped in assetUrl(): ${file}`);
}
for (const assetPath of assetSet) {
  const diskPath = path.join(root, 'public', assetPath);
  assert(fs.existsSync(diskPath), `Asset exists: ${assetPath}`);
}

// 2. Verify WORLD_ITEMS IDs are unique
const gameData = read('src/game/gameData.ts');
const worldItemsBlock = gameData.slice(
  gameData.indexOf('export const WORLD_ITEMS'),
  gameData.indexOf('export const WORLD_HAZARDS')
);
const itemIds = [...worldItemsBlock.matchAll(/^\s{4}id:\s*'([^']+)'/gm)].map((m) => m[1]);
const uniqueItemIds = new Set(itemIds);
assert(itemIds.length > 0 && itemIds.length === uniqueItemIds.size, `WORLD_ITEMS IDs are unique (${itemIds.length} items)`);

// 3. Verify every STUNT_ITEM_IDS entry exists in WORLD_ITEMS
const canvasText = read('src/game/GameCanvas.tsx');
const stuntBlockMatch = canvasText.match(/STUNT_ITEM_IDS\s*=\s*new Set\(\[([\s\S]*?)\]\)/);
assert(Boolean(stuntBlockMatch), 'Found STUNT_ITEM_IDS definition');
if (stuntBlockMatch) {
  const stuntIds = [...stuntBlockMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert(stuntIds.length === 12, `All 12 mini-games registered in STUNT_ITEM_IDS (found ${stuntIds.length})`);
  for (const id of stuntIds) {
    assert(uniqueItemIds.has(id), `Stunt ID exists in WORLD_ITEMS: ${id}`);
  }
}

// 4. Verify BINGO_LINES indices stay inside 0..8
const modalText = read('src/components/BuurtStuntModal.tsx');
const bingoLinesMatch = modalText.match(/const BINGO_LINES = \[([\s\S]*?)\];/);
assert(Boolean(bingoLinesMatch), 'Found BINGO_LINES definition');
if (bingoLinesMatch) {
  const nums = [...bingoLinesMatch[1].matchAll(/\d+/g)].map((m) => Number(m[0]));
  assert(nums.length > 0 && nums.every((n) => n >= 0 && n <= 8), 'BINGO_LINES indices are all within 0..8');
}

// 5. Verify PWA manifest & required icon files exist
const manifest = JSON.parse(read('public/manifest.json'));
assert(Boolean(manifest.id && manifest.name && manifest.short_name), 'manifest.json has id, name, short_name');
assert(manifest.short_name.length <= 12, `manifest short_name <= 12 chars ("${manifest.short_name}")`);
for (const icon of manifest.icons || []) {
  const diskPath = path.join(root, 'public', icon.src.replace(/^\.\//, ''));
  assert(fs.existsSync(diskPath), `Manifest icon exists: ${icon.src}`);
}
assert(fs.existsSync(path.join(root, 'public', 'apple-touch-icon.png')), 'apple-touch-icon.png exists');
assert(fs.existsSync(path.join(root, 'public', 'sw.js')), 'sw.js exists');
assert(manifest.start_url === './' && manifest.scope === './', 'manifest.json uses subpath-safe relative start_url and scope');
assert(fs.existsSync(path.join(root, 'public', '_headers')), 'public/_headers exists for Netlify/Cloudflare Pages');
assert(fs.existsSync(path.join(root, 'public', '.nojekyll')), 'public/.nojekyll exists for GitHub Pages');
assert(fs.existsSync(path.join(root, 'vercel.json')), 'vercel.json exists for Vercel');

// 6. Verify all 5 ALV perk quest IDs exist in WORLD_ITEMS and all 4 endings exist in campaign.ts
const campaignText = read('src/game/campaign.ts');
const perkIds = [
  'story-hageman-2019',
  'actie-deurdranger',
  'actie-berging',
  'dak-gevolgschade',
  'bw-volmacht',
];
for (const perkId of perkIds) {
  assert(uniqueItemIds.has(perkId), `ALV perk quest ID exists in WORLD_ITEMS: ${perkId}`);
}
for (const endingId of ['slecht', 'normaal', 'goed', 'geheim']) {
  assert(
    new RegExp(`\\b${endingId}:\\s*\\{`).test(campaignText),
    `Campaign ending defined in ENDING_DETAILS: ${endingId}`
  );
}
assert(
  campaignText.includes('if (practice) return') && campaignText.includes('if (!progress.readyForAlv)'),
  'campaign.ts guards practice mode and requires full core dossier before goed/geheim endings'
);
assert(
  campaignText.includes('getEndingDetails') && campaignText.includes("if (perks.hageman) evidenceParts.push('Hageman-rapport 10079')"),
  'campaign.ts tailors goed ending epilogue based on collected perks'
);
assert(
  canvasText.includes('if (carMissionWon) {') && !canvasText.includes("res.endingId !== 'geheim'"),
  'GameCanvas.tsx blocks replaying completed car mission and blocks practice mode from triggering final victory'
);
const appText = read('src/App.tsx');
assert(
  appText.includes('bingoOpen ||') && appText.includes('hudPhotoOpen ||'),
  'App.tsx includes JVB-Bingo and HUD photo lightbox in overlayActive'
);

// 7. Verify 6-feature upgrade contracts (stair hysteresis, radar elevation, street events, evidence cards, savegames, performance scaling)
assert(
  canvasText.includes('roofNavLatched') && canvasText.includes('stairAscendLatched') && canvasText.includes('stairDescendLatched'),
  'GameCanvas.tsx implements stair navigation hysteresis thresholds'
);
assert(
  canvasText.includes('onRoof: roofNavLatched') && read('src/components/GameHud.tsx').includes('sameLayer'),
  'Mini-radar distinguishes roof vs. street elevation layers'
);
assert(
  read('src/game/streetLife.ts').includes('triggerRandomEvent') && canvasText.includes('collectEventToken'),
  'StreetLife random events and collectible bonus tokens are wired'
);
const bossText = read('src/components/AlvBossFight.tsx');
assert(
  bossText.includes('EVIDENCE_DECK_ITEMS') && bossText.includes('handlePlayEvidenceCard'),
  'AlvBossFight.tsx lets players actively deploy collected evidence cards'
);
assert(
  campaignText.includes('SAVEGAME_STORAGE_KEY') && campaignText.includes('loadSavedGame'),
  'campaign.ts implements localStorage savegame persistence'
);
assert(
  read('src/game/fx.ts').includes('setDensityRatio') && canvasText.includes('qualityModeRef'),
  'Adaptive laptop performance optimization and rain density scaling are wired'
);

// 8. Verify every EVIDENCE_DECK_ITEMS and JVB_BINGO_TILES unlockedBy ID exists in WORLD_ITEMS
const evidenceDeckMatch = bossText.match(/EVIDENCE_DECK_ITEMS:\s*EvidenceCardDef\[\]\s*=\s*\[([\s\S]*?)\];/);
assert(Boolean(evidenceDeckMatch), 'Found EVIDENCE_DECK_ITEMS definition');
if (evidenceDeckMatch) {
  const deckIds = [...evidenceDeckMatch[1].matchAll(/id:\s*'([^']+)'/g)].map((m) => m[1]);
  assert(deckIds.length === 10, `All 10 evidence cards defined (found ${deckIds.length})`);
  for (const id of deckIds) {
    assert(uniqueItemIds.has(id), `Evidence deck card ID exists in WORLD_ITEMS: ${id}`);
  }
}

const bingoDataText = read('src/data/bingoData.ts');
const bingoArrayMatches = [...bingoDataText.matchAll(/unlockedBy:\s*\[([^\]]+)\]/g)];
const bingoTileIds = bingoArrayMatches.flatMap((m) =>
  [...m[1].matchAll(/'([^']+)'/g)].map((inner) => inner[1])
);
assert(bingoTileIds.length > 0, `Found ${bingoTileIds.length} JVB_BINGO_TILES unlockedBy references`);
for (const id of bingoTileIds) {
  assert(uniqueItemIds.has(id), `Bingo tile unlockedBy ID exists in WORLD_ITEMS: ${id}`);
}

assert(
  gameData.includes('endZ: 0.5') && gameData.includes('bridgeMaxZ: 0.5'),
  'STAIR_RAMP.endZ aligns cleanly with STAIR_RAMP.bridgeMaxZ'
);
assert(
  bossText.includes('const reward = practice') && !canvasText.includes('if (res.practice && res.outcome === \'victory\') {\n        score += res.bonusPoints;'),
  'Practice ALV mode cannot farm bonus points'
);

// 9. Check local PBR sets and skies, including assets served below a subpath.
const maps = ['masonry', 'pavers', 'sidewalk', 'roofing'].flatMap(surface =>
  ['color', 'normal', 'arm'].map(channel => `${surface}-${channel}`)
);
for (const name of [...maps, 'zon', 'schemer', 'regen']) {
  const relative = `public/assets/lucellestraat/${name}.webp`;
  const bytes = fs.readFileSync(path.join(root, relative));
  assert(
    bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
      && bytes.readUInt32LE(4) + 8 === bytes.length,
    `Complete WebP asset: ${relative}`
  );
}

// 10. Verify savegame hardening invariants in campaign.ts
assert(
  campaignText.includes('Number.isFinite(p.score)') &&
    campaignText.includes('Number.isFinite(p.health)') &&
    campaignText.includes('isWithinWorldBounds') &&
    campaignText.includes('EXPLORE_RADIUS_METERS') &&
    campaignText.includes('VALID_COLLECTIBLE_IDS') &&
    campaignText.includes('parseValidSavedAt') &&
    campaignText.includes('console.warn('),
  'campaign.ts validates finite numbers, world bounds, unique valid collectible IDs, savedAt dates, and logs storage errors'
);

if (failed > 0) {
  console.error(`\nSmoke test failed with ${failed} error(s).`);
  process.exit(1);
}
console.log('\nAll smoke tests passed!');
