// 전체 흐름 연결 (플레이어는 나중에 2명까지)
(() => {
  const ctx = document.getElementById('game').getContext('2d');
  const { BW, FH } = CFG;
  Game.players = [Player.create(105)];
  Stages.reset();
  Game.players[0].x = 150;
  let last = performance.now(), acc = 0;

  function update(dt) {
    const p = Game.players[0], cmd = Input.read();
    if (cmd.zoom) Camera.near = !Camera.near;
    Player.update(p, Stages.update(p, cmd, dt), dt);
    Effects.update(dt, p);
    Camera.follow(p, dt);
  }

  function render() {
    const p = Game.players[0], floors = Stages.floors, z = Camera.zoom;
    Effects.sky(ctx, Camera);
    ctx.save();
    ctx.scale(z, z); ctx.translate(-Camera.x, -Camera.y + Effects.offset);
    const viewH = CFG.H / z, roofY = World.floorY(World.ROOF);
    Effects.rain(ctx);
    // 지면
    World.box(ctx, 0, 16, BW, 200, '#090b0c');
    for (let i = 0; i <= World.ROOF; i++) {
      const fy = World.floorY(i);
      if (fy + 16 < Camera.y || fy - FH * 2 > Camera.y + viewH) continue;
      if (i === World.ROOF) {
        World.drawRoof(ctx, Effects.time);
        if (!floors[i].seen) World.box(ctx, 0, fy - 180, BW, 180, 'rgba(3,5,7,.9)');
      } else {
        if (floors[i].seen) World.drawFloor(ctx, i, floors[i]);
      }
      if (p.floor === i) Player.draw(ctx, p);
      if (i < World.ROOF) Effects.shade(ctx, i, floors, p);
    }
    // 건물 외벽
    World.box(ctx, 0, roofY, 18, -roofY + 16, '#2c3234'); World.box(ctx, BW - 18, roofY, 18, -roofY + 16, '#2c3234');
    ctx.restore();
    hud(p, floors);
  }

  function hud(p, floors) {
    const text = (s, x, y, size, color, align = 'center') => {
      ctx.font = `bold ${size}px sans-serif`; ctx.textAlign = align;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(s, x, y);
      ctx.fillStyle = color; ctx.fillText(s, x, y);
    };
    text(p.floor < World.ROOF ? `${p.floor + 1}F` : '옥상', 24, 40, 26, '#e4e4d6', 'left');
    const b = Stages.banner;
    if (b) { ctx.globalAlpha = Math.min(1, b.t); text(b.text, CFG.W / 2, 90, 28, '#dfe6d4'); ctx.globalAlpha = 1; }
    text('A·D 이동   W 점프   F 방망이   Z 확대   K 층 클리어(테스트용)', CFG.W / 2, CFG.H - 18, 16, '#b4bab0');
    if (p.floor === World.ROOF) text('맵 테스트 끝 - 옥상 방어전은 다음 단계', CFG.W / 2, 130, 18, '#c8b878');
    // 자동 이동 중 짧은 암전과 발소리 표시
    const m = Stages.moving;
    if (m && m.name === 'climb') {
      const k = m.t / .8;
      World.box(ctx, 0, 0, CFG.W, CFG.H, `rgba(0,0,0,${.8 * Math.sin(Math.PI * clamp(k, 0, 1))})`);
      text('뚜벅 '.repeat(1 + Math.floor(k * 2.9)).trim(), CFG.W / 2, CFG.H / 2, 22, '#8f978c');
    }
  }

  // 고정 시간 간격: 프레임이 떨어져도 게임 속도는 같음
  function frame(now) {
    acc += Math.min(.1, (now - last) / 1000); last = now;
    while (acc >= CFG.STEP) { update(CFG.STEP); acc -= CFG.STEP; }
    render();
    requestAnimationFrame(frame);
  }
  Camera.follow(Game.players[0], 0);
  requestAnimationFrame(frame);
})();
