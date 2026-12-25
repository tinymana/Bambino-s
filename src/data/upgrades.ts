export interface Upgrade { id: string; name: string; cost: number; max: number; desc: string; see: string; auth: number }
// auth = trust Sam needs to have in you before he signs off.
export const UPGRADES: Upgrade[] = [
  { id: 'oven', name: 'Additional pizza oven', cost: 3200, max: 2, desc: 'Three more pies bake at once.', see: 'A new brick-faced oven on the west wall', auth: 25 },
  { id: 'ovenfast', name: 'High-heat burners', cost: 2100, max: 2, desc: 'Pies bake 14% faster per level.', see: 'Blue-white flames in every oven', auth: 30 },
  { id: 'mixer', name: 'Automatic dough mixer', cost: 1500, max: 1, desc: 'Makes dough balls on its own all shift.', see: 'A spiral mixer by the dough bench', auth: 20 },
  { id: 'fridge', name: 'Improved refrigeration', cost: 1400, max: 1, desc: 'Less overnight spoilage. Survives breakdowns twice as long.', see: 'A bright new walk-in door', auth: 15 },
  { id: 'prep', name: 'Second assembly side', cost: 1700, max: 1, desc: 'Two more cooks can top pies at once.', see: 'Prep rails on both sides of the make line', auth: 25 },
  { id: 'dishwasher', name: 'Commercial dishwasher', cost: 1900, max: 1, desc: 'Washes twice as fast and cuts flood risk.', see: 'A steaming pass-through machine', auth: 20 },
  { id: 'patio', name: 'Larger patio', cost: 2600, max: 1, desc: 'Two more patio tables.', see: 'Extended deck, umbrellas and lights', auth: 35 },
  { id: 'tables', name: 'More dining tables', cost: 1800, max: 1, desc: 'Two more tables, one inside and one out.', see: 'New tables on the floor', auth: 20 },
  { id: 'furniture', name: 'Better furniture', cost: 1300, max: 1, desc: 'Guests wait 15% longer before fuming.', see: 'Leather seats and polished wood', auth: 10 },
  { id: 'pos', name: 'Improved POS system', cost: 900, max: 1, desc: 'Orders and checks take 35% less time.', see: 'A sleek register screen', auth: 10 },
  { id: 'kds', name: 'Kitchen display system', cost: 1200, max: 1, desc: 'Crew make far fewer order mistakes.', see: 'Glowing ticket screens over the line', auth: 25 },
  { id: 'delivery', name: 'Delivery scooter', cost: 1100, max: 2, desc: 'Our own deliveries return faster.', see: 'A mint scooter parked outside', auth: 15 },
  { id: 'training', name: 'Employee training', cost: 800, max: 3, desc: 'The whole crew gains skill faster.', see: 'A training board in the break room', auth: 10 },
  { id: 'vent', name: 'Better ventilation', cost: 1000, max: 1, desc: 'Smoke clears fast. Crew tire more slowly.', see: 'A big steel hood over the ovens', auth: 15 },
  { id: 'decor', name: 'Restaurant decorations', cost: 700, max: 3, desc: 'Atmosphere lifts every review a little.', see: 'Neon, ivy, string lights and framed photos', auth: 5 },
  { id: 'kitchen', name: 'Expanded kitchen', cost: 2800, max: 1, desc: 'More burners and fryers: sides cook 30% faster.', see: 'An extra range on the island', auth: 40 },
  { id: 'storage', name: 'Additional storage', cost: 900, max: 2, desc: 'Station bins hold 35% more.', see: 'Taller shelving, bigger bins', auth: 10 },
  { id: 'espresso', name: 'Espresso machine', cost: 1600, max: 1, desc: 'Drinks sell for more. Break time restores more energy.', see: 'A chrome machine at the beverage bar', auth: 30 },
];
export const UPG = Object.fromEntries(UPGRADES.map(u => [u.id, u])) as Record<string, Upgrade>;
