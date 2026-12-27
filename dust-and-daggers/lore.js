/* Dust & Daggers: the story. The Aurean Empire broke an oath at Hollow Ford and put a beaten army in chains. You were in that army. */
const HOMES = [
  { n: 'Karsk', k: 'str', d: 'Highland clans who fight with axes and bury their dead under stone.', was: 'You carried a shield in the Karsk line for six winters.', end: 'You walk north until the road turns to stone and heather. The clan has kept your place at the fire. Six winters late, you sit down in it.' },
  { n: 'Tamrit', k: 'agi', d: 'Desert riders. No army ever caught them, only thirst did.', was: 'You rode scout for Tamrit, a day ahead of the banners.', end: 'You ride south until the wells taste of salt and home. The tents are fewer than you remember. Someone in the last one says your name.' },
  { n: 'Ostmere', k: 'def', d: 'Island fishers who learned to hold a beach against anyone.', was: 'You held the landing at Ostmere with forty others. Nine walked away.', end: 'The boat grounds on black sand. Forty stones stand above the tide line, and one of them has your name on it. You pull it down yourself.' },
  { n: 'Isarra', k: 'mag', d: 'River cities whose priests read fire and water.', was: 'You kept the watch-fires of Isarra, and knew what they said.', end: 'The river is where you left it. The temple has no roof now, but the fire pit is dry. You kneel, strike a spark, and the city sees a light again.' },
  { n: 'Drovia', k: 'vit', d: 'Steppe farmers. Hungry years made them hard to kill.', was: 'You were pulled off a Drovian field with the harvest still standing.', end: 'The field has gone to thistle. You find the plough where you dropped it, seven years ago, and put your back into it before dark.' },
  { n: 'Hale', k: 'cha', d: 'Hill singers whose war cry was heard before they were seen.', was: 'You called the war cry for the hosts of Hale.', end: 'You stop on the last hill and call down into the valley, the old call, the one that means all is well. After a long time, the valley answers.' },
];
const HOME_BONUS = 2;
/* scene: arena behind the words, and who stands in it */
const PROLOGUE = h => [
  { a: 'frost', who: 'army', t: 'The war', p: `The Aurean Empire took the world one border at a time, until six free nations stood together against it. ${HOMES[h.home].was}` },
  { a: 'harbour', who: 'boss', b: 5, t: 'Hollow Ford', p: 'In the seventh year Emperor Malgrave swore before his god that any soldier who laid down arms at Hollow Ford would go home. Nine thousand did. He killed most of them in the river.' },
  { a: 'pit', who: 'you', t: 'The collar', p: 'The strong ones were sold. A dealer in fighters named Corvane paid sixty coins for you and closed an iron collar on your neck. It has six links, one for each arena of the Empire.' },
  { a: 'pit', who: 'foe', t: 'The old law', p: 'The law is older than the Emperor, and he cannot unwrite it. Beat an arena’s champion and one link is struck off. Strike off all six and you walk free. In two hundred years nobody has.' },
];
/* one card per arena, read the first time you stand in it */
const CHAPTERS = [
  'Corvane throws his new stock into the Dust Pit to see what bleeds. Brakka Mudfist rules it, a prisoner from the first year of the war. Brakka was offered freedom once and asked what there was to go back to.',
  'One link is gone. The Saltwater Ring floats where the prison ships came in, and Captain Saltjaw sailed the one that carried you. Forty of you went into the hold. Saltjaw was paid by the head and still threw the sick ones over.',
  'Two links. The Serpent Temple gave the Emperor the god he swore by. Vexa heard the oath at Hollow Ford and knew it was a lie, because Vexa had been paid to bless it.',
  'Three links. The road north runs through the pass that Jarl Hrimgar held for the six nations. He opened it to the Empire at night, for a crown and a hall. This is the hall.',
  'Four links. Cinderjaw was the Emperor’s executioner at the ford and did the work with fire. The Caldera was his reward. He keeps a tally on the wall, and he remembers that you are missing from it.',
  'Five links, and one left. Malgrave has fought here a hundred times, always against men with weak wine in them and blunted swords. This time the people want to see it done properly.',
];
const BOSS_LINES = ['Freedom? Lie down, little soldier. It is quieter.', 'I remember you. You were cargo.', 'The god heard that oath. The god laughed.', 'I would open that gate again tomorrow.', 'You are the one I missed at the ford.', 'Kneel, as your army knelt.'];
const BOSS_BEATEN = ['Brakka looks at the broken link for a long time. “Go and find out,” he says, “if there is anything to go back to.”', 'The ship’s ledger was on Saltjaw’s belt. You find your own name in it, and the price.', 'Vexa tells you what the temple did with the dead of Hollow Ford. They were never buried. They were bound.', 'Hrimgar’s crown rolls into the snow. Nobody in the hall stoops for it.', 'You scratch out the tally on Cinderjaw’s wall. Somebody has to be the end of it.', ''];
const FREEDOM = h => [
  { a: 'palace', who: 'you', t: 'The last link', p: 'Malgrave is on the sand, and a hundred thousand people have stopped shouting. The smith who comes out to you is shaking. It takes one blow. The collar falls, and you hear it land.' },
  { a: 'palace', who: 'you', t: 'Free', p: `${h.name} of ${HOMES[h.home].n}. A soldier, a prisoner, sixty coins’ worth of meat. The herald reads out one more word, the one the law demands, and the old wooden sword is put in your hand. Free.` },
  { a: 'frost', who: 'back', t: HOMES[h.home].n, p: HOMES[h.home].end },
  { a: 'under', who: 'foe', t: 'What is owed', p: 'You sleep badly. The oath at Hollow Ford bound nine thousand dead to the Emperor, and his death has opened the door they are kept behind. They are your people. Nobody can order you down there. You pick up your sword.' },
];
const VERDICT = {
  ask: ['looks up at the crowd.', 'puts a foot on your sword.', 'lifts your chin with the blade.', 'waits for the noise to die down.'],
  spare: ['“Get up. Not today.”', '“There is no honour in this one.”', '“You fought. Go.”', '“Let them mend. I want this again.”'],
  kill: ['“Nothing personal.”', '“They paid to see it.”', '“Look at the sky.”', '“Be still. It is quick.”'],
};
const TEMPER = ['Merciful', 'Cold', 'Cruel'];
/* The first lesson. One move at a time; `foe` is what Hask does in answer. */
const LESSONS = [
  { k: 'fwd', t: 'Hask is out of reach. Tap Advance until you stand face to face.' },
  { k: 'strike', t: 'Strike is your everyday blow. The number on it is your chance to hit.', foe: 'quick' },
  { k: 'quick', t: 'His hit was soaked up by your armour, the blue bar. Now use Quick. It is weaker, but lands more often.' },
  { k: 'guard', foe: 'power', read: 1, t: 'The line above is your guess at his next move. It can be wrong, and Battle IQ makes it better. You expect a Power blow, so Guard: it softens the hit and throws him off balance.' },
  { k: 'push', t: 'He is wide open. Push him away. This also breaks a guard, and if a wall is behind him, it hurts far more.' },
  { k: 'charge', t: 'Now he is out of reach. Charge crosses the gap and hits on arrival.' },
  { k: 'taunt', t: 'Taunt him. If it works he is Shaken: he misses more and takes more damage. The crowd likes it too.' },
  { k: 'rest', t: 'Every move costs stamina, the yellow bar. Yours is low, so Rest to win half of it back.' },
  { k: 'power', t: 'Last one. Power hits hardest but misses most. In a real fight, a finishing Power or Charge always kills.' },
];
const HASK = { n: 'Old Hask', arch: 'tank', w: 'mace', temper: 0, look: { skin: '#a87148', hair: 0, hairCol: '#b9b2a6', eye: '#7a8088', beard: 2, paint: 4, tunic: '#6b4a34', build: 1, scale: 1 } };
