export class RunnerAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private windGain: GainNode | null = null;
  muted = false;

  unlock() {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      const ctx = new AC();
      this.ctx = ctx;
      const master = ctx.createGain();
      const sfx = ctx.createGain();
      master.gain.value = 0.85;
      sfx.gain.value = 1;
      sfx.connect(master);
      master.connect(ctx.destination);
      this.master = master;
      this.sfx = sfx;
      this.makeWind(ctx, sfx);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    this.applyMute();
  }

  destroy() {
    const ctx = this.ctx;
    this.ctx = null;
    this.master = null;
    this.sfx = null;
    this.windGain = null;
    if (ctx && ctx.state !== "closed") {
      void ctx.close().catch(() => {
        // The browser may already have closed the context during page teardown.
      });
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.applyMute();
    return this.muted;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.applyMute();
  }

  resume() {
    if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume();
  }

  jump() {
    this.tone(320 + Math.random() * 40, 520, 0.12, "sine", 0.12);
  }

  land() {
    this.noise(0.09, 180, 0.16);
    this.tone(110, 70, 0.1, "sine", 0.1);
  }

  slide() {
    this.noise(0.16, 900, 0.08);
    this.tone(180, 120, 0.12, "triangle", 0.05);
  }

  coin() {
    const base = 760 + Math.random() * 80;
    this.tone(base, base, 0.06, "sine", 0.07);
    this.tone(base * 1.5, base * 1.5, 0.08, "triangle", 0.05, 0.05);
  }

  near() {
    this.tone(540, 880, 0.14, "triangle", 0.08);
  }

  crash() {
    this.noise(0.28, 240, 0.28);
    this.tone(160, 50, 0.32, "sawtooth", 0.08);
  }

  step() {
    this.noise(0.035, 500 + Math.random() * 400, 0.035);
  }

  wind(amount: number) {
    if (!this.windGain || !this.ctx) return;
    const target = this.muted ? 0 : 0.012 + amount * 0.05;
    this.windGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.2);
  }

  private applyMute() {
    if (!this.master || !this.ctx) return;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
  }

  private makeWind(ctx: AudioContext, bus: GainNode) {
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    src.start();
    this.windGain = gain;
  }

  private tone(
    from: number,
    to: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ) {
    const ctx = this.ctx;
    const bus = this.sfx;
    if (!ctx || !bus) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, freq: number, vol: number) {
    const ctx = this.ctx;
    const bus = this.sfx;
    if (!ctx || !bus) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    src.start(t);
    src.stop(t + dur + 0.02);
  }
}
