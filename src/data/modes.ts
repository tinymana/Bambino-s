import type { Rules } from '../sim/types';
export interface Challenge { id: string; name: string; blurb: string; goal: string; unlock: number; rules: Partial<Rules>; win: (r: { served: number; pies: number; net: number; sam: number; walkouts: number; avgPie: number; inspector: number | null; cateringDone: number }) => boolean }
// unlock = career shifts finished before it opens
export const CHALLENGES: Challenge[] = [
  { id: 'friday', name: 'Friday Night From Hell', blurb: 'Maximum dinner traffic. Two of your crew are not answering their phones.', goal: 'Finish with Sam above 25 and 8 or fewer walkouts.', unlock: 0, rules: { traffic: 1.3, missing: 2, startHour: 16.5, endHour: 21.5 }, win: r => r.sam > 25 && r.walkouts <= 8 },
  { id: 'watermelon', name: 'The Watermelon Incident', blurb: 'Nobody will tell you what happened yesterday. Sam starts with almost nothing left.', goal: 'Raise Sam from 12 to 60.', unlock: 0, rules: { samStart: 12, endHour: 17 }, win: r => r.sam >= 60 },
  { id: 'gameday', name: 'Game Day', blurb: 'Hundreds of hungry baseball fans are walking up from the ballpark.', goal: 'Serve 34 parties.', unlock: 2, rules: { traffic: 1.5, only: 'baseball', startHour: 15, endHour: 22 }, win: r => r.served >= 34 },
  { id: 'health', name: 'The Health Inspection', blurb: 'The inspector picked the lunch rush. On purpose.', goal: 'Score 80 or better with the inspector.', unlock: 2, rules: { inspector: 12.25, startHour: 10.75, endHour: 14.5, dirty: 1 }, win: r => (r.inspector ?? 0) >= 80 },
  { id: 'wedding', name: 'The Big Wedding', blurb: 'Seventy-five pizzas for a reception, on top of normal service.', goal: 'Finish all 75 catering pies.', unlock: 5, rules: { catering: 75, traffic: .55, extraCrew: 4, extraOvens: 2, stockMul: 2.4 }, win: r => r.cateringDone >= 75 },
  { id: 'birthday', name: "Sam's Birthday", blurb: 'The whole family is coming. They all have notes.', goal: 'Average pie 82 or better, Sam above 40.', unlock: 4, rules: { family: 5, startHour: 15, endHour: 21.5, shirt: 'gold' }, win: r => r.avgPie >= 82 && r.sam > 40 },
  { id: 'solo', name: 'One Man Show', blurb: 'Your entire crew called out. It is you, two ovens and a dream.', goal: 'Serve 6 parties and survive.', unlock: 3, rules: { solo: true, traffic: .5, startHour: 11, endHour: 18 }, win: r => r.served >= 6 && r.sam > 0 },
  { id: 'lastslice', name: 'The Last Slice', blurb: 'The truck never came. Stretch what is on the shelves.', goal: 'Finish the day in profit.', unlock: 3, rules: { stockMul: .5, noBuy: true }, win: r => r.net > 0 },
  { id: 'black', name: 'Black Watermelon Friday', blurb: 'Every pie gets judged. By him.', goal: 'Average pie 84 or better.', unlock: 6, rules: { shirt: 'black', inspectMul: 3.2, startHour: 15.5, endHour: 22 }, win: r => r.avgPie >= 84 },
];
export const MODES = [
  { id: 'career', name: 'Career', blurb: 'From probation to pizza empire. Every shift carries over.' },
  { id: 'endless', name: 'Endless Restaurant', blurb: 'The doors never close and the line keeps growing.' },
  { id: 'challenge', name: 'Challenge Shifts', blurb: 'Nine bad days, hand picked by Sam.' },
  { id: 'daily', name: 'Daily Challenge', blurb: 'One seeded shift a day. Same chaos for everybody.' },
  { id: 'nightmare', name: 'Nightmare', blurb: 'Chili pepper shirt. Every day.' },
  { id: 'relaxed', name: 'Relaxed', blurb: 'Fewer guests, longer fuses, same pizza.' },
  { id: 'sandbox', name: 'Sandbox', blurb: 'All upgrades, deep pockets, Sam cannot fire you.' },
] as const;
export const CAREER = [
  { id: 1, name: 'Survive your probation', goal: 'Finish 3 shifts without being fired.', check: 'days', n: 3, reward: 'Order from any supplier. $400 bonus.' },
  { id: 2, name: 'Establish a reliable team', goal: 'Employ 7 people with average morale of 60.', check: 'team', n: 7, reward: 'Marketing campaigns. $400 bonus.' },
  { id: 3, name: 'Handle weekend dinner rushes', goal: 'Finish 2 weekend shifts with Sam at 50 or more.', check: 'weekend', n: 2, reward: 'Bigger budgets. $700 bonus.' },
  { id: 4, name: "Improve the restaurant's reputation", goal: 'Reach a 4.0 star rating.', check: 'rating', n: 4, reward: 'Critics start visiting. $800 bonus.' },
  { id: 5, name: 'Pass health inspections', goal: 'Pass 2 inspections.', check: 'inspect', n: 2, reward: 'Catering licence. $800 bonus.' },
  { id: 6, name: 'Introduce catering', goal: 'Complete 3 catering jobs.', check: 'catering', n: 3, reward: 'Event contracts. $1,200 bonus.' },
  { id: 7, name: 'Manage major downtown events', goal: 'Finish 3 downtown event days in profit.', check: 'events', n: 3, reward: 'City recognition. $1,500 bonus.' },
  { id: 8, name: "Become Little Italy's favorite", goal: 'Hold a 4.5 star rating.', check: 'rating', n: 4.5, reward: 'Prices guests accept go up. $2,000 bonus.' },
  { id: 9, name: "Earn Sam's complete trust", goal: 'Reach 90 trust.', check: 'trust', n: 90, reward: 'Sam stops hiding the good chair. $2,500 bonus.' },
  { id: 10, name: 'Become an operating partner', goal: 'Bank $25,000.', check: 'cash', n: 25000, reward: 'You may open new locations.' },
  { id: 11, name: "Open additional Bambino's locations", goal: 'Open 2 locations.', check: 'locations', n: 2, reward: 'Regional manager desk. $5,000 bonus.' },
  { id: 12, name: 'Manage a growing pizza empire', goal: 'Earn $10,000 a week across all locations.', check: 'empire', n: 10000, reward: 'Sam gives you a shirt.' },
];
export const LOCATIONS = [
  { id: 'northpark', name: "Bambino's North Park", cost: 14000, base: 1500 },
  { id: 'ob', name: "Bambino's Ocean Beach", cost: 19000, base: 2000 },
  { id: 'lajolla', name: "Bambino's La Jolla", cost: 30000, base: 3300 },
  { id: 'chula', name: "Bambino's Chula Vista", cost: 24000, base: 2500 },
  { id: 'gaslamp', name: "Bambino's Gaslamp", cost: 42000, base: 4600 },
];
export const SEASONS = [
  { week: 1, name: 'New Year Resolutions', note: 'Salads up, pies down.', traffic: .9 }, { week: 6, name: 'Big Game Sunday', note: 'Phones will not stop.', phone: 2, traffic: 1.1 },
  { week: 7, name: "Valentine's Week", note: 'First dates everywhere.', boost: 'date' }, { week: 11, name: 'Spring Break', note: 'Tourists by the busload.', boost: 'tourist', traffic: 1.15 },
  { week: 14, name: 'Opening Week', note: 'Baseball is back.', boost: 'baseball', traffic: 1.15 }, { week: 19, name: "Mother's Day", note: 'Every table is six people.', boost: 'family', traffic: 1.2 },
  { week: 24, name: 'Graduation Season', note: 'Parties, parties, parties.', boost: 'birthday' }, { week: 27, name: 'Fourth of July', note: 'Fireworks over the harbor.', traffic: 1.3, boost: 'tourist' },
  { week: 30, name: 'Comics Weekend', note: 'Capes on the patio.', traffic: 1.3 }, { week: 37, name: 'Heat Wave', note: 'Drinks fly. So do tempers.', traffic: 1 },
  { week: 41, name: 'Little Italy Festa', note: 'The biggest street party of the year.', traffic: 1.45, boost: 'tourist' }, { week: 44, name: 'Halloween', note: 'Somebody is dressed as Sam.', traffic: 1.1, boost: 'drunk' },
  { week: 47, name: 'Thanksgiving Week', note: 'Nobody wants to cook.', traffic: 1.1, phone: 1.5 }, { week: 51, name: 'Holiday Week', note: 'Christmas watermelon. Every day.', traffic: 1.25, boost: 'family' },
] as { week: number; name: string; note: string; traffic?: number; phone?: number; boost?: string }[];
export const ACHIEVEMENTS = [
  { id: 'first', name: 'First Shift', desc: 'Finish a shift.' }, { id: 'pie95', name: 'Now THAT Is a Pizza', desc: 'Make a pie that scores 95 or better by hand.' },
  { id: 'pass5', name: 'Quality Control', desc: 'Pass five Sam inspections.' }, { id: 'sam90', name: 'Suspicious Silence', desc: 'End a shift with Sam at 90 or more.' },
  { id: 'comeback', name: 'Back From the Brink', desc: 'Drop below 15 patience and finish above 60.' }, { id: 'nowalk', name: 'Everybody Stays', desc: 'Finish a full shift with no walkouts.' },
  { id: 'rev2k', name: 'Singing Register', desc: 'Make $2,500 in one day.' }, { id: 'rev5k', name: 'Second Towel', desc: 'Make $5,000 in one day.' },
  { id: 'handmade', name: 'Flour Up to Here', desc: 'Hand-make 25 pies.' }, { id: 'pies500', name: 'Five Hundred Circles', desc: 'Serve 500 pies.' },
  { id: 'ready', name: 'Act Natural', desc: "Have Sam return and find nothing wrong." }, { id: 'office', name: 'The Chair That Squeaks', desc: 'Get called into the office.' },
  { id: 'spotless', name: 'Lemon Fresh', desc: 'Close with cleanliness above 92.' }, { id: 'inspectA', name: 'Clipboard Approved', desc: 'Score 90 or better on a health inspection.' },
  { id: 'loyal', name: 'Marcus Makes a Pie', desc: 'Promote Marcus to the pizza station and have him make 10 pies.' }, { id: 'star45', name: 'Talk of India Street', desc: 'Reach 4.5 stars.' },
  { id: 'challenge3', name: 'Glutton for Punishment', desc: 'Win three challenge shifts.' }, { id: 'challenge9', name: 'Clean Sweep', desc: 'Win all nine challenge shifts.' },
  { id: 'gold', name: 'Gold Standard', desc: 'Hit every demand on a gold shirt day.' }, { id: 'partner', name: 'Partner', desc: 'Become an operating partner.' },
];
