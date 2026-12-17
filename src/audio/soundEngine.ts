class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private unlocked = false;
  private muted = false;
  private volume = 0.65;
  private musicTimer: number | null = null;
  private stepIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.gain.value = 0.22;
      this.sfxGain.gain.value = 0.85;
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (!this.unlocked) {
      this.unlocked = true;
      this.startBackgroundLoop();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.02,
      );
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.02,
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public startBackgroundLoop(): void {
    if (this.musicTimer !== null || typeof window === 'undefined') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Funky alley walking bass + off-beat jazz chord stabs + brushed hi-hat (116 BPM, 16th steps ~ 129ms)
    const bassPattern = [
      110, 0, 110, 130.81, 146.83, 0, 164.81, 0,
      196, 0, 164.81, 146.83, 130.81, 0, 98, 0,
    ];
    const chordSteps = new Set([2, 6, 10, 14]);

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') {
        return;
      }
      const now = this.ctx.currentTime;
      const step = this.stepIndex % 16;
      this.stepIndex += 1;

      const bassFreq = bassPattern[step];
      if (bassFreq > 0) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bassFreq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.28, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

        osc.connect(filter);
        filter.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.22);
      }

      if (chordSteps.has(step)) {
        const notes = step < 8 ? [220, 261.63, 329.63] : [196, 246.94, 293.66];
        for (const freq of notes) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          g.gain.setValueAtTime(0.001, now);
          g.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          osc.connect(g);
          g.connect(this.musicGain);
          osc.start(now);
          osc.stop(now + 0.15);
        }
      }

      // Soft brushed hi-hat on 8ths
      if (step % 2 === 0) {
        this.triggerNoiseBurst(now, 0.025, step % 4 === 2 ? 0.08 : 0.035, 5500, this.musicGain);
      }
    }, 135);
  }

  public stopBackgroundLoop(): void {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private triggerNoiseBurst(
    startTime: number,
    duration: number,
    peakGain: number,
    highpassHz: number,
    dest: AudioNode,
  ): void {
    if (!this.ctx) return;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpassHz;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(peakGain, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(startTime);
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.25,
    delay = 0,
    freqEnd?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.unlock();
    this.tone(720, 0.045, 'triangle', 0.18, 0, 420);
  }

  public playReelTick(pitchOffset = 0): void {
    this.tone(440 + pitchOffset * 35, 0.035, 'square', 0.08, 0, 320);
  }

  public playReelStop(reelIndex: number): void {
    const base = 180 + reelIndex * 28;
    this.tone(base, 0.11, 'triangle', 0.28, 0, 85);
    this.tone(base * 2, 0.06, 'sine', 0.12, 0.01, base);
  }

  public playCapClink(): void {
    const jitter = (Math.random() - 0.5) * 140;
    this.tone(1850 + jitter, 0.07, 'sine', 0.11, 0, 2200 + jitter);
  }

  public playWin(tier: 'small' | 'big' | 'jackpot'): void {
    if (tier === 'small') {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((n, idx) => this.tone(n, 0.18, 'triangle', 0.22, idx * 0.075));
      return;
    }
    if (tier === 'big') {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, idx) => this.tone(n, 0.24, 'sawtooth', 0.16, idx * 0.07));
      return;
    }
    // Jackpot fanfare
    const fanfare = [
      { f: 523.25, d: 0.15, t: 0 },
      { f: 659.25, d: 0.15, t: 0.09 },
      { f: 783.99, d: 0.15, t: 0.18 },
      { f: 1046.5, d: 0.35, t: 0.27 },
      { f: 987.77, d: 0.14, t: 0.45 },
      { f: 1046.5, d: 0.55, t: 0.56 },
    ];
    for (const n of fanfare) {
      this.tone(n.f, n.d, 'triangle', 0.26, n.t);
      this.tone(n.f * 1.5, n.d, 'sine', 0.12, n.t);
    }
  }

  public playLoss(): void {
    this.tone(310, 0.16, 'sawtooth', 0.11, 0, 240);
    this.tone(235, 0.24, 'sawtooth', 0.11, 0.14, 155);
  }

  public playFrenzyStart(): void {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, i) => this.tone(n, 0.2, 'sawtooth', 0.16, i * 0.055));
  }

  public playLevelUp(): void {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => this.tone(n, 0.25, 'triangle', 0.22, i * 0.08));
  }

  // Ready-to-use synths for upcoming games
  public playCardFlip(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    this.triggerNoiseBurst(ctx.currentTime, 0.045, 0.12, 1800, this.sfxGain);
  }

  public playPlinkoPing(colIndex = 0): void {
    this.tone(680 + colIndex * 60, 0.12, 'sine', 0.16);
  }

  public playDiceRoll(): void {
    for (let i = 0; i < 4; i++) {
      this.tone(220 + i * 45, 0.04, 'square', 0.1, i * 0.045);
    }
  }

  public playRaceBell(): void {
    this.tone(1320, 0.45, 'triangle', 0.28);
    this.tone(2640, 0.4, 'sine', 0.14);
  }

  public playHoofBeat(): void {
    this.tone(130, 0.05, 'triangle', 0.18, 0, 75);
  }

  public playAllIn(): void {
    this.unlock();
    // Low punch + rising brass power chord + cap scatter
    this.tone(110, 0.28, 'sawtooth', 0.26, 0, 164.81);
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25];
    notes.forEach((f, idx) => {
      this.tone(f, 0.22, 'triangle', 0.2, 0.04 + idx * 0.045);
    });
    for (let i = 0; i < 4; i++) {
      window.setTimeout(() => this.playCapClink(), 80 + i * 70);
    }
  }

  public playJumpscare(): void {
    this.unlock();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    // Sub-bass impact slam
    this.tone(95, 0.65, 'sawtooth', 0.42, 0, 28);
    this.tone(140, 0.45, 'square', 0.28, 0, 38);

    // Dissonant tritone + screeching raccoon snarl
    this.tone(415, 0.24, 'sawtooth', 0.3, 0, 960);
    this.tone(440, 0.28, 'square', 0.26, 0.02, 1020);
    this.tone(880, 0.45, 'sawtooth', 0.28, 0.14, 195);
    this.tone(932.33, 0.45, 'square', 0.22, 0.16, 172);

    // Harsh static roar
    this.triggerNoiseBurst(ctx.currentTime, 0.55, 0.34, 750, this.sfxGain);

    // Eerie descending curse bell
    this.tone(329.63, 0.32, 'triangle', 0.22, 0.52, 293.66);
    this.tone(233.08, 0.45, 'triangle', 0.2, 0.72, 155.56);
  }
}

export const soundEngine = new SoundEngine();
