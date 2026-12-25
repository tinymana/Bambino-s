export type Role = 'pizza' | 'line' | 'server' | 'host' | 'dish' | 'delivery' | 'float';
export const ROLES: Record<Role, { name: string; short: string; desc: string }> = {
  pizza: { name: 'Pizza station', short: 'Pizza', desc: 'Stretches, tops, bakes and cuts pies.' },
  line: { name: 'Line and prep', short: 'Line', desc: 'Salads, fryer, pasta, ovens, restocking.' },
  server: { name: 'Server', short: 'Server', desc: 'Takes orders, runs food, drops checks.' },
  host: { name: 'Host and phones', short: 'Host', desc: 'Seats guests, register, phone, pickups.' },
  dish: { name: 'Dish and clean', short: 'Dish', desc: 'Buses tables, washes, mops, bathrooms.' },
  delivery: { name: 'Delivery driver', short: 'Driver', desc: 'Runs our own deliveries, helps with boxes.' },
  float: { name: 'Floater', short: 'Float', desc: 'Does a bit of everything, none of it first.' },
};
export interface EmpDef {
  id: string; name: string; blurb: string; trait: string; role: Role; wage: number;
  spd: number; acc: number; cook: number; svc: number; cln: number; rel: number; sta: number; loy: number;
  look: { skin: string; hair: string; style: 'short' | 'bun' | 'curly' | 'long' | 'cap' | 'bald' | 'pony' | 'mohawk'; beard?: boolean; tall?: number; wide?: number; acc?: string };
  likes: Role; friend?: string; rival?: string;
}
const sk = ['#f2c9a4', '#d99f73', '#a86f48', '#7a4a2e', '#ecb98f'];
export const EMPLOYEES: EmpDef[] = [
  { id: 'tony', name: 'Tony', blurb: 'Veteran pizza chef. Excellent quality. Terrible attitude.', trait: 'Grump', role: 'pizza', wage: 25, spd: 62, acc: 84, cook: 90, svc: 22, cln: 48, rel: 86, sta: 62, loy: 70, look: { skin: sk[0], hair: '#8d8a86', style: 'cap', beard: true, wide: 1.18 }, likes: 'pizza', rival: 'eddie' },
  { id: 'jess', name: 'Jess', blurb: 'Fast server. Extremely popular with customers. Always late.', trait: 'Always late', role: 'server', wage: 18, spd: 86, acc: 70, cook: 34, svc: 92, cln: 55, rel: 44, sta: 72, loy: 60, look: { skin: sk[4], hair: '#5c3320', style: 'bun' }, likes: 'server', friend: 'brittany' },
  { id: 'marcus', name: 'Marcus', blurb: 'Reliable dishwasher who wants to become a cook.', trait: 'Ambitious', role: 'dish', wage: 16, spd: 70, acc: 72, cook: 50, svc: 50, cln: 88, rel: 94, sta: 86, loy: 82, look: { skin: sk[3], hair: '#1c1512', style: 'short', tall: 1.06 }, likes: 'pizza', friend: 'luis' },
  { id: 'brittany', name: 'Brittany', blurb: 'Excellent hostess who spends too much time on her phone.', trait: 'On her phone', role: 'host', wage: 17, spd: 64, acc: 76, cook: 25, svc: 88, cln: 46, rel: 70, sta: 60, loy: 55, look: { skin: sk[0], hair: '#e0b45c', style: 'long' }, likes: 'host', friend: 'jess', rival: 'tony' },
  { id: 'luis', name: 'Luis', blurb: 'Fast delivery driver who regularly forgets drinks.', trait: 'Forgets drinks', role: 'delivery', wage: 16, spd: 90, acc: 52, cook: 40, svc: 66, cln: 52, rel: 76, sta: 84, loy: 64, look: { skin: sk[1], hair: '#1d1613', style: 'cap' }, likes: 'delivery', friend: 'marcus' },
  { id: 'eddie', name: 'Eddie', blurb: "Affordable new hire who has absolutely no idea what he's doing.", trait: 'Clueless', role: 'line', wage: 13, spd: 56, acc: 38, cook: 32, svc: 48, cln: 50, rel: 72, sta: 74, loy: 76, look: { skin: sk[0], hair: '#b4562a', style: 'curly', tall: 1.08, wide: .9 }, likes: 'line', rival: 'tony' },
  { id: 'rosa', name: 'Rosa', blurb: 'Ran her own trattoria for twenty years. Runs yours in her head.', trait: 'Perfectionist', role: 'pizza', wage: 27, spd: 58, acc: 92, cook: 94, svc: 60, cln: 74, rel: 90, sta: 54, loy: 66, look: { skin: sk[1], hair: '#4a4440', style: 'bun', wide: 1.1 }, likes: 'pizza' },
  { id: 'dev', name: 'Dev', blurb: 'Grad student. Calculates tips to three decimals.', trait: 'Precise', role: 'server', wage: 17, spd: 66, acc: 90, cook: 44, svc: 74, cln: 60, rel: 88, sta: 64, loy: 48, look: { skin: sk[2], hair: '#15100e', style: 'short' }, likes: 'host' },
  { id: 'mona', name: 'Mona', blurb: 'Bartender energy, pizza place paycheck.', trait: 'Charmer', role: 'server', wage: 19, spd: 78, acc: 74, cook: 38, svc: 86, cln: 54, rel: 74, sta: 78, loy: 52, look: { skin: sk[2], hair: '#2b1a3d', style: 'curly' }, likes: 'server', rival: 'jess' },
  { id: 'gus', name: 'Gus', blurb: 'Sixty-eight. Has never once been in a hurry.', trait: 'Steady', role: 'dish', wage: 15, spd: 40, acc: 86, cook: 58, svc: 72, cln: 90, rel: 99, sta: 58, loy: 92, look: { skin: sk[0], hair: '#d8d5cf', style: 'bald', beard: true }, likes: 'dish', friend: 'rosa' },
  { id: 'kai', name: 'Kai', blurb: 'Surfs at dawn. Shows up with sand in the register.', trait: 'Laid back', role: 'line', wage: 16, spd: 72, acc: 60, cook: 66, svc: 70, cln: 40, rel: 58, sta: 92, loy: 58, look: { skin: sk[1], hair: '#caa25a', style: 'long' }, likes: 'line' },
  { id: 'priya', name: 'Priya', blurb: 'Culinary school. Has opinions about your oregano.', trait: 'Fast learner', role: 'pizza', wage: 21, spd: 74, acc: 76, cook: 78, svc: 52, cln: 66, rel: 82, sta: 68, loy: 50, look: { skin: sk[2], hair: '#17100d', style: 'pony' }, likes: 'pizza', friend: 'dev' },
  { id: 'frankie', name: 'Frankie', blurb: "Sam's nephew. You didn't hire him. Nobody did.", trait: "Sam's nephew", role: 'float', wage: 18, spd: 52, acc: 50, cook: 52, svc: 58, cln: 36, rel: 54, sta: 60, loy: 90, look: { skin: sk[4], hair: '#1e1512', style: 'curly', beard: true }, likes: 'host' },
  { id: 'opal', name: 'Opal', blurb: 'Former stage manager. Points at things and they happen.', trait: 'Commanding', role: 'host', wage: 21, spd: 76, acc: 88, cook: 30, svc: 80, cln: 62, rel: 92, sta: 70, loy: 60, look: { skin: sk[3], hair: '#3a1c1c', style: 'short' }, likes: 'host' },
  { id: 'nico', name: 'Nico', blurb: 'Spins dough in the air. Catches most of it.', trait: 'Show-off', role: 'pizza', wage: 20, spd: 84, acc: 56, cook: 74, svc: 68, cln: 44, rel: 66, sta: 76, loy: 50, look: { skin: sk[1], hair: '#20140f', style: 'mohawk' }, likes: 'pizza', rival: 'tony' },
  { id: 'bea', name: 'Bea', blurb: 'Nineteen, unflappable, scares grown contractors.', trait: 'Calm', role: 'line', wage: 17, spd: 70, acc: 78, cook: 68, svc: 56, cln: 76, rel: 86, sta: 80, loy: 62, look: { skin: sk[4], hair: '#7c2338', style: 'pony' }, likes: 'line', friend: 'eddie' },
  { id: 'walt', name: 'Walt', blurb: 'Retired mail carrier. Neither rain nor extra ranch.', trait: 'Never lost', role: 'delivery', wage: 17, spd: 72, acc: 92, cook: 28, svc: 78, cln: 58, rel: 97, sta: 66, loy: 74, look: { skin: sk[3], hair: '#b9b4ac', style: 'cap', beard: true }, likes: 'delivery' },
  { id: 'tasha', name: 'Tasha', blurb: 'Cleans like the evidence depends on it.', trait: 'Spotless', role: 'dish', wage: 18, spd: 80, acc: 80, cook: 40, svc: 48, cln: 97, rel: 85, sta: 82, loy: 56, look: { skin: sk[3], hair: '#2a1a14', style: 'bun' }, likes: 'dish' },
];
export const EMP = Object.fromEntries(EMPLOYEES.map(e => [e.id, e])) as Record<string, EmpDef>;
