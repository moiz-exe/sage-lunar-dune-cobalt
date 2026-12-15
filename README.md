# Endless Runner

A browser-based 3D endless runner set in a sunlit sandstone canyon. Jump over hazards, slide beneath stone arches, build score combos, and try to beat your personal best.

**Play on GitHub Pages:** https://moiz-exe.github.io/sage-lunar-dune-cobalt/

## The game

This Pages deployment is built from the same game source used by the main application. It uses the existing React interface, Three.js game engine, canyon environment, character, obstacle logic, sound, score system, and original artwork. GitHub Pages receives a static production build; the gameplay itself runs in the browser.

### Features

- Real-time 3D canyon rendered with Three.js
- Endless obstacle patterns and increasing run speed
- Jump and slide actions with responsive timing
- Logs, rocks, cacti, stone arches, and collectible coins
- Score, best score, streaks, and combo multiplier
- Sound effects with a mute control
- Keyboard, pointer, and mobile touch controls
- Personal best and mute preference saved in browser local storage
- Responsive full-screen layout

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Start | `Space`, `Enter`, or `↑` | Tap the start prompt |
| Jump | `Space`, `↑`, or `W` | Tap the game area or use **Jump** |
| Slide | `↓` or `S` | Swipe down or use **Slide** |
| Restart after a run | `Enter`, `Space`, or `R` | Tap **Run again** |
| Mute / unmute | `M` or the sound button | Tap the sound button |

## GitHub Pages deployment

Every push to `main` automatically builds and deploys the game through GitHub Actions.

The Pages build:

1. Installs the project dependencies from `package-lock.json`.
2. Installs a pinned Nitro v3 nightly containing the upstream fix for static-preset builds.
3. Builds the existing TanStack Start application with the GitHub Pages repository base path.
4. Prerenders the game and verifies generated asset paths.
5. Publishes `.output/public` with GitHub Pages.

### Enable Pages once

1. Open this repository's **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push a commit to `main`, or manually run **Build and deploy Endless Runner to GitHub Pages** from the **Actions** tab.
4. Wait for both the build and deploy jobs to finish successfully.

The published site is:

https://moiz-exe.github.io/sage-lunar-dune-cobalt/

## Run locally

Use Node.js 22 or newer.

```bash
npm ci
npm run dev
```

Open the local development preview shown by Vite.

To create the same static output used by GitHub Pages:

```bash
npm run build:pages
```

The static site is written to `.output/public`.

## Tech stack

- React 19
- TypeScript
- TanStack Start and TanStack Router
- Vite
- Three.js
- Tailwind CSS v4
- Nitro GitHub Pages static preset (with the upstream static-build fix)

## Project structure

```text
.
├── .github/
│   └── workflows/
│       └── deploy.yml       # GitHub Pages build and deployment
├── public/                  # Public icons and static assets
├── scripts/                 # Build helpers and platform integrations
├── server/                  # Existing server middleware for Vercel
├── src/
│   ├── assets/              # Game artwork
│   ├── components/
│   │   └── EndlessRunner.tsx
│   ├── game/
│   │   ├── audio.ts
│   │   └── engine.ts        # Three.js gameplay engine
│   ├── routes/
│   │   ├── __root.tsx
│   │   └── index.tsx
│   ├── router.tsx
│   └── styles.css
├── package.json
├── package-lock.json
└── vite.config.ts
```

## Hosting notes

- **GitHub Pages** serves the static game build. It does not run server-side APIs, database services, or server-backed authentication.
- The game stores personal bests and mute preference in the current browser using local storage. These values are device/browser-specific and are not synced between devices.
- The existing Vercel/Nitro build remains available through `npm run build`. The GitHub Pages workflow uses the separate `npm run build:pages` command and does not replace the Vercel deployment configuration.

---

Built with Three.js and a little canyon dust.
