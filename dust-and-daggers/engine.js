/* Dust & Daggers: rules and data. No DOM in here, so it also runs in Node for balance tests. */
const STATS = [
  ['str', 'Strength', 'More weapon damage'],
  ['att', 'Attack', 'Land more hits'],
  ['def', 'Defence', 'Dodge more hits'],
  ['agi', 'Agility', 'Longer steps, more criticals'],
  ['vit', 'Vitality', 'More health'],
  ['sta', 'Stamina', 'Fight longer before resting'],
  ['cha', 'Charisma', 'Taunts, war cry, cheaper goods'],
  ['mag', 'Magic', 'More mana, stronger spells'],
  ['iq', 'Battle IQ', 'Read the enemy’s plans right'],
];
const START_POINTS = 12, LEVEL_POINTS = 4;

const MATS = [
  { n: 'Worn', c: '#7d6248', lv: 1 }, { n: 'Bronze', c: '#a8703a', lv: 4 },
  { n: 'Iron', c: '#74787c', lv: 8 }, { n: 'Steel', c: '#a9b2b8', lv: 13 },
  { n: 'Gilded', c: '#c99a34', lv: 18 }, { n: 'Black iron', c: '#3c3f45', lv: 23 },
  { n: 'Dragonbone', c: '#cfc09a', lv: 27 },
];
const WCLASS = {
  sword: { n: 'Sword', names: ['Pugio', 'Gladius', 'Sica', 'Spatha', 'Rhomphaia', 'Falx', 'Fang'], m: 1, v: .2, trait: 'Criticals land more often' },
  axe: { n: 'Axe', names: ['Hatchet', 'Dolabra', 'Securis', 'Broadaxe', 'Bipennis', 'Headsman', 'Jawbone'], m: 1.1, v: .5, trait: 'Big hits, wild damage range' },
  mace: { n: 'Mace', names: ['Club', 'Studded club', 'Flanged mace', 'War hammer', 'Maul', 'Gravemaker', 'Knucklebone'], m: .95, v: .25, trait: 'Smashes armour, 50% extra' },
  spear: { n: 'Spear', names: ['Sharpened Stake', 'Hasta', 'Trident', 'Winged spear', 'Lance', 'Pike', 'Spine'], m: .9, v: .2, trait: 'Hits from further away' },
};
const W_DMG = [7, 12, 18, 26, 35, 45, 56], W_COST = [40, 180, 520, 1250, 2500, 4400, 7000];
const SLOTS = {
  helmet: { n: 'Helmet', names: ['Cap', 'Attic helm', 'Provocator helm', 'Secutor helm', 'Murmillo helm', 'Thraex helm', 'Skull helm'], w: .2, p: .32 },
  chest: { n: 'Armour', names: ['Baldric', 'Breastguard', 'Hamata', 'Segmentata', 'Muscle cuirass', 'Scale', 'Ribcage'], w: .36, p: .55 },
  gloves: { n: 'Gauntlets', names: ['Wraps', 'Bracers', 'Manica', 'Manica', 'Manica', 'Manica', 'Manica'], w: .12, p: .2 },
  boots: { n: 'Greaves', names: ['Leg wraps', 'Ocrea', 'Ocrea', 'Greaves', 'Greaves', 'Greaves', 'Greaves'], w: .16, p: .25 },
  shield: { n: 'Shield', names: ['Parmula', 'Parma', 'Clipeus', 'Scutum', 'Scutum', 'Bulwark', 'Wingshield'], w: .16, p: .3 },
};
const A_SET = [30, 65, 115, 175, 240, 310, 390];

const ITEMS = {};
for (const [k, c] of Object.entries(WCLASS)) MATS.forEach((m, t) => {
  const d = W_DMG[t] * c.m;
  ITEMS[`${k}${t}`] = { id: `${k}${t}`, slot: 'weapon', cls: k, t, lv: m.lv, n: k === 'spear' && !t ? c.names[0] : `${m.n} ${c.names[t]}`, lo: Math.round(d * (1 - c.v)), hi: Math.round(d * (1 + c.v)), cost: W_COST[t] };
});
for (const [k, s] of Object.entries(SLOTS)) MATS.forEach((m, t) => {
  ITEMS[`${k}${t}`] = { id: `${k}${t}`, slot: k, t, lv: m.lv, n: `${m.n} ${s.names[t]}`, ar: Math.round(A_SET[t] * s.w), cost: Math.round(W_COST[t] * s.p / 5) * 5, block: k === 'shield' ? .08 + t * .02 : 0 };
});
/* Boss trophies: found, never sold in the market. */
const trophy = (id, o) => ITEMS[id] = { id, trophy: 1, ...o };
trophy('mudmaul', { slot: 'weapon', cls: 'mace', t: 2, lv: 1, n: 'Mudfist’s Maul', lo: 15, hi: 24, cost: 500 });
trophy('salthook', { slot: 'weapon', cls: 'axe', t: 3, lv: 1, n: 'Saltjaw’s Anchor', lo: 18, hi: 44, cost: 1200 });
trophy('viperhelm', { slot: 'helmet', t: 4, lv: 1, n: 'Viper Hood', ar: 54, cost: 1000 });
trophy('hrimplate', { slot: 'chest', t: 5, lv: 1, n: 'Hrimgar’s Plate', ar: 125, cost: 2600 });
trophy('cinderblade', { slot: 'weapon', cls: 'sword', t: 6, lv: 1, n: 'Cinderjaw’s Tooth', lo: 48, hi: 70, cost: 6000 });
trophy('crown', { slot: 'helmet', t: 4, lv: 1, n: 'The Emperor’s Laurel', ar: 110, cost: 9000, crown: 1 });

const SPELLS = {
  fire: { n: 'Firebolt', cost: 60, lv: 1, d: 'Hurls flame that may set them burning', col: '#ff7a2e', range: 1 },
  mend: { n: 'Mend', cost: 220, lv: 3, d: 'Restores your health', col: '#7ee06a' },
  frost: { n: 'Frost Shackles', cost: 520, lv: 7, d: 'Hurts, and may freeze them for a turn', col: '#8fe6ff', range: 1 },
  stone: { n: 'Stoneskin', cost: 800, lv: 10, d: 'Rebuilds your armour', col: '#d9c3a0' },
  rage: { n: 'Bloodrage', cost: 1100, lv: 13, d: '50% more weapon damage for 3 turns', col: '#ff3b4e' },
  bolt: { n: 'Skybolt', cost: 1900, lv: 17, d: 'Lightning that gets through half of any armour', col: '#fff06b', range: 1 },
};
const POTIONS = {
  hp: { n: 'Health potion', cost: 45, d: 'Heals 45% of your health', col: '#e8394a' },
  st: { n: 'Stamina draught', cost: 25, d: 'Refills all stamina', col: '#f7c531' },
  mp: { n: 'Mana tonic', cost: 35, d: 'Refills 70% of your mana', col: '#4aa8ff' },
};
const POTION_MAX = 3;
const ENCH = {
  fire: { n: 'Ember rune', d: 'Hits may set the enemy burning', col: '#ff7a2e' },
  frost: { n: 'Rime rune', d: 'Hits may freeze the enemy for a turn', col: '#8fe6ff' },
  leech: { n: 'Leech rune', d: 'Heals you for 15% of damage dealt', col: '#e8394a' },
};
const enchCost = it => Math.round((120 + it.cost * .45) / 5) * 5;
const spellCost = (id, rank) => Math.round(SPELLS[id].cost * [1, 2.2, 4.5][rank] / 5) * 5;

