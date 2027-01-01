import { QuestCategory } from './gameData';

// Procedural Web Audio API sound effects + 3 switchable music tracks
// (zero external MP3/WAV files)

export type MusicTrackId = 'bossa' | 'circus' | 'sloopjazz' | 'leasebak';

export const MUSIC_TRACK_LABELS: Record<MusicTrackId, string> = {
  bossa: 'Bossa',
  circus: 'Circus',
  sloopjazz: 'Sloopjazz',
  leasebak: 'Leasebak',
};

interface NoteStep {
  melody: number | null;
  bass: number | null;
  hat?: boolean;
  chord?: number;
}

// Track 1: Relaxed, longer 32-step Amsterdam waiting-room bossa (less fatiguing!)
const BOSSA_PATTERN: NoteStep[] = [
  { melody: 523.25, bass: 130.81, hat: true },
  { melody: null, bass: null, hat: false },
  { melody: 659.25, bass: 196.0, hat: true },
  { melody: null, bass: null, hat: false },
  { melody: 783.99, bass: 146.83, hat: true },
  { melody: 659.25, bass: null, hat: false },
  { melody: null, bass: 196.0, hat: true },
  { melody: 587.33, bass: null, hat: false },
  { melody: 698.46, bass: 174.61, hat: true },
  { melody: null, bass: null, hat: false },
  { melody: 659.25, bass: 130.81, hat: true },
  { melody: 523.25, bass: null, hat: false },
  { melody: 587.33, bass: 196.0, hat: true },
  { melody: null, bass: null, hat: false },
  { melody: 493.88, bass: 146.83, hat: true },
  { melody: null, bass: null, hat: false },
  // Bar 2 gentle resolution
  { melody: 523.25, bass: 130.81, hat: true },
  { melody: 587.33, bass: null, hat: false },
  { melody: 659.25, bass: 196.0, hat: true },
  { melody: 783.99, bass: null, hat: false },
  { melody: 880.0, bass: 220.0, hat: true },
  { melody: null, bass: null, hat: false },
  { melody: 783.99, bass: 164.81, hat: true },
  { melody: 659.25, bass: null, hat: false },
  { melody: 587.33, bass: 174.61, hat: true },
  { melody: null, bass: null, hat: false },
  { melody: 523.25, bass: 196.0, hat: true },
  { melody: null, bass: null, hat: false },
  { melody: 493.88, bass: 196.0, hat: true },
  { melody: null, bass: null, hat: false },
  { melody: 523.25, bass: 130.81, hat: true },
  { melody: null, bass: null, hat: false },
];

// Track 2: Goofy upbeat circus/arcade trailer theme
const CIRCUS_PATTERN: NoteStep[] = [
  { melody: 523.25, bass: 130.81, hat: true },
  { melody: 587.33, bass: null, hat: true },
  { melody: 659.25, bass: 196.0, hat: true },
  { melody: 783.99, bass: null, hat: true },
  { melody: 880.0, bass: 174.61, hat: true },
  { melody: 783.99, bass: null, hat: false },
  { melody: 659.25, bass: 130.81, hat: true },
  { melody: 523.25, bass: 196.0, hat: true },
  { melody: 587.33, bass: 146.83, hat: true },
  { melody: 740.0, bass: null, hat: true },
  { melody: 880.0, bass: 196.0, hat: true },
  { melody: 987.77, bass: null, hat: true },
  { melody: 1046.5, bass: 130.81, hat: true },
  { melody: 783.99, bass: null, hat: false },
  { melody: 659.25, bass: 196.0, hat: true },
  { melody: 587.33, bass: 196.0, hat: true },
];

