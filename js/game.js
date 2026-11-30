// 전체 흐름 연결 (플레이어는 나중에 2명까지)
(() => {
  const ctx = document.getElementById('game').getContext('2d');
  Game.players = [Player.create(160)];
  let last = performance.now(), acc = 0;

  function update(dt) {
    const cmd = Input.read();
    for (const p of Game.players) Player.update(p, cmd, dt);
    Camera.follow(Game.players[0], dt);
  }
  function render() {
    ctx.fillStyle = '#0f1416'; ctx.fillRect(0, 0, CFG.W, CFG.H);
    ctx.save(); ctx.translate(-Math.round(Camera.x), -Math.round(Camera.y));
    World.draw(ctx, Camera, Game.players[0].time);
    for (const p of Game.players) Player.draw(ctx, p);
    ctx.restore();
    World.lighting(ctx, Camera, Game.players[0], Game.players[0].time);
    ctx.fillStyle = '#d8d8cc'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(World.floorName(Game.players[0].x), CFG.W / 2, 30);
    ctx.font = '13px sans-serif'; ctx.fillStyle = '#9aa09a';
    ctx.fillText('A·D 이동   W 점프   F 방망이', CFG.W / 2, CFG.H - 14);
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