const ARENAS = [
  { id: 'pit', n: 'The Dust Pit', d: 'Slaves are thrown in. Some climb out.',
    foes: ['Otho the Lame', 'Quintus Nettle', 'Mila Half-Ear', 'Gorm of the Fens', 'Rufus Ditch', 'Dagna the Debtor', 'Sister Cudgel', 'The Gravedigger'],
    boss: { n: 'Brakka Mudfist', title: 'Champion of the pit', arch: 'brute', w: 'mace', sp: 'slam', temper: 1, spn: 'Ground slam', tip: 'Slams the ground and knocks you flying. Rebuild your stamina while the gap is open.', drop: 'mudmaul', look: { skin: '#a87148', hair: 0, beard: 2, hairCol: '#33211a', extra: 'tusks', tunic: '#6b4a34', build: 2, scale: 1.25 } } },
  { id: 'harbour', n: 'Saltwater Ring', d: 'The dead go straight into the water.',
    foes: ['Wen the Diver', 'Tavo Two-Coin', 'Brine Hollis', 'Ilsa of the Rocks', 'Dockhand Moro', 'Nessa Hookhand', 'The Eel', 'First Mate Grole'],
    boss: { n: 'Captain Saltjaw', title: 'Terror of the tide', arch: 'duelist', w: 'axe', sp: 'net', temper: 2, spn: 'Drag net', tip: 'Nets you, so you lose a turn. Hit hard early while your turns are your own.', drop: 'salthook', look: { skin: '#935d3a', hair: 8, hairCol: '#1c1413', beard: 3, extra: 'patch', tunic: '#2f5f5a', build: 1, scale: 1.15 } } },
  { id: 'temple', n: 'Serpent Temple', d: 'Blood is an offering here, and the god is hungry.',
    foes: ['Moss Akari', 'Drumhand Pell', 'Sworn Teyo', 'Orchid Knife', 'The Blind Acolyte', 'Isha Coil', 'Old Fang Ruo', 'The Snake Keeper'],
    boss: { n: 'Vexa the Viper', title: 'Voice of the temple', arch: 'duelist', w: 'spear', sp: 'venom', temper: 1, spn: 'Venom spit', tip: 'Her venom ignores armour. End this one quickly, or bring healing.', drop: 'viperhelm', look: { skin: '#7f4d30', hair: 3, hairCol: '#1c1413', beard: 0, paint: 6, eye: '#c98a1e', extra: 'snake', tunic: '#5c6438', build: 0, scale: 1.15 } } },
  { id: 'frost', n: 'Frosthold', d: 'Wounds freeze before they can close.',
    foes: ['Pale Ingrid', 'Mord of the Ice', 'Runa Black-Toe', 'Sorrel Ice-Nail', 'Hakon the Widower', 'Thora Whitehand', 'Ulf Half-Bear', 'The Jarl’s Shield'],
    boss: { n: 'Jarl Hrimgar', title: 'The winter that walks', arch: 'tank', w: 'axe', sp: 'freeze', temper: 1, spn: 'Winter breath', tip: 'Freezes you solid. A mace gets through that armour fastest.', drop: 'hrimplate', look: { skin: '#cda58c', hair: 3, hairCol: '#b9b2a6', beard: 3, paint: 4, extra: 'ice', tunic: '#33424f', build: 2, scale: 1.3 } } },
  { id: 'volcano', n: 'The Caldera', d: 'The losers are fed to the mountain.',
    foes: ['Ashen Dov', 'Marrow', 'Slag Petra', 'Rhea the Branded', 'Korr Bellows', 'Old Clinker', 'The Furnace Twin', 'The Other Twin'],
    boss: { n: 'Cinderjaw', title: 'Born under the mountain', arch: 'brute', w: 'sword', sp: 'breath', temper: 2, spn: 'Fire breath', tip: 'Breathes fire from any distance, so running will not save you.', drop: 'cinderblade', look: { skin: '#6b3f28', hair: 0, beard: 0, extra: 'horns', tunic: '#26211f', build: 2, scale: 1.35 } } },
  { id: 'palace', n: 'The Grand Colosseum', d: 'A hundred thousand people, and all of them want a death.',
    foes: ['Aurelia Vane', 'Praetor Kess', 'Lucan the Adored', 'The Gilded Mute', 'Livia Ninelives', 'The Executioner', 'Shieldmaster Oru', 'Captain of the Guard'],
    boss: { n: 'Emperor Malgrave', title: 'Undefeated, by law', arch: 'tank', w: 'sword', sp: 'decree', temper: 2, spn: 'Imperial decree', tip: 'Calls down lightning, and gets a second wind when he nears defeat. Save something for it.', drop: 'crown', look: { skin: '#cd9a72', hair: 11, hairCol: '#8a8378', beard: 9, extra: 'crown', tunic: '#5c2f4a', build: 1, scale: 1.3 } } },
];
const ARENA_FIGHTS = 9, STORY = 6 * ARENA_FIGHTS; // eight fighters, then the champion
/* After the Emperor: endless floors, recycled bosses, curses, and souls to spend at the shrine. */
const CURSES = {
  thorn: { n: 'Thorned', d: 'Your weapon hits hurt you too' }, vamp: { n: 'Vampiric', d: 'Heals from the damage it deals' },
  iron: { n: 'Ironclad', d: 'Half again as much armour' }, swift: { n: 'Swift', d: 'Hits and dodges more often' },
  stead: { n: 'Relentless', d: 'Cannot be frozen' }, ember: { n: 'Smouldering', d: 'Its hits set you burning' },
};
const BOONS = {
  blood: { n: 'Titan’s blood', d: '+8% health', cost: 4, col: '#ff5d73', ic: 'heart' }, edge: { n: 'Reaper’s edge', d: '+6% weapon and spell damage', cost: 5, col: '#ffd34d', ic: 'sword' },
  mail: { n: 'Ghost mail', d: '+10% armour', cost: 4, col: '#8fd3e8', ic: 'shield' }, thirst: { n: 'Soul thirst', d: 'Heal 3% of the damage you deal', cost: 8, col: '#e8394a', ic: 'drop' },
  greed: { n: 'Grave robber', d: '+10% coins and souls', cost: 6, col: '#f7c531', ic: 'coin' }, phoenix: { n: 'Second life', d: 'Once per fight, rise again when beaten', cost: 25, col: '#ff9a4a', ic: 'flame', max: 3 },
};
const boonCost = (h, k) => Math.round(BOONS[k].cost * (1 + ((h.boons || {})[k] || 0) * .8));
const forgeMul = (f, id) => 1 + .07 * ((f.forge || {})[id] || 0);
const forgeCost = (h, id) => { const n = (h.forge || {})[id] || 0; return { souls: 3 + 2 * n, coins: 800 + 700 * n }; };
const UNDER_NAMES = ['Hollow', 'Weeping', 'Ashen', 'Nameless', 'Drowned', 'Faceless', 'Restless', 'Bone', 'Mourning', 'Forgotten'], UNDER_LAST = ['Gladiator', 'Legionary', 'Widow', 'Jailer', 'Ferryman', 'Hound', 'Oracle', 'Hangman', 'Butcher', 'Saint'];
const PIT_NAMES = ['Scarred', 'Grim', 'Condemned', 'Branded', 'Hollow', 'Mad', 'Silent', 'Red', 'Iron', 'One-Eyed'];
const PIT_LAST = ['Marcus', 'Hilda', 'Varro', 'Fenn', 'Bruna', 'Cato', 'Yara', 'Drusus', 'Olwen', 'Zeno'];