// Track 3: Sneaky funky Dutch "Sloopjazz" bass-groove (for storming the ALV!)
const SLOOPJAZZ_PATTERN: NoteStep[] = [
  { melody: 293.66, bass: 110.0, hat: true, chord: 220.0 },
  { melody: null, bass: null, hat: true },
  { melody: 349.23, bass: 130.81, hat: false },
  { melody: 329.63, bass: null, hat: true },
  { melody: null, bass: 146.83, hat: true, chord: 261.63 },
  { melody: 392.0, bass: null, hat: false },
  { melody: 349.23, bass: 130.81, hat: true },
  { melody: null, bass: null, hat: false },
  { melody: 440.0, bass: 110.0, hat: true, chord: 246.94 },
  { melody: null, bass: 123.47, hat: true },
  { melody: 392.0, bass: 130.81, hat: false },
  { melody: 349.23, bass: null, hat: true },
  { melody: 329.63, bass: 98.0, hat: true, chord: 220.0 },
  { melody: null, bass: null, hat: false },
  { melody: 261.63, bass: 110.0, hat: true },
  { melody: null, bass: 123.47, hat: false },
];

// Track 4: Ridiculous V8-leasebak synth-rock for cinematic joyrides.
const LEASEBAK_PATTERN: NoteStep[] = [
  { melody: 164.81, bass: 82.41, hat: true, chord: 329.63 },
  { melody: null, bass: null, hat: true },
  { melody: 196.0, bass: 98.0, hat: false },
  { melody: 164.81, bass: null, hat: true },
  { melody: 220.0, bass: 110.0, hat: true, chord: 440.0 },
  { melody: null, bass: 82.41, hat: false },
  { melody: 196.0, bass: 98.0, hat: true },
  { melody: 146.83, bass: 73.42, hat: true, chord: 293.66 },
  { melody: 164.81, bass: 82.41, hat: true },
  { melody: 246.94, bass: 123.47, hat: false },
  { melody: 220.0, bass: 110.0, hat: true },
  { melody: null, bass: null, hat: true },
  { melody: 196.0, bass: 98.0, hat: true, chord: 392.0 },
  { melody: 164.81, bass: 82.41, hat: false },
  { melody: 146.83, bass: 73.42, hat: true },
  { melody: null, bass: null, hat: true },
];

