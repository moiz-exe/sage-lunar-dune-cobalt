# CANYON RUSH — Beyond the Run

<p align="center">
  <img src="screenshots/title-768.png" alt="Canyon Rush title screen captured in the browser" width="100%" />
</p>

<p align="center">
  <strong>A cinematic, browser-based 3D endless runner.</strong><br/>
  Explore four worlds. Master four modes. Chase the perfect run.
</p>

<p align="center">
  <a href="https://moiz-exe.github.io/sage-lunar-dune-cobalt/"><strong>▶ PLAY CANYON RUSH</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/moiz-exe/sage-lunar-dune-cobalt/actions/workflows/deploy.yml"><img alt="GitHub Pages deployment" src="https://github.com/moiz-exe/sage-lunar-dune-cobalt/actions/workflows/deploy.yml/badge.svg"/></a>
</p>

## The experience

Canyon Rush is a full-screen 3D runner built for desktop and mobile browsers. The game combines a hand-built Three.js scene, atmospheric lighting, fog, shadowing, procedural scenery, responsive controls and a cinematic interface. It runs as a static site — no account, backend or installation required.

## Worlds

<p align="center">
  <img src="screenshots/title-overlay.png" alt="Canyon Rush world and mode selection screen" width="100%"/>
</p>

| World | Atmosphere |
|---|---|
| **Sunstone Canyon** | Warm sandstone cliffs, golden light and dusty trails |
| **Emerald Oasis** | Cool green tones, lush canyon edges and soft daylight |
| **Crimson Dusk** | Violet skies, red rock and a dramatic sunset |
| **Lost Ruins** | Muted stone, ancient architecture and mysterious haze |

## Game modes

<p align="center">
  <img src="screenshots/title-diff.png" alt="Canyon Rush game mode selection captured in the browser" width="100%"/>
</p>

- **Classic Run** — endless survival with steadily increasing speed.
- **Time Attack** — score as much as possible before the 90-second timer expires.
- **Zen Journey** — a relaxed exploration run where hazards cannot end your journey.
- **Extreme** — faster pace, tighter reaction windows and a higher score multiplier.

## Gameplay

<p align="center">
  <img src="screenshots/play-run.png" alt="Canyon Rush live gameplay captured in the browser" width="100%"/>
</p>

- Jump over fallen logs, boulders and cacti.
- Slide under ancient stone arches.
- Collect glowing relics to increase your score and combo.
- Beat your locally saved personal best.
- Pause, resume, restart or return to the world and mode selector.

## Real gameplay captures

These are in-game captures rather than concept illustrations. The automated browser workflow also produces fresh desktop gameplay and phone game-over screenshots as downloadable CI artifacts for each run.

<p align="center">
  <img src="screenshots/play-obstacle.png" alt="Canyon Rush obstacle gameplay screenshot" width="49%" />
  <img src="screenshots/game-over.png" alt="Canyon Rush game over screen screenshot" width="49%" />
</p>

## Controls

| Action | Keyboard | Mobile |
|---|---|---|
| Start | `Space` / `Enter` | Tap **Start adventure** |
| Jump | `Space`, `↑` or `W` | Swipe up or tap **Jump** |
| Slide | `↓` or `S` | Swipe down or tap **Slide** |
| Pause / resume | `P` / `Esc` | Pause button |
| Sound | `M` | Sound button |

## Device compatibility

The interface adapts to phone, tablet and desktop layouts, including portrait and landscape orientation.

| Device class | Layout and controls |
|---|---|
| **Phones** | Compact selector cards, safe-area spacing, touch buttons and swipe gestures |
| **Tablets** | Wider selection panels, larger touch targets and orientation-aware resizing |
| **Desktop / laptop** | Expanded menu layout, keyboard controls and mouse-friendly interface |

The renderer reduces antialiasing, shadow work and render resolution on smaller touch devices to help maintain smoother performance. It recalculates the canvas size when the window, orientation or mobile visual viewport changes. A modern browser with WebGL support is required; actual frame rates still depend on the device GPU and browser.

## Technology

- **Three.js 0.160** — real-time WebGL rendering.
- **Vanilla JavaScript, HTML and CSS** — lightweight standalone game shell.
- **Procedural 3D geometry** — player, canyon environment, obstacles and relics.
- **ACES filmic tone mapping**, fog, directional lighting and soft shadows.
- **LocalStorage** — personal best and sound preference on the current browser/device.
- **GitHub Pages** — static hosting and automated deployment.

## Run locally

The game loads Three.js as an ES module, so serve the repository over HTTP instead of opening `index.html` directly with `file://`.

```bash
npx serve .
```

Open the local URL printed by the server. A modern browser with WebGL and hardware acceleration enabled is recommended.

## Automated browser QA

A Playwright smoke suite runs the standalone game in Chromium at **360×740, 390×844, 844×390 (phone landscape), 768×1024, 1024×768 and 1440×900**. It checks WebGL startup, horizontal overflow, touch controls, keyboard pause, pause/resume score freezing, successful-dodge combo scoring, adaptive render-resolution caps, renderer pixel-ratio, draw-call and triangle reporting, and pause-button cleanup after a run. The workflow uploads fresh desktop and phone screenshots as a 14-day artifact. This is automated Chromium coverage; it does not replace hands-on testing on physical iOS Safari and Android devices.

Run it locally after installing dependencies and Chromium:

```bash
npm ci
npx playwright install chromium
npm run test:game
```

## Build and deployment

The GitHub Pages workflow deploys the root standalone experience when changes are pushed to `main`. The existing Vite application and source implementation under `src/` remain in the repository as a separate development reference.

## Project structure

```text
.
├── index.html              # Standalone game and UI
├── docs/
│   └── screenshots/        # README visual previews (SVG)
├── src/                    # Original React / Three.js source
├── .github/workflows/      # Pages deployment and release workflows
└── package.json
```

## Performance notes

- Rendering resolution is capped on smaller screens to balance clarity and frame rate.
- The scene uses lightweight procedural geometry rather than large external model downloads.
- WebGL performance varies with browser, GPU, screen resolution and power settings.
- Reduced browser/device performance can be improved by closing heavy tabs and enabling hardware acceleration.

## Roadmap

- [x] Rebuilt standalone game shell
- [x] Four selectable visual worlds
- [x] Four distinct run modes
- [x] Mobile touch and keyboard controls
- [x] Local personal-best persistence
- [ ] Original character and environment model packs
- [ ] More obstacle patterns, missions and unlockable cosmetics
- [ ] Optional gamepad support and quality presets
- [ ] Captured in-game screenshots from desktop and mobile QA sessions

## Credits and licensing

Three.js is loaded from jsDelivr. The current game scene is generated from original procedural geometry and does not bundle third-party 3D model packs. Check the upstream licenses before reusing or redistributing any third-party dependency or asset.

---

<p align="center"><strong>Built with curiosity by <a href="https://github.com/moiz-exe">MOIZ-EXE</a>.</strong><br/>Run farther. Look closer. Keep exploring.</p>
