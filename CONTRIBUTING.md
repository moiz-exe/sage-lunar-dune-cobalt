# Contributing

Thanks for taking an interest in Endless Runner.

## Before you start

- Keep changes focused and explain the player-facing reason for them.
- Preserve the original canyon runner, its gameplay, controls, assets, and score behavior unless a change explicitly targets one of those features.
- Do not remove or replace the existing Vercel deployment setup.
- Keep GitHub Pages and release packaging on the separate static build path: `npm run build:pages`.
- Avoid editing generated build output or committing local environment files and secrets.

## Local setup

Requirements: Node.js 22 or newer.

```bash
npm ci
npm run dev
```

## Checks

Before submitting a change, run the relevant checks:

```bash
npm run typecheck
npm test
npm run lint
npm run build:pages
node scripts/verify-pages-output.mjs
```

The normal application build (`npm run build`) remains the Vercel/Nitro build. Do not change its preset or server middleware as part of a Pages-only change.

## Pull requests

Please include:
- A clear summary of what changed and why.
- Screenshots or a short recording for visible gameplay or UI changes.
- The checks you ran and any that you could not run.
- Notes about any changes to controls, browser storage, performance, or accessibility.

Keep pull requests small where possible. Do not include unrelated formatting or generated files.
