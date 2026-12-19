# Canyon Rush — Endless Runner

A fresh standalone 3D endless runner built from a clean `index.html`, set in a sunlit sandstone canyon. Jump over hazards, slide beneath stone arches, collect relics, build score combos, and beat your personal best. The original React/Three.js source remains in `src/`; GitHub Pages now publishes the new standalone experience from the root `index.html`.

<p align="center">
  <strong>Play the original game:</strong><br />
  <a href="https://moiz-exe.github.io/sage-lunar-dune-cobalt/">Endless Runner on GitHub Pages</a>
</p>

<p align="center">
  <a href="https://github.com/moiz-exe/sage-lunar-dune-cobalt/actions/workflows/deploy.yml"><img alt="GitHub Pages deployment" src="https://github.com/moiz-exe/sage-lunar-dune-cobalt/actions/workflows/deploy.yml/badge.svg" /></a>
  <a href="https://github.com/moiz-exe/sage-lunar-dune-cobalt/releases"><img alt="Latest release" src="https://img.shields.io/github/v/release/moiz-exe/sage-lunar-dune-cobalt?display_name=tag" /></a>
</p>

## About the game

This repository now includes a rebuilt standalone browser game in the root `index.html`. It uses Three.js directly from a CDN and does not require a React app shell to run. The previous React/Three.js implementation remains in `src/` as a separate source reference.

### Features

- Real-time 3D canyon rendered with Three.js
- Endless obstacle patterns and increasing run speed
- Jump and slide actions with responsive timing
- Logs, rocks, cacti, stone arches, and collectible coins
- Distance score, locally saved personal best, relic counter, and combo multiplier
- Sound effects with a mute control
- Keyboard, pointer, and mobile touch controls
- Personal best and mute preference saved in browser local storage
- Responsive full-screen layout

## Play and download

- **Play online:** https://moiz-exe.github.io/sage-lunar-dune-cobalt/
- **Download:** Open [GitHub Releases](https://github.com/moiz-exe/sage-lunar-dune-cobalt/releases) and download the `endless-runner-web-*.zip` asset.
- **Web package:** Extract the ZIP and upload its contents to a static web host. For local testing, serve the extracted folder over HTTP (for example, `npx serve .`). Do not open the page using a `file://` URL.

The web ZIP is a static browser build; it is not an npm library or a Windows installer.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Start | `Space`, `Enter`, or `↑` | Tap the start prompt |
| Jump | `Space`, `↑`, or `W` | Tap the game area or use **Jump** |
| Slide | `↓` or `S` | Swipe down or use **Slide** |
| Restart after a run | `Enter`, `Space`, or `R` | Tap **Run again** |
| Mute / unmute | `M` or the sound button | Tap the sound button |

## Run locally

Serve the repository root over HTTP (the game imports Three.js as an ES module):

```bash
npx serve .
```

Open the local URL printed by the server. You can also use the existing Vite development setup for the original React source.

## Build

### Standard application build

```bash
npm run build
```

This remains the existing Vercel/Nitro build. The Vercel deployment configuration and server middleware are kept separate from the static GitHub Pages build.

### GitHub Pages / distributable web build

```bash
npm run build:pages
node scripts/verify-pages-output.mjs
```

The static site is written to `.output/public`. The Pages workflow deploys this directory; the release workflow packages the same directory into a downloadable ZIP.

## Releases

Releases can be created in either of these ways:

1. **Automatic:** push a semantic version tag such as `v1.0.0`. GitHub Actions builds the web package and creates a GitHub Release with the ZIP and SHA-256 checksum attached.
2. **Manual:** open **Actions → Package and publish Endless Runner release → Run workflow**, enter a tag such as `v1.0.0`, and choose whether it is a prerelease.

Each release includes:
- `endless-runner-web-X.Y.Z.zip` — complete static game package
- `endless-runner-web-X.Y.Z.zip.sha256` — checksum for integrity verification

See [CHANGELOG.md](CHANGELOG.md) for release history and [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidance.

## GitHub Pages deployment

Every push to `main` automatically builds and deploys the game through GitHub Actions.

To enable it, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. Then check the [Pages workflow](https://github.com/moiz-exe/sage-lunar-dune-cobalt/actions/workflows/deploy.yml).

The workflow keeps the existing project build and verification steps, then copies the standalone root `index.html` into `.output/public/index.html` before publishing. The game is self-contained apart from its Three.js and font CDN imports.

## Tech stack

- Standalone HTML, CSS, and JavaScript game
- Three.js 0.160 via ES module CDN
- WebGL renderer with shadows, fog, lighting, and procedural canyon geometry
- Existing React 19 / TanStack / Vite source retained under `src/`

## Project structure

```text
.
├── .github/
│   └── workflows/
│       ├── deploy.yml       # GitHub Pages deployment
│       └── release.yml      # Web ZIP packaging and GitHub Releases
├── public/                  # Public icons and static assets
├── scripts/                 # Build helpers and platform integrations
│   └── verify-pages-output.mjs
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
├── CHANGELOG.md
├── CONTRIBUTING.md
├── package.json
└── vite.config.ts
```

## Hosting notes

- **GitHub Pages** serves the static game build. It does not run server-side APIs, database services, or server-backed authentication.
- The game stores personal bests and mute preference in the current browser using local storage. These values are device/browser-specific and are not synced between devices.
- The existing Vercel/Nitro build remains available through `npm run build`. The Pages and release workflows use `npm run build:pages` and do not replace the Vercel deployment configuration.

---

Built with Three.js and a little canyon dust.
