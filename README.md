# Canyon Rush — Beyond the Run

<p align="center">
  <img src="screenshots/title-768.png" alt="Canyon Rush title screen" width="100%" />
</p>

<p align="center">
  <strong>A cinematic 3D endless runner that plays right in your browser.</strong><br />
  Four worlds · Four game modes · Desktop, tablet and mobile controls
</p>

<p align="center">
  <a href="https://moiz-exe.github.io/sage-lunar-dune-cobalt/"><strong>▶ PLAY CANYON RUSH</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/moiz-exe/sage-lunar-dune-cobalt/actions/workflows/deploy.yml"><img src="https://github.com/moiz-exe/sage-lunar-dune-cobalt/actions/workflows/deploy.yml/badge.svg" alt="GitHub Pages deployment status" /></a>
  <a href="https://github.com/moiz-exe/sage-lunar-dune-cobalt/actions/workflows/game-qa.yml"><img src="https://github.com/moiz-exe/sage-lunar-dune-cobalt/actions/workflows/game-qa.yml/badge.svg" alt="Browser QA status" /></a>
</p>

---

## About the game

**Canyon Rush** is a browser-based 3D endless runner built with Three.js. Choose a world and a game mode, dodge obstacles, collect relics and try to beat your personal best.

The game is designed to run as a static web experience. You can play without installing an app or creating an account. A modern browser with WebGL support is required.

## Explore four worlds

<p align="center">
  <img src="screenshots/title-overlay.png" alt="Canyon Rush world selection" width="100%" />
</p>

| World | Environment |
| --- | --- |
| **Sunstone Canyon** | Sandstone cliffs, warm light and dusty trails |
| **Emerald Oasis** | Green canyon scenery and softer daylight |
| **Crimson Dusk** | Red rock formations and dramatic sunset tones |
| **Lost Ruins** | Ancient stone structures and atmospheric haze |

## Choose your run

<p align="center">
  <img src="screenshots/title-diff.png" alt="Canyon Rush game mode selection" width="100%" />
</p>

- **Classic Run** — survive as the run gets progressively faster.
- **Time Attack** — chase the highest score against a 90-second timer.
- **Zen Journey** — explore at a relaxed pace without hazards ending the run.
- **Extreme** — take on a faster, more demanding challenge with a higher score multiplier.

## Gameplay

<p align="center">
  <img src="screenshots/play-run.png" alt="Canyon Rush gameplay" width="100%" />
</p>

- Jump over obstacles such as fallen logs, boulders and cacti.
- Slide beneath overhead hazards and stone structures.
- Collect glowing relics to build your score.
- Increase your combo with successful dodges.
- Track your personal best in the current browser.
- Pause, resume, restart or return to the game selector.

<p align="center">
  <img src="screenshots/play-obstacle.png" alt="Dodging an obstacle during a Canyon Rush run" width="49%" />
  <img src="screenshots/game-over.png" alt="Canyon Rush run results screen" width="49%" />
</p>

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Start | `Space` or `Enter` | Tap **Start adventure** |
| Jump | `Space`, `↑` or `W` | Swipe up or tap **Jump** |
| Slide | `↓` or `S` | Swipe down or tap **Slide** |
| Pause / resume | `P` or `Esc` | Tap the pause control |
| Sound | `M` | Tap the sound control |

## Built for different screens

The interface and renderer adapt to different screen sizes and input types.

| Device | Experience |
| --- | --- |
| **Phones** | Portrait and landscape layouts, swipe gestures, touch buttons and safe-area spacing |
| **Tablets** | Responsive panels, touch-friendly controls and orientation-aware resizing |
| **Desktop / laptop** | Expanded layout, keyboard controls and mouse-friendly menus |

On smaller and touch-first devices, the game uses lower rendering-cost settings to reduce GPU load. The canvas responds to viewport and orientation changes. Actual performance varies by browser, graphics hardware, power mode and device temperature.

