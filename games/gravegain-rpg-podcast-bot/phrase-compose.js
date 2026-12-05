/**
 * Compose coherent podcast lines from live RPG slots + optional flavor.
 * Variety still comes from the 70k part bank (short tags only) and template picks.
 * Slots: {name} {enemy} {damage} {roll} {hp} {place} {class} {race} {item} {ability} {atkDie} {defDie}
 */
import {
  PARTS,
  PART_COUNT,
  COMBINATIONS_STRUCTURAL,
  COMBINATIONS_WITH_SLOTS_ESTIMATE,
} from './phrase-parts.js';

const SLOT_RE = /\{(name|enemy|damage|roll|hp|place|class|race|item|ability|atkDie|defDie)\}/g;

function pick(arr, rng) {
  if (!arr?.length) return '';
  return arr[Math.floor(rng() * arr.length)];
}

function fill(template, ctx) {
  return String(template).replace(SLOT_RE, (_, key) => {
    const v = ctx[key];
    return v === undefined || v === null ? '' : String(v);
  }).replace(/\s+/g, ' ').trim();
}

function finish(text) {
  let t = String(text || '').replace(/\s+([,.!?])/g, '$1').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  if (!/[.!?]$/.test(t)) t += '.';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const CLEAN_TAGS = {
  funny: [
    'Send flowers.',
    'Edit that scream in post.',
    'Dice jail is watching.',
    'No take-backs.',
    'For the podcast audience.',
    'My day job could never.',
  ],
  serious: [
    'For the Compact.',
    'Helmet sealed.',
    'Hold the line.',
    'For the living.',
    'No race abandons another.',
  ],
  neutral: [
    'On the beat.',
    'Mark it.',
    'Next actor.',
    'Confirmed.',
    'Advance.',
  ],
};

function shortReaction(tone, rng) {
  const curated = CLEAN_TAGS[tone] || CLEAN_TAGS.neutral;
  const simple = (PARTS.reaction || []).filter((x) => /^[A-Za-z?!'’.-]{2,18}$/.test(String(x).trim()));
  return pick([...curated, ...simple], rng);
}

function maybeTag(sentence, tone, rng, chance = 0.28) {
  if (rng() >= chance) return sentence;
  const tag = shortReaction(tone, rng);
  if (!tag) return sentence;
  const clean = tag.replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
  if (!clean || sentence.includes(clean)) return sentence;
  return `${sentence.replace(/[.!?]?$/, '')}. ${finish(clean)}`;
}

/** Authored hooks / prompts / briefings already written as English. */
function authoredLine(kind, role, norm, ctx, tone, rng) {
  const raw = String(ctx.item || '').trim();
  if (!raw) return null;

  // Always prefer real prose for narrative/activity beats.
  const prefer = new Set([
    'intro', 'aside', 'scene', 'cliff', 'victory', 'defeat', 'boss', 'encounter',
    'roleplay', 'banter', 'merchant', 'rest', 'loot', 'level',
  ]);
  if (!prefer.has(kind) && raw.length < 18) return null;

  let text = raw;
  if (kind === 'intro' && role === 'dm') {
    text = raw;
  } else if (kind === 'intro' && role === 'player') {
    text = raw.includes(norm.name)
      ? raw
      : `${norm.name} here — ${norm.race} ${norm.class}. ${raw}`;
  } else if (kind === 'aside' && /^MAIN QUEST:/i.test(raw)) {
    text = raw.replace(/^MAIN QUEST:\s*/i, 'Main quest locked: ');
  } else if (kind === 'aside' && /^SIDE QUEST:/i.test(raw)) {
    text = raw.replace(/^SIDE QUEST:\s*/i, 'Side quest on the board: ');
  } else if ((kind === 'roleplay' || kind === 'banter' || kind === 'rest') && role === 'player') {
    text = raw.includes(norm.name) ? raw : `${norm.name}: ${raw}`;
  } else if (kind === 'merchant') {
    if (role === 'dm' && norm.enemy && !raw.includes(norm.enemy) && raw.length < 80) {
      text = `${norm.enemy}. ${raw}`;
    } else if (role === 'player') {
      text = `${norm.name} eyes the wares: ${raw}`;
    }
  } else if (kind === 'scene' || kind === 'boss' || kind === 'encounter') {
    text = raw;
  }

  return maybeTag(finish(text), tone, rng, kind === 'banter' ? 0.35 : 0.18);
}

const TEMPLATES = {
  hit: {
    dm: [
      '{name} connects — {damage} damage on {enemy}.',
      'Hit! {enemy} takes {damage}. The contest was {roll}.',
      '{name} lands a clean strike for {damage} against {enemy}.',
      'That one sticks. {enemy} is down {damage} hit points.',
    ],
    player: [
      'I hit {enemy} for {damage}!',
      'Yes — {damage} on {enemy}. Dice said {roll}.',
      'Got them. {enemy} eats {damage}.',
    ],
  },
  miss: {
    dm: [
      '{name} swings wide. {enemy} is untouched.',
      'Miss — the attack total was {roll}. {enemy} still stands.',
      '{name} overcommits and {enemy} slips aside.',
    ],
    player: [
      'Ugh, miss. {roll} was not enough.',
      'I whiff on {enemy}. Sorry, table.',
      'That one sails past {enemy}.',
    ],
  },
  kill: {
    dm: [
      '{name} drops {enemy} for {damage}. Dust and silence.',
      'Kill shot — {enemy} goes down under {damage} damage.',
      '{enemy} collapses. {name} finishes it.',
    ],
    player: [
      '{enemy} is down! That was {damage}.',
      'And stay down, {enemy}.',
      'I put {enemy} away.',
    ],
  },
  damage: {
    dm: [
      '{enemy} hits {name} for {damage}. {name} is at {hp} hit points.',
      'Incoming — {damage} to {name}.',
      '{name} reels as {enemy} lands {damage}.',
    ],
    player: [
      'Ow — {damage} from {enemy}. I am at {hp}.',
      'That sting was {damage}. Still up.',
    ],
  },
  hurt: {
    dm: [
      '{name} is hurting, but still in the fight at {hp} hit points.',
      '{name} steadies after taking {damage}.',
    ],
    player: [
      'I am still up at {hp}.',
      'That hurt, but I can keep going.',
    ],
  },
  heal: {
    dm: [
      '{name} recovers — healing for {damage}, now at {hp}.',
      'Field mend on {name}. Back toward fighting shape.',
    ],
    player: [
      'Patching up — that was {damage} healed.',
      'Breathing easier at {hp}.',
    ],
  },
  check: {
    dm: [
      '{name} attempts the check near {place}. The total is {roll}.',
      'Skill check for {name}: {roll} against the stakes at {place}.',
    ],
    player: [
      'Rolling the check… {roll}.',
      'I lean into it at {place}. Total {roll}.',
    ],
  },
  explore: {
    dm: [
      '{name} searches {place} and turns up {item}.',
      'Exploration beat at {place} — {name} finds a lead.',
    ],
    player: [
      'I poke around {place}. Looks like {item}.',
      'Scouting {place} now.',
    ],
  },
  loot: {
    dm: [
      '{name} claims {item} from the scene.',
      'Salvage for {name}: {item}.',
    ],
    player: [
      'Grabbing {item}.',
      'Loot secured — {item}.',
    ],
  },
  initiative: {
    dm: [
      'Initiative! {name} acts on {roll}.',
      'Turn order — {name} comes up next.',
    ],
    player: [
      'I am up.',
      'My turn — watching {enemy}.',
    ],
  },
  ability: {
    dm: [
      '{name} channels {ability} against {enemy}.',
      '{ability} flares as {name} commits.',
    ],
    player: [
      'Using {ability}!',
      '{ability} — on {enemy}.',
    ],
  },
  ability_attack: {
    dm: [
      '{name} fires {ability} into {enemy} for {damage}.',
      '{ability} hits {enemy} hard — {damage} damage.',
    ],
    player: [
      '{ability} connects for {damage}!',
      'Burning {ability} on {enemy}.',
    ],
  },
  roll: {
    dm: [
      'The dice show {roll} for {name}.',
      '{name} rolls {atkDie} against {defDie} — total {roll}.',
    ],
    player: [
      'I rolled {roll}.',
      'Dice say {roll}.',
    ],
  },
  guard: {
    dm: [
      '{name} holds a guard near {place}.',
      '{name} braces, waiting for {enemy}.',
    ],
    player: [
      'I hold position.',
      'Guarding — eyes on {enemy}.',
    ],
  },
  level: {
    dm: [
      '{name} grows sharper in the field — a quiet level of hard-won skill.',
    ],
    player: [
      'I feel that. Stronger than I was at the Flats.',
    ],
  },
  defeat: {
    dm: [
      '{name} falls. Seal the helm and buy seconds.',
      '{name} is down at {place}.',
    ],
    player: [
      'I am down — do not leave me for the Array.',
      'Lights out. Someone triage me.',
    ],
  },
  victory: {
    dm: [
      'Victory at {place}. The Compact holds — for now.',
      'The field goes quiet. {name} and the party live to tell it.',
    ],
    player: [
      'We did it.',
      'That is a win. Catching my breath.',
    ],
  },
  cliff: {
    dm: [
      'Cliffhanger at {place}. The story is not finished.',
      'We cut here — MoonRock still waits beyond {place}.',
    ],
    player: [
      'Next time, then.',
      'I hate cliffhangers — and I love them.',
    ],
  },
  boss: {
    dm: [
      'Boss pressure at {place}. {enemy} will not yield easily.',
      '{item}',
    ],
    player: [
      'Big one. I am ready.',
      'Focus up — {enemy} is the problem.',
    ],
  },
  encounter: {
    dm: [
      'Encounter at {place}. {enemy} moves first among the risen.',
      '{item}',
    ],
    player: [
      'Weapons up.',
      'I see {enemy}. Calling shots.',
    ],
  },
  intro: {
    dm: [
      'Welcome to the table. Main thread: {item}',
      'MoonRock calls. {item}',
    ],
    player: [
      '{name}, {race} {class}, reporting in at {place}.',
      'I am {name}. Let us shut that relay down.',
    ],
  },
  aside: {
    dm: [
      '{item}',
      'Quick note: {item}',
    ],
    player: [
      '{item}',
      '{name} adds: {item}',
    ],
  },
  scene: {
    dm: [
      '{item}',
      'At {place}: {item}',
    ],
    player: [
      'Taking in {place}.',
      '{name} nods and follows the briefing.',
    ],
  },
  roleplay: {
    dm: [
      '{item}',
      '{enemy} waits for an answer. {item}',
    ],
    player: [
      '{name}: {item}',
      'In character — {item}',
    ],
  },
  banter: {
    dm: [
      '{item}',
      'Table aside: {item}',
    ],
    player: [
      '{name}: {item}',
      'Okay but seriously — {item}',
    ],
  },
  merchant: {
    dm: [
      '{item}',
      '{enemy} pitches hard: {item}',
    ],
    player: [
      '{name} considers buying {item}.',
      'About these prices, {enemy}…',
    ],
  },
  rest: {
    dm: [
      '{item}',
      'Rest beat at {place}. {item}',
    ],
    player: [
      '{name}: {item}',
      'Catching breath at {place}. {item}',
    ],
  },
};

function templateLine(kind, role, norm, tone, rng) {
  const pack = TEMPLATES[kind] || TEMPLATES.aside;
  const list = pack[role] || pack.dm || TEMPLATES.aside.dm;
  let tpl = pick(list, rng);
  // If template is just {item} and item is empty, fall back.
  if (tpl === '{item}' && !norm.item) {
    tpl = pick((TEMPLATES.scene[role] || TEMPLATES.scene.dm).filter((t) => t !== '{item}'), rng)
      || '{name} holds at {place}.';
  }
  let text = finish(fill(tpl, norm));
  // Combat color as its own short sentence, never mashed mid-clause.
  if ((kind === 'hit' || kind === 'kill' || kind === 'miss') && rng() < 0.22) {
    const color = pick([
      'Dust kicks up in a perfect circle.',
      'Sparks crawl the helmet glass.',
      'Ozone bites the tongue.',
      'A Compact banner snaps in the wind.',
      'The ley-line hum rises a half-step.',
      'Boots find traction on ash glass.',
    ], rng);
    if (color) text = `${text} ${color}`;
  }
  return maybeTag(text, tone, rng, tone === 'funny' ? 0.3 : 0.15);
}

function normalizeCtx(ctx) {
  return {
    name: ctx.name || ctx.attackerName || ctx.actorName || 'Adventurer',
    enemy: ctx.enemy || ctx.defenderName || ctx.targetName || 'foe',
    damage: ctx.damage ?? ctx.hpLost ?? ctx.healed ?? 0,
    roll: ctx.roll ?? ctx.atkDie ?? ctx.die ?? ctx.total ?? 0,
    hp: ctx.hp ?? ctx.defenderHp ?? 0,
    place: ctx.place || 'the ley-line',
    class: ctx.className || ctx.class || 'Compact Warrior',
    race: ctx.raceName || ctx.race || 'Human',
    item: ctx.item || 'sparkite shard',
    ability: ctx.abilityName || ctx.ability || 'field talent',
    atkDie: ctx.atkDie ?? ctx.die ?? ctx.roll ?? 0,
    defDie: ctx.defDie ?? 0,
  };
}

/**
 * Build one coherent sentence for a dialogue event.
 */
export function composeSentence({ role = 'dm', tone = 'neutral', kind = 'hit', ctx = {}, rng = Math.random }) {
  const norm = normalizeCtx(ctx);
  const authored = authoredLine(kind, role, norm, ctx, tone, rng);
  if (authored) return authored;
  return templateLine(kind, role, norm, tone, rng);
}

/** Prefetch helper: compose N candidate lines for a kind without repeating exact strings. */
export function composeBatch(count, opts) {
  const seen = new Set();
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 30) {
    guard += 1;
    const line = composeSentence(opts);
    if (seen.has(line)) continue;
    seen.add(line);
    out.push(line);
  }
  return out;
}

export function phraseStats() {
  return {
    partCount: PART_COUNT,
    structuralCombinations: COMBINATIONS_STRUCTURAL,
    withSlotsEstimate: COMBINATIONS_WITH_SLOTS_ESTIMATE,
    buckets: Object.fromEntries(Object.entries(PARTS).map(([k, v]) => [k, v.length])),
  };
}

export { PART_COUNT, COMBINATIONS_STRUCTURAL, COMBINATIONS_WITH_SLOTS_ESTIMATE };
