/**
 * Lightweight Web Audio API sound synthesizer — zero external audio files.
 * Auto-unlocks on first user gesture; toggleable via mute setting.
 */

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
  }

  tone(freq, duration = 0.1, type = 'sine', vol = 0.12, delay = 0) {
    if (this.muted) return;
    try {
      this.unlock();
      if (!this.ctx) return;
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    } catch {
      // Ignore audio errors when blocked
    }
  }

  dice() {
    for (let i = 0; i < 4; i++) {
      this.tone(240 + Math.random() * 260, 0.05, 'triangle', 0.09, i * 0.05);
    }
  }

  hop() {
    this.tone(520, 0.05, 'sine', 0.07);
  }

  buy() {
    this.tone(523.25, 0.09, 'triangle', 0.12, 0);
    this.tone(659.25, 0.09, 'triangle', 0.12, 0.07);
    this.tone(783.99, 0.16, 'triangle', 0.14, 0.14);
  }

  rent() {
    this.tone(330, 0.12, 'sawtooth', 0.07, 0);
    this.tone(261.6, 0.18, 'sawtooth', 0.07, 0.1);
  }

  slotTick() {
    this.tone(680, 0.035, 'square', 0.05);
  }

  jackpot() {
    [523, 659, 784, 1046, 1318].forEach((f, idx) => {
      this.tone(f, 0.18, 'triangle', 0.13, idx * 0.07);
    });
  }

  explosion() {
    this.tone(140, 0.25, 'sawtooth', 0.15, 0);
    this.tone(90, 0.35, 'square', 0.12, 0.05);
  }

  siren() {
    this.tone(620, 0.14, 'sawtooth', 0.08, 0);
    this.tone(440, 0.14, 'sawtooth', 0.08, 0.14);
    this.tone(620, 0.14, 'sawtooth', 0.08, 0.28);
  }

  zap() {
    this.tone(880, 0.07, 'sawtooth', 0.09, 0);
    this.tone(320, 0.14, 'square', 0.08, 0.06);
  }

  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.24, 'triangle', 0.14, i * 0.1);
    });
  }

  goBonus() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.14, 'triangle', 0.11, i * 0.055);
    });
  }

  rentCollected() {
    this.tone(880, 0.09, 'triangle', 0.1, 0);
    this.tone(1174.66, 0.15, 'triangle', 0.12, 0.07);
  }

  shield() {
    this.tone(587.33, 0.08, 'sine', 0.11, 0);
    this.tone(880, 0.12, 'sine', 0.11, 0.06);
    this.tone(1318.5, 0.18, 'triangle', 0.09, 0.12);
  }

  dividend() {
    this.tone(740, 0.07, 'sine', 0.07, 0);
    this.tone(987.77, 0.11, 'sine', 0.08, 0.06);
  }

  click() {
    this.tone(620, 0.03, 'sine', 0.04, 0);
  }
}

export const soundFX = new SoundFX();
