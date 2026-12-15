# NEON RUSH — 3D Endless Runner

A neon-themed, browser-based 3D endless runner built with **Three.js** and vanilla JavaScript. Switch lanes, jump over blocks, slide under barriers, collect coins, and see how long you can survive.

## Play

**Live game:** https://moiz-exe.github.io/sage-lunar-dune-cobalt/

## Features

- Real-time 3D scene rendered with Three.js
- Three-lane endless runner gameplay
- Lane switching, jumping, and sliding
- Obstacles and collectible coin trails
- Increasing difficulty as the run continues
- Live score, coin counter, and saved best score
- Keyboard and mobile touch controls
- Responsive start and game-over screens
- No build step or package installation required

## Controls

| Action | Keyboard | Mobile |
|---|---|---|
| Move left | `←` or `A` | Left arrow |
| Move right | `→` or `D` | Right arrow |
| Jump | `↑`, `W`, or `Space` | Up arrow |
| Slide | `↓` or `S` | — |
| Restart after game over | `Enter` or on-screen button | Run Again |

## Run locally

Because the game uses JavaScript modules, open it through a local web server rather than directly as a `file://` URL.

For example, with Python installed:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Deploy with GitHub Pages

This repository includes a GitHub Actions workflow that publishes the root folder to GitHub Pages whenever code is pushed to `main`.

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push to `main` (or manually run the workflow from the Actions tab).
4. Once the workflow completes successfully, visit the live game URL above.

## Tech stack

- HTML5
- CSS3
- JavaScript ES modules
- [Three.js](https://threejs.org/) 0.160.0 (loaded from jsDelivr CDN)

## Project structure

```
.
├── index.html
├── README.md
└── .github/
    └── workflows/
        └── deploy.yml
```

## Notes

- An internet connection is required to load Three.js from the CDN and the optional Google Fonts.
- Best score is stored in the browser's local storage on the device being used.
- This is an original starter game project. You can customize the player, environment, obstacle patterns, sounds, and difficulty.

---

Made with ⚡ for the open road.
