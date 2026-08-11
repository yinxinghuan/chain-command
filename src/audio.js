const MUTED_KEY = 'chain_command_muted';

export class AudioBus {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.muted = alteruLocalStorage.getItem(MUTED_KEY) === '1';
    this.voices = [];
    this.lastAt = new Map();
    this.maxVoices = 10;
  }

  unlock() {
    try {
      if (!this.ctx) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return false;
        this.ctx = new Context();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -20;
        this.compressor.knee.value = 12;
        this.compressor.ratio.value = 8;
        this.compressor.attack.value = .003;
        this.compressor.release.value = .18;
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : .56;
        this.compressor.connect(this.master).connect(this.ctx.destination);
      }
      this.ctx.resume?.();
      return true;
    } catch {
      return false;
    }
  }

  setMuted(value) {
    this.muted = value;
    alteruLocalStorage.setItem(MUTED_KEY, value ? '1' : '0');
    if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(value ? 0 : .56, this.ctx.currentTime, .008);
    }
    if (value) this.stopAll();
  }

  canPlay(key, interval = 0) {
    if (!this.ctx || !this.compressor || this.muted) return false;
    const now = this.ctx.currentTime;
    const previous = this.lastAt.get(key) ?? -Infinity;
    if (now - previous < interval) return false;
    this.lastAt.set(key, now);
    return true;
  }

  register(source, group = 'effect') {
    const voice = { source, group, born: this.ctx.currentTime };
    this.voices.push(voice);
    source.addEventListener?.('ended', () => {
      this.voices = this.voices.filter(item => item !== voice);
      try { source.disconnect(); } catch {}
    }, { once: true });
    while (this.voices.length > this.maxVoices) {
      const oldest = this.voices.shift();
      try { oldest?.source.stop(); } catch {}
    }
    return source;
  }

  oscillator({ from, to = from, duration, type = 'square', gain = .03, delay = 0, group = 'effect' }) {
    const now = this.ctx.currentTime + delay;
    const osc = this.register(this.ctx.createOscillator(), group);
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, from), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + duration);
    amp.gain.setValueAtTime(.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + Math.min(.008, duration * .25));
    amp.gain.exponentialRampToValueAtTime(.0001, now + duration);
    osc.connect(amp).connect(this.compressor);
    osc.start(now);
    osc.stop(now + duration + .01);
    return osc;
  }

  noise({ duration, gain = .025, center = 900, bandwidth = 2, delay = 0, group = 'effect' }) {
    const now = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 0x6d2b79f5;
    for (let i = 0; i < length; i++) {
      seed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      seed ^= seed + Math.imul(seed ^ (seed >>> 7), 61 | seed);
      data[i] = (((seed ^ (seed >>> 14)) >>> 0) / 2147483648 - 1) * (1 - i / length);
    }
    const source = this.register(this.ctx.createBufferSource(), group);
    const filter = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = center;
    filter.Q.value = bandwidth;
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(filter).connect(amp).connect(this.compressor);
    source.start(now);
    source.stop(now + duration + .01);
    return source;
  }

  launch(shotsLeft) {
    if (!this.canPlay('launch', .045)) return;
    const pitch = [170, 245, 315][Math.max(0, Math.min(2, shotsLeft))];
    this.noise({ duration: .032, gain: .025, center: 1150, bandwidth: 1.8, group: 'launch' });
    this.oscillator({ from: pitch * 1.35, to: pitch, duration: .052, type: 'square', gain: .027, group: 'launch' });
  }

  domainFormed(shotsLeft) {
    if (!this.canPlay('domain', .04)) return;
    const pitch = [210, 280, 350][Math.max(0, Math.min(2, shotsLeft))];
    this.oscillator({ from: pitch, to: pitch * 1.32, duration: .075, type: 'triangle', gain: .023, delay: .036, group: 'launch' });
  }

  intercept(depth = 1, count = 1) {
    const key = depth >= 3 ? 'deep-chain' : 'hit';
    if (!this.canPlay(key, depth >= 3 ? .045 : .075)) return;
    const clampedDepth = Math.max(1, Math.min(5, depth));
    const pitch = 430 + clampedDepth * 78;
    const gain = Math.min(.052, .025 + clampedDepth * .004 + Math.min(2, count) * .003);
    this.noise({ duration: .026 + clampedDepth * .006, gain: gain * .55, center: 1350 + clampedDepth * 170, bandwidth: 2.4, group: 'chain' });
    this.oscillator({ from: pitch, to: pitch * (1.12 + clampedDepth * .025), duration: .058, type: clampedDepth >= 3 ? 'sawtooth' : 'triangle', gain, group: 'chain' });
    if (clampedDepth >= 3) {
      this.oscillator({ from: pitch * .75, to: pitch, duration: .075, type: 'triangle', gain: gain * .46, delay: .026, group: 'chain' });
    }
  }

  ammoEmpty() {
    if (!this.canPlay('empty', .28)) return;
    this.oscillator({ from: 150, to: 108, duration: .09, type: 'square', gain: .03, group: 'warning' });
    this.oscillator({ from: 128, to: 96, duration: .075, type: 'square', gain: .022, delay: .1, group: 'warning' });
  }

  siteDamaged() {
    if (!this.canPlay('damage', .14)) return;
    this.noise({ duration: .19, gain: .06, center: 360, bandwidth: 1.1, group: 'impact' });
    this.oscillator({ from: 132, to: 54, duration: .22, type: 'sawtooth', gain: .05, group: 'impact' });
  }

  outcome(defended) {
    if (!this.canPlay('outcome', .5)) return;
    if (defended) {
      this.oscillator({ from: 280, to: 360, duration: .13, type: 'triangle', gain: .034, group: 'outcome' });
      this.oscillator({ from: 420, to: 560, duration: .17, type: 'triangle', gain: .04, delay: .11, group: 'outcome' });
      this.oscillator({ from: 560, to: 700, duration: .2, type: 'sine', gain: .036, delay: .24, group: 'outcome' });
    } else {
      this.noise({ duration: .26, gain: .065, center: 290, bandwidth: .8, group: 'outcome' });
      this.oscillator({ from: 126, to: 42, duration: .36, type: 'sawtooth', gain: .055, group: 'outcome' });
    }
  }

  fieldReturn(defended) {
    if (!this.canPlay('field-return', .6)) return;
    this.oscillator({ from: defended ? 620 : 410, to: defended ? 720 : 330, duration: .09, type: 'square', gain: .022, delay: .08, group: 'outcome' });
    this.noise({ duration: .12, gain: .022, center: 1250, bandwidth: 2.6, delay: .22, group: 'outcome' });
    this.oscillator({ from: 170, to: 145, duration: .045, type: 'triangle', gain: .025, delay: .34, group: 'outcome' });
  }

  ui() {
    if (!this.canPlay('ui', .06)) return;
    this.oscillator({ from: 300, to: 255, duration: .035, type: 'triangle', gain: .018, group: 'ui' });
  }

  haptic(pattern, interval = .08) {
    if (this.muted || !navigator.vibrate || !this.ctx) return;
    const now = performance.now() / 1000;
    const previous = this.lastAt.get('haptic') ?? -Infinity;
    if (now - previous < interval) return;
    this.lastAt.set('haptic', now);
    try { navigator.vibrate(pattern); } catch {}
  }

  stopGroup(group) {
    for (const voice of [...this.voices]) {
      if (voice.group !== group) continue;
      try { voice.source.stop(); } catch {}
    }
    this.voices = this.voices.filter(voice => voice.group !== group);
  }

  stopAll({ suspend = false } = {}) {
    for (const voice of this.voices.splice(0)) {
      try { voice.source.stop(); } catch {}
    }
    if (suspend && this.ctx?.state === 'running') {
      try { this.ctx.suspend(); } catch {}
    }
  }
}
