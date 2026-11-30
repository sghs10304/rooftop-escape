// 층 지형과 임시 배경 (배경 이미지는 나중에 교체)
const World = (() => {
  // [x, 바닥 y] 점을 이은 하나의 지면
  const PTS = [[0, 900], [1500, 900], [2000, 620], [3500, 620], [4000, 340], [5000, 340]];
  const WIDTH = 5000;
  const FLOORS = [
    { x0: 0, x1: 1500, y: 900, name: '1F 로비' },
    { x0: 2000, x1: 3500, y: 620, name: '2F 계단 구역' },
    { x0: 4000, x1: 5000, y: 340, name: '3F' }
  ];
  function ground(x) {
    for (let i = 1; i < PTS.length; i++) {
      const [ax, ay] = PTS[i - 1], [bx, by] = PTS[i];
      if (x <= bx) return lerp(ay, by, clamp((x - ax) / (bx - ax), 0, 1));
    }
    return PTS[PTS.length - 1][1];
  }
  function floorName(x) {
    const f = FLOORS.find(f => x >= f.x0 && x <= f.x1);
    return f ? f.name : '계단';
  }
  // 고정된 난수: 얼룩 위치가 프레임마다 바뀌지 않음
  const rnd = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  // 깜빡이는 비상등 위치
  const LAMPS = [];
  for (const f of FLOORS) for (let x = f.x0 + 350; x < f.x1 - 40; x += 430) LAMPS.push({ x, y: f.y - 210 });
  function power(i, t) {
    if (i % 3 !== 1) return .92 + .08 * Math.sin(t * 11 + i);
    return rnd(Math.floor(t * 14) + i * 31) < .22 ? .12 : 1;
  }
  function grime(ctx, f) {
    for (let i = 0; i < (f.x1 - f.x0) / 38; i++) {
      const s = f.y + i, x = f.x0 + rnd(s) * (f.x1 - f.x0 - 40), y = f.y - 240 + rnd(s + 1) * 220;
      ctx.fillStyle = `rgba(0,0,0,${.08 + rnd(s + 2) * .18})`;
      ctx.fillRect(x, y, 2 + rnd(s + 3) * 5, 14 + rnd(s + 4) * 60); // 물 흘러내린 자국
      if (i % 4 === 0) { // 갈라진 금
        ctx.strokeStyle = 'rgba(5,6,7,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 1; k < 6; k++) ctx.lineTo(x + (rnd(s + k * 7) - .5) * 24 + k * 5, y + k * 11);
        ctx.stroke();
      }
      ctx.fillStyle = '#2d3131'; ctx.fillRect(f.x0 + rnd(s + 9) * (f.x1 - f.x0 - 30), f.y - 3 - rnd(s + 5) * 3, 3 + rnd(s + 6) * 15, 3 + rnd(s + 7) * 4); // 잔해
    }
    for (let x = f.x0 + 620; x < f.x1 - 200; x += 760) { // 오래된 핏자국
      ctx.fillStyle = 'rgba(66,14,12,.8)';
      for (let k = 0; k < 16; k++) {
        ctx.beginPath(); ctx.arc(x + (rnd(x + k) - .5) * 50, f.y - 95 + (rnd(x + k + 40) - .5) * 38, 1 + rnd(x + k + 9) * 6, 0, 7); ctx.fill();
        if (k % 3 === 0) ctx.fillRect(x + (rnd(x + k) - .5) * 50, f.y - 95, 2, 16 + rnd(x + k + 3) * 45);
      }
    }
  }
  function draw(ctx, cam, t) {
    // 벽, 문, 비상등
    for (const f of FLOORS) {
      if (f.x1 < cam.x || f.x0 > cam.x + CFG.W) continue;
      ctx.fillStyle = '#394143'; ctx.fillRect(f.x0, f.y - 250, f.x1 - f.x0, 250);
      ctx.fillStyle = '#293033'; ctx.fillRect(f.x0, f.y - 70, f.x1 - f.x0, 70);
      for (let x = f.x0 + 160; x < f.x1 - 100; x += 330) {
        ctx.fillStyle = '#151a1c'; ctx.fillRect(x, f.y - 150, 76, 150);
        ctx.fillStyle = '#4b514d'; ctx.fillRect(x + 62, f.y - 78, 6, 6);
      }
      grime(ctx, f);
    }
    // 지면
    ctx.beginPath(); ctx.moveTo(PTS[0][0], PTS[0][1]);
    for (const p of PTS) ctx.lineTo(p[0], p[1]);
    ctx.lineTo(WIDTH, 1200); ctx.lineTo(0, 1200); ctx.closePath();
    ctx.fillStyle = '#121618'; ctx.fill();
    ctx.strokeStyle = '#69716c'; ctx.lineWidth = 3; ctx.stroke();
    // 계단 디딤판과 난간
    for (let i = 1; i < PTS.length; i++) {
      const [ax, ay] = PTS[i - 1], [bx, by] = PTS[i];
      if (ay === by) continue;
      ctx.strokeStyle = '#8a938f'; ctx.lineWidth = 2;
      for (let s = 0; s < 14; s++) {
        const x = lerp(ax, bx, s / 14), y = lerp(ay, by, (s + 1) / 14);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lerp(ax, bx, (s + 1) / 14), y); ctx.stroke();
      }
      ctx.strokeStyle = '#3a4244'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(ax, ay - 70); ctx.lineTo(bx, by - 70); ctx.stroke();
    }
  }
  // 어둠: 손전등과 비상등 주변만 밝게 (작은 보조 캔버스라 가벼움)
  const dark = document.createElement('canvas'); dark.width = CFG.W / 2; dark.height = CFG.H / 2;
  const d = dark.getContext('2d');
  function glow(g, x, y, r, rgb, a) {
    const v = g.createRadialGradient(x, y, 0, x, y, r);
    v.addColorStop(0, `rgba(${rgb},${a})`); v.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = v; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function lighting(ctx, cam, p, t) {
    d.setTransform(.5, 0, 0, .5, 0, 0);
    d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, CFG.W, CFG.H);
    d.fillStyle = 'rgba(2,5,8,.76)'; d.fillRect(0, 0, CFG.W, CFG.H);
    d.globalCompositeOperation = 'destination-out';
    const px = p.x - cam.x, py = p.y - cam.y - 90;
    glow(d, px, py + 20, 150, '0,0,0', .85);
    // 손전등 빛줄기
    for (const [spread, a] of [[150, .45], [100, .55], [55, .7]]) {
      const v = d.createLinearGradient(px, 0, px + p.face * 470, 0);
      v.addColorStop(0, `rgba(0,0,0,${a})`); v.addColorStop(.7, `rgba(0,0,0,${a * .7})`); v.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = v; d.beginPath(); d.moveTo(px + p.face * 8, py);
      d.lineTo(px + p.face * 470, py - spread); d.lineTo(px + p.face * 470, py + spread * .85); d.closePath(); d.fill();
    }
    LAMPS.forEach((l, i) => {
      const x = l.x - cam.x, y = l.y - cam.y;
      if (x > -200 && x < CFG.W + 200) glow(d, x, y + 40, 170, '0,0,0', .75 * power(i, t));
    });
    ctx.drawImage(dark, 0, 0, CFG.W, CFG.H);
    LAMPS.forEach((l, i) => {
      const x = l.x - cam.x, y = l.y - cam.y, k = power(i, t);
      if (x < -200 || x > CFG.W + 200) return;
      glow(ctx, x, y + 20, 150, '190,55,25', .22 * k);
      ctx.fillStyle = `rgba(255,120,60,${.25 + .7 * k})`; ctx.fillRect(x - 14, y - 4, 28, 7);
    });
  }
  return { WIDTH, ground, floorName, draw, lighting };
})();
