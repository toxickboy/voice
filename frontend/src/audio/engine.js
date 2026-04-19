// Web Audio engine: loads, processes, plays, renders multi-track audio.
// All processing (effects, mixing, export) happens in-browser.

export const MAX_DURATION = 300; // 5 minutes in seconds

export const TRACK_COLORS = [
  "hsl(186, 100%, 50%)", // electric cyan
  "hsl(43, 100%, 50%)", // amber
  "hsl(72, 100%, 50%)", // lime
  "hsl(0, 100%, 65%)", // coral
  "hsl(320, 100%, 65%)", // hot pink
  "hsl(25, 100%, 60%)", // orange
];

// Default effects for a new track.
export function defaultEffects() {
  return {
    volume: 1.0, // 0..1.5
    muted: false,
    solo: false,
    pan: 0, // -1..1
    fadeIn: 0, // seconds
    fadeOut: 0, // seconds
    speed: 1.0, // 0.5..2.0 (affects pitch too via playbackRate)
    pitchSemis: 0, // -12..12 (adds to speed via pow(2, semis/12))
    eq: { low: 0, lowMid: 0, mid: 0, highMid: 0, high: 0 }, // -12..12 dB
    reverb: 0, // 0..1 wet
    delay: { amount: 0, time: 0.25, feedback: 0.3 }, // amount 0..1
    noiseGate: 0, // 0..1 threshold intensity
  };
}

let idCounter = 1;
export function makeId() {
  return `t${Date.now().toString(36)}-${idCounter++}`;
}

