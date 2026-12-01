// Sound: every effect is synthesised with WebAudio — no audio files, no
// network. The engine hum follows the player's speed; the music is a small
// bass-and-hat loop that starts with the race.

export function makeAudio() {
  const audio = {
    ctx: null,
    master: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    engineFilter: null,
    musicTimer: null,
    musicStep: 0,
    muted: false,
    started: false,
  };

  audio.ensure = function ensure() {
    if (audio.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);
      // Engine: two detuned saws through a lowpass, pitch follows speed.
      audio.engineOsc = audio.ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc2 = audio.ctx.createOscillator();
      audio.engineOsc2.type = 'square';
      audio.engineFilter = audio.ctx.createBiquadFilter();
      audio.engineFilter.type = 'lowpass';
      audio.engineFilter.frequency.value = 700;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOsc.connect(audio.engineFilter);
      audio.engineOsc2.connect(audio.engineFilter);
      audio.engineFilter.connect(audio.engineGain);
      audio.engineGain.connect(audio.master);
      audio.engineOsc.start();
      audio.engineOsc2.start();
      audio.started = true;
      return true;
    } catch {
      return false;
    }
  };

  audio.resume = function resume() {
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  };

  audio.setMuted = function setMuted(m) {
    audio.muted = m;
    if (audio.master) audio.master.gain.value = m ? 0 : 0.5;
  };

  audio.engine = function engine(speedRatio, boosting) {
    if (!audio.ctx || audio.muted) return;
    const t = audio.ctx.currentTime;
    const base = 55 + speedRatio * 165;
    audio.engineOsc.frequency.setTargetAtTime(base, t, 0.05);
    audio.engineOsc2.frequency.setTargetAtTime(base * 1.5 + 3, t, 0.05);
    audio.engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1800 + (boosting ? 1200 : 0), t, 0.08);
    audio.engineGain.gain.setTargetAtTime(0.05 + speedRatio * 0.05, t, 0.1);
  };

  audio.engineOff = function engineOff() {
    if (!audio.ctx) return;
    audio.engineGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.1);
  };

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!audio.ctx || audio.muted) return;
    const t = audio.ctx.currentTime + (when || 0);
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol || 0.2, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noise(dur, vol, filterFreq, when) {
    if (!audio.ctx || audio.muted) return;
    const t = audio.ctx.currentTime + (when || 0);
    const len = Math.floor(audio.ctx.sampleRate * dur);
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buf;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = audio.ctx.createGain();
    gain.gain.value = vol || 0.25;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    src.start(t);
  }

  audio.pickup = function pickup() {
    tone(880, 0.12, 'sine', 0.22);
    tone(1318, 0.18, 'sine', 0.2, 0.07);
  };

  audio.boost = function boost() {
    noise(0.5, 0.3, 900);
    tone(220, 0.45, 'sawtooth', 0.12, 0, 660);
  };

  audio.oil = function oil() {
    tone(600, 0.5, 'sine', 0.2, 0, 140);
  };

  audio.bump = function bump() {
    noise(0.12, 0.3, 300);
    tone(90, 0.12, 'square', 0.2);
  };

  audio.beep = function beep(final) {
    tone(final ? 880 : 440, final ? 0.4 : 0.18, 'sine', 0.25);
  };

  audio.fanfare = function fanfare() {
    const notes = [523, 659, 784, 1046, 784, 1046];
    notes.forEach((f, i) => tone(f, 0.22, 'triangle', 0.22, i * 0.13));
  };

  // A tiny loop: a bass line and a hat tick, scheduled a bar at a time.
  const bassLine = [110, 0, 110, 131, 98, 0, 110, 147];
  audio.startMusic = function startMusic() {
    if (!audio.ctx || audio.musicTimer) return;
    audio.musicStep = 0;
    audio.musicTimer = setInterval(() => {
      if (audio.muted || !audio.ctx) return;
      const step = audio.musicStep % 8;
      const bass = bassLine[step];
      if (bass) tone(bass, 0.22, 'triangle', 0.14);
      if (step % 2 === 0) noise(0.03, 0.05, 6000);
      audio.musicStep++;
    }, 230);
  };

  audio.stopMusic = function stopMusic() {
    if (audio.musicTimer) {
      clearInterval(audio.musicTimer);
      audio.musicTimer = null;
    }
  };

  return audio;
}
