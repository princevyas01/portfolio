// Serene procedural ambient soundscape for Sakura Isles.
// No audio files, external streams, trackers, or network requests are used.
//
// Sound design:
// - Real stereo convolution hall reverb (procedurally generated impulse response)
// - Slow breathing warm analog-style pad in F major / D minor (Fmaj9 -> Dm9 -> Bbmaj9 -> C6/9)
// - Humanized felt-piano / muted-harp phrases harmonically locked to the active chord
// - Rare whisper-soft distant wind-chime harmonics
// - Seamless crossfaded stereo pink-noise breeze & gentle sun-shower rain (synced to Rain toggle)

const CONFIG = {
  masterVolume: 0.68,
  padGain: 0.24,
  pianoGain: 0.052,
  chimeGain: 0.015,
  breezeGain: 0.022,
  rainGain: 0.042,
  reverbSeconds: 4.0,
  reverbWet: 0.44,
  chordDurationMs: 14500,
  phraseGapMinMs: 2800,
  phraseGapMaxMs: 6200,
  chimeGapMinMs: 13000,
  chimeGapMaxMs: 25000
};

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Warm nostalgic Japanese-cinema progression (F major / D minor pentatonic family)
// Every melody pool is strictly consonant with its active chord.
const CHORDS = [
  {
    name: 'Fmaj9',
    pad: [41, 48, 52, 55, 57],          // F2, C3, E3, G3, A3
    melody: [60, 62, 64, 65, 67, 69, 72, 74, 76],
    chimes: [77, 81, 84, 86]            // F5, A5, C6, D6
  },
  {
    name: 'Dm9',
    pad: [38, 45, 48, 52, 53],          // D2, A2, C3, E3, F3
    melody: [57, 60, 62, 64, 65, 69, 72, 74, 76],
    chimes: [76, 79, 81, 84]            // E5, G5, A5, C6
  },
  {
    name: 'Bbmaj9',
    pad: [34, 41, 45, 48, 50],          // Bb1, F2, A2, C3, D3
    melody: [58, 60, 62, 65, 67, 69, 72, 74],
    chimes: [77, 79, 81, 84]            // F5, G5, A5, C6
  },
  {
    name: 'C6/9',
    pad: [36, 43, 48, 50, 52],          // C2, G2, C3, D3, E3
    melody: [55, 60, 62, 64, 67, 69, 72, 74, 76],
    chimes: [76, 79, 84, 86]            // E5, G5, C6, D6
  }
];

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

// Create a lush, warm stereo hall impulse response (no harsh metallic comb-filtering).
function createHallImpulse(ctx, duration = CONFIG.reverbSeconds) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const buffer = ctx.createBuffer(2, length, rate);
  const preDelaySamples = Math.floor(rate * 0.028);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    let lp2 = 0;
    for (let i = 0; i < length; i++) {
      if (i < preDelaySamples) {
        data[i] = 0;
        continue;
      }
      const t = (i - preDelaySamples) / (length - preDelaySamples);
      // Smooth swell-in then warm exponential decay (slower low-end tail)
      const attack = Math.min(1, (i - preDelaySamples) / (rate * 0.045));
      const env = attack * Math.pow(1 - t, 2.8);
      const white = Math.random() * 2 - 1;
      // Progressive two-pole darkening across the tail simulates warm air absorption
      const cutoffCoeff = 0.22 * (1 - t * 0.72) + 0.03;
      lp += cutoffCoeff * (white - lp);
      lp2 += (cutoffCoeff * 0.85) * (lp - lp2);
      data[i] = lp2 * env * 1.65;
    }
    // Gentle early reflection taps (subtle wood/sky bounce)
    const taps = ch === 0 ? [0.041, 0.073, 0.119] : [0.049, 0.089, 0.137];
    taps.forEach((sec, idx) => {
      const pos = Math.floor(sec * rate);
      if (pos < length) data[pos] += (0.08 / (idx + 1)) * (ch === 0 ? 1 : -1);
    });
  }
  return buffer;
}

// Create a seamless stereo pink-noise buffer using a smooth crossfade (zero audible loop click!).
function createSeamlessPinkNoise(ctx, seconds = 6) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const fadeLen = Math.floor(rate * 1.2);
  const rawLen = length + fadeLen;
  const buffer = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(rawLen);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < rawLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }
    const out = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      if (i < fadeLen) {
        const a = Math.sin((i / fadeLen) * (Math.PI * 0.5));
        const b = Math.cos((i / fadeLen) * (Math.PI * 0.5));
        out[i] = raw[i] * a + raw[length + i] * b;
      } else {
        out[i] = raw[i];
      }
    }
  }
  return buffer;
}

