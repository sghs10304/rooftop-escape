// 시야 그림자, 층 조명, 어둠 속 단서, 번개, 비, 흔들림
const Effects = (() => {
  const { BW, FH } = CFG, rnd = World.rnd, box = World.box;
  let time = 0, quake = 0, flash = 0, nextFlash = 9, clue = null, nextClue = 4, pain = 0;
  let drops = [], shots = [];
  const LAMPS = [330, 660, 960, 1260, 1590];
  const dark = document.createElement('canvas'); dark.width = BW / 2; dark.height = FH / 2;
  const d = dark.getContext('2d');

  function update(dt, p) {
    time += dt; quake = Math.max(0, quake - dt * 18); flash = Math.max(0, flash - dt * 2.6);
    pain = Math.max(0, pain - dt * 1.8);
    for (const b of drops) { b.life -= dt; b.vy += 700 * dt; b.x += b.vx * dt; b.y = Math.min(b.floor, b.y + b.vy * dt); if (b.y >= b.floor) b.vx = 0; }
    drops = drops.filter(b => b.life > 0);
    shots = shots.filter(s => (s.t += dt) < .09);
    if ((nextFlash -= dt) <= 0) { Sound.play('thunder'); flash = 1; nextFlash = 11 + Math.random() * 14; }
    if (clue && (clue.t += dt) > 1.3) clue = null;
    // 바로 위의 가려진 층에서 쿵 하고 먼지가 떨어짐
    if ((nextClue -= dt) <= 0) {
      nextClue = 6 + Math.random() * 8;
      if (p.floor + 1 < World.ROOF) { clue = { floor: p.floor + 1, x: 250 + Math.random() * 1400, t: 0 }; Sound.play('bang'); quake = Math.max(quake, 3); }
    }
  }

  // 새 층에서는 형광등이 하나씩 켜짐. 몇 개는 계속 깜빡임
  function lamp(i, n, f) {
    const order = World.exitSide(i) > 0 ? n : LAMPS.length - 1 - n; // 들어온 쪽부터
    const on = f.since - .25 - order * .17;
    if (on < 0) return 0;
    if (on < .22) return Math.sin(on * 80) > 0 ? 1 : .15;
    if ((n + i) % 4 === 2) return rnd(Math.floor(time * 13) + n * 31 + i * 7) < .2 ? .1 : .85;
    return .95 + .05 * Math.sin(time * 17 + n);
  }

  // 현재 층의 어둠: 작은 보조 캔버스에서 조명 부분만 걷어냄
  function lightCurrent(c, i, f, p) {
    const fy = World.floorY(i), top = fy - FH + 16;
    d.setTransform(.5, 0, 0, .5, 0, 0);
    d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, BW, FH);
    d.fillStyle = 'rgba(1,3,6,.78)'; d.fillRect(0, 0, BW, FH);
    d.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => {
      const g = d.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g; d.fillRect(x - r, y - r, r * 2, r * 2);
    };
    LAMPS.forEach((x, n) => hole(x, 45, 240, .82 * lamp(i, n, f)));
    const px = p.x, py = p.y - top - 88;
    hole(px, py + 20, 130, .8 * p.alpha);
    for (const [spread, a] of [[85, .35], [55, .45], [28, .6]]) { // 손전등
      const g = d.createLinearGradient(px, 0, px + p.face * 430, 0);
      g.addColorStop(0, `rgba(0,0,0,${a * p.alpha})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g; d.beginPath(); d.moveTo(px + p.face * 12, py);
      d.lineTo(px + p.face * 430, py - spread); d.lineTo(px + p.face * 430, py + spread); d.fill();
    }
    c.drawImage(dark, 0, top, BW, FH);
    LAMPS.forEach((x, n) => {
      const k = lamp(i, n, f);
      box(c, x - 34, top + 12, 68, 7, `rgb(${50 + 170 * k},${55 + 175 * k},${52 + 150 * k})`);
      if (k < .2) return;
      const g = c.createLinearGradient(0, top + 18, 0, fy);
      g.addColorStop(0, `rgba(190,205,170,${.13 * k})`); g.addColorStop(1, 'rgba(190,205,170,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(x - 30, top + 19); c.lineTo(x + 30, top + 19); c.lineTo(x + 130, fy); c.lineTo(x - 130, fy); c.fill();
    });
  }

  // 지나온 층은 조금 어둡게, 안 가본 층은 완전히 가림
  function shade(c, i, floors, p) {
    const f = floors[i], fy = World.floorY(i), top = fy - FH + 16;
    if (f.seen && p.floor === i) return lightCurrent(c, i, f, p);
    if (f.seen) {
      box(c, 0, top, BW, FH, 'rgba(1,4,8,.48)');
      // 열린 비상구의 초록빛은 계속 보임
      const x = World.doorX(World.exitSide(i));
      const g = c.createRadialGradient(x, fy - 156, 1, x, fy - 156, 55);
      g.addColorStop(0, 'rgba(60,255,130,.35)'); g.addColorStop(1, 'rgba(60,255,130,0)');
      box(c, x - 55, fy - 184, 110, 80, g);
      return;
    }
    box(c, 0, top, BW, FH, '#040607');
    box(c, 0, fy, BW, 3, '#171c1e');
    if (flash > .35 && i % 2 === 1) silhouette(c, 560 + rnd(i * 5) * 800, fy, flash);
    if (clue && clue.floor === i) {
      c.fillStyle = `rgba(150,145,130,${.55 * (1 - clue.t / 1.3)})`;
      for (let k = 0; k < 22; k++) c.fillRect(clue.x + (rnd(k) - .5) * 90, fy + 4 + clue.t * (30 + rnd(k + 3) * 50), 2, 2 + rnd(k + 8) * 4);
    }
  }
  // 번개 때 잠깐 보이는 정체 모를 형체
  function silhouette(c, x, fy, a) {
    c.save(); c.globalAlpha = (a - .35) * .9; c.fillStyle = c.strokeStyle = '#46535c'; c.lineCap = 'round';
    c.beginPath(); c.ellipse(x + 14, fy - 116, 11, 14, .5, 0, 7); c.fill();
    c.lineWidth = 24; c.beginPath(); c.moveTo(x - 4, fy - 62); c.lineTo(x + 7, fy - 96); c.stroke();
    c.lineWidth = 9; c.beginPath();
    c.moveTo(x - 4, fy - 62); c.lineTo(x - 18, fy - 6); c.moveTo(x - 2, fy - 60); c.lineTo(x + 14, fy - 6);
    c.moveTo(x + 8, fy - 98); c.lineTo(x + 30, fy - 62); c.lineTo(x + 34, fy - 30); c.stroke();
    c.restore();
  }

  function sky(c, cam) {
    const g = c.createLinearGradient(0, 0, 0, CFG.H);
    g.addColorStop(0, '#0b1118'); g.addColorStop(1, '#151b20');
    box(c, 0, 0, CFG.W, CFG.H, g);
    if (flash > 0) box(c, 0, 0, CFG.W, CFG.H, `rgba(150,175,200,${flash * flash * .4})`);
  }
  function rain(c) { // 건물 밖(옥상 위)에만 내림. 월드 좌표
    const top = Camera.y, roof = World.floorY(World.ROOF);
    if (top >= roof) return;
    c.strokeStyle = 'rgba(160,185,200,.28)'; c.lineWidth = 1; c.beginPath();
    for (let k = 0; k < 150; k++) {
      const x = (rnd(k) * BW + time * 90) % BW, y = top + (rnd(k + 200) * 900 + time * (700 + rnd(k) * 300)) % 900;
      if (y < roof - 16) { c.moveTo(x, y); c.lineTo(x + 3, y + 16); }
    }
    c.stroke();
  }
  function blood(x, y, dir) {
    const floor = Math.ceil((y + 1) / FH) * FH;
    for (let k = 0; k < 11 && drops.length < 160; k++)
      drops.push({ x, y, floor, vx: dir * (30 + Math.random() * 200), vy: -170 + Math.random() * 220, life: .5 + Math.random() * 1.4, r: 1.2 + Math.random() * 2.4 });
  }
  function muzzle(x, y, endX) { shots.push({ x, y, endX, t: 0 }); }
  // 어둠을 덧그린 뒤에 그려야 하는 것: 피, 총구 화염
  function front(c) {
    c.fillStyle = '#5c0f0d';
    for (const b of drops) c.fillRect(b.x, b.y - b.r, b.r * 1.5, b.r);
    for (const s of shots) {
      const dir = Math.sign(s.endX - s.x) || 1, g = c.createRadialGradient(s.x, s.y, 1, s.x, s.y, 130);
      g.addColorStop(0, 'rgba(255,200,110,.55)'); g.addColorStop(1, 'rgba(255,160,60,0)');
      box(c, s.x - 130, s.y - 100, 260, 188, g);
      c.strokeStyle = 'rgba(255,225,160,.55)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.endX, s.y); c.stroke();
      c.fillStyle = '#ffe7a8'; c.beginPath(); c.moveTo(s.x, s.y - 6); c.lineTo(s.x + dir * 28, s.y); c.lineTo(s.x, s.y + 6); c.fill();
    }
  }
  function vignette(c, p) { // 피격과 낮은 체력의 붉은 테두리
    const a = Math.max(pain * .55, p.hp <= 35 ? .25 + .1 * Math.sin(time * 8) : 0);
    if (!a) return;
    const g = c.createRadialGradient(CFG.W / 2, CFG.H / 2, CFG.H * .35, CFG.W / 2, CFG.H / 2, CFG.W * .62);
    g.addColorStop(0, 'rgba(110,0,0,0)'); g.addColorStop(1, `rgba(110,0,0,${a})`);
    box(c, 0, 0, CFG.W, CFG.H, g);
  }
  return {
    update, shade, blood, muzzle, front, vignette,
    hurt() { pain = 1; quake = 8; }, sky, rain,
    shake(v) { quake = Math.max(quake, v); },
    get offset() { return quake ? (Math.random() - .5) * quake : 0; },
    get time() { return time; }
  };
})();
