export type Topping = 'pepperoni' | 'mushroom' | 'sausage' | 'pepper' | 'onion' | 'olive' | 'basil' | 'pineapple';
export type Ingredient = 'dough' | 'sauce' | 'cheese' | 'greens' | 'pasta' | 'fries' | 'drinks' | 'boxes' | Topping;
export const TOPPINGS: Topping[] = ['pepperoni', 'mushroom', 'sausage', 'pepper', 'onion', 'olive', 'basil', 'pineapple'];
export const TOPPING_NAME: Record<Topping, string> = { pepperoni: 'Pepperoni', mushroom: 'Mushroom', sausage: 'Sausage', pepper: 'Green pepper', onion: 'Red onion', olive: 'Black olive', basil: 'Basil', pineapple: 'Pineapple' };
export interface IngredientDef { name: string; unit: string; cost: number; line: number; shelf: 'cold' | 'dry'; start: number; group: 'pizza' | 'sides' | 'bar' }
// line = how much fits at the station, start = opening back stock. Costs are per portion.
export const INGREDIENTS: Record<Ingredient, IngredientDef> = {
  dough: { name: 'Dough balls', unit: 'balls', cost: .85, line: 24, shelf: 'cold', start: 60, group: 'pizza' },
  sauce: { name: 'Tomato sauce', unit: 'ladles', cost: .5, line: 30, shelf: 'cold', start: 70, group: 'pizza' },
  cheese: { name: 'Mozzarella', unit: 'portions', cost: 1.5, line: 26, shelf: 'cold', start: 70, group: 'pizza' },
  pepperoni: { name: 'Pepperoni', unit: 'portions', cost: .95, line: 18, shelf: 'cold', start: 40, group: 'pizza' },
  mushroom: { name: 'Mushrooms', unit: 'portions', cost: .6, line: 12, shelf: 'cold', start: 24, group: 'pizza' },
  sausage: { name: 'Sausage', unit: 'portions', cost: 1.05, line: 12, shelf: 'cold', start: 24, group: 'pizza' },
  pepper: { name: 'Green peppers', unit: 'portions', cost: .45, line: 12, shelf: 'cold', start: 20, group: 'pizza' },
  onion: { name: 'Red onions', unit: 'portions', cost: .35, line: 12, shelf: 'dry', start: 20, group: 'pizza' },
  olive: { name: 'Black olives', unit: 'portions', cost: .5, line: 12, shelf: 'dry', start: 20, group: 'pizza' },
  basil: { name: 'Basil', unit: 'portions', cost: .4, line: 12, shelf: 'cold', start: 24, group: 'pizza' },
  pineapple: { name: 'Pineapple', unit: 'portions', cost: .55, line: 10, shelf: 'dry', start: 14, group: 'pizza' },
  greens: { name: 'Salad greens', unit: 'bowls', cost: 1.4, line: 12, shelf: 'cold', start: 24, group: 'sides' },
  pasta: { name: 'Fresh pasta', unit: 'bowls', cost: 2.1, line: 10, shelf: 'cold', start: 18, group: 'sides' },
  fries: { name: 'Garlic fries', unit: 'baskets', cost: 1.1, line: 14, shelf: 'cold', start: 28, group: 'sides' },
  drinks: { name: 'Soda and spritzes', unit: 'glasses', cost: .55, line: 60, shelf: 'dry', start: 150, group: 'bar' },
  boxes: { name: 'Pizza boxes', unit: 'boxes', cost: .4, line: 30, shelf: 'dry', start: 60, group: 'bar' },
};
export const ING_KEYS = Object.keys(INGREDIENTS) as Ingredient[];

export type Size = 'S' | 'M' | 'L';
export const SIZES: Record<Size, { name: string; inch: number; price: number; mul: number; pieces: number; bake: number }> = {
  S: { name: 'Small', inch: 10, price: 17, mul: .7, pieces: 8, bake: .88 },
  M: { name: 'Medium', inch: 14, price: 23, mul: 1, pieces: 12, bake: 1 },
  L: { name: 'Large', inch: 18, price: 29, mul: 1.4, pieces: 16, bake: 1.12 },
};
export interface PieDef { id: string; name: string; tops: Topping[]; extra: number; w: number }
export const PIES: PieDef[] = [
  { id: 'cheese', name: 'Classic Cheese', tops: [], extra: 0, w: 14 },
  { id: 'pepperoni', name: 'Pepperoni', tops: ['pepperoni'], extra: 2, w: 26 },
  { id: 'margherita', name: 'Margherita', tops: ['basil'], extra: 1.5, w: 16 },
  { id: 'funghi', name: 'Funghi', tops: ['mushroom'], extra: 2, w: 9 },
  { id: 'kettner', name: 'The Kettner', tops: ['sausage', 'pepper', 'onion'], extra: 4.5, w: 11 },
  { id: 'supreme', name: 'The Works', tops: ['pepperoni', 'mushroom', 'olive', 'pepper'], extra: 6, w: 10 },
  { id: 'date', name: 'India Street', tops: ['sausage', 'mushroom'], extra: 3.5, w: 8 },
  { id: 'aloha', name: "Don't Tell Sam", tops: ['pineapple', 'pepperoni'], extra: 3, w: 6 },
];
export const SIDES = {
  salad: { name: 'House salad', price: 11, ing: 'greens' as Ingredient, station: 'salad', time: 6 },
  fries: { name: 'Garlic fries', price: 8, ing: 'fries' as Ingredient, station: 'fryer', time: 8 },
  pasta: { name: 'Rigatoni', price: 17, ing: 'pasta' as Ingredient, station: 'pasta', time: 11 },
};
export const DRINK_PRICE = 4.25;
export const SUPPLIERS = [
  { id: 'cheap', name: 'Big Discount Foods', cost: .72, quality: -7, note: 'Saves money. Sam can taste it.' },
  { id: 'standard', name: 'Harbor Provisions', cost: 1, quality: 0, note: 'Reliable, ordinary, fine.' },
  { id: 'premium', name: 'Nonna Imports', cost: 1.38, quality: 6, note: 'San Marzano, fior di latte. Guests notice.' },
];
