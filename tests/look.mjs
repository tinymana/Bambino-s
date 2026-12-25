import { open } from './shot.mjs';
const [w, h, tag] = [+(process.argv[2] ?? 390), +(process.argv[3] ?? 844), process.argv[4] ?? 'm']; const g = await open(w, h); const { p, errs } = g; const shot = n => p.screenshot({ path: `shots/${tag}-${n}.jpg`, type: 'jpeg', quality: 82 });
await shot('title'); await p.click('[data-a=play]'); await p.waitForSelector('.slot'); await shot('slots'); await p.click('[data-v="slot1:career:normal"]'); await p.waitForSelector('.pr-b'); await shot('prep');
await p.click('[data-a=open]'); await p.waitForFunction(() => window.bambinos.mode === 'shift', null, { polling: 100 }); await g.tick(.033, 3); await shot('open');
// run the sim quickly without drawing, then draw
await p.evaluate(() => { const a = window.bambinos, S = a.S; a.tutStep = 99; a.tut(); for (let i = 0; i < 20 * 230; i++) { S.step(); if (S.dir.card) S.dir.choose(0); } a.stage.want.dist = a.stage.dist = a.stage.fit(); }); await g.tick(.05, 12); await shot('play');
await p.evaluate(() => { const a = window.bambinos, S = a.S; for (let i = 0; i < 20 * 250; i++) { S.step(); if (S.dir.card) S.dir.choose(0); if (S.sam.patience < 20) S.sam.patience = 40; } a.stage.want.dist = 50; a.stage.follow = false; a.stage.want.x = 11; a.stage.want.z = 11; }); await g.tick(.05, 30); await p.waitForTimeout(300); await shot('dinner');
console.log(errs.join('\n') || 'no errors', await p.evaluate(() => { const i = window.bambinos.stage.r.info; return `calls ${i.render.calls} tris ${i.render.triangles}`; })); await g.end();
