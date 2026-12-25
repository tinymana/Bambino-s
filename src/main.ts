import '@fontsource/lobster/latin-400.css';
import '@fontsource/bree-serif/latin-400.css';
import '@fontsource/figtree/latin-400.css';
import '@fontsource/figtree/latin-600.css';
import '@fontsource/figtree/latin-700.css';
import './style.css';
import { App } from './ui/app';
const wait = (p: Promise<unknown>, ms: number) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
(async () => {
  // canvas text (neon, menu board) needs the fonts before the restaurant is painted
  await wait(Promise.all(['40px Lobster', "20px 'Bree Serif'", '700 16px Figtree'].map(f => document.fonts.load(f))), 2500);
  try { const a = new App(document.getElementById('gl') as HTMLCanvasElement); (window as any).bambinos = a; await a.boot(); }
  catch (e) { console.error(e); document.getElementById('screen')!.innerHTML = '<div class="boot">This game needs WebGL, and this browser would not give us any. Try Chrome or Safari with hardware acceleration on.</div>'; }
})();
