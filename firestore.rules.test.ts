import fs from 'node:fs';
import path from 'node:path';

/**
 * Structural & Dirty-Dozen verification harness for firestore.rules vs firebase-blueprint.json.
 * Run with: npx tsx firestore.rules.test.ts
 */
const rulesPath = path.join(process.cwd(), 'firestore.rules');
const blueprintPath = path.join(process.cwd(), 'firebase-blueprint.json');

const rules = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

function assert(condition: boolean, label: string) {
  if (!condition) {
    throw new Error(`Security invariant failed: ${label}`);
  }
}

// Eight-pillar baseline checks
assert(rules.includes("rules_version = '2';"), 'Uses rules_version 2');
assert(rules.includes('allow read, write: if false;'), 'Has explicit default-deny catch-all');
assert(rules.includes('request.auth.token.email_verified == true'), 'Enforces verified sign-in for writes');
assert(!rules.includes('allow read: if true;') && !rules.includes('allow write: if true;'), 'Zero open reads or open writes');

// Dirty Dozen checks mapped to rules clauses
assert(rules.includes('voteId == request.auth.uid'), 'Payload #1/#3: Vote ID must equal caller auth.uid (no multi-vote spoofing)');
assert(rules.includes('incoming().ownerUid == request.auth.uid'), 'Payload #2: Caller cannot spoof ownerUid on create');
assert(rules.includes('incoming().ownerUid == existing().ownerUid'), 'Payload #3/#4: ownerUid is immutable on update');
assert(rules.includes("data.visibility == 'shared'") && rules.includes('existing().visibility == \'shared\''), 'Payload #5/#6: Enforces shared visibility on read & write');
assert(rules.includes('data.appSatireRating is int && data.appSatireRating >= 1 && data.appSatireRating <= 5'), 'Payload #7: Enforces integer range 1..5 on appSatireRating');
assert(rules.includes('data.comment is string && data.comment.size() <= 400'), 'Payload #8: Enforces max length 400 on comment');
assert(rules.includes('incoming().createdAt == request.time') && rules.includes('incoming().updatedAt == request.time'), 'Payload #9: Enforces server request.time timestamps');
assert(rules.includes('incoming().createdAt == existing().createdAt'), 'Payload #10: createdAt is immutable on update');
assert(rules.includes("data.keys().hasOnly(["), 'Payload #11: Strict schema keys whitelist blocks extra fields / PII injection');
assert(rules.includes("affectedKeys().hasOnly(["), 'Payload #12: Update diff whitelist protects immutable fields');
assert(
  rules.includes(`value.matches('^(/assets/|https://)[^\\\\s<>"]+$')`),
  'Safe URL pattern blocks javascript:/data: and quote/whitespace payloads'
);
assert(
  rules.includes('data.collectedCount >= 0 && data.collectedCount <= 32'),
  'GameScore collectedCount bound matches 32 WORLD_ITEMS'
);

// Verify blueprint entities exist in rules
const entityValidatorMap: Record<string, string> = {
  PollVote: 'isValidPollVote',
  DossierVerification: 'isValidVerification',
  GameScore: 'isValidGameScore',
  AlvShout: 'isValidAlvShout',
};
for (const entityName of Object.keys(blueprint.entities)) {
  const fnName = entityValidatorMap[entityName];
  assert(Boolean(fnName) && rules.includes(fnName), `Rules contain validator for blueprint entity ${entityName}`);
}
assert(rules.includes('scoreId == request.auth.uid'), 'GameScore enforces 1 entry per owner UID');
assert(rules.includes('shoutId == request.auth.uid'), 'AlvShout enforces 1 live banner per owner UID');

console.log('PASS: All Dirty-Dozen & Eight-Pillar security rule checks verified against firebase-blueprint.json.');
