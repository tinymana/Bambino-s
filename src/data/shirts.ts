export interface Shirt { id: string; name: string; base: string; motif: string; hint: string; mult: Record<string, number>; all: number; surprise: number; bonus: number }
// `mult` scales how hard each kind of problem hits Sam's patience while he wears the shirt.
export const SHIRTS: Record<string, Shirt> = {
  watermelon: { id: 'watermelon', name: 'Watermelon', base: '#16264a', motif: 'watermelon', hint: 'Standard Sam. Everything matters the normal amount.', mult: {}, all: 1, surprise: 1, bonus: 1 },
  pineapple: { id: 'pineapple', name: 'Pineapple', base: '#1f6f6a', motif: 'pineapple', hint: 'Obsessed with customers. Waits, walkouts and reviews hit twice as hard.', mult: { wait: 2, badReview: 2, wrongOrder: 1.6, goodReview: 2 }, all: .85, surprise: 1, bonus: 1 },
  flamingo: { id: 'flamingo', name: 'Flamingo', base: '#f3a8b0', motif: 'flamingo', hint: 'Obsessed with labor costs. Idle hands and long payrolls hurt.', mult: { idle: 2.2, labor: 2.2, efficient: 2 }, all: .9, surprise: 1, bonus: 1 },
  floral: { id: 'floral', name: 'Hawaiian floral', base: '#c23b3b', motif: 'hibiscus', hint: 'Unpredictable. He roams, doubles back and returns early.', mult: { bathroom: 1.4, dirtyTables: 1.3 }, all: 1, surprise: 2.4, bonus: 1.1 },
  black: { id: 'black', name: 'Black watermelon', base: '#121216', motif: 'watermelon', hint: 'Food quality only. He inspects far more pies and expects better ones.', mult: { burned: 1.8, undercooked: 1.8, uneven: 2, wrongOrder: 1.8, perfect: 2, inspect: 1.5 }, all: .9, surprise: 1.2, bonus: 1.15 },
  gold: { id: 'gold', name: 'Gold watermelon', base: '#c9952b', motif: 'watermelon', hint: 'High stakes. Bonuses double. So does his disappointment.', mult: {}, all: 1.35, surprise: 1, bonus: 2 },
  christmas: { id: 'christmas', name: 'Christmas watermelon', base: '#1d5b3a', motif: 'santa', hint: 'Holiday chaos. Big parties, big tips, big mess.', mult: { family: 1.5 }, all: 1, surprise: 1, bonus: 1.3 },
  chili: { id: 'chili', name: 'Red chili peppers', base: '#2a1518', motif: 'chili', hint: 'Very short temper. Everything stings, nothing regenerates.', mult: {}, all: 1.5, surprise: 1.3, bonus: 1.25 },
};
