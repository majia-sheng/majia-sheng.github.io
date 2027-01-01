/**
 * 纯本地 Web Audio API 合成音效（无任何外部音频文件）
 * 默认关闭，仅在用户点击右上角音效开关后启用。
 */
class SoundEngine {
  constructor() {
    this.enabled = false;
    this.ctx = null;
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    if (this.enabled) {
      this._ensureCtx();
      this.playClick();
    }
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  _tone(freq, duration, type = "sine", gainPeak = 0.08, delay = 0, freqEnd = null) {
    if (!this.enabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this._tone(520, 0.07, "triangle", 0.06, 0, 660);
  }

  playHover() {
    this._tone(740, 0.045, "sine", 0.03, 0, 820);
  }

  playLamp() {
    this._tone(320, 0.08, "triangle", 0.07, 0, 520);
    this._tone(640, 0.12, "sine", 0.05, 0.05, 780);
  }

  playWhoosh() {
    this._tone(240, 0.22, "sine", 0.05, 0, 480);
  }

  playFlip() {
    this._tone(420, 0.09, "triangle", 0.05, 0, 620);
  }

  playRobot() {
    this._tone(580, 0.07, "sine", 0.055, 0, 760);
    this._tone(760, 0.09, "sine", 0.05, 0.07, 680);
  }

  playEasterEgg() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, 0.18, "triangle", 0.07, i * 0.075);
    });
  }

  playDayNight(isDay) {
    if (isDay) {
      this._tone(440, 0.16, "sine", 0.06, 0, 660);
      this._tone(660, 0.2, "sine", 0.05, 0.08, 880);
    } else {
      this._tone(660, 0.16, "sine", 0.06, 0, 440);
      this._tone(440, 0.22, "sine", 0.05, 0.08, 330);
    }
  }
}

export const sound = new SoundEngine();