const TRACK_CONFIG: Record<MusicTrackId, { pattern: NoteStep[]; stepMs: number }> = {
  bossa: { pattern: BOSSA_PATTERN, stepMs: 240 },
  circus: { pattern: CIRCUS_PATTERN, stepMs: 178 },
  sloopjazz: { pattern: SLOOPJAZZ_PATTERN, stepMs: 210 },
  leasebak: { pattern: LEASEBAK_PATTERN, stepMs: 145 },
};

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private stepIndex = 0;
  private engineOscs: OscillatorNode[] = [];
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private unlocked = false;
  private unlockBound = false;
  public currentTrack: MusicTrackId = 'bossa';
  public muted = false;
  public musicPlaying = false;

  constructor() {
    this.bindUnlockListeners();
  }

  private bindUnlockListeners(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart', 'click'];
    const onGesture = () => {
      this.unlocked = true;
      for (const evt of events) {
        window.removeEventListener(evt, onGesture, true);
      }
      if (!this.muted) {
        this.ensureContext();
      }
    };
    for (const evt of events) {
      window.addEventListener(evt, onGesture, { capture: true, passive: true });
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || !this.unlocked) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public isAudioUnlocked(): boolean {
    return this.unlocked && !!this.ctx && this.ctx.state === 'running';
  }

  private playMusicStep() {
    if (this.muted || !this.musicPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const { pattern } = TRACK_CONFIG[this.currentTrack];
    const step = pattern[this.stepIndex % pattern.length];
    this.stepIndex = (this.stepIndex + 1) % pattern.length;
    const now = ctx.currentTime;

    if (step.melody) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type =
        this.currentTrack === 'circus'
          ? 'square'
          : this.currentTrack === 'sloopjazz' || this.currentTrack === 'leasebak'
          ? 'sawtooth'
          : 'triangle';
      osc.frequency.setValueAtTime(step.melody, now);
      if (
        this.currentTrack === 'circus' ||
        this.currentTrack === 'sloopjazz' ||
        this.currentTrack === 'leasebak'
      ) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(
          this.currentTrack === 'sloopjazz' ? 1200 : this.currentTrack === 'leasebak' ? 950 : 1850,
          now
        );
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(
          this.currentTrack === 'sloopjazz' ? 0.032 : this.currentTrack === 'leasebak' ? 0.04 : 0.034,
          now + 0.012
        );
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.032, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain);
      }
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    if (step.bass) {
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = this.currentTrack === 'sloopjazz' || this.currentTrack === 'leasebak' ? 'triangle' : 'sine';
      bassOsc.frequency.setValueAtTime(step.bass, now);
      bassGain.gain.setValueAtTime(0.001, now);
      bassGain.gain.linearRampToValueAtTime(
        this.currentTrack === 'sloopjazz' ? 0.068 : this.currentTrack === 'leasebak' ? 0.075 : 0.048,
        now + 0.012
      );
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      bassOsc.connect(bassGain);
      bassGain.connect(ctx.destination);
      bassOsc.start(now);
      bassOsc.stop(now + 0.26);
    }

    if (step.chord) {
      const chordOsc = ctx.createOscillator();
      const chordGain = ctx.createGain();
      chordOsc.type = 'triangle';
      chordOsc.frequency.setValueAtTime(step.chord, now);
      chordGain.gain.setValueAtTime(0.02, now);
      chordGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      chordOsc.connect(chordGain);
      chordGain.connect(ctx.destination);
      chordOsc.start(now);
      chordOsc.stop(now + 0.13);
    }

    if (step.hat) {
      const hatOsc = ctx.createOscillator();
      const hatGain = ctx.createGain();
      hatOsc.type = 'square';
      hatOsc.frequency.setValueAtTime(this.currentTrack === 'circus' ? 3600 : 4400, now);
      hatOsc.frequency.exponentialRampToValueAtTime(1900, now + 0.025);
      hatGain.gain.setValueAtTime(0.007, now);
      hatGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.028);
      hatOsc.connect(hatGain);
      hatGain.connect(ctx.destination);
      hatOsc.start(now);
      hatOsc.stop(now + 0.032);
    }
  }

  public startTrack(track: MusicTrackId) {
    if (typeof window === 'undefined') return;
    if (this.currentTrack === track && this.musicPlaying && this.musicTimer !== null) {
      this.ensureContext();
      return;
    }
    this.stopMusic();
    this.currentTrack = track;
    this.stepIndex = 0;
    this.musicPlaying = true;
    this.ensureContext();
    this.playMusicStep();
    this.musicTimer = window.setInterval(() => {
      this.playMusicStep();
    }, TRACK_CONFIG[track].stepMs);
  }

  public startIntroMusic() {
    this.startTrack('circus');
  }

  public startMusic() {
    this.startTrack(this.currentTrack === 'circus' ? 'bossa' : this.currentTrack);
  }

  public cycleTrack(): MusicTrackId {
    const order: MusicTrackId[] = ['bossa', 'sloopjazz', 'circus', 'leasebak'];
    const next = order[(order.indexOf(this.currentTrack) + 1) % order.length];
    this.startTrack(next);
    return next;
  }

  public stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public toggleMusic(): boolean {
    if (this.musicPlaying) {
      this.stopMusic();
    } else {
      this.startTrack(this.currentTrack);
    }
    return this.musicPlaying;
  }

  /** Starts a continuous, speed-reactive engine hum for the drivable lease car. */
  public startEngine() {
    if (typeof window === 'undefined' || this.engineOscs.length > 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const rumble = ctx.createOscillator();
    rumble.type = 'sawtooth';
    rumble.frequency.setValueAtTime(52, now);
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(26, now);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(360, now);
    filter.Q.setValueAtTime(3.2, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.setTargetAtTime(0.025, now, 0.08);
    rumble.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    rumble.start(now);
    sub.start(now);
    this.engineOscs = [rumble, sub];
    this.engineGain = gain;
    this.engineFilter = filter;
  }

  /** Maps 0..1 speed and -1..1 throttle onto a comically over-serious engine note. */
  public updateEngine(speed01: number, throttle: number) {
    if (!this.engineGain || this.engineOscs.length < 2 || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.muted) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.04);
      return;
    }
    const clampedSpeed = Math.max(0, Math.min(1, speed01));
    const throttlePush = Math.max(0, Math.min(1, throttle));
    const frequency = 46 + clampedSpeed * 118 + throttlePush * 17;
    this.engineOscs[0].frequency.setTargetAtTime(frequency, now, 0.055);
    this.engineOscs[1].frequency.setTargetAtTime(frequency * 0.5, now, 0.07);
    this.engineFilter?.frequency.setTargetAtTime(
      280 + clampedSpeed * 1300 + throttlePush * 180,
      now,
      0.09
    );
    this.engineGain.gain.setTargetAtTime(
      0.022 + clampedSpeed * 0.05 + throttlePush * 0.012,
      now,
      0.07
    );
  }

  /** Stops the engine hum and releases its oscillators. */
  public stopEngine() {
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.engineOscs.forEach((osc) => {
        try {
          osc.stop(now + 0.32);
        } catch {
          // The oscillator was already stopped by an earlier cleanup.
        }
      });
    }
    this.engineOscs = [];
    this.engineGain = null;
    this.engineFilter = null;
  }

  /** Two-note horn of a lease car that has never once used its indicator. */
  public playCarHorn() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [
      [0, 0.14],
      [0.21, 0.24],
    ].forEach(([offset, duration]) => {
      [392, 494].forEach((frequency) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(frequency, now + offset);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.linearRampToValueAtTime(0.055, now + offset + 0.012);
        gain.gain.setValueAtTime(0.055, now + offset + duration - 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + duration + 0.02);
      });
    });
  }

  public playWackyPop(high = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = high ? 520 : 340;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playSeagullSquawk() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(1650, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.24);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playDrill() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(290, now + 0.1);
    osc.frequency.linearRampToValueAtTime(170, now + 0.16);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playBossHit() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.035;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playJump() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playCollect(category: QuestCategory) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (category === 'dakinspectie') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.06);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (category === 'verhaal') {
      [440, 554.37, 659.25, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + idx * 0.05;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    } else {
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.055;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.09, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }
  }

  public playHit() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.24);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playVictory() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.46);
    });
  }

  public playTick(pitch = 620) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.25, now + 0.04);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playBoing() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.45);
    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(48, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(ctx.destination);
    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.5);
    osc.stop(now + 0.5);
  }

  public playRecordScratch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.1);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.17);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.34);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playSlideWhistle(up = true) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(up ? 320 : 1480, now);
    osc.frequency.exponentialRampToValueAtTime(up ? 1560 : 290, now + 0.38);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playRubberStamp() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);

    const clack = ctx.createOscillator();
    const clackGain = ctx.createGain();
    clack.type = 'triangle';
    clack.frequency.setValueAtTime(980, now);
    clack.frequency.exponentialRampToValueAtTime(220, now + 0.08);
    clackGain.gain.setValueAtTime(0.12, now);
    clackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    clack.connect(clackGain);
    clackGain.connect(ctx.destination);
    clack.start(now);
    clack.stop(now + 0.1);
  }

  public playFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const seq: [number, number, number][] = [
      [392.0, 0, 0.1],
      [523.25, 0.1, 0.1],
      [659.25, 0.2, 0.1],
      [783.99, 0.3, 0.22],
      [659.25, 0.54, 0.1],
      [1046.5, 0.64, 0.42],
    ];
    seq.forEach(([freq, offset, dur]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, now + offset);
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.085, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    });
  }

  public playCoffeeSip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playSplash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }
}

export const gameAudio = new GameAudioEngine();
