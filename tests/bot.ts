import type { Sim } from '../src/sim/sim';
// A stand-in player. skill 0 = asleep at the host stand, 1 = always grabs the most urgent thing.
export function botStep(S: Sim, skill: number, st: { cd: number }, dt: number) {
  if (skill <= 0) return; if (S.dir.card && S.r.chance(.05)) S.dir.choose(0); st.cd -= dt; if (st.cd > 0 || S.mgr.job) return; st.cd = 1.4 - skill;
  const c = S.tasks.filter(t => !S.claims.has(t.key) && !t.blocked && !(t.kind === 'pull' && t.urg < .3)); if (!c.length) return;
  c.sort((a, b) => (b.urg + (b.mgr ? .5 : 0) + (b.kind === 'pizza' ? .25 : 0) + (b.kind === 'complaint' ? .2 : 0)) - (a.urg + (a.mgr ? .5 : 0) + (a.kind === 'pizza' ? .25 : 0) + (a.kind === 'complaint' ? .2 : 0))); if (S.r.chance(skill)) S.playerTask(c[0].key);
}