// Singleton AudioContext for decoding & playback.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.analyser = null;
    this.state = "idle"; // idle | playing | paused
    this.startCtxTime = 0;
    this.startOffset = 0;
    this.sources = []; // { node, track, startedAt, startOffset }
    this.onTick = null;
    this.rafId = null;
    this._impulseCache = null;
    this.masterVolume = 1.0;
  }

  ensureCtx() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }

  setMasterVolume(v) {
    this.masterVolume = v;
    if (this.masterGain) this.masterGain.gain.value = v;
  }

  async decodeFile(file) {
    const ctx = this.ensureCtx();
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await new Promise((resolve, reject) => {
      ctx.decodeAudioData(
        arrayBuffer.slice(0),
        (buf) => resolve(buf),
        (err) => reject(err)
      );
    });
    // Enforce 5-min max by truncation.
    if (audioBuffer.duration > MAX_DURATION) {
      return truncateBuffer(ctx, audioBuffer, MAX_DURATION);
    }
    return audioBuffer;
  }

  // --- Impulse response for reverb (synthetic) ---
  getImpulse(duration = 2.0, decay = 2.5) {
    if (this._impulseCache) return this._impulseCache;
    const ctx = this.ensureCtx();
    const rate = ctx.sampleRate;
    const length = rate * duration;
    const impulse = ctx.createBuffer(2, length, rate);
    for (let c = 0; c < 2; c++) {
      const ch = impulse.getChannelData(c);
      for (let i = 0; i < length; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    this._impulseCache = impulse;
    return impulse;
  }

  // Build per-track processing node chain for live playback.
  // Returns { input, output, cleanup }.
  buildTrackChain(ctx, effects) {
    const input = ctx.createGain();
    input.gain.value = 1;

    // EQ: 5 biquad filters in series
    const eqNodes = [
      makeFilter(ctx, "lowshelf", 120, effects.eq.low),
      makeFilter(ctx, "peaking", 400, effects.eq.lowMid),
      makeFilter(ctx, "peaking", 1200, effects.eq.mid),
      makeFilter(ctx, "peaking", 3500, effects.eq.highMid),
      makeFilter(ctx, "highshelf", 9000, effects.eq.high),
    ];

    // Noise gate via DynamicsCompressor as simple downward expander approximation
    const gate = ctx.createDynamicsCompressor();
    const gateDb = -60 + effects.noiseGate * 40; // 0 -> -60, 1 -> -20
    gate.threshold.value = gateDb;
    gate.knee.value = 0;
    gate.ratio.value = effects.noiseGate > 0 ? 12 : 1;
    gate.attack.value = 0.003;
    gate.release.value = 0.05;

    // Delay
    const delayNode = ctx.createDelay(2.0);
    delayNode.delayTime.value = effects.delay.time;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = effects.delay.feedback;
    const delayWet = ctx.createGain();
    delayWet.gain.value = effects.delay.amount;

    // Reverb convolver
    const reverb = ctx.createConvolver();
    reverb.buffer = this.getImpulse();
    const reverbWet = ctx.createGain();
    reverbWet.gain.value = effects.reverb;

    // Volume / fade gain
    const vol = ctx.createGain();
    vol.gain.value = effects.muted ? 0 : effects.volume;

    // Pan
    const panner = ctx.createStereoPanner();
    panner.pan.value = effects.pan;

    const output = ctx.createGain();

    // Wire: input -> EQ chain -> gate -> split (dry + delay + reverb) -> vol -> pan -> output
    let last = input;
    for (const f of eqNodes) {
      last.connect(f);
      last = f;
    }
    last.connect(gate);

    // Dry
    gate.connect(vol);

    // Delay path
    gate.connect(delayNode);
    delayNode.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayNode.connect(delayWet);
    delayWet.connect(vol);

    // Reverb path
    gate.connect(reverb);
    reverb.connect(reverbWet);
    reverbWet.connect(vol);

    vol.connect(panner);
    panner.connect(output);

    return {
      input,
      output,
      nodes: { eqNodes, gate, delayNode, delayFeedback, delayWet, reverb, reverbWet, vol, panner },
    };
  }

  // Compute effective playback rate combining speed + semitones.
  effectiveRate(effects) {
    const semisRate = Math.pow(2, (effects.pitchSemis || 0) / 12);
    return (effects.speed || 1) * semisRate;
  }

  play(tracks, startFrom = 0, hasSolo = false) {
    const ctx = this.ensureCtx();
    this.stop();

    const now = ctx.currentTime + 0.05;
    this.startCtxTime = now;
    this.startOffset = startFrom;

    for (const track of tracks) {
      if (!track.buffer) continue;
      if (hasSolo && !track.effects.solo) continue;
      if (track.effects.muted) continue;

      const chain = this.buildTrackChain(ctx, track.effects);
      chain.output.connect(this.masterGain);

      const rate = this.effectiveRate(track.effects);
      // Effective duration after trim + speed
      const trimStart = track.trimStart || 0;
      const trimEnd = track.trimEnd ?? track.buffer.duration;
      const segDur = Math.max(0, trimEnd - trimStart);
      const trackStart = track.startTime || 0;
      const effectiveSegDur = segDur / rate;
      const trackEnd = trackStart + effectiveSegDur;

      // Skip if entirely before startFrom
      if (trackEnd <= startFrom) continue;

      const source = ctx.createBufferSource();
      source.buffer = track.buffer;
      source.playbackRate.value = rate;

      // Apply fade-in / fade-out via additional gain attached to chain.input
      const fadeGain = ctx.createGain();
      fadeGain.connect(chain.input);

      const fadeInDur = Math.min(track.effects.fadeIn || 0, segDur / 2);
      const fadeOutDur = Math.min(track.effects.fadeOut || 0, segDur / 2);

      // When we start playing this track relative to "now":
      const delayBeforeTrack = Math.max(0, trackStart - startFrom);
      const withinOffset = Math.max(0, startFrom - trackStart);
      const bufferOffset = trimStart + withinOffset * rate;
      const remainingSegDur = Math.max(
        0,
        (segDur - (bufferOffset - trimStart)) / rate
      );

      const startAt = now + delayBeforeTrack;
      source.connect(fadeGain);

      // Fade envelope
      fadeGain.gain.setValueAtTime(fadeInDur > 0 ? 0 : 1, startAt);
      if (fadeInDur > 0) {
        fadeGain.gain.linearRampToValueAtTime(1, startAt + fadeInDur);
      }
      if (fadeOutDur > 0) {
        const fadeOutStart = startAt + remainingSegDur - fadeOutDur;
        fadeGain.gain.setValueAtTime(1, Math.max(startAt, fadeOutStart));
        fadeGain.gain.linearRampToValueAtTime(
          0,
          startAt + remainingSegDur
        );
      }

      source.start(startAt, bufferOffset, remainingSegDur);
      this.sources.push({ source, chain, fadeGain });
    }

    this.state = "playing";
    this._tick();
  }

  stop() {
    for (const s of this.sources) {
      try {
        s.source.stop();
        s.source.disconnect();
      } catch (e) {}
    }
    this.sources = [];
    this.state = "idle";
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  pause() {
    const pos = this.getCurrentTime();
    this.stop();
    this.state = "paused";
    this.startOffset = pos;
    if (this.onTick) this.onTick(this.startOffset);
  }

  getCurrentTime() {
    if (!this.ctx) return this.startOffset;
    if (this.state !== "playing") return this.startOffset;
    return this.startOffset + (this.ctx.currentTime - this.startCtxTime);
  }

  _tick = () => {
    if (this.state !== "playing") return;
    if (this.onTick) this.onTick(this.getCurrentTime());
    this.rafId = requestAnimationFrame(this._tick);
  };

  getAnalyser() {
    this.ensureCtx();
    return this.analyser;
  }

  // --- Offline rendering for export ---
  async renderMix(tracks, totalDuration, masterVolume = 1.0) {
    const sampleRate = 44100;
    const hasSolo = tracks.some((t) => t.effects?.solo);
    const activeTracks = tracks.filter((t) => t.buffer && (!hasSolo || t.effects.solo) && !t.effects.muted);
    if (activeTracks.length === 0) {
      return new AudioBuffer({ numberOfChannels: 2, length: 1, sampleRate });
    }
    const numChannels = 2;
    const offline = new OfflineAudioContext(
      numChannels,
      Math.max(1, Math.ceil(totalDuration * sampleRate)),
      sampleRate
    );
    const masterGain = offline.createGain();
    masterGain.gain.value = masterVolume;
    masterGain.connect(offline.destination);

    // Shared synthetic impulse for reverb
    const impulse = makeImpulse(offline, 2.0, 2.5);

    for (const track of activeTracks) {
      const fx = track.effects;
      // Chain: input -> EQ -> gate -> (dry + delay + reverb) -> vol -> pan -> master
      const input = offline.createGain();
      input.gain.value = 1;

      const eqNodes = [
        makeFilter(offline, "lowshelf", 120, fx.eq.low),
        makeFilter(offline, "peaking", 400, fx.eq.lowMid),
        makeFilter(offline, "peaking", 1200, fx.eq.mid),
        makeFilter(offline, "peaking", 3500, fx.eq.highMid),
        makeFilter(offline, "highshelf", 9000, fx.eq.high),
      ];
      const gate = offline.createDynamicsCompressor();
      gate.threshold.value = -60 + fx.noiseGate * 40;
      gate.knee.value = 0;
      gate.ratio.value = fx.noiseGate > 0 ? 12 : 1;
      gate.attack.value = 0.003;
      gate.release.value = 0.05;

      const delayNode = offline.createDelay(2.0);
      delayNode.delayTime.value = fx.delay.time;
      const delayFeedback = offline.createGain();
      delayFeedback.gain.value = fx.delay.feedback;
      const delayWet = offline.createGain();
      delayWet.gain.value = fx.delay.amount;

      const reverb = offline.createConvolver();
      reverb.buffer = impulse;
      const reverbWet = offline.createGain();
      reverbWet.gain.value = fx.reverb;

      const vol = offline.createGain();
      vol.gain.value = fx.volume;
      const panner = offline.createStereoPanner();
      panner.pan.value = fx.pan;

      let last = input;
      for (const f of eqNodes) {
        last.connect(f);
        last = f;
      }
      last.connect(gate);
      gate.connect(vol);
      gate.connect(delayNode);
      delayNode.connect(delayFeedback);
      delayFeedback.connect(delayNode);
      delayNode.connect(delayWet);
      delayWet.connect(vol);
      gate.connect(reverb);
      reverb.connect(reverbWet);
      reverbWet.connect(vol);
      vol.connect(panner);
      panner.connect(masterGain);

      // Fade envelope gain
      const fadeGain = offline.createGain();
      fadeGain.connect(input);

      const rate = (fx.speed || 1) * Math.pow(2, (fx.pitchSemis || 0) / 12);
      const trimStart = track.trimStart || 0;
      const trimEnd = track.trimEnd ?? track.buffer.duration;
      const segDur = Math.max(0, trimEnd - trimStart);
      const effSegDur = segDur / rate;
      const trackStart = track.startTime || 0;

      const src = offline.createBufferSource();
      src.buffer = track.buffer;
      src.playbackRate.value = rate;

      const fadeInDur = Math.min(fx.fadeIn || 0, effSegDur / 2);
      const fadeOutDur = Math.min(fx.fadeOut || 0, effSegDur / 2);
      fadeGain.gain.setValueAtTime(fadeInDur > 0 ? 0 : 1, trackStart);
      if (fadeInDur > 0) {
        fadeGain.gain.linearRampToValueAtTime(1, trackStart + fadeInDur);
      }
      if (fadeOutDur > 0) {
        fadeGain.gain.setValueAtTime(
          1,
          Math.max(trackStart, trackStart + effSegDur - fadeOutDur)
        );
        fadeGain.gain.linearRampToValueAtTime(0, trackStart + effSegDur);
      }

      src.connect(fadeGain);
      src.start(trackStart, trimStart, segDur);
    }

    return offline.startRendering();
  }
}

function makeFilter(ctx, type, freq, gainDb) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.gain.value = gainDb;
  f.Q.value = 1;
  return f;
}

function makeImpulse(ctx, duration = 2.0, decay = 2.5) {
  const rate = ctx.sampleRate;
  const length = rate * duration;
  const impulse = ctx.createBuffer(2, length, rate);
  for (let c = 0; c < 2; c++) {
    const ch = impulse.getChannelData(c);
    for (let i = 0; i < length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return impulse;
}

function truncateBuffer(ctx, buffer, maxSeconds) {
  const sampleRate = buffer.sampleRate;
  const numChannels = buffer.numberOfChannels;
  const length = Math.min(buffer.length, Math.floor(maxSeconds * sampleRate));
  const out = ctx.createBuffer(numChannels, length, sampleRate);
  for (let c = 0; c < numChannels; c++) {
    const data = buffer.getChannelData(c);
    out.copyToChannel(data.subarray(0, length), c);
  }
  return out;
}

// Cut a range out of an AudioBuffer and return a new shorter buffer.
export function cutRange(audioBuffer, startSec, endSec) {
  const sr = audioBuffer.sampleRate;
  const total = audioBuffer.length;
  const startS = Math.max(0, Math.floor(startSec * sr));
  const endS = Math.min(total, Math.floor(endSec * sr));
  if (endS <= startS) return audioBuffer;
  const newLength = total - (endS - startS);
  const numChannels = audioBuffer.numberOfChannels;
  const tmpCtx = new (window.AudioContext || window.webkitAudioContext)();
  const out = tmpCtx.createBuffer(numChannels, newLength, sr);
  for (let c = 0; c < numChannels; c++) {
    const src = audioBuffer.getChannelData(c);
    const dst = out.getChannelData(c);
    dst.set(src.subarray(0, startS), 0);
    dst.set(src.subarray(endS, total), startS);
  }
  tmpCtx.close();
  return out;
}

// Global singleton engine
let _engine = null;
export function getEngine() {
  if (!_engine) _engine = new AudioEngine();
  return _engine;
}