const ARCH = {
  brute: { str: 5, vit: 4, att: 3, def: 1, agi: 1, sta: 3, cha: 1, mag: 0, iq: 2 },
  duelist: { str: 3, vit: 3, att: 4, def: 3, agi: 3, sta: 2, cha: 1, mag: 0, iq: 3 },
  tank: { str: 3, vit: 5, att: 3, def: 4, agi: 1, sta: 2, cha: 1, mag: 0, iq: 2 },
  mage: { str: 1, vit: 4, att: 2, def: 3, agi: 1, sta: 1, cha: 1, mag: 5, iq: 2 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* A new captive grows quickly. From level 5 the story slows down, and it is at its slowest from level 14 to the Emperor. */
const slow = l => l > 30 ? 0 : clamp((l - 4) / 10, 0, 1);
const xpNeed = l => Math.round((50 + 32 * l) * (1 + .95 * slow(l)));
const xpGain = l => 45 + 26 * l;
const coinGain = l => Math.round((45 + 30 * l + 1.3 * l * l) * (1 - .42 * slow(l)));
const tierFor = l => MATS.reduce((r, m, i) => l >= m.lv ? i : r, 0);
const priceFor = (h, c) => Math.round(c * (1 - Math.min(.25, h.stats.cha * .01)));

function spread(arch, pts, rng) {
  const s = {}, w = ARCH[arch], sum = Object.values(w).reduce((a, b) => a + b);
  let used = 0;
  for (const [k] of STATS) { const v = Math.floor(pts * w[k] / sum); s[k] = 1 + v; used += v; }
  const ks = Object.keys(w).filter(k => w[k] > 1);
  while (used++ < pts) s[ks[Math.floor(rng() * ks.length)]]++;
  return s;
}
const SKINS = ['#ecc7a6', '#dcae88', '#cd9a72', '#bd8659', '#a87148', '#935d3a', '#7f4d30', '#6b3f28', '#573221', '#45271b', '#351d15', '#b08c6c'];
const ODD_SKINS = ['#4f86b8', '#2f4f8a', '#3f9a94', '#5f9a4e', '#3f6b38', '#7a55a3', '#c06f9e', '#b23a35', '#8d9399', '#e4e6e2', '#2b2c33', '#d8b83c'];
const SOUL_SKINS = ['#8fb8a6', '#a8462c', '#b98f3a', '#8a8fa0']; // unlocked by beating the Emperor
const HAIRC = ['#1c1413', '#33211a', '#4e3022', '#6e4a2e', '#8c4a26', '#a8713a', '#c9a668', '#b9b2a6', '#e0dace', '#6d241c', '#2c4a5c', '#4a5232'];
const EYES = ['#5a3420', '#2f6fae', '#3c8a4c', '#c98a1e', '#7a8088', '#a8323a'];
const HAIRS = 14, BEARDS = 10, MARKS = 9;
const TUNICS = ['#8c2f22', '#a8632c', '#b58f3c', '#5c6438', '#2f5f5a', '#23577f', '#5c2f4a', '#6b4a34', '#cdbf9e', '#26211f'];

function makeFoe(level, o = {}, rng = Math.random) {
  const pick = a => a[Math.floor(rng() * a.length)];
  const arch = o.arch || pick(Object.keys(ARCH)), boss = !!o.sp;
  const stats = spread(arch, Math.round((START_POINTS + LEVEL_POINTS * (level - 1)) * (boss ? 1 : o.hard ? .96 : .88)), rng);
  const t = tierFor(level), cls = o.w || pick(Object.keys(WCLASS)), gear = { weapon: cls + (boss ? t : Math.max(0, t - (rng() < .4 ? 1 : 0))) };
  for (const s in SLOTS) {
    const chance = boss ? .9 : level < 3 ? .3 : .68;
    if (rng() < chance) gear[s] = s + Math.max(0, t - (rng() < (boss ? .2 : .5) ? 1 : 0));
  }
  if (boss && ['crown', 'snake', 'horns', 'tusks'].includes(o.look.extra)) delete gear.helmet;
  const spells = {};
  if (arch === 'mage') { const r = level > 20 ? 2 : level > 9 ? 1 : 0; spells.fire = r + 1; if (level > 7) spells.frost = r + 1; if (level > 5) spells.mend = r + 1; if (level > 19) spells.bolt = r; }
  return {
    name: o.n || `${pick(PIT_NAMES)} ${pick(PIT_LAST)}`, title: o.title || '', level, stats, gear, spells, ench: {}, arch,
    potions: { hp: level > 9 && !boss && rng() < .4 ? 1 : 0, st: 0, mp: 0 },
    look: o.look || { skin: pick(SKINS), hair: Math.floor(rng() * HAIRS), hairCol: pick(HAIRC), eye: pick(EYES), beard: Math.floor(rng() * BEARDS), paint: rng() < .5 ? 1 + Math.floor(rng() * (MARKS - 1)) : 0, tunic: pick(TUNICS), build: arch === 'brute' || arch === 'tank' ? 2 : arch === 'mage' ? 0 : 1, scale: 1 },
    boss, sp: o.sp, spn: o.spn, tip: o.tip, temper: o.temper ?? (rng() < .4 ? 0 : rng() < .6 ? 1 : 2),
  };
}
const seeded = s => () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
const ARENA_POW = [1, 1.12, 1.3, 1.27, 1.4, 1.46], BOSS_POW = [1, 1.02, 1.18, 1.02, 1.25, 1.42];
function underFoe(floor) { // floor counts from 0; every fifth is a boss from the campaign, back as a shade
  const rng = seeded((floor + 3) * 15485863 % 2147483647); rng(); rng();
  const boss = floor % 5 === 4, lap = Math.floor(floor / 30), level = 31 + floor, nth = Math.floor(floor / 5), pick = a => a[Math.floor(rng() * a.length)];
  let f;
  if (boss) { const b = ARENAS[nth % 6].boss; f = makeFoe(level, { ...b, n: b.n, title: lap ? `Shade, returned ${lap + 1} times` : 'Shade of a fallen champion', look: { ...b.look, shade: 1 } }, rng); }
  else { f = makeFoe(level, { n: `${pick(UNDER_NAMES)} ${pick(UNDER_LAST)}` }, rng); f.look = { ...f.look, shade: 1 }; }
  f.pow = 1.2 * Math.pow(1.022, floor); f.curses = [];
  const n = Math.min(5, (boss ? 1 : 0) + Math.floor((floor + 3) / 10) + (floor > 1 && rng() < .4 ? 1 : 0)), ks = Object.keys(CURSES);
  while (f.curses.length < n) { const k = pick(ks); if (!f.curses.includes(k)) f.curses.push(k); }
  if (f.curses.includes('ember')) f.ench = { [f.gear.weapon]: 'fire' };
  return f;
}
const soulGain = floor => (3 + Math.floor(floor / 4)) * (floor % 5 === 4 ? 3 : 1);
const ladderLevel = (a, i) => 1 + Math.floor((a * ARENA_FIGHTS + i) * 29 / (STORY - 1));
function ladderFoe(a, i) { // the same rung always gives the same opponent
  const rng = seeded((a + 1) * 7919 + i * 104729), A = ARENAS[a];
  const f = i === ARENA_FIGHTS - 1 ? makeFoe(ladderLevel(a, i), A.boss, rng) : makeFoe(ladderLevel(a, i), { n: A.foes[i], hard: a > 0 }, rng);
  f.pow = (f.boss ? BOSS_POW : ARENA_POW)[a]; return f;
}

function derive(f) {
  const s = f.stats, w = ITEMS[f.gear.weapon] || { lo: 2, hi: 4, cls: 'fist', t: 0 };
  let ar = 0, block = 0;
  for (const k in SLOTS) { const it = ITEMS[f.gear[k]]; if (it) { ar += it.ar * forgeMul(f, it.id); block += it.block || 0; } }
  const bo = f.boons || {}, cu = f.curses || [], pw = f.pow || 1, b = (f.boss ? 1.3 : 1) * pw * (1 + .08 * (bo.blood || 0)), dm = pw * (1 + .06 * (bo.edge || 0)), fm = forgeMul(f, f.gear.weapon), sw = cu.includes('swift') ? 1.25 : 1;
  return {
    hp: Math.round((46 + 10 * s.vit + 6 * f.level) * b), ar: Math.round(ar * pw * (1 + .1 * (bo.mail || 0)) * (cu.includes('iron') ? 1.5 : 1)), st: 55 + 6 * s.sta, mp: 14 + 6 * s.mag,
    lo: Math.round((w.lo * fm + s.str * 1.5) * dm), hi: Math.round((w.hi * fm + s.str * 1.5) * dm), cls: w.cls,
    crit: Math.min(.4, .05 + s.agi * .006 + (w.cls === 'sword' ? .1 : 0)), block,
    move: Math.min(4.2, 2 + s.agi * .09), reach: w.cls === 'spear' ? 2.7 : 1.7,
    A: (s.att + .25 * s.agi + 8) * sw, D: (s.def + .35 * s.agi + 8) * sw,
  };
}

const strip = f => ({ ...f, gear: { weapon: f.gear.weapon } });
const FIELD = 12, GAP = 1.5;
const KINDS = {
  quick: { n: 'Quick', dm: .68, acc: .14, st: 8 }, strike: { n: 'Strike', dm: 1, acc: 0, st: 13 },
  power: { n: 'Power', dm: 1.55, acc: -.2, st: 22 }, charge: { n: 'Charge', dm: 1.2, acc: -.1, st: 20 },
};
function makeBattle(p, e, rng = Math.random, { carry = null, rule = '' } = {}) {
  if (rule === 'bare') { p = strip(p); e = strip(e); }
  const side = (f, x) => { const d = derive(f); return { f, d, x, hp: d.hp, ar: d.ar, st: d.st, mp: d.mp, fx: {}, pots: { ...f.potions }, turns: 0, second: false }; };
  const s = [side(p, 3), side(e, 9)]; if (carry) Object.assign(s[0], carry, { pots: { ...carry.pots } });
  return { s, rule, limit: rule === 'blood' ? .75 : 0, favour: 30, surge: false, surged: false, round: 0, rng, over: null };
}
const dist = b => Math.abs(b.s[1].x - b.s[0].x);
function hitChance(b, i, kind) {
  const a = b.s[i], t = b.s[1 - i];
  if (t.fx.stun) return .97;
  let c = .02 + a.d.A / (a.d.A + t.d.D * .36) + KINDS[kind].acc;
  if (a.fx.rattle) c -= .2;
  if (t.fx.rattle) c += .08;
  return clamp(c, .1, .97);
}
const CRY_CHA = 5, CRY_WAIT = 3; // a war cry ignores armour; a broken enemy can die of it
const cryKill = s => Math.min(.34, .1 + s.f.stats.cha * .006);
const cryChance = (b, i) => clamp(.6 + (b.s[i].f.stats.cha - b.s[1 - i].f.stats.cha * .7) * .02 + (b.s[1 - i].f.boss ? -.12 : 0), .2, .95);
const cryPower = s => Math.round((8 + 2.3 * s.f.stats.cha) * (s.f.pow || 1) * (1 + .06 * ((s.f.boons || {}).edge || 0)));
/* Spells are aimed with Magic and avoided with Defence, Agility and the target's own Magic. Shields catch part of what lands. */
const SPELL_ACC = { fire: 0, frost: -.03, bolt: -.06 }, BURN = .4, FREEZE = 0.35;
function spellChance(b, i, id) {
  const a = b.s[i], t = b.s[1 - i], x = t.f.stats;
  if (t.fx.stun) return .97;
  const A = a.f.stats.mag + .2 * a.f.stats.att + 8, D = .55 * x.def + .35 * x.agi + .3 * x.mag + 8;
  return clamp(.02 + A / (A + D * .32) + (SPELL_ACC[id] || 0) - (a.fx.rattle ? .15 : 0) + (t.fx.rattle ? .06 : 0), .15, .95);
}
const wardChance = s => s.fx.stun ? 0 : clamp(.04 + s.d.block * 1.1 + s.f.stats.mag * .002, .04, .34);
/* Push: opens a gap, and hurts far more when there is a wall behind them. */
const PUSH = { st: 12, wait: 2, far: 2.6, reach: 2 };
const pushChance = (b, i) => { const a = b.s[i], t = b.s[1 - i], q = t.f.stats; return t.fx.stun ? .97 : clamp(.66 + (a.f.stats.str + .4 * a.f.stats.agi - .55 * q.str - .35 * q.vit - .4 * q.agi) * .018 + (t.fx.rattle ? .1 : 0) - (t.f.boss ? .15 : 0), .15, .92); };
const nearWall = (b, i) => (i ? FIELD - b.s[i].x : b.s[i].x) < PUSH.far - .4;
const tauntChance = (b, i) => clamp(.5 + (b.s[i].f.stats.cha - b.s[1 - i].f.stats.cha * .6) * .025 + (b.s[1 - i].f.boss ? -.12 : 0), .15, .92);
const SPELL_WAIT = { fire: 1, frost: 2, bolt: 3, mend: 2, stone: 2, rage: 3 }; // turns before the same spell can be cast again
const canCast = (s, id) => !!s.f.spells[id] && !(s.cd && s.cd[id]) && s.mp >= manaCost(s.f, id);
const manaCost = (f, id) => Math.round(({ fire: 13, mend: 16, frost: 18, stone: 16, rage: 15, bolt: 24 })[id] + f.stats.mag * .86);
const spellPower = (f, id) => {
  const m = f.stats.mag, r = [1, 1.2, 1.4][(f.spells[id] || 1) - 1] * (f.pow || 1) * (1 + .06 * ((f.boons || {}).edge || 0));
  return Math.round(({ fire: 13 + 0.78 * m, mend: 16 + 1.5 * m, frost: 8 + 0.68 * m, stone: 20 + 2.4 * m, rage: 0, bolt: 16 + 1.02 * m })[id] * r);
};
function options(b, i) { // what a fighter may do right now
  const a = b.s[i], D = dist(b), o = {}, near = D <= a.d.reach + .01;
  for (const k of ['quick', 'strike', 'power']) o[k] = near && a.st >= KINDS[k].st;
  o.charge = !near && D <= a.d.reach + a.d.move * 1.6 && a.st >= KINDS.charge.st;
  o.fwd = D > GAP + .05 && a.st >= 4;
  o.back = (i ? FIELD - a.x : a.x) > .3 && a.st >= 4;
  o.taunt = a.st >= 6; o.rest = true; o.guard = true; o.cry = a.f.stats.cha >= CRY_CHA && a.st >= 16 && !a.cry; o.push = D <= PUSH.reach && a.st >= PUSH.st && !a.push;
  o.magic = Object.keys(a.f.spells).some(k => canCast(a, k));
  o.potion = Object.values(a.pots).some(n => n > 0);
  return o;
}
function hurt(t, dmg, { pierce = 0, smash = 1 } = {}) {
  const r = { ar: 0, hp: 0 };
  if (pierce < 1 && t.ar > 0) { const soak = Math.min(t.ar, Math.round(dmg * .85 * smash * (1 - pierce))); t.ar -= soak; r.ar = soak; dmg = Math.max(0, dmg - soak / smash); }
  r.hp = Math.min(t.hp, Math.round(dmg)); t.hp -= r.hp;
  return r;
}
const snap = b => b.s.map(s => ({ hp: s.hp, ar: s.ar, st: s.st, mp: s.mp, x: s.x, fx: { ...s.fx } }));
function say(b, ev, e) { e.snap = snap(b); e.favour = b.favour; ev.push(e); }
function crowd(b, i, n) { if (i === 0) b.favour = clamp(b.favour + n, 0, 100); }
function checkEnd(b, ev) {
  for (const i of [0, 1]) {
    const s = b.s[i];
    if (s.hp > (b.limit ? s.d.hp * b.limit : 0)) continue;
    if (b.limit) s.hp = Math.max(1, s.hp);
    const ph = s.f.boons && s.f.boons.phoenix;
    if ((s.f.sp === 'decree' || ph) && !s.second && !b.limit) { s.second = true; s.hp = Math.round(s.d.hp * (ph ? .15 + .1 * ph : .45)); s.st = s.d.st; s.fx = {}; say(b, ev, { t: 'second', i }); continue; }
    if (b.over === null) { b.over = 1 - i; say(b, ev, { t: 'ko', i }); }
  }
}
function beginTurn(b, i) { // returns {ev, skip}
  const s = b.s[i], ev = []; let skip = false; s.turns++; delete s.fx.guard; if (s.cry) s.cry--; if (s.push) s.push--; for (const k in s.cd) if (s.cd[k]) s.cd[k]--;
  for (const k of ['burn', 'venom']) if (s.fx[k]) {
    const r = hurt(s, s.fx[k].d, { pierce: k === 'venom' ? 1 : 0 });
    if (--s.fx[k].n <= 0) delete s.fx[k];
    say(b, ev, { t: 'dot', k, i, ...r });
  }
  checkEnd(b, ev);
  if (b.over !== null) return { ev, skip: true };
  if (s.fx.stun) { skip = true; const k = s.fx.stun.k; delete s.fx.stun; s.fx.steady = { n: 2 }; say(b, ev, { t: 'skip', i, k }); }
  else if (s.fx.steady && --s.fx.steady.n <= 0) delete s.fx.steady;
  s.st = Math.min(s.d.st, s.st + 5); s.mp = Math.min(s.d.mp, s.mp + 1 + Math.round(s.f.stats.mag * .12));
  return { ev, skip };
}
const stun = (t, k) => { if ((t.f.curses || []).includes('stead') || t.fx.steady || t.fx.stun) return false; t.fx.stun = { n: 1, k }; return true; };
const shove = (b, i, n) => { const t = b.s[i]; t.x = clamp(t.x + (i ? n : -n), 0, FIELD); };
function act(b, i, a) {
  const me = b.s[i], foe = b.s[1 - i], ev = [], R = b.rng, dir = i ? -1 : 1, k = a.k;
  const spend = n => me.st = Math.max(0, me.st - n);
  if (k === 'fwd' || k === 'back') {
    spend(4);
    const n = k === 'fwd' ? Math.min(me.d.move, dist(b) - GAP) : -me.d.move;
    me.x = clamp(me.x + dir * n, 0, FIELD); crowd(b, i, k === 'fwd' ? 1 : -4);
    say(b, ev, { t: 'move', i, back: k === 'back' });
  } else if (k === 'rest') {
    me.st = Math.min(me.d.st, me.st + Math.round(me.d.st * .5)); me.mp = Math.min(me.d.mp, me.mp + Math.round(me.d.mp * .15)); crowd(b, i, -5);
    say(b, ev, { t: 'rest', i });
  } else if (k === 'taunt') {
    spend(6); const ok = R() < tauntChance(b, i);
    if (ok) { foe.fx.rattle = { n: 3 }; crowd(b, i, 14); } else crowd(b, i, -3);
    say(b, ev, { t: 'taunt', i, ok });
  } else if (k === 'cry') {
    spend(16); me.cry = CRY_WAIT + 1; const ok = R() < cryChance(b, i);
    if (!ok) { crowd(b, i, -4); say(b, ev, { t: 'cry', i, ok }); }
    else {
      const kill = !b.limit && foe.hp <= foe.d.hp * cryKill(me) * (foe.f.boss ? .5 : 1), r = hurt(foe, kill ? foe.hp : Math.round(cryPower(me) * (.85 + R() * .3)), { pierce: 1 });
      if (!kill) foe.fx.rattle = { n: 2 }; shove(b, 1 - i, .9); crowd(b, i, kill ? 30 : 12); say(b, ev, { t: 'cry', i, ok, kill, ...r });
    }
  } else if (k === 'guard') {
    me.fx.guard = { n: 1 }; me.st = Math.min(me.d.st, me.st + Math.round(me.d.st * .18)); crowd(b, i, -2); say(b, ev, { t: 'guard', i });
  } else if (k === 'push') {
    const broke = !!foe.fx.guard; spend(PUSH.st); me.push = PUSH.wait; const ok = R() < Math.min(.95, pushChance(b, i) + (broke ? .22 : 0));
    if (!ok) { crowd(b, i, -3); say(b, ev, { t: 'push', i, ok }); }
    else {
      const wall = nearWall(b, 1 - i); shove(b, 1 - i, PUSH.far);
      const r = hurt(foe, Math.round((2 + me.f.stats.str * .7) * (me.f.pow || 1) * (wall ? 2.2 : 1) * (.85 + R() * .3)));
      if (broke) { delete foe.fx.guard; foe.fx.open = { n: 2 }; } if (wall || broke) foe.fx.rattle = { n: 2 }; crowd(b, i, wall ? 9 : 3); say(b, ev, { t: 'push', i, ok, wall, broke, ...r });
    }
  } else if (KINDS[k]) {
    spend(KINDS[k].st);
    if (k === 'charge') { me.x = foe.x - dir * Math.min(dist(b), Math.max(GAP, me.d.reach - .4)); say(b, ev, { t: 'dash', i }); }
    const c = hitChance(b, i, k), hit = R() < c;
    if (!hit) { crowd(b, i, -2); crowd(b, 1 - i, 4); say(b, ev, { t: 'atk', i, k, hit }); }
    else {
      const surge = i === 0 && b.surge, crit = surge || R() < me.d.crit, block = !crit && R() < foe.d.block;
      if (surge) b.surge = false;
      let d = me.d.lo + R() * (me.d.hi - me.d.lo);
      d *= KINDS[k].dm * (crit ? 1.65 : 1) * (block ? .45 : 1) * (me.fx.rage ? 1.5 : 1) * (foe.fx.rattle ? 1.12 : 1) * (foe.fx.open ? 1.35 : 1);
      d *= wits(b, i); const guard = !!foe.fx.guard; if (guard) d *= k === 'quick' ? .85 : .35; delete foe.fx.open;
      const r = hurt(foe, Math.max(1, Math.round(d)), { smash: me.d.cls === 'mace' ? 1.5 : 1 });
      if (k === 'power') shove(b, 1 - i, .8);
      crowd(b, i, (k === 'power' || k === 'charge' ? 9 : 5) + (crit ? 8 : 0)); crowd(b, 1 - i, -2);
      if (guard && (k === 'power' || k === 'charge')) { me.fx.rattle = { n: 3 }; me.fx.open = { n: 2 }; }
      say(b, ev, { t: 'atk', i, k, hit, crit, block, guard: guard && k !== 'quick', turned: guard && (k === 'power' || k === 'charge'), ...r });
      const en = me.f.ench[me.f.gear.weapon], th = ((me.f.boons || {}).thirst || 0) * .03 + ((me.f.curses || []).includes('vamp') ? .22 : 0);
      if (th) { const h = Math.min(me.d.hp - me.hp, Math.round((r.hp + r.ar) * th)); if (h > 0) { me.hp += h; say(b, ev, { t: 'heal', i, hp: h }); } }
      if ((foe.f.curses || []).includes('thorn')) { const q = hurt(me, Math.max(1, Math.round((r.hp + r.ar) * .15)), { pierce: 1 }); say(b, ev, { t: 'dot', k: 'thorn', i, ...q }); }
      if (en === 'leech') { const h = Math.min(me.d.hp - me.hp, Math.round((r.hp + r.ar) * .15)); if (h > 0) { me.hp += h; say(b, ev, { t: 'heal', i, hp: h }); } }
      if (en === 'fire' && foe.hp > 0 && R() < .35) { foe.fx.burn = { n: 2, d: Math.round(4 + me.d.hi * .16) }; say(b, ev, { t: 'fx', i: 1 - i, k: 'burn' }); }
      if (en === 'frost' && foe.hp > 0 && R() < .16 && stun(foe, 'ice')) say(b, ev, { t: 'fx', i: 1 - i, k: 'ice' });
    }
  } else if (k === 'spell') {
    const id = a.id, p = spellPower(me.f, id); me.mp -= manaCost(me.f, id); (me.cd ||= {})[id] = SPELL_WAIT[id] + 1; crowd(b, i, 7);
    if (id === 'mend') { const h = Math.min(me.d.hp - me.hp, p); me.hp += h; say(b, ev, { t: 'spell', id, i, heal: h }); }
    else if (id === 'stone') { const h = Math.min(Math.max(me.d.ar, 40 + p) - me.ar, p); me.ar += Math.max(0, h); say(b, ev, { t: 'spell', id, i, armour: h }); }
    else if (id === 'rage') { me.fx.rage = { n: 4 }; say(b, ev, { t: 'spell', id, i }); }
    else {
      const hit = R() < spellChance(b, i, id), block = hit && R() < wardChance(foe);
      if (!hit) { crowd(b, i, -9); say(b, ev, { t: 'spell', id, i, hit }); }
      else {
      const r = hurt(foe, Math.round(p * (.88 + R() * .24) * (block ? .4 : 1) * (foe.fx.guard ? .6 : 1)), { pierce: id === 'bolt' ? .5 : 0 });
      say(b, ev, { t: 'spell', id, i, hit, block, ...r });
      if (foe.hp > 0 && !block && id === 'fire' && R() < BURN) { foe.fx.burn = { n: 2, d: Math.round(p * .16) + 2 }; say(b, ev, { t: 'fx', i: 1 - i, k: 'burn' }); }
      if (foe.hp > 0 && !block && id === 'frost' && R() < FREEZE && stun(foe, 'ice')) say(b, ev, { t: 'fx', i: 1 - i, k: 'ice' });
      }
    }
  } else if (k === 'potion') {
    me.pots[a.id]--;
    if (a.id === 'hp') me.hp = Math.min(me.d.hp, me.hp + Math.round(me.d.hp * .45));
    if (a.id === 'st') me.st = me.d.st;
    if (a.id === 'mp') me.mp = Math.min(me.d.mp, me.mp + Math.round(me.d.mp * .7));
    say(b, ev, { t: 'potion', i, id: a.id });
  } else if (k === 'special') {
    const sp = me.f.sp, magic = ['venom', 'freeze', 'breath', 'decree'].includes(sp), hit = !magic || !!foe.fx.stun || R() > clamp(.08 + foe.f.stats.agi * .003 + foe.f.stats.mag * .003, .08, .25), block = hit && magic && R() < wardChance(foe), base = (me.d.lo + me.d.hi) / 2 * (block ? .4 : 1) * (foe.fx.guard ? .45 : 1); let r = {}, st = null;
    if (!hit) say(b, ev, { t: 'special', i, sp, hit }); else {
    if (sp === 'slam') { r = hurt(foe, Math.round(base * .9)); shove(b, 1 - i, 3); }
    if (sp === 'net') { r = hurt(foe, Math.round(base * .4)); if (stun(foe, 'net')) st = 'net'; }
    if (sp === 'venom') { r = hurt(foe, Math.round(base * .4)); if (!block) { foe.fx.venom = { n: 3, d: Math.round(foe.d.hp * .045) }; st = 'venom'; } }
    if (sp === 'freeze') { r = hurt(foe, Math.round(base * .6)); if (!block && stun(foe, 'ice')) st = 'ice'; }
    if (sp === 'breath') { r = hurt(foe, Math.round(base * .85)); if (!block && R() < .6) { foe.fx.burn = { n: 3, d: Math.round(base * .16) }; st = 'burn'; } }
    if (sp === 'decree') r = hurt(foe, Math.round(base * .6), { pierce: 1 });
    say(b, ev, { t: 'special', i, sp, hit, block, ...r });
    if (st && foe.hp > 0) say(b, ev, { t: 'fx', i: 1 - i, k: st }); }
  }
  if (b.favour >= 100 && !b.surged) { b.surged = b.surge = true; say(b, ev, { t: 'surge' }); }
  checkEnd(b, ev); if (i === 0 && b.over === 0 && foe.hp <= 0 && (k === 'power' || k === 'charge' || k === 'spell')) { b.slain = true; ev.at(-1).slain = 1; } // a full-force blow leaves nobody to spare
  for (const f of ['rattle', 'rage', 'open']) if (me.fx[f] && --me.fx[f].n <= 0) delete me.fx[f];
  return ev;
}
function aiChoose(b, i) {
  const me = b.s[i], foe = b.s[1 - i], o = options(b, i), R = b.rng, hpf = me.hp / me.d.hp, D = dist(b);
  const can = id => canCast(me, id);
  if (me.f.sp && me.turns % 3 === 2 && (me.f.sp !== 'slam' || D < 4)) return { k: 'special' };
  if (hpf < .4 && me.pots.hp > 0) return { k: 'potion', id: 'hp' };
  if (hpf < .45 && can('mend') && R() < .75) return { k: 'spell', id: 'mend' };
  if (me.f.stats.mag > me.f.stats.str * .8) { const s = ['bolt', 'frost', 'fire'].filter(can); if (s.length && R() < .85) return { k: 'spell', id: s[Math.floor(R() * s.length)] }; }
  if (o.push && ((nearWall(b, 1 - i) && R() < .22) || (me.st < me.d.st * .3 && R() < .35) || R() < .04)) return { k: 'push' };
  if (o.strike || o.quick) {
    const opt = ['quick', 'strike', 'power'].filter(k => o[k]).map(k => {
      let v = hitChance(b, i, k) * KINDS[k].dm; if (k === 'quick' && me.st < me.d.st * .4) v *= 1.25;
      return { k, v: v * (.75 + R() * .5) };
    }).sort((x, y) => y.v - x.v);
    if (R() < (hpf < .35 || me.st < me.d.st * .3 ? .2 : .08)) return { k: 'guard' };
    if (R() < .07 && !foe.fx.rattle) return { k: 'taunt' };
    return { k: opt[0].k };
  }
  if (o.cry && R() < .3) return { k: 'cry' };
  if (me.st < 14) return { k: 'rest' };
  if (D <= me.d.reach) return { k: 'rest' };
  if (o.charge && R() < .6) return { k: 'charge' };
  if (R() < .12 && !foe.fx.rattle) return { k: 'taunt' };
  return { k: o.fwd ? 'fwd' : 'rest' };
}
/* The enemy settles on a plan before you move, and you make a guess at it. Battle IQ makes the guess better, never certain. */
const bluff = f => 1 + f.level * .36 + (f.boss ? 3 : 0) + (f.stats.iq || 1) * .1; // the Battle IQ you need just to break even; it climbs with every level they have
const readOdds = (h, f) => clamp(.5 + ((h.stats.iq || 1) - bluff(f)) * .022, .2, .9), readChance = b => readOdds(b.s[0].f, b.s[1].f);
function think(b) {
  const foe = b.s[1]; b.plan = b.read = b.sense = null; if (foe.fx.stun) return;
  foe.turns++; b.plan = aiChoose(b, 1); foe.turns--;
  const o = options(b, 1), p = readChance(b), real = b.plan.k, near = o.strike || o.quick, others = [...(near ? ['quick', 'strike', 'power', 'guard', 'rest', 'taunt'] : ['fwd', 'charge', 'rest', 'taunt']), ...(o.magic ? ['spell'] : []), ...(foe.f.sp ? ['special'] : [])].filter(k => k !== real && (k === 'spell' || k === 'special' || o[k]));
  b.read = { p, k: b.rng() < p || !others.length ? real : others[Math.floor(b.rng() * others.length)] };
  b.sense = b.read.k === real ? 1 : 0;
}
/* A right read lets you roll with the blow and answer it; a wrong one leaves you facing the wrong way. */
const WITS = { in: [1.4, .65], out: [.8, 1.25] };
const wits = (b, i) => b.sense === undefined || b.sense === null ? 1 : WITS[i ? 'in' : 'out'][b.sense];
function follow(b) { // carry the plan out, unless what you did has made it impossible
  const a = b.plan, me = b.s[1], o = options(b, 1); b.plan = null; if (!a) return aiChoose(b, 1);
  const ok = a.k === 'special' ? me.f.sp !== 'slam' || dist(b) < 4 : a.k === 'spell' ? canCast(me, a.id) : a.k === 'potion' ? me.pots[a.id] > 0 : a.k === 'fwd' ? o.fwd && !o.strike : o[a.k];
  return ok ? a : aiChoose(b, 1);
}
function aiReact(b) { // stands in for a player who watches the enemy
  const o = options(b, 0), k = b.read && b.read.k, me = b.s[0], R = b.rng;
  if (['power', 'charge', 'special'].includes(k) && R() < .6) return { k: 'guard' };
  if (k === 'guard' && o.push) return { k: 'push' };
  if (['rest', 'taunt', 'potion'].includes(k) && o.power && me.f.stats.str >= me.f.stats.mag && R() < .6) return { k: 'power' };
  const a = aiChoose(b, 0); return a.k === 'guard' ? { k: o.strike ? 'strike' : 'rest' } : a;
}
function playout(b, max = 300) { let n = 0; while (b.over === null && n++ < max) { if (!beginTurn(b, 0).skip) { think(b); act(b, 0, aiReact(b)); } else b.plan = b.sense = null; if (b.over !== null) break; if (!beginTurn(b, 1).skip) act(b, 1, follow(b)); } return b; }
/* When you lose, the winner decides. Their temper, the crowd, your charisma and your own record of mercy all count. */
const MERCY = { pit: [.93, .85, .75], arena: [.84, .75, .64], boss: [.52, .44, .36] };
function mercy(h, f, { pit = 0, favour = 30, yielded = 0, lad = 0 } = {}) {
  const r = h.rec || {}, sp = r.spare || 0, ki = r.kill || 0;
  const story = lad && h.arena < 6, first = story && !h.arena; // the first arena forgives more
  return clamp(MERCY[story && !first ? f.boss ? 'boss' : 'arena' : 'pit'][f.temper || 0] - (first && f.boss ? .15 : 0) + favour * .0008 + Math.min(.06, h.stats.cha * .0015) + .07 * (sp - ki) / (sp + ki + 5) + (pit ? .08 : 0) + (yielded ? .06 : 0) + (h.arena ? 0 : .05), story ? .2 : .4, .985);
}
/* Is this fight winnable as things stand? Play it out quietly and count, then name what is holding you back. */
function odds(h, f, rule = '', n = 60) {
  const foes = [].concat(f), rng = seeded(h.level * 7919 + foes[0].level * 31 + 17); rng(); let w = 0;
  for (let r = 0; r < n; r++) { let carry = null, ok = true; for (const e of foes) { const b = playout(makeBattle(h, e, rng, { rule, carry })); if (b.over !== 0) { ok = false; break; } carry = carryOn(b.s[0], rule); } if (ok) w++; }
  return w / n;
}
function shortfall(h, f) {
  const a = derive(h), e = derive(f), b = makeBattle(h, f), out = [], mage = h.stats.mag > h.stats.str, spell = Math.max(0, ...['fire', 'frost', 'bolt'].filter(k => h.spells[k]).map(k => spellPower(h, k)));
  if (Math.max((a.lo + a.hi) / 2, spell) < (e.lo + e.hi) / 2 * .85) out.push(mage ? 'spells' : 'weapon');
  if (a.ar < e.ar * .8) out.push('armour'); if (a.hp < e.hp * .8) out.push('health');
  if (!mage && hitChance(b, 0, 'strike') < .7) out.push('attack'); if (hitChance(b, 1, 'strike') > .8) out.push('defence');
  return out;
}
/* Special fights: one is announced after every two others. Better paid than the pit, each with its own rule. c and x scale coins and experience. */
const SHOWS = {
  bare: { n: 'Skin and steel', d: 'No armour and no shields, for either of you.', c: 1.2, x: .85 },
  blood: { n: 'First blood', d: 'Whoever first loses a quarter of their health loses. Nobody is allowed to die.', c: .9, x: .75 },
  twin: { n: 'Two in a row', d: 'Beat one, and the next walks in while you are still bleeding.', c: 1.7, x: 1.3 },
  wager: { n: 'Wager', d: 'Put down your own coins. Win and you take back double. Lose and they are gone.', c: .8, x: .75 },
  grudge: { n: 'Grudge match', d: 'You spared this one. They have trained for the day they would see you again.', c: 1.5, x: 1.2 },
}, SHOW_WAIT = 2;
const newShow = (h, rng = Math.random) => { const ks = ['bare', 'blood', 'twin', 'wager'].filter(k => k !== (h.show && h.show.r)); return { r: ks[Math.floor(rng() * ks.length)], s: 1 + Math.floor(rng() * 1e6), w: SHOW_WAIT }; };
const grudge = h => (h.riv || []).find(r => r.k === 'grudge' && r.w < 1), friends = h => (h.riv || []).filter(r => r.k === 'ally' && r.w < 1);
const wagerFor = h => Math.min(h.coins, Math.round(coinGain(h.level) * 1.2 / 5) * 5);
function showNow(h) { // which rule is on offer, and who stands on the other side
  const g = grudge(h), r = g ? 'grudge' : h.show.r === 'wager' && h.coins < 40 ? 'bare' : h.show.r, rng = seeded(h.show.s * 16807 % 2147483647); rng(); rng(); rng();
  const lv = d => Math.max(1, h.level + d);
  const foes = g ? [Object.assign(makeFoe(Math.max(lv(1), g.lv + 1), { n: g.n, arch: g.a, w: g.c, title: 'Spared by you', look: g.look, temper: 1 }, rng), { pow: 1.06 })] : r === 'twin' ? [makeFoe(lv(-2), {}, rng), makeFoe(lv(-2), {}, rng)] : [makeFoe(lv({ bare: 1, wager: 2 }[r] || 0), {}, rng)];
  return { r, foes, ready: !!g || h.show.w < 1, stake: r === 'wager' ? wagerFor(h) : 0 };
}
const carryOn = (s, rule) => rule === 'daily' ? { hp: Math.min(s.d.hp, s.hp + Math.round(s.d.hp * .35)), ar: Math.min(s.d.ar, s.ar + Math.round(s.d.ar * .6)), st: s.d.st, mp: Math.min(s.d.mp, s.mp + Math.round(s.d.mp * .6)), pots: s.pots } : { hp: s.hp, ar: s.ar, st: Math.max(s.st, Math.round(s.d.st * .6)), mp: s.mp, pots: s.pots };
/* People you let live. Some come back for you, some speak for you. Nobody knows which until it happens. */
function remember(h, f, rng = Math.random) {
  if (f.boss || f.look.shade || h.riv.length > 2 || rng() > .5 || h.riv.some(r => r.n === f.name)) return;
  h.riv.push({ n: f.name, lv: f.level, a: f.arch, c: ITEMS[f.gear.weapon].cls, look: f.look, k: rng() < [.75, .5, .25][f.temper || 0] ? 'ally' : 'grudge', w: 3 + Math.floor(rng() * 3) });
}
function afterFight(h, mode) { // time passes: returns whoever has just made up their mind
  if (mode === 'show') h.show = newShow(h); else if (h.show.w > 0) h.show.w--;
  return h.riv.filter(r => r.w > 0 && --r.w === 0);
}
/* What the dead leave to the next captive: one piece of gear, or money, or what they learned. */
const heirLevel = (h, i) => h.heir === i.id ? Math.max(1, Math.round(MATS[i.t].lv * .6)) : 0;
const legacy = d => ({ coins: 40 + 14 * d.level, points: clamp(1 + Math.floor(d.level / 5), 1, 6) });
/* The daily challenge: the date decides the fighter and everyone they meet. */
const DAILY_NAMES = ['Aulus', 'Brenna', 'Cassia', 'Dagmar', 'Evander', 'Fausta', 'Garrick', 'Hesper', 'Ione', 'Jorund', 'Kestrel', 'Livia'];
const dayRng = (d, n) => { const r = seeded((+d.replace(/\D/g, '') * 31 + n * 7717) % 2147483647); r(); r(); r(); return r; };
function dailyHero(d) {
  const r = dayRng(d, 0), pick = a => a[Math.floor(r() * a.length)], arch = pick(Object.keys(ARCH)), h = newHero(pick(DAILY_NAMES), { skin: pick([...SKINS, ...ODD_SKINS]), hair: Math.floor(r() * HAIRS), hairCol: pick(HAIRC), eye: pick(EYES), beard: 0, paint: Math.floor(r() * MARKS), tunic: pick(TUNICS), build: Math.floor(r() * 3) }, spread(arch, 12 + 4 * 14, r));
  h.level = 15; h.gear = { weapon: pick(Object.keys(WCLASS)) + 3 }; for (const k in SLOTS) if (r() < .7) h.gear[k] = k + (2 + Math.floor(r() * 2));
  h.spells = arch === 'mage' ? { fire: 2, frost: 2, mend: 1 } : r() < .4 ? { mend: 1 } : {}; h.potions = { hp: 2, st: 1, mp: arch === 'mage' ? 1 : 0 }; return h;
}
const dailyFoe = (d, i) => makeFoe(7 + 2 * i, {}, dayRng(d, i + 1));
const REC = ['kill', 'spare', 'dealt', 'taken', 'big', 'crit', 'cry', 'terror', 'taunt', 'earned', 'spent', 'yield', 'mins'];
function newHero(name, look, stats) {
  return { v: 1, name, look: { ...look, scale: 1 }, stats, level: 1, xp: 0, points: 0, coins: 60, gear: { weapon: 'sword0', chest: 'chest0' }, owned: ['sword0', 'chest0'], ench: {}, spells: {}, potions: { hp: 1, st: 0, mp: 0 }, home: 0, seen: -1, rec: Object.fromEntries(REC.map(k => [k, 0])), show: newShow({}), riv: [], heir: '', arena: 0, rung: 0, wins: 0, losses: 0, endless: 0, best: 0, souls: 0, boons: {}, forge: {}, won: false };
}
function addXp(h, n) { h.xp += n; let up = 0; while (h.xp >= xpNeed(h.level)) { h.xp -= xpNeed(h.level); h.level++; h.points += LEVEL_POINTS; up++; } return up; }

if (typeof module !== 'undefined') module.exports = { ARENA_FIGHTS, canCast, spellPower, WITS, playout, think, follow, aiReact, readChance, SHOWS, showNow, newShow, remember, afterFight, friends, legacy, dailyHero, dailyFoe, carryOn, coinGain, odds, shortfall, spellChance, wardChance, pushChance, mercy, STATS, ITEMS, SLOTS, ARENAS, ARCH, WCLASS, MATS, SPELLS, START_POINTS, LEVEL_POINTS, makeFoe, ladderFoe, underFoe, soulGain, BOONS, boonCost, forgeCost, ladderLevel, derive, makeBattle, beginTurn, act, aiChoose, options, newHero, addXp, xpGain, coinGain, priceFor, spread, spellCost, tierFor, dist };
