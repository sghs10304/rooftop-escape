// 좌우와 계단을 끊김 없이 따라가는 카메라
const Camera = {
  x: 0, y: 900 - CFG.H * 0.74,
  follow(p, dt) {
    const tx = clamp(p.x - CFG.W / 2 + p.face * 90, 0, World.WIDTH - CFG.W);
    const ty = World.ground(p.x) - CFG.H * 0.74; // 점프에는 흔들리지 않음
    this.x = approach(this.x, tx, 6, dt);
    this.y = approach(this.y, ty, 6, dt);
  }
};