## Technology

- **Three.js / WebGL** — real-time 3D rendering.
- **HTML, CSS and JavaScript** — game interface and interaction.
- **Procedural geometry** — game character, environment and gameplay objects.
- **Lighting, fog and tone mapping** — atmosphere and visual depth.
- **LocalStorage** — saves local game preferences and personal-best data.
- **GitHub Pages** — static web hosting.

## Play locally

You need Node.js and npm.

```bash
git clone https://github.com/moiz-exe/sage-lunar-dune-cobalt.git
cd sage-lunar-dune-cobalt
npx serve .
```

Open the local URL shown by the server. Serve the project over HTTP; opening `index.html` directly with a `file://` URL may prevent browser modules from loading.

## Automated browser testing

The Playwright smoke suite is designed to check the standalone game in Chromium at these viewport sizes:

| Profile | Viewport |
| --- | ---: |
| Small phone | 360 × 740 |
| Phone | 390 × 844 |
| Phone landscape | 844 × 390 |
| Tablet portrait | 768 × 1024 |
| Tablet landscape | 1024 × 768 |
| Desktop | 1440 × 900 |

The checks cover:

- WebGL startup and initial game state.
- Horizontal overflow and responsive layout.
- Touch controls and minimum pause-button tap target.
- Keyboard jump and slide input.
- Pause/resume and score freezing while paused.
- Dodge score and best-combo updates.
- Personal-best persistence and end-screen state.
- Adaptive render pixel-ratio limits and renderer diagnostics.
- Browser page errors.

Run the suite locally:

```bash
npm ci
npx playwright install chromium
npm run test:game
```

The GitHub Actions workflow uploads its generated browser screenshots as a downloadable artifact. Chromium automation is useful for repeatable regression checks, but it does **not** certify every real device. Physical testing on iOS Safari, Android Chrome and representative tablets is still recommended.

## Deployment

The GitHub Pages workflow builds and deploys the site when changes are pushed to `main`, or when the workflow is started manually.

- **Live game:** https://moiz-exe.github.io/sage-lunar-dune-cobalt/
- **Deployment workflow:** [GitHub Actions](https://github.com/moiz-exe/sage-lunar-dune-cobalt/actions/workflows/deploy.yml)
- **Browser QA workflow:** [GitHub Actions](https://github.com/moiz-exe/sage-lunar-dune-cobalt/actions/workflows/game-qa.yml)

## Repository layout

```text
.
├── index.html                       # Standalone browser game
├── screenshots/                     # README gameplay screenshots
├── docs/screenshots/                 # SVG preview artwork
├── scripts/
│   └── game-browser-smoke.mjs        # Playwright gameplay smoke tests
├── src/                              # React / Three.js application source
├── .github/workflows/
│   ├── deploy.yml                    # GitHub Pages build and deployment
│   └── game-qa.yml                   # Automated browser QA
├── package.json
└── package-lock.json
```

## Roadmap

- [x] Browser-based 3D runner
- [x] Four selectable worlds
- [x] Four game modes
- [x] Keyboard, touch and swipe controls
- [x] Responsive phone, tablet and desktop layouts
- [x] Local personal-best tracking
- [x] Automated Chromium smoke-test workflow
- [ ] Complete hands-on testing on physical iOS and Android devices
- [ ] Additional obstacle patterns, missions and unlockable cosmetics
- [ ] Optional gamepad support and graphics-quality presets
- [ ] Expanded character and environment assets

## Credits and licensing

The game uses Three.js for 3D rendering. Review the license terms of third-party libraries and assets before redistributing modified versions. The current standalone scene uses procedural geometry rather than a bundled pack of external 3D models.

---

<p align="center">
  <strong>Built with curiosity by <a href="https://github.com/moiz-exe">MOIZ-EXE</a>.</strong><br />
  <em>Run farther. Look closer. Keep exploring.</em>
</p>
