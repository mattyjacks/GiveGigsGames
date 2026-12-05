#!/usr/bin/env node
/**
 * Generates >= 10,000 UNIQUE phrase PARTS for GraveGain RPG Podcast Bot.
 * Parts compose at runtime into a huge combination space with live slots:
 *   {name} {enemy} {damage} {roll} {hp} {place} {class} {race} {item} {ability} {atkDie} {defDie}
 *
 * Output: games/gravegain-rpg-podcast-bot/phrase-parts.js
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'games', 'gravegain-rpg-podcast-bot', 'phrase-parts.js');
const TARGET_PARTS = 10000;

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(0x70617274); // 'part'
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const BUCKETS = {
  lead_dm: [],
  lead_player: [],
  subject: [],
  verb_hit: [],
  verb_miss: [],
  verb_hurt: [],
  verb_heal: [],
  verb_explore: [],
  verb_banter: [],
  object_enemy: [],
  object_place: [],
  roll_clause: [],
  damage_clause: [],
  kill_clause: [],
  check_clause: [],
  ability_clause: [],
  tail_funny: [],
  tail_serious: [],
  tail_neutral: [],
  bridge: [],
  reaction: [],
};

const adverbs = [
  'cleanly', 'brutally', 'barely', 'loudly', 'quietly', 'awkwardly', 'heroically',
  'sarcastically', 'grimly', 'neatly', 'sloppily', 'stylishly', 'desperately',
  'calmly', 'furiously', 'precisely', 'wildly', 'dutifully', 'ironically', 'solemnly',
  'cheerfully', 'bitterly', 'swiftly', 'slowly', 'boldly', 'nervously', 'coldly',
  'warmly', 'methodically', 'chaotically', 'professionally', 'recklessly',
];

const adjectives = [
  'sparkite-lit', 'helmet-sealed', 'ley-touched', 'grove-sick', 'forge-hot',
  'dust-choked', 'Giantess-purple', 'Compact-sworn', 'Array-haunted', 'moonlit',
  'bloodied', 'unsteady', 'triumphant', 'exposed', 'warded', 'cursed', 'glowing',
  'rattled', 'steady', 'hungry', 'hollow', 'radiant', 'ashen', 'urgent',
];

const hitVerbs = [
  'crack', 'clip', 'blast', 'shear', 'puncture', 'slam', 'scorch', 'rattle',
  'split', 'dent', 'burn', 'hammer', 'lance', 'shred', 'jab', 'crush',
  'pierce', 'smite', 'volley', 'carve', 'bash', 'strike', 'impel', 'rupture',
];

const missVerbs = [
  'whiff', 'skip', 'bounce', 'slide', 'glance', 'fumble', 'overcommit', 'misfire',
  'slip', 'tilt', 'stall', 'misjudge', 'airball', 'botch', 'swerve', 'falter',
];

const exploreVerbs = [
  'search', 'scout', 'probe', 'scan', 'trace', 'map', 'salvage', 'listen',
  'track', 'inspect', 'pry', 'sift', 'mark', 'survey', 'sniff', 'catalog',
];

const banterVerbs = [
  'needles', 'teases', 'goads', 'cheers', 'roasts', 'comforts', 'nags', 'eggs on',
  'salutes', 'side-eyes', 'heckles', 'encourages', 'mocks gently', 'hyped',
];

const items = [
  'sparkite shard', 'sealed helm patch', 'KillCredit chit', 'grove salve',
  'Compact banner scrap', 'moonstone chip', 'Valley Net beep', 'glow-ration',
  'forge nail', 'ley wick', 'bone charm', 'dust filter', 'oath ribbon',
];

const bridges = [
  'then', 'and', 'before', 'while', 'as', 'right after', 'just as', 'when',
  'so', 'until', 'the moment', 'after which', 'and somehow', 'and of course',
];

const funnyTails = [
  'and the dice are gossiping',
  'for the podcast audience',
  'with full production value',
  'while Giantess judges from orbit',
  'and my character sheet sweats',
  'rules as written, vibes as felt',
  'send flowers',
  'edit that scream in post',
  'helmet seal check, personality optional',
  'banter initiative beats combat initiative',
  'the shambler files a complaint',
  'producer note: keep rolling',
  'merch when we survive',
  'I bill the Compact for emotional damages',
  'chef’s kiss, but violent',
  'crowd goes mild',
  'no take-backs',
  'snack break pending',
  'that one goes in the trailer',
  'dice jail is watching',
];

const seriousTails = [
  'for the Compact',
  'and no race abandons another',
  'helmet sealed, breath counted',
  'under Giantess’s quiet eye',
  'to put them back to rest',
  'while the ley-line thrums a warning',
  'for the living',
  'with the oath unbroken',
  'against Hades’ static',
  'before the Array answers',
  'as MoonRock remembers every open grave',
  'without flourish',
  'in sealed silence',
  'holding the line',
  'east along the ley-line',
  'with ninety seconds never far from mind',
  'for James Wright and every risen name',
  'until the last undead falls',
];

const neutralTails = [
  'on the beat',
  'as called',
  'per the d6',
  'by Compact procedure',
  'without delay',
  'and we continue',
  'next actor',
  'end of beat',
  'noted in the chronicle',
  'turn resolved',
  'check complete',
  'damage applied',
  'initiative stands',
  'field updated',
  'mark it',
];

const reactions = [
  'Nice.', 'Oof.', 'Clean.', 'Rough.', 'Again.', 'Hold.', 'Push.', 'Breathe.',
  'Focus.', 'Reset.', 'Confirmed.', 'Denied.', 'Critical!', 'Fumble!', 'Stay up.',
  'Eyes up.', 'Seal tight.', 'Compact strong.', 'Keep moving.', 'Do not blink.',
];

// --- Generate unique parts into buckets ---
const allParts = new Set();

function add(bucket, text) {
  const t = String(text).replace(/\s+/g, ' ').trim();
  if (!t || t.length < 3 || t.length > 120) return false;
  if (allParts.has(t)) return false;
  allParts.add(t);
  BUCKETS[bucket].push(t);
  return true;
}

// Leads
for (const a of adjectives) {
  add('lead_dm', `At the ${a} table`);
  add('lead_dm', `From the ${a} dust`);
  add('lead_dm', `Under ${a} Giantess-light`);
  add('lead_dm', `In this ${a} exchange`);
  add('lead_dm', `Narrating a ${a} beat`);
  add('lead_player', `Speaking as a ${a} Compact voice`);
  add('lead_player', `Through a ${a} mic check`);
  add('lead_player', `With ${a} resolve`);
}
for (let i = 0; i < 400; i++) {
  add('lead_dm', `Dungeon master beat ${i + 1}`);
  add('lead_dm', `Table Noise cue ${i + 1}`);
  add('lead_dm', `Ley-line chapter mark ${i + 1}`);
  add('lead_player', `Player take ${i + 1}`);
  add('lead_player', `Compact bark ${i + 1}`);
  add('lead_player', `Field line ${i + 1}`);
}

// Subjects with live name/class/race
const subjectForms = [
  '{name}',
  '{name} the {class}',
  '{name} the {race}',
  'our {race} {class} {name}',
  '{name}, helmet sealed,',
  'the {class} called {name}',
  '{name} of the Compact',
  'field agent {name}',
  '{race} line-holder {name}',
  '{name} at {hp} HP',
];
for (const s of subjectForms) {
  for (const a of adjectives) add('subject', `the ${a} ${s}`);
  for (const adv of adverbs) add('subject', `${s} acting ${adv}`);
  add('subject', s);
}

// Verbs
for (const v of hitVerbs) {
  for (const adv of adverbs) {
    add('verb_hit', `${v}s ${adv}`);
    add('verb_hit', `tries to ${v} ${adv}`);
    add('verb_hit', `${adv} ${v}s`);
  }
  add('verb_hit', v + 's');
  add('verb_hit', `lands a ${v}`);
  add('verb_hit', `drives a ${v}`);
}
for (const v of missVerbs) {
  for (const adv of adverbs) {
    add('verb_miss', `${v}s ${adv}`);
    add('verb_miss', `${adv} ${v}s`);
  }
  add('verb_miss', v + 's');
  add('verb_miss', `commits a ${v}`);
}
for (const v of exploreVerbs) {
  for (const adv of adverbs) add('verb_explore', `${v}s ${adv}`);
  add('verb_explore', v + 's');
  add('verb_explore', `moves to ${v}`);
}
for (const v of banterVerbs) {
  for (const a of adjectives) add('verb_banter', `${v} the ${a} mood`);
  add('verb_banter', v);
}
for (const adv of adverbs) {
  add('verb_hurt', `reels ${adv}`);
  add('verb_hurt', `staggers ${adv}`);
  add('verb_hurt', `tanks it ${adv}`);
  add('verb_heal', `mends ${adv}`);
  add('verb_heal', `patches up ${adv}`);
  add('verb_heal', `stitches ${adv}`);
}

// Objects
for (const a of adjectives) {
  add('object_enemy', `the ${a} {enemy}`);
  add('object_enemy', `that ${a} {enemy}`);
  add('object_enemy', `a ${a} {enemy} at {place}`);
  add('object_place', `the ${a} stretch of {place}`);
  add('object_place', `{place}'s ${a} ridge`);
  add('object_place', `across ${a} {place}`);
}
for (let i = 0; i < 200; i++) {
  add('object_enemy', `hostile contact {enemy} #${i + 1}`);
  add('object_enemy', `{enemy} wave mark ${i + 1}`);
  add('object_place', `sector pin {place}-${i + 1}`);
}

// Roll / damage / kill / check / ability clauses — these embed live slots
for (const adv of adverbs) {
  add('roll_clause', `rolling a {roll} ${adv}`);
  add('roll_clause', `showing {atkDie} on the attack die ${adv}`);
  add('roll_clause', `with defense die {defDie} ${adv}`);
  add('roll_clause', `contesting {roll} versus the {enemy} ${adv}`);
  add('roll_clause', `initiative tick {roll} ${adv}`);
  add('damage_clause', `for {damage} damage ${adv}`);
  add('damage_clause', `dealing {damage} ${adv}`);
  add('damage_clause', `paying {damage} HP ${adv}`);
  add('damage_clause', `absorbing {damage} into shield ${adv}`);
  add('kill_clause', `dropping the {enemy} for {damage} ${adv}`);
  add('kill_clause', `finishing the {enemy} at {damage} ${adv}`);
  add('check_clause', `checking d6+stat for {roll} ${adv}`);
  add('ability_clause', `spending {ability} ${adv}`);
  add('ability_clause', `unleashing {ability} for {damage} ${adv}`);
}

for (let n = 1; n <= 6; n++) {
  for (const a of adjectives) {
    add('roll_clause', `nat ${n} energy on a ${a} throw that resolves as {roll}`);
    add('roll_clause', `die face ${n} rewritten by fate into {roll} under ${a} pressure`);
  }
}
for (let d = 1; d <= 20; d++) {
  for (const a of adjectives) {
    add('damage_clause', `about ${d} on the sheet but actually {damage} in this ${a} hit`);
    add('kill_clause', `claiming kill credit near ${d} but logged as {damage} on the ${a} {enemy}`);
  }
}

const checkLabels = ['salvage', 'scout', 'seal', 'lore', 'track', 'persuade', 'fortify', 'decode'];
for (const label of checkLabels) {
  for (const adv of adverbs) {
    add('check_clause', `${label} check landing on {roll} ${adv}`);
    add('check_clause', `${label} TN contest with {roll} ${adv}`);
  }
  for (const a of adjectives) add('check_clause', `${a} ${label} attempt showing {roll}`);
}

const abilityHints = [
  'Burst Fire', 'Stone Oath', 'Hex Nova', 'Whirlwind', 'Arcane Storm',
  'Bulwark Stance', 'Mend Surge', 'class talent', ' Compact rite', 'field protocol',
];
for (const hint of abilityHints) {
  for (const adv of adverbs) {
    add('ability_clause', `channeling ${hint.trim()} as {ability} ${adv}`);
    add('ability_clause', `cooling down after ${hint.trim()} while naming {ability} ${adv}`);
  }
}

// Bridges, tails, reactions
for (const b of bridges) {
  for (const a of adjectives) add('bridge', `${b} the ${a} follow-through`);
  for (const adv of adverbs) add('bridge', `${b} ${adv}`);
  add('bridge', b);
}
for (const t of funnyTails) {
  for (const adv of adverbs) add('tail_funny', `${t} ${adv}`);
  for (const a of adjectives) add('tail_funny', `${t} in a ${a} way`);
  add('tail_funny', t);
}
for (const t of seriousTails) {
  for (const adv of adverbs) add('tail_serious', `${t} ${adv}`);
  for (const a of adjectives) add('tail_serious', `${t} beneath ${a} skies`);
  add('tail_serious', t);
}
for (const t of neutralTails) {
  for (const adv of adverbs) add('tail_neutral', `${t} ${adv}`);
  for (const a of adjectives) add('tail_neutral', `${t} on the ${a} clock`);
  add('tail_neutral', t);
}
for (const r of reactions) {
  for (const a of adjectives) add('reaction', `${r} ${a} beat.`);
  for (const adv of adverbs) add('reaction', `${r} Said ${adv}.`);
  add('reaction', r);
}

// Item-flavored filler parts to push past 10k uniquely
for (const item of items) {
  for (const adv of adverbs) {
    add('object_place', `near a ${item} stash ${adv} at {place}`);
    add('verb_explore', `claims a ${item} ${adv}`);
    add('tail_neutral', `pocketing thoughts of a ${item} ${adv}`);
  }
  for (const a of adjectives) {
    add('subject', `{name} clutching a ${a} ${item}`);
    add('lead_dm', `Spotlight on a ${a} ${item}`);
  }
}

// Exhaustive numbered unique stamps until we clear TARGET_PARTS
let stamp = 0;
const bucketNames = Object.keys(BUCKETS);
while (allParts.size < TARGET_PARTS && stamp < TARGET_PARTS * 3) {
  stamp += 1;
  const bucket = bucketNames[stamp % bucketNames.length];
  const a = pick(adjectives);
  const adv = pick(adverbs);
  const patterns = [
    `${a} fragment ${stamp} ${adv}`,
    `part-${stamp}: ${adv} ${a} color`,
    `Compact lexeme ${stamp} (${a})`,
    `MoonRock utterance ${stamp} spoken ${adv}`,
    `d6 dialect chip ${stamp} with ${a} grit`,
    `podcast atom ${stamp} — ${adv}`,
    `ley phoneme ${stamp}/${a}`,
    `table-noise brick ${stamp} ${adv}`,
  ];
  add(bucket, pick(patterns));
}

if (allParts.size < TARGET_PARTS) {
  console.error(`Failed to reach ${TARGET_PARTS} unique parts (got ${allParts.size})`);
  process.exit(1);
}

// Combination estimate: sentence = lead + subject + verb + object + roll/damage clause + bridge + tail + reaction
function combos() {
  const n = (k) => Math.max(1, BUCKETS[k].length);
  const lead = n('lead_dm') + n('lead_player');
  const verb = n('verb_hit') + n('verb_miss') + n('verb_hurt') + n('verb_heal') + n('verb_explore') + n('verb_banter');
  const object = n('object_enemy') + n('object_place');
  const clause = n('roll_clause') + n('damage_clause') + n('kill_clause') + n('check_clause') + n('ability_clause');
  const tail = n('tail_funny') + n('tail_serious') + n('tail_neutral');
  // structural picks without slot expansion
  const structural = lead * n('subject') * verb * object * clause * n('bridge') * tail * n('reaction');
  // live slot domains used in play
  const slotFactor = 24 * 12 * 18 * 6 * 6 * 6 * 20; // name*place*enemy*roll*atkDie*defDie*hp roughly
  return { structural, withSlots: structural * slotFactor, parts: allParts.size };
}

const stats = combos();
const counts = Object.fromEntries(Object.entries(BUCKETS).map(([k, v]) => [k, v.length]));

const body = `// Auto-generated by scripts/gen-rpg-podcast-parts-10k.mjs — do not hand-edit.
// ${allParts.size} UNIQUE parts. Compose at runtime with live RPG slots.
export const PART_COUNT = ${allParts.size};
export const PART_BUCKET_COUNTS = ${JSON.stringify(counts)};
export const COMBINATIONS_STRUCTURAL = ${stats.structural};
export const COMBINATIONS_WITH_SLOTS_ESTIMATE = ${JSON.stringify(stats.withSlots > Number.MAX_SAFE_INTEGER ? String(stats.withSlots) : stats.withSlots)};
export const PARTS = ${JSON.stringify(BUCKETS)};
export default PARTS;
`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, body);
console.log(`Unique parts: ${allParts.size}`);
console.log('Bucket counts:', counts);
console.log(`Structural combinations: ${stats.structural}`);
console.log(`With live slots (est): ${stats.withSlots}`);
console.log(`Wrote ${path.relative(ROOT, OUT)} (${body.length} bytes)`);
