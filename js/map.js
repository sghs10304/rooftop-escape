// 건물 단면도: 일반 주거층 지형과 그림 (월드 좌표: 1층 바닥 y=0, 위로 갈수록 음수)
const World = (() => {
  const { BW, FH, FLOORS } = CFG;
  const ROOF = FLOORS; // 옥상의 층 번호
  const ROOMS = [480, 760, 1160, 1440]; // 방문 중심 x
  const floorY = i => -i * FH;
  // 지그재그: 짝수 번호(1,3,5층)는 오른쪽, 홀수 번호(2,4,6층)는 왼쪽으로 나감
  const exitSide = i => i % 2 === 0 ? 1 : -1;
  const doorX = side => side > 0 ? BW - 105 : 105;
  const shutterX = side => side > 0 ? BW - 265 : 265;
  const bounds = i => i === ROOF ? [70, BW - 70] : [58, BW - 58];
  const rnd = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

  function box(c, x, y, w, h, color) { c.fillStyle = color; c.fillRect(x, y, w, h); }

  // 움직이지 않는 벽 그림은 층마다 한 번만 그려 저장 (크롬북 최적화)
  const cache = [];
  const SCALE = 1.4;
  function paintFloor(i) {
    const cv = document.createElement('canvas'); cv.width = BW * SCALE; cv.height = FH * SCALE;
    const c = cv.getContext('2d'); c.scale(SCALE, SCALE);
    const H = FH, base = H - 16, seed = i * 977 + 13;
    // 벽지와 아래쪽 페인트 벽
    box(c, 0, 0, BW, H, '#59605a'); box(c, 0, base - 62, BW, 62, '#3d4641'); box(c, 0, base - 65, BW, 3, '#2b312e');
    // 양끝 계단실
    for (const x of [18, BW - 188]) { box(c, x, 0, 170, base, '#42494a'); box(c, x === 18 ? 186 : x - 6, 0, 8, base, '#272d2f'); }
    // 얼룩, 흐른 자국, 금
    for (let k = 0; k < 90; k++) {
      const s = seed + k * 11, x = rnd(s) * BW, y = 14 + rnd(s + 1) * (base - 40);
      c.fillStyle = `rgba(12,14,10,${.07 + rnd(s + 2) * .16})`;
      if (k % 3) c.fillRect(x, y, 2 + rnd(s + 3) * 4, 8 + rnd(s + 4) * 50);
      else { c.beginPath(); c.ellipse(x, y, 8 + rnd(s + 5) * 30, 4 + rnd(s + 6) * 16, rnd(s), 0, 7); c.fill(); }
      if (k % 9 === 0) {
        c.strokeStyle = 'rgba(10,12,12,.65)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y);
        for (let n = 1; n < 7; n++) c.lineTo(x + n * 5 + (rnd(s + n) - .5) * 18, y + n * 9);
        c.stroke();
      }
    }
    // 방문: 철제 현관문과 호수
    ROOMS.forEach((x, n) => {
      box(c, x - 40, base - 134, 80, 134, '#202526');
      c.fillStyle = '#a7aa9a'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center';
      box(c, x - 18, base - 150, 36, 13, '#1d2222'); c.fillText(`${i + 1}0${n + 1}`, x, base - 140);
      // 우유 투입구 옆 전단지
      box(c, x + 50, base - 92, 15, 20, '#8b8877'); box(c, x + 53, base - 87, 9, 2, '#4a463c'); box(c, x + 53, base - 81, 9, 2, '#4a463c');
    });
    // 배선, 계량기함, 소화전
    c.strokeStyle = '#1b2021'; c.lineWidth = 3; c.beginPath(); c.moveTo(190, 24);
    for (let x = 190; x <= BW - 190; x += 220) c.quadraticCurveTo(x + 110, 28 + rnd(seed + x) * 18, x + 220, 24);
    c.stroke();
    for (const x of [600, 1300]) { box(c, x, base - 120, 46, 54, '#6b6e66'); box(c, x + 4, base - 116, 38, 20, '#262c2c'); box(c, x + 22, base - 92, 2, 22, '#44473f'); }
    const hx = i % 2 ? 900 : 1000;
    box(c, hx, base - 72, 44, 60, '#5c221d'); box(c, hx + 5, base - 66, 34, 30, '#2a1513');
    c.fillStyle = '#c9bba0'; c.font = '10px sans-serif'; c.fillText('소화전', hx + 22, base - 20);
    // 복도에 버려진 물건
    const junk = [350, 640, 880, 1040, 1290, 1580];
    junk.forEach((x, k) => {
      const t = Math.floor(rnd(seed + k) * 4);
      if (t === 0) { box(c, x, base - 24, 34, 24, '#65503a'); box(c, x + 6, base - 42, 26, 18, '#745d43'); box(c, x + 15, base - 24, 4, 24, '#8c8064'); }
      if (t === 1) { c.strokeStyle = '#151819'; c.lineWidth = 3; for (const d of [0, 44]) { c.beginPath(); c.arc(x + d, base - 15, 14, 0, 7); c.stroke(); }
        c.beginPath(); c.moveTo(x, base - 15); c.lineTo(x + 18, base - 34); c.lineTo(x + 44, base - 15); c.lineTo(x + 22, base - 15); c.closePath(); c.moveTo(x + 36, base - 40); c.lineTo(x + 44, base - 15); c.stroke(); }
      if (t === 2) { box(c, x, base - 30, 18, 30, '#27302c'); box(c, x - 2, base - 33, 22, 5, '#333e38'); }
    });
    // 핏자국과 손자국
    const bx = 330 + rnd(seed + 5) * 1200;
    c.fillStyle = 'rgba(74,12,10,.85)';
    for (let k = 0; k < 18; k++) {
      const x = bx + (rnd(seed + k) - .5) * 56, y = base - 80 + (rnd(seed + k + 40) - .5) * 34;
      c.beginPath(); c.arc(x, y, 1 + rnd(seed + k + 9) * 5, 0, 7); c.fill();
      if (k % 3 === 0) c.fillRect(x, y, 2, 10 + rnd(seed + k + 3) * 38);
    }
    c.strokeStyle = 'rgba(70,10,8,.6)'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(bx + 40, base - 3); c.quadraticCurveTo(bx + 100, base - 1, bx + 175, base - 4); c.stroke();
    // 층 표시
    c.fillStyle = 'rgba(190,196,180,.55)'; c.font = 'bold 30px sans-serif';
    c.fillText(`${i + 1}F`, exitSide(i) > 0 ? 225 : BW - 225, 64);
    // 천장 슬래브, 바닥
    box(c, 0, 0, BW, 12, '#1a1e1f'); box(c, 0, base, BW, 16, '#202425'); box(c, 0, base, BW, 3, '#6d726b');
    for (let x = 0; x < BW; x += 64) box(c, x, base + 3, 2, 13, '#15181a');
    return cv;
  }

  // 방문: shake는 이후 좀비 출몰 예고에 사용
  function roomDoor(c, x, fy, open = 0, shake = 0) {
    const ox = shake ? Math.sin(shake * 90) * 2 : 0, w = 70 * (1 - open * .75);
    box(c, x - 35, fy - 129, 70, 129, '#050606');
    box(c, x - 35 + ox, fy - 129, w, 129, '#38403f');
    box(c, x - 29 + ox, fy - 120, w - 12, 48, '#303736'); box(c, x - 29 + ox, fy - 62, w - 12, 52, '#303736');
    box(c, x - 35 + ox + w - 14, fy - 64, 8, 12, '#8d8a76');
  }
  // 비상구: open 0~1, glow는 초록 등 밝기
  function exitDoor(c, x, fy, open, glow) {
    const top = fy - 138;
    box(c, x - 46, top - 6, 92, 144, '#171b1c'); box(c, x - 39, top, 78, 138, '#030404');
    const w = 78 * (1 - open * .82);
    box(c, x - 39, top, w, 138, '#536058');
    if (w > 30) { box(c, x - 39 + w * .3, top + 14, w * .35, 30, '#111716'); box(c, x - 39 + w * .12, top + 76, w * .72, 6, '#9a9c8e'); }
    const g = c.createRadialGradient(x, top - 18, 2, x, top - 18, 85);
    g.addColorStop(0, `rgba(60,255,130,${.5 * glow})`); g.addColorStop(1, 'rgba(60,255,130,0)');
    box(c, x - 85, top - 34, 170, 120, g);
    box(c, x - 28, top - 29, 56, 19, `rgb(${12 + 14 * glow},${55 + 135 * glow},${34 + 62 * glow})`);
    c.fillStyle = `rgba(225,255,230,${.4 + .6 * glow})`; c.font = 'bold 12px sans-serif'; c.textAlign = 'center';
    c.fillText('비상구', x, top - 15);
  }
  // 세이프티룸 철문 (지금은 열리는 모습만)
  function shutter(c, x, fy, open) {
    const top = fy - 126;
    box(c, x - 48, top - 8, 96, 134, '#23282a'); box(c, x - 41, top, 82, 126, '#040405');
    if (open > .05) { const g = c.createLinearGradient(0, top, 0, fy); g.addColorStop(0, 'rgba(255,180,90,.04)'); g.addColorStop(1, 'rgba(255,170,80,.28)'); box(c, x - 41, top, 82, 126, g); }
    const h = 126 * (1 - open * .88);
    box(c, x - 41, top, 82, h, '#5d6264');
    for (let y = top + 8; y < top + h - 2; y += 11) box(c, x - 41, y, 82, 3, '#33383a');
    for (let k = 0; k < 8; k++) box(c, x - 41 + k * 11, top + h - 7, 6, 7, k % 2 ? '#14150f' : '#a8872d');
  }

  function drawFloor(c, i, st, doors) {
    if (!cache[i]) cache[i] = paintFloor(i);
    const fy = floorY(i), side = exitSide(i);
    c.drawImage(cache[i], 0, fy - FH + 16, BW, FH);
    for (const x of ROOMS) {
      const d = doors && doors.find(d => d.x === x);
      // 흔들리다가 벌컥 열리고, 잠시 뒤 닫힘
      roomDoor(c, x, fy, d && d.t > 1 ? clamp(Math.min((d.t - 1) * 6, (2.4 - d.t) * 3), 0, 1) : 0, d && d.t < 1 ? d.t : 0);
    }
    // 들어온 쪽 문 (1층은 건물 입구)
    exitDoor(c, doorX(-side), fy, st.entryOpen, .12);
    exitDoor(c, doorX(side), fy, st.exitOpen, st.glow);
    shutter(c, shutterX(side), fy, st.shutter);
  }

  function drawRoof(c, t) {
    const fy = floorY(ROOF), side = exitSide(ROOF - 1);
    // 난간과 물탱크
    for (let x = 30; x < BW - 20; x += 70) box(c, x, fy - 46, 5, 46, '#3a4246');
    box(c, 20, fy - 48, BW - 40, 5, '#4b555a');
    box(c, 520, fy - 150, 180, 104, '#2b3235'); for (const x of [535, 680]) box(c, x, fy - 46, 8, 46, '#222729');
    // 옥상 출입구
    const dx = doorX(side);
    box(c, dx - 75, fy - 168, 150, 168, '#333a3c'); exitDoor(c, dx, fy, 0, .15);
    // 헬기 착륙장과 구조 신호 장치
    const hx = side < 0 ? 1450 : 470;
    box(c, hx - 170, fy - 5, 340, 5, '#a7963e');
    for (const d of [-170, 164]) box(c, hx + d, fy - 12, 6, 7, Math.sin(t * 3) > 0 ? '#ff5540' : '#5a2019');
    box(c, 946, fy - 56, 28, 56, '#4a4f48'); box(c, 957, fy - 100, 5, 44, '#798078'); box(c, 954, fy - 106, 11, 8, '#762c23');
    box(c, 0, fy, BW, 16, '#202425'); box(c, 0, fy, BW, 3, '#7a8078');
  }

  return { ROOF, ROOMS, floorY, exitSide, doorX, shutterX, bounds, rnd, box, drawFloor, drawRoof };
})();