// Short soft felt-hammer noise burst (adds organic piano/harp intimacy without harsh clicking).
function createFeltBurstBuffer(ctx) {
  const len = Math.floor(ctx.sampleRate * 0.018);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / len;
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.0);
  }
  return buffer;
}

export function createAmbientMusic() {
  let context = null;
  let master = null;
  let musicBus = null;
  let reverbSend = null;
  let delaySend = null;
  let rainGainNode = null;
  let breezeGainNode = null;
  let padFilter = null;
  let padVoices = [];
  let feltBuffer = null;

  let enabled = false;
  let userMuted = false;
  let rainEnabled = true;
  let chordIndex = 0;
  let lastMelodyNote = 67;
  let phraseTimer = null;
  let chordTimer = null;
  let chimeTimer = null;
  let dropTimer = null;
  let scheduledTimeouts = new Set();
  let visibilityBound = false;

  function scheduleTimeout(fn, ms) {
    const id = window.setTimeout(() => {
      scheduledTimeouts.delete(id);
      fn();
    }, ms);
    scheduledTimeouts.add(id);
    return id;
  }

  function clearAllTimers() {
    window.clearInterval(chordTimer);
    chordTimer = null;
    window.clearTimeout(phraseTimer);
    window.clearTimeout(chimeTimer);
    window.clearTimeout(dropTimer);
    phraseTimer = chimeTimer = dropTimer = null;
    scheduledTimeouts.forEach((id) => window.clearTimeout(id));
    scheduledTimeouts.clear();
  }

  function makeContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    context = new AudioContextClass();

    // Gentle low-cut & velvety master bus
    const subCut = context.createBiquadFilter();
    subCut.type = 'highpass';
    subCut.frequency.value = 52;
    subCut.Q.value = 0.65;

    const airSoften = context.createBiquadFilter();
    airSoften.type = 'lowpass';
    airSoften.frequency.value = 5200;
    airSoften.Q.value = 0.5;

    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -22;
    compressor.knee.value = 24;
    compressor.ratio.value = 2.2;
    compressor.attack.value = 0.04;
    compressor.release.value = 0.45;

    master = context.createGain();
    master.gain.value = 0;

    master.connect(subCut);
    subCut.connect(airSoften);
    airSoften.connect(compressor);
    compressor.connect(context.destination);

    musicBus = context.createGain();
    musicBus.gain.value = 1.0;
    musicBus.connect(master);

    // Stereo Convolution Hall Reverb
    const convolver = context.createConvolver();
    convolver.buffer = createHallImpulse(context);
    const reverbTone = context.createBiquadFilter();
    reverbTone.type = 'lowpass';
    reverbTone.frequency.value = 2800;
    const reverbWet = context.createGain();
    reverbWet.gain.value = CONFIG.reverbWet;
    reverbSend = context.createGain();
    reverbSend.gain.value = 1.0;
    reverbSend.connect(convolver);
    convolver.connect(reverbTone);
    reverbTone.connect(reverbWet);
    reverbWet.connect(master);

    // Subtle stereo diffused delay feeding into the hall reverb
    delaySend = context.createGain();
    delaySend.gain.value = 0.24;
    const delayL = context.createDelay(1.5);
    const delayR = context.createDelay(1.5);
    delayL.delayTime.value = 0.43;
    delayR.delayTime.value = 0.61;
    const dFilterL = context.createBiquadFilter();
    const dFilterR = context.createBiquadFilter();
    dFilterL.type = dFilterR.type = 'lowpass';
    dFilterL.frequency.value = dFilterR.frequency.value = 1650;
    const fbL = context.createGain();
    const fbR = context.createGain();
    fbL.gain.value = 0.28;
    fbR.gain.value = 0.24;
    const panL = context.createStereoPanner();
    const panR = context.createStereoPanner();
    panL.pan.value = -0.62;
    panR.pan.value = 0.62;
    const delayOut = context.createGain();
    delayOut.gain.value = 0.14;

    delaySend.connect(delayL);
    delaySend.connect(delayR);
    delayL.connect(dFilterL);
    dFilterL.connect(fbL);
    fbL.connect(delayR);
    dFilterL.connect(panL);
    panL.connect(delayOut);

    delayR.connect(dFilterR);
    dFilterR.connect(fbR);
    fbR.connect(delayL);
    dFilterR.connect(panR);
    panR.connect(delayOut);

    delayOut.connect(master);
    delayOut.connect(reverbSend);

    // Lush slow-breathing warm pad (detuned stereo sine + softened triangle)
    const padBus = context.createGain();
    padBus.gain.value = CONFIG.padGain;
    padFilter = context.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 390;
    padFilter.Q.value = 0.45;
    padBus.connect(padFilter);
    padFilter.connect(musicBus);

    const padReverb = context.createGain();
    padReverb.gain.value = 0.62;
    padFilter.connect(padReverb);
    padReverb.connect(reverbSend);

    // Slow organic filter breathing LFO
    const lfo = context.createOscillator();
    const lfoDepth = context.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.055;
    lfoDepth.gain.value = 95;
    lfo.connect(lfoDepth);
    lfoDepth.connect(padFilter.frequency);
    lfo.start();

    padVoices = [];
    const firstChord = CHORDS[0].pad;
    firstChord.forEach((midi, idx) => {
      const hz = midiToHz(midi);
      const pan = context.createStereoPanner();
      pan.pan.value = idx === 0 ? 0 : ((idx % 2 === 0 ? 1 : -1) * (0.28 + idx * 0.1));
      const voiceGain = context.createGain();
      voiceGain.gain.value = idx === 0 ? 0.34 : (idx === 1 ? 0.22 : 0.14);

      const oscA = context.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.value = hz;
      oscA.detune.value = -3.8;

      const oscB = context.createOscillator();
      oscB.type = idx === 0 ? 'sine' : 'triangle';
      oscB.frequency.value = hz;
      oscB.detune.value = 3.8;

      const bMix = context.createGain();
      bMix.gain.value = idx === 0 ? 0.3 : 0.22;

      oscA.connect(voiceGain);
      oscB.connect(bMix);
      bMix.connect(voiceGain);
      voiceGain.connect(pan);
      pan.connect(padBus);
      oscA.start();
      oscB.start();
      padVoices.push({ oscA, oscB });
    });

    // Seamless crossfaded stereo pink noise for sky breeze & sun-shower rain
    const pinkBuffer = createSeamlessPinkNoise(context, 6);

    const breezeSrc = context.createBufferSource();
    breezeSrc.buffer = pinkBuffer;
    breezeSrc.loop = true;
    const breezeLp = context.createBiquadFilter();
    breezeLp.type = 'lowpass';
    breezeLp.frequency.value = 280;
    breezeLp.Q.value = 0.7;
    const breezeHp = context.createBiquadFilter();
    breezeHp.type = 'highpass';
    breezeHp.frequency.value = 85;
    breezeGainNode = context.createGain();
    breezeGainNode.gain.value = CONFIG.breezeGain;
    const breezeLfo = context.createOscillator();
    const breezeLfoDepth = context.createGain();
    breezeLfo.type = 'sine';
    breezeLfo.frequency.value = 0.08;
    breezeLfoDepth.gain.value = 95;
    breezeLfo.connect(breezeLfoDepth);
    breezeLfoDepth.connect(breezeLp.frequency);
    breezeLfo.start();
    breezeSrc.connect(breezeHp);
    breezeHp.connect(breezeLp);
    breezeLp.connect(breezeGainNode);
    breezeGainNode.connect(master);
    breezeSrc.start();

    const rainSrc = context.createBufferSource();
    rainSrc.buffer = pinkBuffer;
    rainSrc.loop = true;
    rainSrc.loopStart = 0;
    rainSrc.loopEnd = pinkBuffer.duration;
    const rainHp = context.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 680;
    rainHp.Q.value = 0.4;
    const rainLp = context.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 2400;
    rainLp.Q.value = 0.5;
    rainGainNode = context.createGain();
    rainGainNode.gain.value = rainEnabled ? CONFIG.rainGain : 0;
    rainSrc.connect(rainHp);
    rainHp.connect(rainLp);
    rainLp.connect(rainGainNode);
    rainGainNode.connect(master);
    rainSrc.start(context.currentTime, 2.3);

    feltBuffer = createFeltBurstBuffer(context);

    if (!visibilityBound) {
      visibilityBound = true;
      document.addEventListener('visibilitychange', handleVisibility);
    }
    return true;
  }

  function handleVisibility() {
    if (!context || !master) return;
    if (document.hidden) {
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(0, context.currentTime, 0.25);
    } else if (enabled && !userMuted) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(CONFIG.masterVolume, context.currentTime, 1.4);
    }
  }

  function transitionChord() {
    if (!context || !enabled) return;
    chordIndex = (chordIndex + 1) % CHORDS.length;
    const now = context.currentTime;
    const targetNotes = CHORDS[chordIndex].pad;
    padVoices.forEach(({ oscA, oscB }, idx) => {
      const hz = midiToHz(targetNotes[idx]);
      oscA.frequency.cancelScheduledValues(now);
      oscB.frequency.cancelScheduledValues(now);
      // Long silky cross-glide (~3.2 s time constant)
      oscA.frequency.setTargetAtTime(hz, now, 3.2);
      oscB.frequency.setTargetAtTime(hz, now, 3.2);
    });
    if (padFilter) {
      const swell = chordIndex === 2 ? 490 : (chordIndex === 1 ? 340 : 410);
      padFilter.frequency.setTargetAtTime(swell, now, 4.0);
    }
  }

  // Soft felt-piano / muted-harp note with delicate woody hammer puff
  function playFeltNote(midi, velocity = CONFIG.pianoGain, duration = 4.6) {
    if (!context || !enabled || userMuted) return;
    const now = context.currentTime;
    const hz = midiToHz(midi);

    const osc1 = context.createOscillator();
    const osc2 = context.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(hz, now);
    osc2.frequency.setValueAtTime(hz * 2, now);

    const harmGain = context.createGain();
    harmGain.gain.setValueAtTime(0.16, now);
    harmGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.42);

    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2400, hz * 3.8), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, hz * 1.4), now + duration * 0.7);

    const env = context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(velocity, now + 0.032);
    env.gain.exponentialRampToValueAtTime(velocity * 0.35, now + 0.85);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const pan = context.createStereoPanner();
    // Spread notes naturally left-to-right like a real keyboard
    pan.pan.value = Math.max(-0.58, Math.min(0.58, (midi - 66) * 0.045 + randRange(-0.12, 0.12)));

    osc1.connect(filter);
    osc2.connect(harmGain);
    harmGain.connect(filter);

    // Whisper of felt hammer key-touch
    if (feltBuffer) {
      const hammer = context.createBufferSource();
      hammer.buffer = feltBuffer;
      const hFilter = context.createBiquadFilter();
      hFilter.type = 'bandpass';
      hFilter.frequency.value = Math.min(1400, hz * 2.2);
      hFilter.Q.value = 1.1;
      const hGain = context.createGain();
      hGain.gain.value = velocity * 0.22;
      hammer.connect(hFilter);
      hFilter.connect(hGain);
      hGain.connect(filter);
      hammer.start(now);
    }

    filter.connect(env);
    env.connect(pan);
    pan.connect(musicBus);

    const rSend = context.createGain();
    rSend.gain.value = 0.72;
    pan.connect(rSend);
    rSend.connect(reverbSend);
    pan.connect(delaySend);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.12);
    osc2.stop(now + duration + 0.12);
  }

  // Rare airy wind-chime / celesta sparkle
  function playChime() {
    if (!context || !enabled || userMuted) return;
    const pool = CHORDS[chordIndex].chimes;
    const midi = pool[Math.floor(Math.random() * pool.length)];
    const now = context.currentTime;
    const hz = midiToHz(midi);

    const osc = context.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, now);

    const overtone = context.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(hz * 2, now);
    const overGain = context.createGain();
    overGain.gain.value = 0.12;

    const lp = context.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3200;

    const env = context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(CONFIG.chimeGain * randRange(0.75, 1.1), now + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);

    const pan = context.createStereoPanner();
    pan.pan.value = randRange(-0.78, 0.78);

    osc.connect(lp);
    overtone.connect(overGain);
    overGain.connect(lp);
    lp.connect(env);
    env.connect(pan);
    pan.connect(reverbSend);
    pan.connect(delaySend);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 4.6);
    overtone.stop(now + 4.6);
  }

  // Ultra-soft occasional raindrop plink on the pond surface when rain is enabled
  function playWaterDrop() {
    if (!context || !enabled || userMuted || !rainEnabled) return;
    const now = context.currentTime;
    const baseHz = randRange(540, 1080);
    const osc = context.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 1.48, now + 0.065);

    const env = context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.007, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    const pan = context.createStereoPanner();
    pan.pan.value = randRange(-0.7, 0.7);

    osc.connect(env);
    env.connect(pan);
    pan.connect(reverbSend);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  // Breathing, human-paced 2-to-4 note felt-piano phrase locked to current chord
  function scheduleNextPhrase(initialDelay = null) {
    if (!enabled) return;
    const delayMs = initialDelay ?? randRange(CONFIG.phraseGapMinMs, CONFIG.phraseGapMaxMs);
    phraseTimer = scheduleTimeout(() => {
      if (!enabled) return;
      const chord = CHORDS[chordIndex];
      const pool = chord.melody;
      // Pick starting note near previous note for smooth singing voice-leading
      let closestIdx = 0;
      let bestDist = Infinity;
      pool.forEach((n, idx) => {
        const d = Math.abs(n - lastMelodyNote);
        if (d < bestDist) { bestDist = d; closestIdx = idx; }
      });
      const noteCount = 2 + Math.floor(Math.random() * 3); // 2..4 gentle notes
      const direction = Math.random() > 0.45 ? 1 : -1;
      let cursor = Math.max(0, Math.min(pool.length - 1, closestIdx + Math.floor(randRange(-2, 2.9))));
      let offsetMs = 0;

      for (let i = 0; i < noteCount; i++) {
        const midi = pool[cursor];
        lastMelodyNote = midi;
        const vel = CONFIG.pianoGain * (i === 0 ? randRange(0.75, 0.95) : (i === noteCount - 1 ? randRange(0.5, 0.78) : randRange(0.65, 1.0)));
        const dur = randRange(3.8, 6.2);
        const scheduledNote = midi;
        scheduleTimeout(() => playFeltNote(scheduledNote, vel, dur), offsetMs);
        offsetMs += randRange(680, 1480);
        const step = direction * (Math.random() > 0.25 ? 1 : 2);
        cursor = Math.max(0, Math.min(pool.length - 1, cursor + step));
      }

      scheduleNextPhrase(offsetMs + randRange(CONFIG.phraseGapMinMs, CONFIG.phraseGapMaxMs));
    }, delayMs);
  }

  function scheduleNextChime() {
    if (!enabled) return;
    chimeTimer = scheduleTimeout(() => {
      if (!enabled) return;
      playChime();
      scheduleNextChime();
    }, randRange(CONFIG.chimeGapMinMs, CONFIG.chimeGapMaxMs));
  }

  function scheduleNextDrop() {
    if (!enabled) return;
    dropTimer = scheduleTimeout(() => {
      if (!enabled) return;
      if (rainEnabled) playWaterDrop();
      scheduleNextDrop();
    }, randRange(1600, 4400));
  }

  function startLoops() {
    if (chordTimer) return;
    chordTimer = window.setInterval(transitionChord, CONFIG.chordDurationMs);
    scheduleNextPhrase(1400);
    scheduleNextChime();
    scheduleNextDrop();
  }

  async function start() {
    if (userMuted) return false;
    if (!context && !makeContext()) return false;
    if (context.state === 'suspended') await context.resume();
    enabled = true;
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(CONFIG.masterVolume, now, 2.2);
    startLoops();
    return true;
  }

  function stop() {
    enabled = false;
    clearAllTimers();
    if (context && master) {
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(0, context.currentTime, 0.7);
    }
  }

  async function toggle() {
    userMuted = !userMuted;
    if (userMuted) {
      if (context && master) {
        master.gain.cancelScheduledValues(context.currentTime);
        master.gain.setTargetAtTime(0, context.currentTime, 0.35);
      }
      return false;
    }
    if (!context && !makeContext()) return false;
    if (context.state === 'suspended') await context.resume();
    enabled = true;
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(CONFIG.masterVolume, context.currentTime, 1.4);
    startLoops();
    return true;
  }

  function setRainEnabled(on) {
    rainEnabled = Boolean(on);
    if (context && rainGainNode) {
      rainGainNode.gain.cancelScheduledValues(context.currentTime);
      rainGainNode.gain.setTargetAtTime(rainEnabled ? CONFIG.rainGain : 0, context.currentTime, 0.9);
    }
  }

  function dispose() {
    stop();
    if (visibilityBound) {
      document.removeEventListener('visibilitychange', handleVisibility);
      visibilityBound = false;
    }
    if (context && context.state !== 'closed') {
      context.close().catch(() => {});
    }
  }

  return {
    start,
    stop,
    toggle,
    setRainEnabled,
    dispose,
    get enabled() { return enabled && !userMuted; },
    get muted() { return userMuted; }
  };
}
