// Procedural Web Audio API Foley & Sovereign Cathedral Soundtrack for Trinity TØG
// Zero external audio files — 100% real-time Web Audio synthesis

export type BackgroundMusicMood = 'menu' | 'story' | 'playing' | 'paused';

interface ProgressionBar {
  bass: number;
  chord: number[];
  arp: number[];
}

// D Dorian / Neo-Gothic Citadel Harmonic Progression (Hz)
const CITADEL_PROGRESSION: ProgressionBar[] = [
  { bass: 73.42, chord: [146.83, 220.0, 261.63, 349.23], arp: [293.66, 440.0, 523.25, 440.0] }, // Dm7
  { bass: 58.27, chord: [116.54, 174.61, 220.0, 293.66], arp: [293.66, 349.23, 440.0, 349.23] }, // Bbmaj7
  { bass: 65.41, chord: [130.81, 196.0, 246.94, 329.63], arp: [261.63, 392.0, 493.88, 392.0] }, // Cmaj7
  { bass: 55.0,  chord: [110.0, 164.81, 220.0, 329.63], arp: [220.0, 329.63, 440.0, 329.63] },  // Am
];

class WizardSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbBus: GainNode | null = null;
  private muted: boolean = false;
  private combatAudioEnabled: boolean = true;
  private cinematicAudioEnabled: boolean = true;
  private masterVolume: number = 0.85;
  private musicVolume: number = 0.85;
  private storyMusicVolume: number = 0.85;
  private sfxVolume: number = 0.90;
  private ambienceVolume: number = 0.65;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private bgmBusGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceRunning: boolean = false;

  // Continuous Background Score Scheduler
  private bgmRunning: boolean = false;
  private bgmMood: BackgroundMusicMood = 'menu';
  private bgmTimerId: number | null = null;
  private bgmStepIndex: number = 0;
  private bgmBarIndex: number = 0;
  private bgmDroneOscs: OscillatorNode[] = [];
  private unlockBound: boolean = false;

  constructor() {
    try {
      const saved = localStorage.getItem('wizard_chess_muted');
      if (saved === '1') this.muted = true;
    } catch {
      // ignore storage errors
    }
    this.bindAutoUnlock();
  }

  private bindAutoUnlock() {
    if (typeof window === 'undefined' || this.unlockBound) return;
    this.unlockBound = true;
    const unlock = () => {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'running') {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('touchstart', unlock);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setCombatAudioEnabled(enabled: boolean) {
    this.combatAudioEnabled = Boolean(enabled);
    this.syncGains();
  }

  public setCinematicAudioEnabled(enabled: boolean) {
    this.cinematicAudioEnabled = Boolean(enabled);
    this.syncGains();
  }

  public setMusicMode(mood: BackgroundMusicMood) {
    const next: BackgroundMusicMood =
      mood === 'story' || mood === 'playing' || mood === 'paused' ? mood : 'menu';
    if (this.bgmMood === next) return;
    this.bgmMood = next;
    this.syncGains();
  }

  public setVolumes(
    masterPct: number,
    sfxPct: number,
    ambiencePct: number,
    musicPct?: number,
    storyMusicPct?: number
  ) {
    this.masterVolume = Math.max(0, Math.min(1, masterPct / 100));
    this.sfxVolume = Math.max(0, Math.min(1, sfxPct / 100));
    this.ambienceVolume = Math.max(0, Math.min(1, ambiencePct / 100));
    if (typeof musicPct === 'number') {
      this.musicVolume = Math.max(0, Math.min(1, musicPct / 100));
    }
    if (typeof storyMusicPct === 'number') {
      this.storyMusicVolume = Math.max(0, Math.min(1, storyMusicPct / 100));
    }
    this.syncGains();
  }

  private syncGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.08);
    }
    const activeMusicVol = this.bgmMood === 'story' ? this.storyMusicVolume : this.musicVolume;
    if (this.musicGain) {
      const cueActive = this.bgmMood !== 'story' || this.cinematicAudioEnabled;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(
        cueActive ? activeMusicVol : 0,
        now,
        0.08
      );
    }
    if (this.bgmBusGain && this.bgmFilter) {
      const moodGain =
        this.bgmMood === 'paused'
          ? 0.28
          : this.bgmMood === 'story'
            ? (this.cinematicAudioEnabled ? 0.56 : 0)
            : this.bgmMood === 'playing'
              ? 0.62
              : 0.78;
      const targetFilter =
        this.bgmMood === 'paused'
          ? 340
          : this.bgmMood === 'story'
            ? 1450
            : this.bgmMood === 'playing'
              ? 1650
              : 2250;
      this.bgmBusGain.gain.cancelScheduledValues(now);
      this.bgmBusGain.gain.setTargetAtTime(this.muted ? 0 : activeMusicVol * moodGain, now, 0.25);
      this.bgmFilter.frequency.cancelScheduledValues(now);
      this.bgmFilter.frequency.setTargetAtTime(targetFilter, now, 0.35);
    }
    if (this.sfxGain) {
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(this.combatAudioEnabled ? this.sfxVolume : 0, now, 0.08);
    }
    if (this.ambienceGain) {
      this.ambienceGain.gain.cancelScheduledValues(now);
      this.ambienceGain.gain.setTargetAtTime(this.muted ? 0 : 0.042 * this.ambienceVolume, now, 0.22);
    }
  }

  public setMuted(mute: boolean): boolean {
    this.muted = Boolean(mute);
    try {
      localStorage.setItem('wizard_chess_muted', this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    this.syncGains();
    return this.muted;
  }

  public toggleMute(): boolean {
    const next = this.setMuted(!this.muted);
    if (!next) {
      this.ensureContext();
      this.playSelect();
    }
    return next;
  }

  public startAmbientAudio() {
    if (this.muted) return;
    this.ensureContext();
    this.syncGains();
  }

  private getSfxOutput(): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    return this.sfxGain || ctx.destination;
  }

  private createCathedralImpulseBuffer(ctx: AudioContext): AudioBuffer {
    const duration = 2.6;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * duration);
    const buffer = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 2.75);
        data[i] = (Math.random() * 2 - 1) * decay * 0.48;
      }
    }
    return buffer;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.cinematicAudioEnabled ? this.musicVolume : 0;
      this.musicGain.connect(this.masterGain);

      // Stereo Cathedral Convolution Reverb Bus for background soundtrack depth
      this.reverbConvolver = this.ctx.createConvolver();
      this.reverbConvolver.buffer = this.createCathedralImpulseBuffer(this.ctx);
      this.reverbBus = this.ctx.createGain();
      this.reverbBus.gain.value = 0.42;
      this.reverbConvolver.connect(this.reverbBus);
      this.reverbBus.connect(this.masterGain);

      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.value = 2100;
      this.bgmFilter.Q.value = 0.7;

      this.bgmBusGain = this.ctx.createGain();
      this.bgmBusGain.gain.value = this.muted ? 0 : this.musicVolume * 0.78;
      this.bgmFilter.connect(this.bgmBusGain);
      this.bgmBusGain.connect(this.masterGain);
      this.bgmBusGain.connect(this.reverbConvolver);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.combatAudioEnabled ? this.sfxVolume : 0;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    if (!this.ambienceRunning && !this.muted) {
      this.startAmbience();
    }
    if (!this.bgmRunning && !this.muted) {
      this.startBackgroundMusic();
    }
    return this.ctx;
  }

  private startAmbience() {
    if (!this.ctx || !this.noiseBuffer || this.ambienceRunning) return;
    this.ambienceRunning = true;
    try {
      // 1. Stone Cathedral Hall air draft & deep stone resonance
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 140;
      filter.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.042 * this.ambienceVolume;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain || this.ctx.destination);
      src.start();
      this.ambienceGain = gain;
    } catch {
      this.ambienceRunning = false;
    }
  }

  private startBackgroundMusic() {
    if (!this.ctx || !this.bgmFilter || this.bgmRunning) return;
    this.bgmRunning = true;

    try {
      // Subtle warm Cathedral Pedal Organ Drone (D1 36.71Hz + D2 73.42Hz + A2 110Hz)
      const droneDefs = [
        { freq: 36.71, type: 'sine' as OscillatorType, amp: 0.045 },
        { freq: 73.42, type: 'triangle' as OscillatorType, amp: 0.032 },
        { freq: 110.0, type: 'sine' as OscillatorType, amp: 0.022 },
      ];
      this.bgmDroneOscs = [];
      for (const d of droneDefs) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = d.type;
        osc.frequency.value = d.freq;
        g.gain.value = d.amp;
        osc.connect(g);
        g.connect(this.bgmFilter);
        osc.start();
        this.bgmDroneOscs.push(osc);
      }

      // Continuous Bar-by-Bar Citadel Score Scheduler (every 875ms beat = ~68.5 BPM)
      const triggerBeat = () => {
        if (!this.ctx || !this.bgmFilter || this.muted || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        const bar = CITADEL_PROGRESSION[this.bgmBarIndex % CITADEL_PROGRESSION.length];
        const beat = this.bgmStepIndex % 4;

        // Beat 0: Deep Bowed Contrabass / Organ Pad Swell across entire 3.5s bar
        if (beat === 0) {
          this.scheduleCitadelPadChord(bar, now, 3.55);
        }

        // Subtle Strategic Harp / Celesta / Steel-String Arpeggio on beats 0..3 (dimmed during dialogue-heavy pauses)
        if (this.bgmMood !== 'paused') {
          const noteFreq = bar.arp[beat];
          const isAccent = beat === 0 || beat === 2;
          const level =
            this.bgmMood === 'menu'
              ? (isAccent ? 0.032 : 0.022)
              : this.bgmMood === 'playing'
                ? (isAccent ? 0.024 : 0.016)
                : 0.018;
          this.scheduleCitadelPluck(noteFreq, now, level);
        }

        // Distant War-Citadel Heartbeat Timpani pulse during live battle & dramatic story moments
        if ((this.bgmMood === 'playing' || this.bgmMood === 'story') && (beat === 0 || beat === 2)) {
          this.scheduleSoftCitadelPulse(bar.bass, now, beat === 0 ? 0.048 : 0.028);
        }

        this.bgmStepIndex++;
        if (this.bgmStepIndex % 4 === 0) {
          this.bgmBarIndex = (this.bgmBarIndex + 1) % CITADEL_PROGRESSION.length;
        }
      };

      triggerBeat();
      this.bgmTimerId = window.setInterval(triggerBeat, 875);
      this.syncGains();
    } catch {
      this.bgmRunning = false;
    }
  }

  private scheduleCitadelPadChord(bar: ProgressionBar, startTime: number, durationSec: number) {
    if (!this.ctx || !this.bgmFilter) return;
    bar.chord.forEach((freq, idx) => {
      if (!this.ctx || !this.bgmFilter) return;
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      // Slight dual-detuned saw/triangle string ensemble
      oscA.type = idx === 0 ? 'triangle' : 'sawtooth';
      oscB.type = 'sine';
      oscA.frequency.setValueAtTime(freq * 0.9985, startTime);
      oscB.frequency.setValueAtTime(freq * 1.0018, startTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, startTime);
      filter.frequency.linearRampToValueAtTime(920, startTime + durationSec * 0.45);
      filter.frequency.linearRampToValueAtTime(460, startTime + durationSec);

      const peak = (idx === 0 ? 0.028 : 0.018) / Math.sqrt(idx + 1);
      env.gain.setValueAtTime(0.0005, startTime);
      env.gain.linearRampToValueAtTime(peak, startTime + 0.85);
      env.gain.setValueAtTime(peak * 0.9, startTime + durationSec - 0.9);
      env.gain.exponentialRampToValueAtTime(0.0005, startTime + durationSec);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(env);
      env.connect(this.bgmFilter);

      oscA.start(startTime);
      oscB.start(startTime);
      oscA.stop(startTime + durationSec + 0.08);
      oscB.stop(startTime + durationSec + 0.08);
    });
  }

  private scheduleCitadelPluck(freq: number, startTime: number, level: number) {
    if (!this.ctx || !this.bgmFilter) return;
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = 'triangle';
    harm.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    harm.frequency.setValueAtTime(freq * 2.0, startTime);

    env.gain.setValueAtTime(0.0005, startTime);
    env.gain.linearRampToValueAtTime(level, startTime + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0005, startTime + 1.55);

    const hGain = this.ctx.createGain();
    hGain.gain.value = 0.25;

    osc.connect(env);
    harm.connect(hGain);
    hGain.connect(env);
    env.connect(this.bgmFilter);

    osc.start(startTime);
    harm.start(startTime);
    osc.stop(startTime + 1.65);
    harm.stop(startTime + 1.65);
  }

  private scheduleSoftCitadelPulse(bassFreq: number, startTime: number, level: number) {
    if (!this.ctx || !this.bgmFilter) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(bassFreq * 1.35, startTime);
    osc.frequency.exponentialRampToValueAtTime(bassFreq * 0.72, startTime + 0.34);

    env.gain.setValueAtTime(0.0005, startTime);
    env.gain.linearRampToValueAtTime(level, startTime + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.45);

    osc.connect(env);
    env.connect(this.bgmFilter);
    osc.start(startTime);
    osc.stop(startTime + 0.48);
  }

  public playSelect() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);

    osc.connect(gain);
    gain.connect(this.sfxGain || ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playStoneSlide(durationSec = 0.65) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.28, Math.min(1.2, durationSec * 0.85));

    // Grinding marble scrape
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(220, now);
    band.frequency.linearRampToValueAtTime(340, now + dur * 0.5);
    band.frequency.linearRampToValueAtTime(170, now + dur);
    band.Q.value = 2.8;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.085, now + 0.08);
    nGain.gain.linearRampToValueAtTime(0.06, now + dur * 0.78);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(band);
    band.connect(nGain);
    nGain.connect(this.sfxGain || ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.03);

    // Weighted stone settle thud at destination
    const thudTime = now + dur * 0.9;
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, thudTime);
    osc.frequency.exponentialRampToValueAtTime(42, thudTime + 0.14);
    oGain.gain.setValueAtTime(0.001, thudTime);
    oGain.gain.linearRampToValueAtTime(0.16, thudTime + 0.012);
    oGain.gain.exponentialRampToValueAtTime(0.001, thudTime + 0.17);
    osc.connect(oGain);
    oGain.connect(this.sfxGain || ctx.destination);
    osc.start(thudTime);
    osc.stop(thudTime + 0.19);
  }

  public playWeaponContact() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Metallic blade ring (inharmonic partials)
    const freqs = [1180, 1740, 2690];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.86, now + 0.24);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.055 / (idx + 1), now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
      osc.connect(gain);
      gain.connect(this.sfxGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    });
  }

  public playStoneShatter() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Deep stone impact bass punch
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.32);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.28, now + 0.01);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(subGain);
    subGain.connect(this.sfxGain || ctx.destination);
    sub.start(now);
    sub.stop(now + 0.38);

    // Explosive granite fracture burst
    const burst = ctx.createBufferSource();
    burst.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(860, now);
    bp.frequency.exponentialRampToValueAtTime(240, now + 0.42);
    bp.Q.value = 0.9;

    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.001, now);
    bGain.gain.linearRampToValueAtTime(0.24, now + 0.01);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    burst.connect(bp);
    bp.connect(bGain);
    bGain.connect(this.sfxGain || ctx.destination);
    burst.start(now);
    burst.stop(now + 0.5);

    // Cascading stone shards clattering on marble
    for (let i = 0; i < 6; i++) {
      const t = now + 0.12 + i * 0.07 + Math.random() * 0.04;
      const clink = ctx.createOscillator();
      const cGain = ctx.createGain();
      clink.type = 'triangle';
      const baseF = 580 + Math.random() * 720;
      clink.frequency.setValueAtTime(baseF, t);
      clink.frequency.exponentialRampToValueAtTime(baseF * 0.52, t + 0.06);
      cGain.gain.setValueAtTime(0.001, t);
      cGain.gain.linearRampToValueAtTime(0.045 * (1 - i * 0.11), t + 0.005);
      cGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.07);
      clink.connect(cGain);
      cGain.connect(this.sfxGain || ctx.destination);
      clink.start(t);
      clink.stop(t + 0.08);
    }
  }

  public playFluidSplatter(intensity: 'contact' | 'shatter' | 'checkmate' = 'shatter') {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const scale = intensity === 'contact' ? 0.65 : intensity === 'checkmate' ? 1.15 : 1.0;

    // Wet viscous splash burst (resonant bandpass sweeping downward like heavy thick liquid hitting stone)
    const splash = ctx.createBufferSource();
    splash.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(210, now + 0.24);
    filter.Q.value = 3.2;

    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.22 * scale, now + 0.012);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    splash.connect(filter);
    filter.connect(sGain);
    sGain.connect(this.sfxGain || ctx.destination);
    splash.start(now);
    splash.stop(now + 0.30);

    // Thick heavy droplet splats hitting the marble tiles
    const dropCount = intensity === 'contact' ? 3 : 6;
    for (let i = 0; i < dropCount; i++) {
      const t = now + 0.04 + i * 0.042 + Math.random() * 0.025;
      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'sine';
      const startF = 320 + Math.random() * 260;
      osc.frequency.setValueAtTime(startF, t);
      osc.frequency.exponentialRampToValueAtTime(startF * 0.38, t + 0.055);

      oGain.gain.setValueAtTime(0.001, t);
      oGain.gain.linearRampToValueAtTime(0.07 * scale * (1 - i * 0.1), t + 0.006);
      oGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.062);

      osc.connect(oGain);
      oGain.connect(this.sfxGain || ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    }
  }

  public playCheck() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Resonant cathedral warning chime (minor fifth)
    const notes = [440, 659.25, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.03);
      gain.gain.setValueAtTime(0.001, now + i * 0.03);
      gain.gain.linearRampToValueAtTime(0.08 / (i + 1), now + i * 0.03 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);
      osc.connect(gain);
      gain.connect(this.sfxGain || ctx.destination);
      osc.start(now + i * 0.03);
      osc.stop(now + 0.9);
    });
  }

  public playCheckmate() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Grand cathedral bell toll
    const partials = [146.83, 220, 293.66, 440, 554.37];
    partials.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i < 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11 / (i + 1), now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 2.4);
      osc.connect(gain);
      gain.connect(this.sfxGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 2.5);
    });
  }

  public playRealmShift() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const chord = [220, 277.18, 329.63, 440];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.98, now + i * 0.04);
      osc.frequency.exponentialRampToValueAtTime(freq, now + i * 0.04 + 0.25);
      gain.gain.setValueAtTime(0.001, now + i * 0.04);
      gain.gain.linearRampToValueAtTime(0.045, now + i * 0.04 + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.75);
      osc.connect(gain);
      gain.connect(this.sfxGain || ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + 0.8);
    });
  }

  public playHint() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.001, now + i * 0.07);
      gain.gain.linearRampToValueAtTime(0.06, now + i * 0.07 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.07 + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain || ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.3);
    });
  }

  public playWarHorns() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Distant medieval brass war horns (deep D2 + A2 fifth with slow brass filter bloom)
    const freqs = [73.42, 110.0, 146.83];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 0.985, now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.55);
      osc.frequency.setValueAtTime(f, now + 2.4);
      osc.frequency.exponentialRampToValueAtTime(f * 0.992, now + 3.8);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.linearRampToValueAtTime(640 - idx * 80, now + 1.1);
      filter.frequency.exponentialRampToValueAtTime(240, now + 3.8);
      filter.Q.value = 1.4;

      const peak = idx === 0 ? 0.095 : idx === 1 ? 0.065 : 0.038;
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.75);
      gain.gain.setValueAtTime(peak * 0.88, now + 2.3);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 4.1);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain || this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 4.2);
    });
  }

  public playOrchestralSwell(intensity: 'low' | 'command' | 'march' = 'low') {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const chord =
      intensity === 'command'
        ? [73.42, 110.0, 146.83, 174.61, 220.0]
        : intensity === 'march'
          ? [82.41, 123.47, 164.81, 246.94]
          : [73.42, 110.0, 174.61];
    const dur = intensity === 'command' ? 4.4 : 3.6;
    const volScale = intensity === 'command' ? 1.35 : intensity === 'march' ? 1.15 : 0.82;

    chord.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(260, now);
      filter.frequency.linearRampToValueAtTime(intensity === 'command' ? 920 : 540, now + dur * 0.48);
      filter.frequency.exponentialRampToValueAtTime(220, now + dur);

      const peak = (0.048 / Math.sqrt(idx + 1)) * volScale;
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(peak, now + dur * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain || this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.1);
    });

    // Timpani roll accent on King's Command
    if (intensity === 'command') {
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.22;
        const drum = ctx.createOscillator();
        const dGain = ctx.createGain();
        drum.type = 'sine';
        drum.frequency.setValueAtTime(92, t);
        drum.frequency.exponentialRampToValueAtTime(48, t + 0.28);
        dGain.gain.setValueAtTime(0.001, t);
        dGain.gain.linearRampToValueAtTime(0.14 * (0.65 + i * 0.12), t + 0.015);
        dGain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        drum.connect(dGain);
        dGain.connect(this.musicGain || this.masterGain || ctx.destination);
        drum.start(t);
        drum.stop(t + 0.36);
      }
    }
  }

  public playParchmentUnfurl() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Crisp wax seal snap
    const snap = ctx.createOscillator();
    const sGain = ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(640, now);
    snap.frequency.exponentialRampToValueAtTime(180, now + 0.055);
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.08, now + 0.006);
    sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
    snap.connect(sGain);
    sGain.connect(this.musicGain || this.masterGain || ctx.destination);
    snap.start(now);
    snap.stop(now + 0.075);

    // Dry parchment rustle
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1650, now + 0.05);
    hp.frequency.linearRampToValueAtTime(2400, now + 0.35);
    hp.Q.value = 1.6;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0008, now + 0.04);
    nGain.gain.linearRampToValueAtTime(0.09, now + 0.14);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.62);
    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(this.musicGain || this.masterGain || ctx.destination);
    noise.start(now + 0.04);
    noise.stop(now + 0.65);
  }

  public playMarchStep(heavy = false) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Armored boot thud on stone
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(heavy ? 105 : 122, now);
    thud.frequency.exponentialRampToValueAtTime(38, now + 0.12);
    tGain.gain.setValueAtTime(0.001, now);
    tGain.gain.linearRampToValueAtTime(heavy ? 0.12 : 0.08, now + 0.01);
    tGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
    thud.connect(tGain);
    tGain.connect(this.musicGain || this.masterGain || ctx.destination);
    thud.start(now);
    thud.stop(now + 0.15);

    // Subtle plate-armor metallic clink
    const clink = ctx.createOscillator();
    const cGain = ctx.createGain();
    clink.type = 'triangle';
    clink.frequency.setValueAtTime(1480 + Math.random() * 280, now + 0.01);
    clink.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    cGain.gain.setValueAtTime(0.0008, now + 0.01);
    cGain.gain.linearRampToValueAtTime(0.022, now + 0.018);
    cGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.1);
    clink.connect(cGain);
    cGain.connect(this.musicGain || this.masterGain || ctx.destination);
    clink.start(now + 0.01);
    clink.stop(now + 0.11);
  }

  public playTransformationPulse() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep arcane sub-wave expanding across the Obsidian Altar
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(55, now);
    sub.frequency.exponentialRampToValueAtTime(110, now + 1.4);
    sub.frequency.exponentialRampToValueAtTime(42, now + 3.2);
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.22, now + 0.45);
    sGain.gain.exponentialRampToValueAtTime(0.0008, now + 3.4);
    sub.connect(sGain);
    sGain.connect(this.musicGain || this.masterGain || ctx.destination);
    sub.start(now);
    sub.stop(now + 3.5);

    // Shimmering golden harmonic metamorphosis choir chord (D minor -> D major resolution)
    const harmonics = [293.66, 440.0, 587.33, 739.99, 880.0, 1174.66];
    harmonics.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx < 3 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f * 0.96, now + idx * 0.09);
      osc.frequency.exponentialRampToValueAtTime(f, now + idx * 0.09 + 0.75);
      gain.gain.setValueAtTime(0.0008, now + idx * 0.09);
      gain.gain.linearRampToValueAtTime(0.06 / Math.sqrt(idx + 1), now + idx * 0.09 + 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 3.6);
      osc.connect(gain);
      gain.connect(this.musicGain || this.masterGain || ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + 3.7);
    });
  }

  public playSubBassImpact(intensity = 1.0) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const amt = Math.max(0.3, Math.min(1.8, intensity));

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.55);
    osc.frequency.exponentialRampToValueAtTime(26, now + 1.85);

    env.gain.setValueAtTime(0.0008, now);
    env.gain.linearRampToValueAtTime(0.28 * amt, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0006, now + 1.9);

    osc.connect(env);
    env.connect(this.musicGain || this.masterGain || ctx.destination);
    osc.start(now);
    osc.stop(now + 1.95);
  }

  public playWhipPanWhoosh(direction: -1 | 1 = 1) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.8;
    const startF = direction > 0 ? 220 : 1950;
    const peakF = direction > 0 ? 2550 : 300;
    bp.frequency.setValueAtTime(startF, now);
    bp.frequency.exponentialRampToValueAtTime(peakF, now + 0.28);
    bp.frequency.exponentialRampToValueAtTime(185, now + 0.62);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0008, now);
    env.gain.linearRampToValueAtTime(0.22, now + 0.16);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 0.62);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(112, now + 0.04);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.44);
    subGain.gain.setValueAtTime(0.0008, now + 0.04);
    subGain.gain.linearRampToValueAtTime(0.13, now + 0.18);
    subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.48);

    noise.connect(bp);
    bp.connect(env);
    env.connect(this.musicGain || this.masterGain || ctx.destination);
    sub.connect(subGain);
    subGain.connect(this.musicGain || this.masterGain || ctx.destination);

    noise.start(now);
    noise.stop(now + 0.64);
    sub.start(now + 0.04);
    sub.stop(now + 0.5);
  }

  public playDoorGroanAndOpen() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.linearRampToValueAtTime(64, now + 0.9);
    osc.frequency.linearRampToValueAtTime(46, now + 1.9);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(210, now);
    lp.frequency.linearRampToValueAtTime(340, now + 0.8);
    lp.frequency.exponentialRampToValueAtTime(110, now + 2.0);

    env.gain.setValueAtTime(0.0008, now);
    env.gain.linearRampToValueAtTime(0.14, now + 0.3);
    env.gain.exponentialRampToValueAtTime(0.0008, now + 2.05);

    osc.connect(lp);
    lp.connect(env);
    env.connect(this.musicGain || this.masterGain || ctx.destination);
    osc.start(now);
    osc.stop(now + 2.1);

    this.playArmorClank(0.8);
  }

  public playArmorClank(intensity = 1.0) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const amt = Math.max(0.25, Math.min(1.5, intensity));

    const freqs = [540, 865, 1340];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqs[i], now + i * 0.012);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.86, now + 0.19);

      env.gain.setValueAtTime(0.0008, now + i * 0.012);
      env.gain.linearRampToValueAtTime((0.05 * amt) / (i + 1), now + i * 0.012 + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);

      osc.connect(env);
      env.connect(this.musicGain || this.masterGain || ctx.destination);
      osc.start(now + i * 0.012);
      osc.stop(now + 0.25);
    }
  }

  public playWarDrumStrike(accent = false) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 132 : 98, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 44 : 38, now + 0.28);

    env.gain.setValueAtTime(0.0008, now);
    env.gain.linearRampToValueAtTime(accent ? 0.25 : 0.15, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0008, now + (accent ? 0.54 : 0.34));

    osc.connect(env);
    env.connect(this.musicGain || this.masterGain || ctx.destination);
    osc.start(now);
    osc.stop(now + 0.58);
  }

  public playTorchCrackleBurst() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1200, now + 0.35);
    filter.frequency.exponentialRampToValueAtTime(280, now + 1.15);
    filter.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.15);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain || this.masterGain || ctx.destination);
    src.start(now);
    src.stop(now + 1.18);
  }

  public playRisingStrings(durationSec = 2.4) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const d = Math.max(0.8, durationSec);

    const voices = [
      { start: 146.83, end: 220.0, g: 0.068 },
      { start: 220.0, end: 293.66, g: 0.06 },
      { start: 293.66, end: 440.0, g: 0.048 },
      { start: 440.0, end: 587.33, g: 0.036 },
    ];

    for (const v of voices) {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(v.start, now);
      osc.frequency.exponentialRampToValueAtTime(v.end, now + d);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now);
      lp.frequency.exponentialRampToValueAtTime(2800, now + d * 0.92);

      env.gain.setValueAtTime(0.0008, now);
      env.gain.exponentialRampToValueAtTime(v.g, now + d * 0.88);
      // Abrupt dramatic drop into silence right before the golden shockwave!
      env.gain.linearRampToValueAtTime(0.0005, now + d);

      osc.connect(lp);
      lp.connect(env);
      env.connect(this.musicGain || this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + d + 0.04);
    }
  }

  public playHeraldryRevealCue() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Restrained warm orchestral low-brass / cello impact (D2 + A2)
    const bassFreqs = [73.42, 110.0, 146.83];
    bassFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.99, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.25);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(190, now);
      lp.frequency.linearRampToValueAtTime(480, now + 0.85);
      lp.frequency.exponentialRampToValueAtTime(160, now + 2.7);

      const peak = idx === 0 ? 0.14 : idx === 1 ? 0.075 : 0.038;
      env.gain.setValueAtTime(0.0008, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.14);
      env.gain.exponentialRampToValueAtTime(0.0006, now + 2.8);

      osc.connect(lp);
      lp.connect(env);
      env.connect(this.musicGain || this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 2.85);
    });

    // Subtle brushed-silver / gold orbital shimmer timed with the torchlight sweep
    const shimmerNotes = [587.33, 880.0, 1174.66];
    shimmerNotes.forEach((freq, idx) => {
      const start = now + 0.35 + idx * 0.28;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      env.gain.setValueAtTime(0.0006, start);
      env.gain.linearRampToValueAtTime(0.022 / (idx + 1), start + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0005, start + 1.45);
      osc.connect(env);
      env.connect(this.musicGain || this.masterGain || ctx.destination);
      osc.start(start);
      osc.stop(start + 1.5);
    });
  }

  public playAnimusTransitionCue(
    kind: 'shard_wipe' | 'memory_corridor' | 'blade_slash' | 'synchronization' | 'fade_dissolve' = 'shard_wipe'
  ) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    if (kind === 'fade_dissolve') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(392, now);
      osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.28);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(0.022, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.34);
      osc.connect(gain);
      gain.connect(this.musicGain || this.sfxGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
      return;
    }

    // 1. Razor-sharp crystalline blade-harmonic slice
    const baseFreq =
      kind === 'synchronization' ? 740 : kind === 'memory_corridor' ? 620 : 880;
    const partials = [baseFreq, baseFreq * 1.498, baseFreq * 2.25];
    partials.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * 1.18, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.34);
      gain.gain.setValueAtTime(0.0006, now);
      gain.gain.linearRampToValueAtTime(0.045 / (idx + 1), now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.38);
      osc.connect(gain);
      gain.connect(this.musicGain || this.sfxGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    });

    // 2. Digital memory-corridor aerodynamic sweep
    const sweep = ctx.createBufferSource();
    sweep.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3.2;
    bp.frequency.setValueAtTime(kind === 'blade_slash' ? 2400 : 480, now);
    bp.frequency.exponentialRampToValueAtTime(kind === 'blade_slash' ? 380 : 2800, now + 0.24);
    bp.frequency.exponentialRampToValueAtTime(220, now + 0.46);

    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.0008, now);
    sGain.gain.linearRampToValueAtTime(0.11, now + 0.06);
    sGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.48);

    sweep.connect(bp);
    bp.connect(sGain);
    sGain.connect(this.musicGain || this.sfxGain || ctx.destination);
    sweep.start(now);
    sweep.stop(now + 0.5);

    // 3. Synchronized trailer sub-bass lock punch
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, now + 0.02);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.38);
    subGain.gain.setValueAtTime(0.0008, now + 0.02);
    subGain.gain.linearRampToValueAtTime(kind === 'synchronization' ? 0.2 : 0.14, now + 0.045);
    subGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.42);
    sub.connect(subGain);
    subGain.connect(this.musicGain || this.sfxGain || ctx.destination);
    sub.start(now + 0.02);
    sub.stop(now + 0.45);
  }

  public playPigeonWingFlap() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const start = now + i * 0.14;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620 + i * 90, start);
      bp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0005, start);
      g.gain.linearRampToValueAtTime(0.085 / (1 + i * 0.15), start + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0005, start + 0.11);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain || this.masterGain || ctx.destination);
      src.start(start);
      src.stop(start + 0.12);
    }
  }

  public playQuillWrite() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const start = now + i * 0.18;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1900, start);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0004, start);
      g.gain.linearRampToValueAtTime(0.04, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0004, start + 0.095);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.sfxGain || this.masterGain || ctx.destination);
      src.start(start);
      src.stop(start + 0.1);
    }
  }

  public playCeremonyChime() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [293.66, 440.0, 587.33, 880.0];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.0006, t0);
      env.gain.linearRampToValueAtTime(0.065 / (idx * 0.4 + 1), t0 + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0004, t0 + 1.4);
      osc.connect(env);
      env.connect(this.musicGain || this.masterGain || ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 1.45);
    });
  }

  public playPawnMarchCadence() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Restrained double boot cadence for disciplined infantry advancement
    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.14;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 112 : 96, t0);
      osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.09);
      env.gain.setValueAtTime(0.0005, t0);
      env.gain.linearRampToValueAtTime(0.055, t0 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0004, t0 + 0.11);
      osc.connect(env);
      env.connect(this.sfxGain || this.masterGain || ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    }
  }

  public playFallenComradeTribute() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Dignified muted horn / cello fifth honoring fallen knight/bishop/rook/queen
    [146.83, 220.0].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.985, now + 0.75);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(460, now);
      env.gain.setValueAtTime(0.0005, now);
      env.gain.linearRampToValueAtTime(idx === 0 ? 0.075 : 0.045, now + 0.07);
      env.gain.exponentialRampToValueAtTime(0.0004, now + 0.8);
      osc.connect(lp);
      lp.connect(env);
      env.connect(this.musicGain || this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.85);
    });
  }

  public playCeasefireResolution() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Peaceful warm major chord resolution (D major: D3 - A3 - F#4 - A4 - D5)
    const chord = [146.83, 220.0, 369.99, 440.0, 587.33];
    chord.forEach((freq, idx) => {
      const t0 = now + idx * 0.14;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = idx < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980, t0);
      env.gain.setValueAtTime(0.0006, t0);
      env.gain.linearRampToValueAtTime(0.068 / (1 + idx * 0.25), t0 + 0.25);
      env.gain.exponentialRampToValueAtTime(0.0004, t0 + 3.4);
      osc.connect(lp);
      lp.connect(env);
      env.connect(this.musicGain || this.masterGain || ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 3.5);
    });
  }
}

export const soundEngine = new WizardSoundEngine();
