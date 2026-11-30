// 소리: 파일 없이 WebAudio로 합성 (첫 키 입력 후 시작)
const Sound = (() => {
  let ac, out, noise, beat = 0;
  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = .6; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 낮게 깔리는 배경음과 빗소리
    for (const f of [43, 45.4]) tone(f, 0, .07, 'sawtooth', f, 110);
    const rain = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain();
    rain.buffer = noise; rain.loop = true; lp.type = 'lowpass'; lp.frequency.value = 700; g.gain.value = .035;
    rain.connect(lp).connect(g).connect(out); rain.start();
  }
  function envelope(vol, dur, delay) {
    const g = ac.createGain(), t = ac.currentTime + delay;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01);
    if (dur) g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    g.connect(out); return g;
  }
  // dur이 0이면 계속 재생
  function tone(f, dur, vol, type = 'sine', end = f, cut = 0, delay = 0) {
    if (!ac) return;
    const o = ac.createOscillator(), t = ac.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (dur) o.frequency.exponentialRampToValueAtTime(end, t + dur);
    let node = o;
    if (cut) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; o.connect(lp); node = lp; }
    node.connect(envelope(vol, dur, delay)); o.start(t); if (dur) o.stop(t + dur + .05);
  }
  function hiss(dur, vol, type, freq, delay = 0) {
    if (!ac) return;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), t = ac.currentTime + delay;
    s.buffer = noise; f.type = type; f.frequency.value = freq;
    s.connect(f).connect(envelope(vol, dur, delay)); s.start(t, Math.random() * .3, dur + .05);
  }
  const FX = {
    bang() { tone(95, .22, .6, 'sine', 40); hiss(.1, .35, 'lowpass', 500); },
    creak() { tone(310, .5, .06, 'sawtooth', 190, 900); },
    groan() { const f = 80 + Math.random() * 50; tone(f, .8, .17, 'sawtooth', f * .65, 520); },
    snarl() { tone(190, .35, .22, 'sawtooth', 85, 900); hiss(.25, .12, 'bandpass', 800); },
    swing() { hiss(.16, .2, 'bandpass', 900); },
    thud() { tone(140, .13, .55, 'triangle', 55); hiss(.07, .4, 'lowpass', 1400); },
    shot() { hiss(.24, .85, 'lowpass', 2600); tone(180, .12, .5, 'square', 45, 700); hiss(.6, .1, 'lowpass', 600, .05); },
    empty() { tone(900, .04, .15, 'square', 600); },
    reload() { tone(600, .04, .2, 'square', 400); tone(420, .05, .25, 'square', 250, 0, .55); tone(800, .04, .2, 'square', 500, 0, .98); },
    hurt() { tone(210, .22, .35, 'sawtooth', 100, 800); hiss(.1, .3, 'lowpass', 900); },
    step() { hiss(.05, .09, 'lowpass', 380); },
    clunk() { tone(120, .3, .6, 'square', 50, 600); tone(760, .5, .12, 'triangle', 700, 0, .05); },
    pickup() { tone(520, .08, .18, 'triangle', 780); },
    thunder() { hiss(1.6, .3, 'lowpass', 180, .5); }
  };
  return {
    start,
    play(name) { if (ac && FX[name]) FX[name](); },
    heart(hp, dt) { if (hp > 0 && hp <= 35 && (beat -= dt) <= 0) { beat = .75; tone(60, .12, .5, 'sine', 40); tone(55, .12, .35, 'sine', 38, 0, .17); } }
  };
})();
addEventListener('keydown', () => Sound.start());
