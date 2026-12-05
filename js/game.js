// 전체 흐름 연결 (플레이어는 나중에 2명까지)
(() => {
  const ctx = document.getElementById('game').getContext('2d');
  const { BW, FH } = CFG;
  function restart() {
    Enemies.reset(); Items.reset();
    Game.players = [Player.create(150)];
    Stages.reset(); Camera.wx = undefined; Camera.mix = 0;
    Camera.follow(Game.players[0], 0);
  }
  const over = p => p.down && p.lives === 0 && p.downT > 1.2;
  restart();
  let last = performance.now(), acc = 0;

  function update(dt) {
    const p = Game.players[0], cmd = Input.read();
    if (over(p) && cmd.restart) return restart();
    if (cmd.zoom) Camera.near = !Camera.near;
    Player.update(p, Stages.update(p, cmd, dt), dt);
    Enemies.update(p, dt);
    Items.update(p, cmd);
    Effects.update(dt, p);
    Sound.heart(p.hp, dt);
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
        if (floors[i].seen) {
          World.drawFloor(ctx, i, floors[i], Enemies.floor === i ? Enemies.doors : null);
          Items.draw(ctx, i, Effects.time);
          // 시체 먼저, 그 위에 살아 있는 감염자
          const here = Enemies.list.filter(e => e.floor === i);
          for (const e of here.filter(e => e.hp <= 0).concat(here.filter(e => e.hp > 0))) Enemies.draw(ctx, e, Effects.time);
        }
      }
      if (p.floor === i) Player.draw(ctx, p);
      if (i < World.ROOF) Effects.shade(ctx, i, floors, p);
    }
    Effects.front(ctx);
    Items.marks(ctx, p, Effects.time);
    // 건물 외벽
    World.box(ctx, 0, roofY, 18, -roofY + 16, '#2c3234'); World.box(ctx, BW - 18, roofY, 18, -roofY + 16, '#2c3234');
    ctx.restore();
    Effects.vignette(ctx, p);
    hud(p, floors);
  }

  function hud(p, floors) {
    const text = (s, x, y, size, color, align = 'center') => {
      ctx.font = `bold ${size}px sans-serif`; ctx.textAlign = align;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(s, x, y);
      ctx.fillStyle = color; ctx.fillText(s, x, y);
    };
    const w = p.arms;
    // 위 왼쪽 체력, 위 가운데 층, 아래 왼쪽 무기
    World.box(ctx, 24, 22, 224, 18, 'rgba(0,0,0,.65)');
    World.box(ctx, 26, 24, 220 * p.hp / 100, 14, p.hp > 35 ? '#6f9a63' : '#a8372c');
    World.box(ctx, 26, 46, 220, 7, 'rgba(0,0,0,.65)');
    World.box(ctx, 26, 46, 220 * p.stamina / 100, 7, '#c6aa58');
    text(`체력 ${p.hp}   추가 목숨 ${p.lives}`, 24, 70, 16, '#d9dccd', 'left');
    if (p.grabbed > 0) text(`포박 탈출 ${Math.min(4, p.grabEscape)} / 4`, CFG.W / 2, 82, 20, '#e4bd68');
    const left = Enemies.floor === p.floor ? Enemies.remaining() : 0;
    text((p.floor < World.ROOF ? `${p.floor + 1}F` : '옥상') + (left ? `  ·  남은 감염자 ${left}` : ''), CFG.W / 2, 40, 22, '#e4e4d6');
    text(w.current === 'bat' ? '야구방망이' : w.reload >= 0 ? '권총  재장전 중…' : `권총  ${w.mag} / ${w.spare}`, 24, CFG.H - 48, 22, '#e4e4d6', 'left');
    // 화면 밖 감염자 방향 표시
    for (const e of Enemies.on(p.floor)) {
      const sx = (e.x - Camera.x) * Camera.zoom;
      if (sx < 0 || sx > CFG.W) text(sx < 0 ? '◀' : '▶', sx < 0 ? 22 : CFG.W - 22, CFG.H / 2, 26, '#c4493a');
    }
    if (p.down && p.lives > 0) text(`쓰러짐… ${Math.max(1, Math.ceil(3 - p.downT))}`, CFG.W / 2, CFG.H / 2 - 80, 34, '#e0a090');
    if (over(p)) {
      World.box(ctx, 0, 0, CFG.W, CFG.H, 'rgba(0,0,0,.72)');
      text('게임 오버', CFG.W / 2, CFG.H / 2 - 10, 56, '#b83b2e');
      text('Enter 키로 다시 시작', CFG.W / 2, CFG.H / 2 + 44, 22, '#d5d5c8');
    }
    const b = Stages.banner;
    if (b) { ctx.globalAlpha = Math.min(1, b.t); text(b.text, CFG.W / 2, 100, 28, '#dfe6d4'); ctx.globalAlpha = 1; }
    text('A·D 이동  W 점프  F 방망이  G 발사  Q 교체  T 재장전  E 상호작용  Z 확대', CFG.W / 2, CFG.H - 18, 16, '#b4bab0');
    if (p.floor === World.ROOF) text('여기까지 구현 - 옥상 방어전은 다음 단계', CFG.W / 2, 130, 18, '#c8b878');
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
  requestAnimationFrame(frame);
})();
