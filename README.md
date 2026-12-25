# Bambino's: A Little Italy Pizza Sim

You manage the restaurant. Sam manages your stress.

A 3D pizza restaurant sim for phones, tablets and desktops. TypeScript, Three.js and Vite. No backend, no accounts, no paid services.

- Website: `/`
- Game: `/play/`

## Run it

```
npm install
npm run dev            # website at /, game at /play/
npm run build          # dist/, ready for GitHub Pages
npm run build:single   # the whole game as one HTML file in dist-single/play/
npm run test:sim       # headless: hundreds of guests, every event, every challenge
npm run test:browser   # needs Playwright and a build; add a name to run one: -- phone
```

## Put it online

`.github/workflows/pages.yml` builds and deploys every push to `main`. Turn it on once under
Settings, Pages, Source: GitHub Actions.

## Give Sam a real voice

Every line has an id: its category plus its position in `src/data/dialogue.ts` (the first
`burned` line is `burned_0`). Drop recordings in `public/voice/` and list them in
`public/voice/manifest.json`:

```json
{ "burned_0": "burned_0.mp3" }
```

Lines without a clip keep the built-in mumble.

See `PROGRESS.md` for what is built, how it fits together and what is next.
