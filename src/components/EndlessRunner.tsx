import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Volume2, VolumeX } from "lucide-react";
import titlePlate from "@/assets/title-plate.webp";
import type { Phase, RunnerState } from "@/game/engine";

function formatScore(n: number) {
  return Math.max(0, Math.floor(n)).toLocaleString("en-US");
}

export function EndlessRunner() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLElement>(null);
  const gameRef = useRef<import("@/game/engine").Runner | null>(null);
  const ptr = useRef<{ y: number } | null>(null);
  const [phase, setPhase] = useState<Phase>("title");
  const [score, setScore] = useState(0);
  const [high, setHigh] = useState(0);
  const [mult, setMult] = useState(1);
  const [bestStreak, setBestStreak] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [heat, setHeat] = useState(0);
  const [muted, setMuted] = useState(false);
  const [hint, setHint] = useState(false);
  const [runs, setRuns] = useState(0);
  const [graphicsError, setGraphicsError] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    let dead = false;
    let runner: import("@/game/engine").Runner | null = null;
    const pending = { start: false };
    void import("@/game/engine").then(({ Runner }) => {
      if (dead) return;
      const apply = (s: RunnerState) => {
        setPhase(s.phase);
        setScore(s.score);
        setHigh(s.high);
        setMult(s.mult);
        setBestStreak(s.bestStreak);
        setNewBest(s.newBest);
        setHeat(s.heat);
        setMuted(s.muted);
      };
      try {
        runner = new Runner({ canvas, root, onChange: apply });
        gameRef.current = runner;
        if (pending.start) runner.start();
      } catch (error) {
        console.error("[Endless Runner] Unable to initialize WebGL:", error);
        if (!dead) setGraphicsError(true);
      }
    }).catch((error: unknown) => {
      console.error("[Endless Runner] Unable to load the game engine:", error);
      if (!dead) setGraphicsError(true);
    });
    const queued = (root as HTMLElement & { __queueStart?: () => void });
    queued.__queueStart = () => {
      if (runner) runner.start();
      else pending.start = true;
    };
    return () => {
      dead = true;
      runner?.destroy();
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    setHint(true);
    const t = window.setTimeout(() => setHint(false), 3200);
    return () => window.clearTimeout(t);
  }, [phase, runs]);

  useEffect(() => {
    if (phase !== "dying") return;
    rootRef.current?.classList.add("is-hurt");
    const t = window.setTimeout(() => rootRef.current?.classList.remove("is-hurt"), 240);
    return () => window.clearTimeout(t);
  }, [phase]);

  function begin() {
    const root = rootRef.current as (HTMLElement & { __queueStart?: () => void }) | null;
    if (gameRef.current) {
      if (gameRef.current.getState().phase === "title") {
        setRuns((n) => n + 1);
        gameRef.current.start();
      }
      return;
    }
    root?.__queueStart?.();
    setRuns((n) => n + 1);
  }

  const showHud = phase === "playing" || phase === "dying";

  return (
    <main
      ref={rootRef}
      className="game"
      style={{ ["--heat" as string]: String(heat) }}
    >
      {graphicsError ? (
        <div className="graphics-error" role="alert">
          <h1>3D graphics unavailable</h1>
          <p>This browser or device could not start WebGL. Try enabling hardware acceleration or opening the game in a supported browser.</p>
        </div>
      ) : null}
      <canvas
        ref={canvasRef}
        className="game-canvas"
        aria-label="Endless runner canyon"
        onPointerDown={(e) => {
          if (phase !== "playing") return;
          ptr.current = { y: e.clientY };
        }}
        onPointerUp={(e) => {
          if (!ptr.current || phase !== "playing") return;
          const dy = e.clientY - ptr.current.y;
          ptr.current = null;
          if (dy > 42) gameRef.current?.slide();
          else gameRef.current?.jump();
        }}
      />
      <div className="vignette" />
      <div className="flash" />

      <div className={phase === "title" ? "plate" : "plate plate-hide"} onPointerDown={begin}>
        <img className="plate-blur" src={titlePlate} alt="" />
        <div className="plate-frame">
          <img className="plate-sharp" src={titlePlate} alt="" />
          <h1 className="visually-hidden">Endless Runner</h1>
          <button
            type="button"
            className="start-pill"
            onPointerDown={(e) => {
              e.stopPropagation();
              begin();
            }}
          >
            Tap or space
          </button>
        </div>
        <p className="how">Jump the logs and rocks. Slide under stone arches. The canyon only gets faster.</p>
      </div>

      {showHud ? (
        <div className="hud">
          <div className={newBest ? "hud-score is-best" : "hud-score"}>
            <span className="hud-label">Score</span>
            <span className="hud-num">{formatScore(score)}</span>
            {mult > 1 ? (
              <span className="combo">
                <b>x{mult}</b> combo
              </span>
            ) : null}
          </div>
          <div className="hud-best">
            <span className="hud-label">Best</span>
            <span className="hud-num hud-num-sm">{formatScore(high)}</span>
            <button
              type="button"
              className="mute"
              aria-label={muted ? "Unmute" : "Mute"}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                gameRef.current?.toggleMute();
              }}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
          </div>
        </div>
      ) : null}

      {hint && phase === "playing" ? <p className="hint">Space to jump · down to slide</p> : null}

      {phase === "playing" ? (
        <div className="touchbar">
          <button
            type="button"
            className="touch"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              gameRef.current?.slide();
            }}
          >
            <ChevronDown />
            Slide
          </button>
          <button
            type="button"
            className="touch"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              gameRef.current?.jump();
            }}
          >
            <ChevronUp />
            Jump
          </button>
        </div>
      ) : null}

      {phase === "over" ? (
        <div className="over" role="dialog" aria-label="Run over">
          <div className="over-card">
            {newBest ? <p className="kicker kicker-hot">New best</p> : <p className="kicker">Run over</p>}
            <h2 className="over-title">Wiped out</h2>
            <p className="over-score">{formatScore(score)}</p>
            <div className="over-stats">
              <div>
                <span>Combo</span>
                <strong>x{Math.max(1, mult)}</strong>
              </div>
              <div>
                <span>Best</span>
                <strong>{formatScore(high)}</strong>
              </div>
              <div>
                <span>Streak</span>
                <strong>{bestStreak}</strong>
              </div>
            </div>
            <button
              type="button"
              className="run-again"
              onClick={() => {
                setRuns((n) => n + 1);
                gameRef.current?.restart();
              }}
            >
              Run again
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
