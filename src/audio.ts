/**
 * Web Audio API synthesizer for 1984 Karateka retro sound effects
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled: boolean = true;
  public volume: number = 1.0;
  public isUnlocked: boolean = false;

  public init(): boolean {
    try {
      if (!this.ctx) {
        const AudioContextClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioContextClass) {
          this.ctx = new AudioContextClass();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      if (this.ctx && this.ctx.state === 'running') {
        this.isUnlocked = true;
        return true;
      }
    } catch {
      // AudioContext might still wait for interaction
    }
    return false;
  }

  public unlock(): void {
    const success = this.init();
    if (success && !this.isUnlocked) {
      this.isUnlocked = true;
      // Play a very subtle welcome beep to confirm audio works
      this.playTestBeep();
    }
  }

  public playTestBeep(): void {
    if (!this.ctx || !this.enabled) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587, t);
      osc.frequency.exponentialRampToValueAtTime(880, t + 0.1);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    } catch {
      // ignore
    }
  }

  public playSound(
    type:
      | 'hit'
      | 'swing'
      | 'death'
      | 'bow'
      | 'lethal'
      | 'fanfare'
      | 'gate_clear'
      | 'princess_kick'
      | 'climb_step'
  ) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    try {
      const t = this.ctx.currentTime;
      const masterGain = this.ctx.createGain();
      masterGain.gain.setValueAtTime(this.volume, t);
      masterGain.connect(this.ctx.destination);

      if (type === 'hit') {
        // Heavy crunchy martial arts punch/kick impact
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(160, t);
        osc.frequency.exponentialRampToValueAtTime(36, t + 0.14);
        gain.gain.setValueAtTime(0.9, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.14);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.15);

        // Noise burst for crunchy bone impact
        const bufferSize = Math.floor(this.ctx.sampleRate * 0.06);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.6, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, t + 0.06);
        noise.connect(noiseGain);
        noiseGain.connect(masterGain);
        noise.start(t);
      } else if (type === 'lethal') {
        // Devastating instant one-hit kill sound (shock blast)
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(260, t);
        osc.frequency.exponentialRampToValueAtTime(28, t + 0.4);
        gain.gain.setValueAtTime(1.0, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.42);

        // Sub bass boom
        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(80, t);
        sub.frequency.exponentialRampToValueAtTime(20, t + 0.3);
        subGain.gain.setValueAtTime(0.8, t);
        subGain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);
        sub.connect(subGain);
        subGain.connect(masterGain);
        sub.start(t);
        sub.stop(t + 0.32);
      } else if (type === 'swing') {
        // Whoosh swing
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(360, t);
        osc.frequency.exponentialRampToValueAtTime(110, t + 0.09);
        gain.gain.setValueAtTime(0.35, t);
        gain.gain.linearRampToValueAtTime(0.01, t + 0.09);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.1);
      } else if (type === 'death') {
        // Classic Karateka groaning collapse
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, t);
        osc.frequency.linearRampToValueAtTime(35, t + 0.55);
        gain.gain.setValueAtTime(0.75, t);
        gain.gain.linearRampToValueAtTime(0.01, t + 0.55);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.57);
      } else if (type === 'bow') {
        // Traditional Japanese temple bell chime
        const freqs = [440, 554, 659];
        freqs.forEach((f, index) => {
          const osc = this.ctx!.createOscillator();
          const gain = this.ctx!.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, t + index * 0.07);
          gain.gain.setValueAtTime(0.25 / (index + 1), t + index * 0.07);
          gain.gain.exponentialRampToValueAtTime(0.001, t + index * 0.07 + 0.45);
          osc.connect(gain);
          gain.connect(masterGain);
          osc.start(t + index * 0.07);
          osc.stop(t + index * 0.07 + 0.48);
        });
      } else if (type === 'gate_clear') {
        // Uplifting 3-note martial advance chime
        const notes = [392, 523, 659];
        notes.forEach((f, i) => {
          const osc = this.ctx!.createOscillator();
          const gain = this.ctx!.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, t + i * 0.12);
          gain.gain.setValueAtTime(0.3, t + i * 0.12);
          gain.gain.exponentialRampToValueAtTime(0.01, t + i * 0.12 + 0.25);
          osc.connect(gain);
          gain.connect(masterGain);
          osc.start(t + i * 0.12);
          osc.stop(t + i * 0.12 + 0.28);
        });
      } else if (type === 'princess_kick') {
        // High impact karate kick to head
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(320, t);
        osc.frequency.exponentialRampToValueAtTime(60, t + 0.26);
        gain.gain.setValueAtTime(0.9, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.26);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.28);
      } else if (type === 'fanfare') {
        // 1984 Apple II triumphant victory theme
        const melody = [
          { f: 392, d: 0.16 }, // G4
          { f: 440, d: 0.16 }, // A4
          { f: 523, d: 0.2 },  // C5
          { f: 587, d: 0.2 },  // D5
          { f: 659, d: 0.28 }, // E5
          { f: 784, d: 0.5 },  // G5
        ];
        let offset = 0;
        melody.forEach((n) => {
          const osc = this.ctx!.createOscillator();
          const gain = this.ctx!.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(n.f, t + offset);
          gain.gain.setValueAtTime(0.24, t + offset);
          gain.gain.exponentialRampToValueAtTime(0.01, t + offset + n.d);
          osc.connect(gain);
          gain.connect(masterGain);
          osc.start(t + offset);
          osc.stop(t + offset + n.d);
          offset += n.d;
        });
      } else if (type === 'climb_step') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(90, t);
        osc.frequency.linearRampToValueAtTime(130, t + 0.05);
        gain.gain.setValueAtTime(0.18, t);
        gain.gain.linearRampToValueAtTime(0.01, t + 0.05);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.06);
      }
    } catch {
      // Audio error catch
    }
  }
}

export const sound = new SoundEngine();
