import * as THREE from "three";
import { RunnerAudio } from "@/game/audio";

export type Phase = "title" | "playing" | "dying" | "over";

export interface RunnerState {
  phase: Phase;
  score: number;
  high: number;
  mult: number;
  streak: number;
  bestStreak: number;
  newBest: boolean;
  heat: number;
  muted: boolean;
}

const SAVE_KEY = "endless-runner:v1";
const BASE_SPEED = 12;
const MAX_SPEED = 28;
const GRAVITY = 24;
const JUMP_V = 9.15;
const SLIDE_TIME = 0.62;
const STAND_H = 1.62;
const SLIDE_H = 0.56;
const ARCH_CLEAR = 1.02;

const NOISE_GLSL = /* glsl */ `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.07 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
`;

type Kind = "log" | "rock" | "cactus" | "arch" | "coin";

interface Obstacle {
  kind: Kind;
  mesh: THREE.Object3D;
  active: boolean;
  z: number;
  y: number;
  clear: number;
  half: number;
  resolved: boolean;
}

interface DecorItem {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  ry: number;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
}

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export class Runner {
  readonly audio = new RunnerAudio();
  private readonly canvas: HTMLCanvasElement;
  private readonly root: HTMLElement;
  private readonly onChange: (s: RunnerState) => void;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 280);
  private readonly clockNow = { last: 0 };
  private raf = 0;
  private ro: ResizeObserver | null = null;
  private reduce: boolean;

  private phase: Phase = "title";
  private scroll = 0;
  private speed = BASE_SPEED;
  private distance = 0;
  private bonus = 0;
  private streak = 0;
  private bestStreak = 0;
  private high = 0;
  private highAtStart = 0;
  private newBest = false;
  private announced = false;
  private grace = 0;
  private spawnIn = 1.2;
  private spawnCount = 0;
  private lastKind: Kind | null = null;
  private inputLock = 0;
  private hitstop = 0;
  private trauma = 0;
  private deadT = 0;
  private runPhase = 0;
  private prevSin = 0;
  private camT = 0;
  private stretchY = 1;
  private baseY = 0;
  private floaters = 0;
  private sentKey = "";
  private lastEmitAt = 0;

  private player = {
    y: 0.95,
    vy: 0,
    grounded: false,
    slide: 0,
    slideBuffer: 0,
    jumpBuffer: 0,
  };

  private runner = new THREE.Group();
  private visual = new THREE.Group();
  private torso = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private shadow: THREE.Mesh;
  private introLog: THREE.Object3D;
  private walls: { geo: THREE.BufferGeometry; side: number }[] = [];
  private groundMat: THREE.ShaderMaterial;
  private wallMats: THREE.ShaderMaterial[] = [];
  private pool: Obstacle[] = [];
  private decorMesh: THREE.InstancedMesh | null = null;
  private decor: DecorItem[] = [];
  private shrubMesh: THREE.InstancedMesh | null = null;
  private shrubs: DecorItem[] = [];
  private mesas: THREE.Object3D[] = [];
  private clouds: THREE.Sprite[] = [];
  private particles: Particle[] = [];
  private particleGeo: THREE.BufferGeometry;
  private disposables: { dispose: () => void }[] = [];

  private tmp = new THREE.Vector3();
  private camPos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private dummy = new THREE.Object3D();

  constructor(opts: {
    canvas: HTMLCanvasElement;
    root: HTMLElement;
    onChange: (s: RunnerState) => void;
  }) {
    this.canvas = opts.canvas;
    this.root = opts.root;
    this.onChange = opts.onChange;
    this.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.renderer = new THREE.WebGLRenderer({
      canvas: opts.canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(0x8ec8ef, 1);

    this.scene.fog = new THREE.Fog(0xf2d2a6, 26, 92);
    this.groundMat = this.makeGroundMaterial();
    this.shadow = this.makeShadow();
    this.introLog = this.makeLogMesh();
    this.particleGeo = new THREE.BufferGeometry();

    this.load();
    this.highAtStart = this.high;
    this.buildWorld();
    this.buildCharacter();
    this.buildPools();
    this.buildParticles();
    this.holdTitlePose();

    this.onKeyDown = this.onKeyDown.bind(this);
    this.onResize = this.onResize.bind(this);
    window.addEventListener("keydown", this.onKeyDown);
    document.addEventListener("visibilitychange", this.onVisible);
    this.ro = new ResizeObserver(this.onResize);
    this.ro.observe(this.root);
    this.onResize();

    window.__runner = this;
    this.emit(true);
    this.clockNow.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  start() {
    if (this.phase !== "title") return;
    this.audio.unlock();
    this.phase = "playing";
    this.player.y = 0.98;
    this.player.vy = 2.4;
    this.player.grounded = false;
    this.player.slide = 0;
    this.speed = 11;
    this.grace = 0.7;
    this.spawnIn = 0.15;
    this.spawnCount = 0;
    this.lastKind = null;
    this.inputLock = 0.28;
    this.camT = 0;
    this.highAtStart = this.high;
    this.newBest = false;
    this.announced = false;
    this.bestStreak = 0;
    this.introLog.visible = true;
    this.introLog.position.set(0, 0, -1.7);
    this.emit(true);
  }

  restart() {
    if (this.phase !== "over" && this.phase !== "dying") return;
    this.audio.unlock();
    this.phase = "playing";
    this.distance = 0;
    this.bonus = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.speed = BASE_SPEED;
    this.scroll = 0;
    this.grace = 0.85;
    this.spawnIn = 0.4;
    this.spawnCount = 0;
    this.lastKind = null;
    this.inputLock = 0.12;
    this.hitstop = 0;
    this.trauma = 0;
    this.deadT = 0;
    this.player.y = 0;
    this.player.vy = 0;
    this.player.grounded = true;
    this.player.slide = 0;
    this.player.jumpBuffer = 0;
    this.player.slideBuffer = 0;
    this.camT = 1;
    this.stretchY = 1;
    this.newBest = false;
    this.announced = false;
    this.highAtStart = this.high;
    this.introLog.visible = false;
    for (const o of this.pool) this.deactivate(o);
    this.emit(true);
  }

  jump() {
    if (this.phase !== "playing" || this.inputLock > 0) return;
    this.player.jumpBuffer = 0.14;
    if (this.player.slide > 0.08) this.player.slide = 0.06;
    this.tryJump();
  }

  slide() {
    if (this.phase !== "playing" || this.inputLock > 0) return;
    if (this.player.slide > 0) return;
    if (!this.player.grounded) {
      this.player.slideBuffer = 0.16;
      return;
    }
    this.beginSlide();
  }

  toggleMute() {
    const muted = this.audio.toggleMute();
    try {
      localStorage.setItem("endless-runner:mute", muted ? "1" : "0");
    } catch {
      /* ignore */
    }
    this.emit(true);
    return muted;
  }

  debugHit() {
    this.hit();
  }

  getState() {
    return {
      ...this.snapshot(),
      y: this.player.y,
      speed: this.speed,
      grounded: this.player.grounded,
      sliding: this.player.slide > 0,
      cam: this.camT,
    };
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKeyDown);
    document.removeEventListener("visibilitychange", this.onVisible);
    this.ro?.disconnect();
    if (window.__runner === this) window.__runner = undefined;
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    for (const d of this.disposables) d.dispose();
    this.groundMat.dispose();
    for (const m of this.wallMats) m.dispose();
    this.renderer.dispose();
    this.audio.destroy();
  }

  private onVisible = () => {
    this.clockNow.last = performance.now();
    if (!document.hidden) this.audio.resume();
  };

  private onKeyDown(e: KeyboardEvent) {
    const k = e.code;
    if (k === "Space" || k === "ArrowUp" || k === "ArrowDown" || k === "KeyW" || k === "KeyS") {
      e.preventDefault();
    }
    if (e.repeat) return;
    if (this.phase === "title" && (k === "Space" || k === "Enter" || k === "ArrowUp")) {
      this.start();
      return;
    }
    if (this.phase === "over" && (k === "Space" || k === "Enter" || k === "KeyR")) {
      this.restart();
      return;
    }
    if (k === "KeyM") {
      this.toggleMute();
      return;
    }
    if (this.phase !== "playing") return;
    if (k === "Space" || k === "ArrowUp" || k === "KeyW") this.jump();
    if (k === "ArrowDown" || k === "KeyS") this.slide();
  }

  private onResize = () => {
    const w = this.root.clientWidth || window.innerWidth;
    const h = this.root.clientHeight || window.innerHeight;
    if (w < 2 || h < 2) return;
    const pr = Math.min(window.devicePixelRatio || 1, w < 700 ? 1.5 : 1.75);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  };

  private frame = (now: number) => {
    const dt = Math.min(0.05, (now - this.clockNow.last) / 1000);
    this.clockNow.last = now;
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.trauma = Math.max(0, this.trauma - dt * 0.35);
      this.updateCamera(dt);
      this.animateCharacter(0);
      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    if (!window.__ready) window.__ready = true;
    this.raf = requestAnimationFrame(this.frame);
  };

  private update(dt: number) {
    this.inputLock = Math.max(0, this.inputLock - dt);
    if (this.phase === "title") {
      this.holdTitlePose();
      this.animateCharacter(dt);
      this.updateCamera(dt);
      this.audio.wind(0.2);
      return;
    }

    if (this.phase === "dying") {
      this.deadT += dt;
      this.speed = Math.max(0, this.speed - dt * 22);
      this.trauma = Math.max(0, this.trauma - dt * 0.8);
      if (this.deadT > 0.82) this.finish();
    }

    if (this.phase === "playing") {
      const target = Math.min(MAX_SPEED, BASE_SPEED + this.distance * 0.018);
      this.speed += (target - this.speed) * (1 - Math.exp(-0.7 * dt));
      this.distance += this.speed * dt;
      this.grace = Math.max(0, this.grace - dt);
      this.player.jumpBuffer = Math.max(0, this.player.jumpBuffer - dt);
      this.player.slideBuffer = Math.max(0, this.player.slideBuffer - dt);
      if (this.player.slide > 0) this.player.slide = Math.max(0, this.player.slide - dt);
      this.stepPlayer(dt);
      this.tryJump();
      if (this.player.grounded && this.player.slideBuffer > 0 && this.player.slide <= 0) {
        this.player.slideBuffer = 0;
        this.beginSlide();
      }
      if (this.grace <= 0) {
        this.spawnIn -= dt;
        if (this.spawnIn <= 0) this.spawnPattern();
      }
      const score = this.score();
      if (this.highAtStart > 0 && !this.announced && score > this.highAtStart) {
        this.announced = true;
        this.newBest = true;
        this.floater("NEW BEST", true);
      }
    } else if (this.phase === "dying") {
      this.stepPlayer(dt);
    }

    this.scroll += this.speed * dt;
    this.syncWorld(dt);
    this.syncObstacles(dt);
    this.syncParticles(dt);
    this.updateCamera(dt);
    this.animateCharacter(dt);
    this.audio.wind(clamp((this.speed - 8) / 20, 0, 1));

    if (this.phase === "playing") {
      const s = Math.sin(this.runPhase);
      if (this.player.grounded && this.player.slide <= 0) {
        if (this.prevSin <= 0 && s > 0) {
          this.audio.step();
          this.puff(-0.12, 0.05, 0.15);
        } else if (this.prevSin >= 0 && s < 0) {
          this.audio.step();
          this.puff(0.12, 0.05, 0.15);
        }
      }
      this.prevSin = s;
    }
    this.emit(false);
  }

  private stepPlayer(dt: number) {
    if (!this.player.grounded) {
      this.player.vy -= GRAVITY * dt;
      this.player.y += this.player.vy * dt;
      if (this.player.y <= 0) {
        const hard = this.player.vy < -6;
        this.player.y = 0;
        this.player.vy = 0;
        this.player.grounded = true;
        if (!this.reduce) this.stretchY = hard ? 0.74 : 0.86;
        if (hard && this.phase === "playing") {
          this.audio.land();
          if (!this.reduce) this.trauma = Math.min(1, this.trauma + 0.16);
          this.puff(0, 0.05, 0.05);
          this.puff(0.15, 0.05, 0.1);
          this.puff(-0.15, 0.05, 0.08);
        }
      }
    }
  }

  private tryJump() {
    if (this.player.jumpBuffer <= 0 || !this.player.grounded) return;
    this.player.jumpBuffer = 0;
    this.player.grounded = false;
    this.player.vy = JUMP_V;
    this.player.slide = 0;
    this.audio.jump();
  }

  private beginSlide() {
    this.player.slide = SLIDE_TIME;
    this.player.slideBuffer = 0;
    this.audio.slide();
  }

  private holdTitlePose() {
    this.player.y = 0.92;
    this.player.vy = 0;
    this.player.grounded = false;
    this.introLog.visible = true;
    this.introLog.position.set(0, 0, -1.55);
  }

  private spawnPattern() {
    const kind = this.pickKind();
    const diff = clamp((this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED), 0, 1);
    let gap = lerp(1.42, 0.8, diff);
    if (this.lastKind && this.lastKind !== "arch" && kind === "arch") gap = Math.max(gap, 1.08);
    if (this.lastKind === "arch" && kind !== "arch") gap = Math.max(gap, 0.98);
    this.spawnIn = gap;
    const z = -(18 + this.speed * 1.12);
    const obs = this.activate(kind, z, 0);
    if (!obs) {
      this.lastKind = kind;
      return;
    }
    if (kind !== "coin" && this.spawnCount > 1 && Math.random() < 0.75) {
      const n = 3 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) this.activate("coin", z + 7.2 + i * 2.15, 0.86);
    }
    this.lastKind = kind;
  }

  private pickKind(): Kind {
    this.spawnCount += 1;
    if (this.spawnCount === 1) return "log";
    if (this.spawnCount === 2) return "rock";
    if (this.spawnCount === 3) return "cactus";
    const options: Kind[] = ["log", "rock", "cactus", "arch"];
    let kind = options[Math.floor(Math.random() * options.length)]!;
    if (kind === this.lastKind && Math.random() < 0.65) {
      kind = options[(options.indexOf(kind) + 1 + Math.floor(Math.random() * 2)) % options.length]!;
    }
    return kind;
  }

  private activate(kind: Kind, z: number, y: number) {
    const o = this.pool.find((item) => item.kind === kind && !item.active);
    if (!o) return null;
    o.active = true;
    o.resolved = false;
    o.z = z;
    o.y = y;
    o.mesh.visible = true;
    o.mesh.position.set(0, kind === "coin" ? y : 0, z);
    return o;
  }

  private deactivate(o: Obstacle) {
    o.active = false;
    o.resolved = true;
    o.mesh.visible = false;
    o.z = -200;
    o.mesh.position.z = -200;
  }

  private syncObstacles(dt: number) {
    const playing = this.phase === "playing";
    if (this.introLog.visible && this.phase !== "title") {
      this.introLog.position.z += this.speed * dt;
      if (this.introLog.position.z > 6) this.introLog.visible = false;
    }
    for (const o of this.pool) {
      if (!o.active) continue;
      const prev = o.z;
      o.z += this.speed * dt;
      if (o.kind === "coin") {
        const bob = Math.sin(performance.now() * 0.006 + o.z) * 0.08;
        o.mesh.position.set(0, o.y + bob, o.z);
        o.mesh.rotation.y += dt * 3.2;
      } else {
        o.mesh.position.z = o.z;
      }
      if (playing && !o.resolved) {
        if (o.kind === "coin") {
          const chestY = this.player.y + (this.player.slide > 0 ? 0.4 : 0.95);
          const dy = chestY - (o.y + Math.sin(performance.now() * 0.006 + prev) * 0.08);
          const dz = o.z;
          if (dz * dz + dy * dy < 0.72 && Math.abs(dz) < 1.15) this.collect(o);
          else if (o.z > 1.4) this.deactivate(o);
        } else if (prev < 0 && o.z >= 0) {
          this.resolveObstacle(o);
        }
      }
      if (o.z > 8) this.deactivate(o);
    }
  }

  private resolveObstacle(o: Obstacle) {
    o.resolved = true;
    const feet = this.player.y;
    const head = feet + (this.player.slide > 0 ? SLIDE_H : STAND_H);
    if (o.kind === "arch") {
      if (head > ARCH_CLEAR) this.hit();
      else this.clear(o, true);
      return;
    }
    if (feet < o.clear - 0.02) this.hit();
    else this.clear(o, feet - o.clear < 0.38);
  }

  private clear(_o: Obstacle, near: boolean) {
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const mult = this.multFrom(this.streak);
    const pts = (near ? 50 : 25) * mult;
    this.bonus += pts;
    if (near) {
      this.audio.near();
      this.floater("CLOSE!", true);
      if (!this.reduce) this.trauma = Math.min(1, this.trauma + 0.08);
    }
  }

  private collect(o: Obstacle) {
    o.resolved = true;
    this.deactivate(o);
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const pts = 15 * this.multFrom(this.streak);
    this.bonus += pts;
    this.audio.coin();
    this.floater(`+${pts}`, false);
  }

  private hit() {
    if (this.phase !== "playing") return;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.streak = 0;
    this.phase = "dying";
    this.deadT = 0;
    this.hitstop = this.reduce ? 0 : 0.08;
    if (!this.reduce) this.trauma = 0.92;
    this.audio.crash();
    this.puff(0, 0.8, 0.2);
    this.puff(0.2, 0.6, 0.1);
    this.puff(-0.2, 0.7, 0);
    this.emit(true);
  }

  private finish() {
    if (this.phase === "over") return;
    const score = this.score();
    if (score > this.high) {
      this.high = score;
      this.newBest = true;
      this.save();
    }
    this.phase = "over";
    this.speed = 0;
    this.emit(true);
  }

  private score() {
    return Math.floor(this.distance * 10 + this.bonus);
  }

  private multFrom(streak: number) {
    return Math.min(8, 1 + Math.floor(Math.max(0, streak) / 3));
  }

  private heat() {
    return clamp((this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED), 0, 1);
  }

  private snapshot(): RunnerState {
    let muted = this.audio.muted;
    return {
      phase: this.phase,
      score: this.score(),
      high: Math.max(this.high, this.phase === "over" ? this.score() : this.high),
      mult: this.multFrom(this.phase === "over" ? this.bestStreak : this.streak),
      streak: this.streak,
      bestStreak: this.bestStreak,
      newBest: this.newBest,
      heat: this.phase === "playing" || this.phase === "dying" ? this.heat() : 0,
      muted,
    };
  }

  private emit(force: boolean) {
    const snap = this.snapshot();
    const key = `${snap.phase}|${snap.score}|${snap.mult}|${snap.high}|${snap.newBest}|${snap.muted}|${snap.bestStreak}`;
    if (!force) {
      if (key === this.sentKey) return;
      const now = performance.now();
      // The game simulates at display refresh rate; React HUD updates only
      // need a modest cadence while the score is changing continuously.
      if (now - this.lastEmitAt < 80) return;
      this.lastEmitAt = now;
    } else {
      this.lastEmitAt = performance.now();
    }
    this.sentKey = key;
    this.onChange(snap);
  }

  private floater(text: string, hot: boolean) {
    if (this.floaters >= 6) return;
    const v = this.tmp.set(0, 1.55 + this.player.y, 0).project(this.camera);
    if (v.z > 1) return;
    this.floaters += 1;
    const el = document.createElement("span");
    el.className = hot ? "floater floater-hot" : "floater";
    el.textContent = text;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    el.style.left = `${(v.x * 0.5 + 0.5) * w}px`;
    el.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
    this.root.appendChild(el);
    window.setTimeout(() => {
      el.remove();
      this.floaters = Math.max(0, this.floaters - 1);
    }, 720);
  }

  private updateCamera(dt: number) {
    if (this.phase === "playing" || this.phase === "dying") {
      const dur = this.phase === "dying" ? 4 : 1.15;
      this.camT = Math.min(1, this.camT + dt / dur);
    }
    const t = this.camT * this.camT * (3 - 2 * this.camT);
    const theta = Math.PI * (1 - t);
    const side = 0.25 + Math.sin(t * Math.PI) * 1.55 + t * 0.55;
    const dist = lerp(4.35, 6.15, t);
    const y = lerp(1.22, 2.15, t) + Math.sin(t * Math.PI) * 0.85;
    this.camPos.set(Math.sin(theta) * side + t * 0.35, y, Math.cos(theta) * dist);
    if (this.player.grounded && this.phase === "playing" && !this.reduce) {
      this.camPos.y += Math.abs(Math.sin(this.runPhase)) * 0.035;
    }
    const lookAhead = lerp(0.15, -7.2, t);
    this.look.set(0, lerp(1.12, 1.2, t) + this.player.y * 0.15, lookAhead);
    if (!this.reduce && this.trauma > 0) {
      const s = this.trauma * this.trauma;
      const n = performance.now() * 0.018;
      this.camPos.x += Math.sin(n * 1.7) * 0.22 * s;
      this.camPos.y += Math.cos(n * 2.1) * 0.14 * s;
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    if (!this.reduce && this.trauma > 0) {
      this.camera.rotation.z += Math.sin(performance.now() * 0.02) * 0.03 * this.trauma * this.trauma;
    }
    this.camera.fov = lerp(30, 38, t);
    this.camera.updateProjectionMatrix();
    const sky = this.scene.getObjectByName("sky");
    if (sky) sky.position.copy(this.camera.position);
  }

  private animateCharacter(dt: number) {
    if (this.phase === "playing" && this.player.grounded && this.player.slide <= 0) {
      this.runPhase += dt * (8.5 + this.speed * 0.2);
    }
    const rising = this.player.vy > 0;
    this.torso.rotation.set(0, 0, 0);
    this.visual.rotation.set(0, 0, 0);
    if (this.phase === "dying" || this.phase === "over") {
      const w = Math.sin(this.deadT * 16) * Math.max(0, 0.35 - this.deadT);
      this.visual.rotation.z = w;
      this.visual.rotation.x = -0.55;
      this.legL.rotation.x = 0.4;
      this.legR.rotation.x = -0.2;
      this.armL.rotation.x = -0.8;
      this.armR.rotation.x = 0.5;
    } else if (this.player.slide > 0) {
      this.visual.rotation.x = -1.02;
      this.legL.rotation.x = 0.85;
      this.legR.rotation.x = 1.15;
      this.armL.rotation.x = 0.4;
      this.armR.rotation.x = 0.15;
      this.armL.rotation.z = 0.6;
      this.armR.rotation.z = -0.4;
    } else if (!this.player.grounded || this.phase === "title") {
      this.legL.rotation.x = rising || this.phase === "title" ? -1.05 : -0.35;
      this.legR.rotation.x = rising || this.phase === "title" ? 0.8 : 0.45;
      this.armL.rotation.x = rising || this.phase === "title" ? 0.95 : 0.25;
      this.armR.rotation.x = rising || this.phase === "title" ? -1.2 : -0.55;
      this.armL.rotation.z = 0.15;
      this.armR.rotation.z = -0.1;
      this.visual.rotation.x = -0.06;
    } else {
      const s = Math.sin(this.runPhase);
      this.legL.rotation.x = -s * 0.9;
      this.legR.rotation.x = s * 0.9;
      this.armL.rotation.x = s * 0.72;
      this.armR.rotation.x = -s * 0.72;
      this.armL.rotation.z = 0.12;
      this.armR.rotation.z = -0.12;
      this.torso.rotation.y = s * 0.07;
      this.visual.rotation.x = -0.1;
      this.visual.position.y = this.baseY + Math.abs(s) * 0.045;
    }
    if (!(this.player.grounded && this.player.slide <= 0 && this.phase === "playing")) {
      this.visual.position.y = this.baseY + (this.player.slide > 0 ? -0.05 : 0);
    }
    const targetStretch = !this.player.grounded && this.player.vy > 2 ? 1.08 : 1;
    if (!this.reduce) this.stretchY += (targetStretch - this.stretchY) * (1 - Math.exp(-12 * Math.max(dt, 0.016)));
    else this.stretchY = 1;
    const sy = clamp(this.stretchY, 0.7, 1.16);
    const sx = 1 / Math.sqrt(sy);
    this.visual.scale.set(sx, sy, sx);
    this.runner.position.y = this.player.y;
    this.shadow.position.y = -this.player.y + 0.025;
    const sc = clamp(1 - this.player.y * 0.28, 0.35, 1);
    this.shadow.scale.set(sc, sc, sc);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.32 * sc;
  }

  private syncWorld(dt: number) {
    for (const wall of this.walls) this.writeWall(wall.geo, wall.side, this.scroll);
    for (const mat of this.wallMats) mat.uniforms.scroll!.value = this.scroll;
    this.groundMat.uniforms.scroll!.value = this.scroll;
    this.moveDecor(this.decorMesh, this.decor, dt);
    this.moveDecor(this.shrubMesh, this.shrubs, dt);
    for (const mesa of this.mesas) {
      mesa.position.z += this.speed * dt * 0.32;
      if (mesa.position.z > 18) mesa.position.z -= 120;
    }
    if (!this.reduce) {
      for (const cloud of this.clouds) {
        cloud.position.x += dt * 0.35;
        if (cloud.position.x > 36) cloud.position.x = -36;
      }
    }
  }

  private moveDecor(mesh: THREE.InstancedMesh | null, items: DecorItem[], dt: number) {
    if (!mesh) return;
    for (const item of items) {
      item.z += this.speed * dt;
      if (item.z > 12) item.z -= 94;
    }
    this.placeDecor(mesh, items);
  }

  private puff(x: number, y: number, z: number) {
    for (let i = 0; i < 4; i++) this.spawnParticle(x, y, z, true);
  }

  private spawnParticle(x: number, y: number, z: number, burst: boolean) {
    const p = this.particles.find((item) => item.life <= 0);
    if (!p) return;
    p.x = x + (Math.random() - 0.5) * 0.2;
    p.y = y;
    p.z = z;
    p.vx = (Math.random() - 0.5) * (burst ? 1.4 : 0.4);
    p.vy = 0.6 + Math.random() * (burst ? 1.6 : 0.4);
    p.vz = 0.4 + Math.random() * 1.2;
    p.life = p.max = burst ? 0.35 + Math.random() * 0.25 : 0.5;
  }

  private syncParticles(dt: number) {
    const pos = this.particleGeo.attributes.position as THREE.BufferAttribute;
    if (this.phase === "playing" && Math.random() < dt * 8) {
      this.spawnParticle((Math.random() - 0.5) * 2.2, 0.2, -6 - Math.random() * 10, false);
    }
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i]!;
      if (p.life <= 0) {
        pos.setXYZ(i, 0, -50, 0);
        continue;
      }
      p.life -= dt;
      p.vy -= 2.2 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + this.speed * 0.15) * dt;
      if (p.y < 0.02) {
        p.y = 0.02;
        p.vy *= -0.2;
      }
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
  }

  private writeWall(geo: THREE.BufferGeometry, side: number, scroll: number) {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const base = geo.userData.base as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const z = base[i * 2]!;
      const y = base[i * 2 + 1]!;
      const phase = z - scroll;
      const ridge =
        Math.sin(phase * 0.105) * 1.25 +
        Math.sin(phase * 0.046 + 1.7) * 1.7 +
        Math.sin(phase * 0.27 + y * 0.4) * 0.42;
      const outward = 1.55 + Math.max(0, ridge) * 0.48 + y * 0.09;
      const y2 = y * (0.9 + Math.max(0, Math.sin(phase * 0.08)) * 0.18);
      pos.setXYZ(i, side * (3.05 + outward), y2, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  private buildWorld() {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 20, 14), this.skyMaterial());
    sky.name = "sky";
    sky.frustumCulled = false;
    this.scene.add(sky);

    const hemi = new THREE.HemisphereLight(0xd5ecff, 0xc47a45, 1.55);
    const sun = new THREE.DirectionalLight(0xfff1d4, 2.8);
    sun.position.set(-9, 16, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 36;
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.04;
    const sunTarget = new THREE.Object3D();
    sunTarget.position.set(0, 0.5, -2);
    sun.target = sunTarget;
    const fill = new THREE.DirectionalLight(0xffc48a, 0.85);
    fill.position.set(6, 8, -6);
    this.scene.add(hemi, sun, sunTarget, fill);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(36, 150), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = -50;
    ground.receiveShadow = true;
    ground.frustumCulled = false;
    this.scene.add(ground);

    for (const side of [-1, 1] as const) {
      const geo = new THREE.PlaneGeometry(120, 8, 96, 8);
      geo.rotateY(side === -1 ? Math.PI / 2 : -Math.PI / 2);
      const pos = geo.attributes.position;
      const base = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        base[i * 2] = pos.getZ(i);
        base[i * 2 + 1] = pos.getY(i) + 4;
      }
      geo.userData.base = base;
      const mat = this.makeWallMaterial();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.walls.push({ geo, side });
      this.wallMats.push(mat);
      this.writeWall(geo, side, 0);
    }

    this.buildDecor();
    this.buildClouds();
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i % 2 ? 0xb85f38 : 0xd4844e,
        roughness: 0.92,
      });
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 6.4, 11, 5), mat);
      mesa.position.set(i % 2 === 0 ? -15 - i : 16 + i, 4.2, -30 - i * 22);
      this.scene.add(mesa);
      this.mesas.push(mesa);
      this.disposables.push(mat, mesa.geometry);
    }

    this.introLog.position.set(0, 0, -1.55);
    this.scene.add(this.introLog);
    this.scene.add(this.runner);
  }

  private buildDecor() {
    const rockGeo = new THREE.DodecahedronGeometry(0.45, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xc47848, roughness: 0.9 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 40);
    rocks.frustumCulled = false;
    rocks.castShadow = false;
    this.decor = [];
    for (let i = 0; i < 40; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const item: DecorItem = {
        x: side * (2.15 + Math.random() * 1.15),
        y: 0.18 + Math.random() * 0.12,
        z: -78 + Math.random() * 88,
        sx: 0.45 + Math.random() * 0.7,
        sy: 0.35 + Math.random() * 0.55,
        sz: 0.45 + Math.random() * 0.6,
        ry: Math.random() * Math.PI,
      };
      this.decor.push(item);
    }
    this.decorMesh = rocks;
    this.scene.add(rocks);
    this.placeDecor(rocks, this.decor);

    const shrubGeo = new THREE.ConeGeometry(0.38, 0.85, 6);
    const shrubMat = new THREE.MeshStandardMaterial({ color: 0x6d8340, roughness: 0.8 });
    const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, 28);
    shrubs.frustumCulled = false;
    this.shrubs = [];
    for (let i = 0; i < 28; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.shrubs.push({
        x: side * (2.05 + Math.random() * 0.9),
        y: 0.42,
        z: -80 + Math.random() * 90,
        sx: 0.7 + Math.random() * 0.6,
        sy: 0.7 + Math.random() * 0.7,
        sz: 0.7 + Math.random() * 0.5,
        ry: Math.random() * 3,
      });
    }
    this.shrubMesh = shrubs;
    this.scene.add(shrubs);
    this.placeDecor(shrubs, this.shrubs);
    this.disposables.push(rockGeo, rockMat, shrubGeo, shrubMat);
  }

  private placeDecor(mesh: THREE.InstancedMesh, items: DecorItem[]) {
    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      this.dummy.position.set(item.x, item.y, item.z);
      this.dummy.rotation.set(0, item.ry, 0);
      this.dummy.scale.set(item.sx, item.sy, item.sz);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  private buildClouds() {
    const tex = this.cloudTexture();
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        opacity: 0.92,
      });
      const s = new THREE.Sprite(mat);
      s.position.set(-20 + i * 8.5, 10.5 + (i % 3) * 1.3, -6 - i * 8);
      s.scale.set(13 + (i % 3) * 2, 6.2, 1);
      this.scene.add(s);
      this.clouds.push(s);
      this.disposables.push(mat);
    }
    this.disposables.push(tex);
  }

  private buildCharacter() {
    const skin = new THREE.MeshStandardMaterial({ color: 0xe2a56e, roughness: 0.62 });
    const hairM = new THREE.MeshStandardMaterial({ color: 0x1b130f, roughness: 0.5 });
    const shirt = new THREE.MeshStandardMaterial({ color: 0x6f9838, roughness: 0.72 });
    const shorts = new THREE.MeshStandardMaterial({ color: 0x7a4e30, roughness: 0.76 });
    const boot = new THREE.MeshStandardMaterial({ color: 0x4a3122, roughness: 0.58 });
    const pack = new THREE.MeshStandardMaterial({ color: 0x5c703c, roughness: 0.7 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf7f4ef, roughness: 0.28 });
    const pupil = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.35 });
    const lip = new THREE.MeshStandardMaterial({ color: 0xb85a4a, roughness: 0.5 });
    this.disposables.push(skin, hairM, shirt, shorts, boot, pack, white, pupil, lip);

    const visual = new THREE.Group();
    const torso = new THREE.Group();
    visual.add(torso);

    const shirtMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.32, 4, 10), shirt);
    shirtMesh.position.y = 1.12;
    shirtMesh.castShadow = true;
    torso.add(shirtMesh);
    const shortMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.1, 3, 8), shorts);
    shortMesh.position.y = 0.9;
    shortMesh.castShadow = true;
    torso.add(shortMesh);

    const head = new THREE.Group();
    head.position.y = 1.5;
    torso.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), skin);
    skull.castShadow = true;
    head.add(skull);
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.232, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairM,
    );
    hairCap.position.y = 0.05;
    hairCap.rotation.x = -0.35;
    head.add(hairCap);
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), hairM);
    bang.position.set(0, 0.1, 0.12);
    bang.scale.set(1.2, 0.45, 0.65);
    head.add(bang);

    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), white);
      eye.position.set(sx * 0.078, 0.02, 0.185);
      head.add(eye);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), pupil);
      dot.position.set(sx * 0.078, 0.012, 0.222);
      head.add(dot);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.016, 0.02), hairM);
      brow.position.set(sx * 0.08, 0.095, 0.18);
      brow.rotation.z = sx * -0.25;
      head.add(brow);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), skin);
      ear.position.set(sx * 0.21, -0.01, 0);
      ear.scale.set(0.55, 1, 0.7);
      head.add(ear);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), skin);
    nose.position.set(0, -0.02, 0.205);
    nose.scale.set(0.85, 0.65, 0.8);
    head.add(nose);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.01, 6, 10, Math.PI), lip);
    smile.position.set(0, -0.085, 0.175);
    smile.rotation.z = Math.PI;
    smile.rotation.x = 0.15;
    head.add(smile);

    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.12), pack);
    backpack.position.set(0, 1.16, -0.18);
    backpack.castShadow = true;
    torso.add(backpack);

    const arm = (sx: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.28, 1.28, 0);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.2, 3, 6), skin);
      upper.position.y = -0.18;
      upper.castShadow = true;
      pivot.add(upper);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), skin);
      hand.position.y = -0.34;
      pivot.add(hand);
      visual.add(pivot);
      return pivot;
    };
    const leg = (sx: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.1, 0.86, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 3, 6), shorts);
      thigh.position.y = -0.16;
      thigh.castShadow = true;
      pivot.add(thigh);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.18, 3, 6), skin);
      shin.position.y = -0.38;
      shin.castShadow = true;
      pivot.add(shin);
      const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.12, 3, 6), boot);
      shoe.position.set(0, -0.56, 0.06);
      shoe.rotation.x = Math.PI / 2;
      shoe.castShadow = true;
      pivot.add(shoe);
      visual.add(pivot);
      return pivot;
    };

    this.visual = visual;
    this.torso = torso;
    this.armL = arm(-1);
    this.armR = arm(1);
    this.legL = leg(-1);
    this.legR = leg(1);
    this.runner.add(visual);
    this.runner.add(this.shadow);
    this.runner.rotation.y = Math.PI;
    visual.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(visual);
    this.baseY = -box.min.y;
    visual.position.y = this.baseY;
  }

  private buildPools() {
    const specs: { kind: Kind; n: number }[] = [
      { kind: "log", n: 6 },
      { kind: "rock", n: 6 },
      { kind: "cactus", n: 6 },
      { kind: "arch", n: 5 },
      { kind: "coin", n: 16 },
    ];
    for (const spec of specs) {
      for (let i = 0; i < spec.n; i++) {
        const made = this.makeObstacle(spec.kind);
        made.mesh.visible = false;
        this.scene.add(made.mesh);
        this.pool.push(made);
      }
    }
  }

  private makeObstacle(kind: Kind): Obstacle {
    if (kind === "log") {
      const mesh = this.makeLogMesh();
      return { kind, mesh, active: false, z: -200, y: 0, clear: 0.64, half: 0.4, resolved: true };
    }
    if (kind === "rock") {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0xb5683c, roughness: 0.88 });
      this.disposables.push(mat);
      for (const x of [-0.85, 0, 0.85]) {
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), mat);
        m.position.set(x, 0.42, (Math.abs(x) > 0 ? 0.08 : 0));
        m.scale.set(1, 0.85, 0.9);
        m.castShadow = true;
        g.add(m);
      }
      return { kind, mesh: g, active: false, z: -200, y: 0, clear: 0.95, half: 0.55, resolved: true };
    }
    if (kind === "cactus") {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0x6e8b3a, roughness: 0.7 });
      this.disposables.push(mat);
      for (const x of [-0.8, 0, 0.8]) {
        const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.7, 3, 6), mat);
        trunk.position.set(x, 0.55, 0);
        trunk.castShadow = true;
        g.add(trunk);
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.22, 2, 6), mat);
        arm.position.set(x - 0.22, 0.72, 0);
        arm.rotation.z = 1.1;
        arm.castShadow = true;
        g.add(arm);
      }
      return { kind, mesh: g, active: false, z: -200, y: 0, clear: 1.18, half: 0.4, resolved: true };
    }
    if (kind === "arch") {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0xc4723e, roughness: 0.86 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x8d4a2c, roughness: 0.9 });
      this.disposables.push(mat, dark);
      const pillar = new THREE.BoxGeometry(0.42, 1.12, 0.55);
      const left = new THREE.Mesh(pillar, mat);
      left.position.set(-1.05, 0.56, 0);
      left.castShadow = true;
      const right = new THREE.Mesh(pillar, mat);
      right.position.set(1.05, 0.56, 0);
      right.castShadow = true;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.36, 0.62), dark);
      lintel.position.y = 1.22;
      lintel.castShadow = true;
      g.add(left, right, lintel);
      return { kind, mesh: g, active: false, z: -200, y: 0, clear: ARCH_CLEAR, half: 0.4, resolved: true };
    }
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xf0c14a,
      roughness: 0.32,
      metalness: 0.55,
      emissive: 0xa86b12,
      emissiveIntensity: 0.4,
    });
    this.disposables.push(coinMat);
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 16), coinMat);
    coin.rotation.z = Math.PI / 2;
    coin.castShadow = true;
    return { kind, mesh: coin, active: false, z: -200, y: 0.86, clear: 0, half: 0.4, resolved: true };
  }

  private makeLogMesh() {
    const g = new THREE.Group();
    const bark = new THREE.MeshStandardMaterial({ color: 0x6a4128, roughness: 0.86 });
    const cut = new THREE.MeshStandardMaterial({ color: 0xc4a574, roughness: 0.7 });
    this.disposables.push(bark, cut);
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 2.7, 12), bark);
    log.rotation.z = Math.PI / 2;
    log.position.y = 0.3;
    log.castShadow = true;
    const end = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), cut);
    end.position.set(1.35, 0.3, 0);
    end.rotation.y = Math.PI / 2;
    g.add(log, end);
    return g;
  }

  private makeShadow() {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x3a2212,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.03;
    this.disposables.push(mat, mesh.geometry);
    return mesh;
  }

  private buildParticles() {
    const n = 90;
    const positions = new Float32Array(n * 3);
    this.particles = [];
    for (let i = 0; i < n; i++) {
      this.particles.push({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1 });
      positions[i * 3 + 1] = -50;
    }
    this.particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xe2b27a,
      size: 0.28,
      map: this.softCircle(),
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    });
    const points = new THREE.Points(this.particleGeo, mat);
    points.frustumCulled = false;
    this.scene.add(points);
    this.disposables.push(mat);
  }

  private skyMaterial() {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color("#5aa6e0") },
        mid: { value: new THREE.Color("#8ec8ef") },
        horizon: { value: new THREE.Color("#f6d7a8") },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vPos;
        uniform vec3 top;
        uniform vec3 mid;
        uniform vec3 horizon;
        void main() {
          float h = normalize(vPos).y;
          vec3 col = mix(horizon, mid, smoothstep(0.02, 0.22, h));
          col = mix(col, top, smoothstep(0.16, 0.72, h));
          gl_FragColor = vec4(col, 1.0);
          gl_FragColor.rgb = toneMapping(gl_FragColor.rgb);
          gl_FragColor = linearToOutputTexel(gl_FragColor);
        }
      `,
    });
    this.disposables.push(mat);
    return mat;
  }

  private makeGroundMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        scroll: { value: 0 },
        fogColor: { value: new THREE.Color("#f2d2a6") },
        fogNear: { value: 26 },
        fogFar: { value: 92 },
        sand: { value: new THREE.Color("#e0a15c") },
        sandLit: { value: new THREE.Color("#f0c48a") },
        shoulder: { value: new THREE.Color("#b56a3c") },
        dark: { value: new THREE.Color("#8a4e2c") },
      },
      vertexShader: `
        varying vec3 vW;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: `
        varying vec3 vW;
        uniform float scroll;
        uniform vec3 fogColor;
        uniform float fogNear;
        uniform float fogFar;
        uniform vec3 sand;
        uniform vec3 sandLit;
        uniform vec3 shoulder;
        uniform vec3 dark;
        ${NOISE_GLSL}
        void main() {
          float z = vW.z - scroll;
          float n = fbm(vec2(vW.x * 1.6, z * 0.55));
          float peb = noise(vec2(vW.x * 6.0, z * 3.2));
          float trail = smoothstep(2.15, 0.35, abs(vW.x));
          vec3 edge = mix(dark, shoulder, n);
          vec3 path = mix(sand, sandLit, n * 0.85 + peb * 0.15);
          vec3 col = mix(edge, path, trail);
          col *= 0.78 + 0.28 * peb;
          float dist = length(vW - cameraPosition);
          float f = smoothstep(fogNear, fogFar, dist);
          col = mix(col, fogColor, f);
          gl_FragColor = vec4(col, 1.0);
          gl_FragColor.rgb = toneMapping(gl_FragColor.rgb);
          gl_FragColor = linearToOutputTexel(gl_FragColor);
        }
      `,
    });
  }

  private makeWallMaterial() {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        scroll: { value: 0 },
        sunDir: { value: new THREE.Vector3(-0.45, 0.78, 0.28).normalize() },
        fogColor: { value: new THREE.Color("#f2d2a6") },
        fogNear: { value: 26 },
        fogFar: { value: 92 },
        dark: { value: new THREE.Color("#8a4328") },
        mid: { value: new THREE.Color("#d4844c") },
        lit: { value: new THREE.Color("#f2c08a") },
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: `
        varying vec3 vN;
        varying vec3 vW;
        uniform vec3 sunDir;
        uniform vec3 fogColor;
        uniform float fogNear;
        uniform float fogFar;
        uniform vec3 dark;
        uniform vec3 mid;
        uniform vec3 lit;
        uniform float scroll;
        ${NOISE_GLSL}
        void main() {
          float z = vW.z - scroll;
          float n = fbm(vec2(vW.y * 0.85, z * 0.22));
          float strata = sin(vW.y * 2.6 + n * 2.2) * 0.5 + 0.5;
          vec3 col = mix(dark, mid, strata);
          col = mix(col, lit, smoothstep(0.58, 0.92, n));
          vec3 nrm = normalize(vN);
          if (!gl_FrontFacing) nrm = -nrm;
          float ndl = clamp(dot(nrm, sunDir), 0.0, 1.0);
          col *= 0.46 + 0.72 * ndl;
          col += vec3(0.12, 0.06, 0.03) * (0.35 + 0.65 * clamp(nrm.y, 0.0, 1.0));
          float dist = length(vW - cameraPosition);
          col = mix(col, fogColor, smoothstep(fogNear, fogFar, dist));
          gl_FragColor = vec4(col, 1.0);
          gl_FragColor.rgb = toneMapping(gl_FragColor.rgb);
          gl_FragColor = linearToOutputTexel(gl_FragColor);
        }
      `,
    });
  }

  private cloudTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const g = c.getContext("2d")!;
    const puff = (x: number, y: number, r: number) => {
      const rad = g.createRadialGradient(x, y, 0, x, y, r);
      rad.addColorStop(0, "rgba(255,250,240,0.95)");
      rad.addColorStop(1, "rgba(255,250,240,0)");
      g.fillStyle = rad;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    puff(90, 70, 36);
    puff(128, 62, 48);
    puff(168, 72, 34);
    puff(112, 80, 28);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private softCircle() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d")!;
    const rad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    rad.addColorStop(0, "rgba(255,255,255,1)");
    rad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = rad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const data = JSON.parse(raw) as { highScore?: number };
        if (typeof data.highScore === "number" && Number.isFinite(data.highScore)) this.high = data.highScore;
      }
      this.audio.setMuted(localStorage.getItem("endless-runner:mute") === "1");
    } catch {
      /* ignore */
    }
  }

  private save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, highScore: this.high }));
    } catch {
      /* ignore */
    }
  }
}

declare global {
  interface Window {
    __runner?: Runner;
    __ready?: boolean;
  }
}
