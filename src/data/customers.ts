export interface GuestDef { id: string; name: string; size: [number, number]; pat: number; spend: number; tip: number; expect: number; w: [number, number, number, number]; mess: number; picky: number; hue: string[]; note: string; weekend?: number; review?: number }
// w = how common each type is at [lunch, afternoon, dinner, late night]
export const GUESTS: Record<string, GuestDef> = {
  regular: { id: 'regular', name: 'Local regulars', size: [1, 3], pat: 1.2, spend: 1, tip: .2, expect: 62, w: [10, 12, 9, 6], mess: .8, picky: .1, hue: ['#3f6f8f', '#7b8f5a', '#a4583f'], note: 'Patient, loyal, remember everything.' },
  tourist: { id: 'tourist', name: 'Tourists', size: [2, 4], pat: 1.05, spend: 1.15, tip: .14, expect: 58, w: [9, 14, 8, 2], mess: 1, picky: .15, hue: ['#f0b54a', '#58b0c4', '#e87d68'], note: 'Ask where the beach is. Order big.', weekend: 1.4 },
  family: { id: 'family', name: 'Large family', size: [4, 6], pat: .95, spend: 1.1, tip: .15, expect: 60, w: [4, 5, 10, 0], mess: 2, picky: .3, hue: ['#6fae8a', '#d8705c', '#466a9c', '#e5c15c'], note: 'Loud, messy, profitable.', weekend: 1.5 },
  date: { id: 'date', name: 'First date', size: [2, 2], pat: 1, spend: 1.2, tip: .24, expect: 70, w: [1, 2, 9, 4], mess: .5, picky: .2, hue: ['#8b2f4a', '#24304f'], note: 'Terrified of silence. Keep the food coming.' },
  business: { id: 'business', name: 'Businesspeople', size: [1, 3], pat: .66, spend: 1.1, tip: .18, expect: 66, w: [16, 3, 4, 0], mess: .5, picky: .2, hue: ['#39434f', '#5a6472', '#273044'], note: 'Forty-minute lunch. They are counting.', weekend: .3 },
  influencer: { id: 'influencer', name: 'Food influencer', size: [1, 2], pat: .85, spend: .9, tip: .1, expect: 80, w: [2, 3, 3, 1], mess: .6, picky: .4, hue: ['#e76f9d', '#f2e6d0'], note: 'One perfect pie is worth ten ads.', review: 3 },
  baseball: { id: 'baseball', name: 'Baseball fans', size: [2, 5], pat: 1.05, spend: 1.2, tip: .16, expect: 52, w: [2, 3, 6, 5], mess: 1.5, picky: .05, hue: ['#6b4a2b', '#e2b23c', '#7c5a35'], note: 'Hungry in bulk.' },
  birthday: { id: 'birthday', name: 'Birthday party', size: [5, 6], pat: 1, spend: 1.4, tip: .18, expect: 64, w: [1, 2, 4, 0], mess: 2.2, picky: .2, hue: ['#ef6a7a', '#7ccfb0', '#f2c14e', '#7f8fd6'], note: 'They brought confetti. Of course they did.', weekend: 1.6 },
  drunk: { id: 'drunk', name: 'Late-night crowd', size: [2, 4], pat: .8, spend: 1.1, tip: .3, expect: 42, w: [0, 0, 1, 16], mess: 2.4, picky: 0, hue: ['#4c3b72', '#2f7f7b', '#b0444a'], note: 'Love everything. Aim poorly.', weekend: 1.6 },
  picky: { id: 'picky', name: 'Extremely picky', size: [1, 2], pat: .8, spend: 1, tip: .08, expect: 82, w: [3, 3, 4, 1], mess: .4, picky: .9, hue: ['#b9b3a0', '#7d6f86'], note: 'No olives. No, NO olives.' },
  mystery: { id: 'mystery', name: 'Mystery shopper', size: [1, 1], pat: .9, spend: 1, tip: .15, expect: 74, w: [1, 1, 1, 0], mess: .3, picky: .3, hue: ['#6f7468'], note: 'Looks like a regular. Writes like a lawyer.', review: 2.5 },
  critic: { id: 'critic', name: 'Restaurant critic', size: [1, 2], pat: .85, spend: 1.3, tip: .2, expect: 86, w: [0, 0, 1, 0], mess: .2, picky: .5, hue: ['#2d2a3a'], note: 'Has a notebook and no friends.', review: 6 },
  samfriend: { id: 'samfriend', name: "Sam's friends", size: [2, 4], pat: 1.1, spend: .9, tip: .1, expect: 68, w: [1, 1, 2, 1], mess: 1, picky: .2, hue: ['#2f4d7c', '#b8893b'], note: 'Will tell Sam everything.', review: 1.5 },
  samfamily: { id: 'samfamily', name: "Sam's relatives", size: [4, 6], pat: .85, spend: 1, tip: .05, expect: 78, w: [0, 0, 1, 0], mess: 1.4, picky: .5, hue: ['#7a2f3c', '#3c5a45', '#c49a5a'], note: 'Family discount. Family opinions.', review: 2 },
};
export const REGULARS = [
  { id: 'dolores', name: 'Dolores', fav: 'margherita', note: 'Same table since the grand opening.' },
  { id: 'bigmike', name: 'Big Mike', fav: 'supreme', note: 'Contractor. Eats like it.' },
  { id: 'thechens', name: 'The Chens', fav: 'funghi', note: 'Friday night, every Friday night.' },
  { id: 'captain', name: 'Captain Ray', fav: 'pepperoni', note: 'Runs a harbor tour. Sends boatloads.' },
  { id: 'nina', name: 'Nina', fav: 'kettner', note: 'Writes the neighborhood newsletter.' },
  { id: 'father', name: 'Father Joe', fav: 'cheese', note: 'Forgives lateness. Not sogginess.' },
  { id: 'twins', name: 'The Alvarez twins', fav: 'aloha', note: 'They order pineapple. Sam pretends not to see.' },
  { id: 'gloria', name: 'Gloria', fav: 'date', note: 'Knew Sam when he had one shirt.' },
];
const R = {
  5: ["The crust alone was worth the parking.", "I'd fight a stranger for that last slice.", "Hot, fast, friendly. We're coming back Friday.", "Best pie in Little Italy and I will not be debating it.", "The man in the watermelon shirt nodded at me. I've never felt so seen.", "Perfect char, perfect cheese, tiny tear in my eye."],
  4: ["Great pizza. The wait was a bit long but the crust forgave it.", "Solid pie, sweet staff, somebody was yelling in the back.", "Really good. One slice was thinner than my patience, but really good.", "Would return. Will return. Already hungry."],
  3: ["It was fine. It was a pizza. We ate it.", "Food okay, table a bit sticky.", "Half great, half waiting. Mostly waiting.", "Middle of the road. The road was nice."],
  2: ["We waited long enough to discuss our wills.", "Lukewarm pizza, warm argument in the kitchen.", "They forgot the drinks. Then they forgot us.", "The bathroom has seen things."],
  1: ["I have eaten better at a gas station. During a power outage.", "We left hungry and somehow owed them money.", "The pizza was late, cold and wrong. A hat trick.", "A man in a fruit shirt sighed at our table for a full minute."],
};
export const REVIEW_TEXT = R as Record<number, string[]>;
export const REVIEW_ISSUE: Record<string, string> = { wait: 'Slow service.', cold: 'Pizza arrived cold.', wrong: 'They got the order wrong.', burnt: 'Burnt crust.', raw: 'Doughy in the middle.', dirty: 'The place needs a mop.', bathroom: 'Avoid the bathroom.', walk: 'Gave up and left.', great: 'Beautiful pie.', service: 'Lovely server.' };
