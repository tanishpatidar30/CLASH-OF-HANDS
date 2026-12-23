/* ==========================================================================
   CLASH OF HANDS — Web Audio API SFX & Background Music Engine (sound.js)
   Phase 3: Self-contained procedural meme SFX & futuristic synthwave BGM.
   Zero external URLs required; also supports optional HTMLAudioElement files.
   ========================================================================== */

(function (window) {
  'use strict';

  const AudioCtx = window.AudioContext || window.webkitAudioContext;

  const settings = {
    sfxEnabled: true,
    musicEnabled: true,
    masterVolume: 0.8,
    musicVolume: 0.65,
    sfxVolume: 0.9
  };

  let audioCtx = null;
  let noiseBuffer = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let musicIntervalId = null;
  let musicStep = 0;
  let isMusicPlaying = false;
  let isMusicPaused = false;
  let resumeMusicAfterPause = false;
  let unlocked = false;

  // Optional custom local audio file overrides (HTMLAudioElement)
  const customAudioMap = {};

  function clamp01(val) {
    return Math.max(0, Math.min(1, Number(val) || 0));
  }

  /**
   * Lazily create AudioContext & gain buses.
   */
  function ensureContext() {
    if (!AudioCtx) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
      masterGain = audioCtx.createGain();
      musicGain = audioCtx.createGain();
      sfxGain = audioCtx.createGain();

      musicGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(audioCtx.destination);
      applyGains();
    }
    return audioCtx;
  }

  /**
   * Generate a reusable white-noise buffer for boom thumps, metallic clangs & crowd cheers.
   */
  function getNoiseBuffer(ctx) {
    if (noiseBuffer) return noiseBuffer;
    const length = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buffer;
    return buffer;
  }

  /**
   * Update gain nodes smoothly from current settings.
   */
  function applyGains() {
    if (!audioCtx || !masterGain || !musicGain || !sfxGain) return;
    const now = audioCtx.currentTime;
    masterGain.gain.setTargetAtTime(settings.masterVolume, now, 0.02);
    musicGain.gain.setTargetAtTime(settings.musicEnabled ? settings.musicVolume * 0.22 : 0, now, 0.06);
    sfxGain.gain.setTargetAtTime(settings.sfxEnabled ? settings.sfxVolume : 0, now, 0.02);
  }

  /**
   * Unlock AudioContext on first user gesture and start BGM if enabled.
   */
  function unlockAudio() {
    const ctx = ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    unlocked = true;

    if (settings.musicEnabled && !isMusicPlaying && !isMusicPaused) {
      startMusic();
    }
  }

  /**
   * Sync live audio settings from UI Settings controls (0-100 percentages).
   */
  function syncSettings(uiSettings) {
    if (!uiSettings) return;
    settings.sfxEnabled = Boolean(uiSettings.sfxEnabled);
    settings.musicEnabled = Boolean(uiSettings.musicEnabled);
    settings.masterVolume = clamp01(uiSettings.masterVolume / 100);
    settings.musicVolume = clamp01(uiSettings.musicVolume / 100);
    settings.sfxVolume = clamp01(uiSettings.sfxVolume / 100);

    applyGains();

    if (unlocked) {
      if (settings.musicEnabled && !isMusicPaused && !isMusicPlaying) {
        startMusic();
      } else if ((!settings.musicEnabled || isMusicPaused) && isMusicPlaying) {
        stopMusic();
      }
    }
  }

  /**
   * Register an optional local audio file via native HTMLAudioElement.
   */
  function registerAudioFile(soundId, src) {
    if (typeof window.Audio !== 'function' || !soundId || !src) return;
    const audio = new window.Audio(src);
    audio.preload = 'auto';
    customAudioMap[soundId] = audio;
  }

  /* ------------------------------------------------------------------------
     Synthesized SFX Library (7 Required Sounds)
     ------------------------------------------------------------------------ */

  function playButtonClick(ctx) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  function playVineBoom(ctx) {
    const now = ctx.currentTime;

    // Punchy sub-bass drop
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.65);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.9, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.8);

    // Low saturated bass thump harmonic
    const punch = ctx.createOscillator();
    const punchGain = ctx.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(88, now);
    punch.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    punchGain.gain.setValueAtTime(0.32, now);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    punch.connect(punchGain);
    punchGain.connect(sfxGain);
    punch.start(now);
    punch.stop(now + 0.5);

    // Short impact noise transient
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(sfxGain);
    noise.start(now);
    noise.stop(now + 0.16);
  }

  function playBruh(ctx) {
    const now = ctx.currentTime;

    // Deep deadpan vocal-like formant glide
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const formant = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.36);
    osc2.frequency.setValueAtTime(117, now);
    osc2.frequency.exponentialRampToValueAtTime(86, now + 0.36);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(480, now);
    formant.frequency.linearRampToValueAtTime(320, now + 0.35);
    formant.Q.setValueAtTime(3.2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.5, now + 0.04);
    gain.gain.setValueAtTime(0.42, now + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(formant);
    osc2.connect(formant);
    formant.connect(gain);
    gain.connect(sfxGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.44);
    osc2.stop(now + 0.44);
  }

  function playSadViolin(ctx) {
    const now = ctx.currentTime;
    const notes = [
      { freq: 392.0, start: 0.0, dur: 0.32 },   // G4
      { freq: 369.99, start: 0.3, dur: 0.3 },   // F#4
      { freq: 349.23, start: 0.58, dur: 0.3 },  // F4
      { freq: 329.63, start: 0.86, dur: 0.65 }  // E4
    ];

    notes.forEach(function (n) {
      const osc = ctx.createOscillator();
      const vibrato = ctx.createOscillator();
      const vibratoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      vibrato.type = 'sine';
      vibrato.frequency.setValueAtTime(5.6, now + n.start);
      vibratoGain.gain.setValueAtTime(3.8, now + n.start);
      vibrato.connect(vibratoGain);
      vibratoGain.connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1650, now + n.start);

      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.linearRampToValueAtTime(0.18, now + n.start + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(sfxGain);

      osc.start(now + n.start);
      vibrato.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.04);
      vibrato.stop(now + n.start + n.dur + 0.04);
    });
  }

  function playMetalPipe(ctx) {
    const now = ctx.currentTime;
    // Dissonant inharmonic metallic partials for classic clang
    const partials = [
      { freq: 415, gain: 0.28, decay: 0.95 },
      { freq: 742, gain: 0.22, decay: 0.8 },
      { freq: 1185, gain: 0.18, decay: 0.65 },
      { freq: 1840, gain: 0.14, decay: 0.52 },
      { freq: 2790, gain: 0.11, decay: 0.4 }
    ];

    partials.forEach(function (p) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(p.freq, now);
      osc.frequency.exponentialRampToValueAtTime(p.freq * 0.985, now + p.decay);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(p.gain, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + p.decay);

      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(now);
      osc.stop(now + p.decay + 0.05);
    });

    // Metallic strike noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2200, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(sfxGain);
    noise.start(now);
    noise.stop(now + 0.12);
  }

  function playVictory(ctx) {
    const now = ctx.currentTime;
    const fanfare = [
      { freq: 523.25, start: 0.0, dur: 0.14 },  // C5
      { freq: 659.25, start: 0.12, dur: 0.14 }, // E5
      { freq: 783.99, start: 0.24, dur: 0.16 }, // G5
      { freq: 1046.5, start: 0.38, dur: 0.45 }  // C6
    ];

    fanfare.forEach(function (n) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.linearRampToValueAtTime(0.28, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.04);
    });
  }

  function playCrowdCheer(ctx) {
    const now = ctx.currentTime;

    // Layered filtered noise swells simulating cheering arcade crowd
    [0, 0.18].forEach(function (offset, idx) {
      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 950 : 1450, now + offset);
      bp.frequency.linearRampToValueAtTime(idx === 0 ? 1280 : 1920, now + offset + 0.7);
      bp.Q.setValueAtTime(1.1, now + offset);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.32, now + offset + 0.22);
      gain.gain.setValueAtTime(0.26, now + offset + 0.65);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 1.25);

      noise.connect(bp);
      bp.connect(gain);
      gain.connect(sfxGain);
      noise.start(now + offset);
      noise.stop(now + offset + 1.3);
    });

    // Bright victory chime accent under cheer
    playVictory(ctx);
  }

  const SFX_SYNTHS = {
    buttonClick: playButtonClick,
    vineBoom: playVineBoom,
    bruh: playBruh,
    sadViolin: playSadViolin,
    metalPipe: playMetalPipe,
    victory: playVictory,
    crowdCheer: playCrowdCheer
  };

  /**
   * Play a named sound effect (honors SFX toggle & Master/SFX volume).
   */
  function play(soundId) {
    if (!soundId || !settings.sfxEnabled || settings.masterVolume <= 0 || settings.sfxVolume <= 0) {
      return false;
    }

    // Check optional custom HTMLAudioElement override first
    const customAudio = customAudioMap[soundId];
    if (customAudio) {
      try {
        customAudio.volume = clamp01(settings.masterVolume * settings.sfxVolume);
        customAudio.currentTime = 0;
        customAudio.play().catch(function () {});
        return true;
      } catch (err) {
        // Fall back to Web Audio synthesis below
      }
    }

    const synth = SFX_SYNTHS[soundId];
    if (!synth) return false;

    const ctx = ensureContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    unlocked = true;
    applyGains();
    synth(ctx);
    return true;
  }

  /* ------------------------------------------------------------------------
     Subtle Futuristic Synthwave Background Music Loop
     ------------------------------------------------------------------------ */
  const BASS_PATTERN = [110.0, 110.0, 87.31, 98.0, 130.81, 130.81, 98.0, 82.41]; // A2-F2-G2-C3-G2-E2
  const ARP_PATTERN = [440, 523.25, 659.25, 523.25, 349.23, 440, 392.0, 493.88];

  function playMusicTick() {
    if (!audioCtx || !musicGain || !settings.musicEnabled || audioCtx.state !== 'running') {
      return;
    }

    const now = audioCtx.currentTime;
    const bassFreq = BASS_PATTERN[musicStep % BASS_PATTERN.length];
    const arpFreq = ARP_PATTERN[musicStep % ARP_PATTERN.length];

    // Warm soft synth bass pulse
    const bass = audioCtx.createOscillator();
    const bassFilter = audioCtx.createBiquadFilter();
    const bassEnv = audioCtx.createGain();

    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(bassFreq, now);
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(340, now);

    bassEnv.gain.setValueAtTime(0.001, now);
    bassEnv.gain.linearRampToValueAtTime(0.32, now + 0.03);
    bassEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    bass.connect(bassFilter);
    bassFilter.connect(bassEnv);
    bassEnv.connect(musicGain);
    bass.start(now);
    bass.stop(now + 0.46);

    // Subtle neon arpeggio sparkle
    if (musicStep % 2 === 0) {
      const arp = audioCtx.createOscillator();
      const arpEnv = audioCtx.createGain();
      arp.type = 'triangle';
      arp.frequency.setValueAtTime(arpFreq, now);

      arpEnv.gain.setValueAtTime(0.001, now);
      arpEnv.gain.linearRampToValueAtTime(0.11, now + 0.02);
      arpEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

      arp.connect(arpEnv);
      arpEnv.connect(musicGain);
      arp.start(now);
      arp.stop(now + 0.38);
    }

    musicStep += 1;
  }

  function startMusic() {
    if (isMusicPlaying || isMusicPaused || !settings.musicEnabled) return;
    const ctx = ensureContext();
    if (!ctx) return;

    stopMusic();
    applyGains();
    isMusicPlaying = true;
    musicStep = 0;
    playMusicTick();
    musicIntervalId = window.setInterval(playMusicTick, 480);
  }

  function stopMusic() {
    if (musicIntervalId !== null) {
      window.clearInterval(musicIntervalId);
      musicIntervalId = null;
    }
    isMusicPlaying = false;
  }

  function setMusicPaused(paused) {
    const shouldPause = Boolean(paused);
    if (shouldPause) {
      if (!isMusicPaused) {
        resumeMusicAfterPause = isMusicPlaying;
      }
      isMusicPaused = true;
      stopMusic();
      return;
    }

    isMusicPaused = false;
    if (resumeMusicAfterPause && unlocked && settings.musicEnabled && !isMusicPlaying) {
      startMusic();
    }
    resumeMusicAfterPause = false;
  }

  function getSupportedSounds() {
    return Object.keys(SFX_SYNTHS);
  }

  function isPlayingMusic() {
    return isMusicPlaying;
  }

  window.ClashSound = {
    play: play,
    unlockAudio: unlockAudio,
    syncSettings: syncSettings,
    startMusic: startMusic,
    stopMusic: stopMusic,
    setMusicPaused: setMusicPaused,
    registerAudioFile: registerAudioFile,
    getSupportedSounds: getSupportedSounds,
    isPlayingMusic: isPlayingMusic
  };
})(window);
