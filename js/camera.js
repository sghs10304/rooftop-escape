// 기본: 건물 폭 전체. 확대: 플레이어를 따라감. (x, y는 화면 왼쪽 위의 월드 좌표)
const Camera = {
  x: 0, y: 0, zoom: CFG.ZOOM_BASE, near: false, mix: 0,
  // 1층은 화면 맨 아래. 플레이어 층이 화면 중앙에 오면 그때부터 따라 올라감
  wide(p) {
    const vh = CFG.H / CFG.ZOOM_BASE;
    return { cx: CFG.BW / 2, cy: Math.min(60 - vh / 2, World.floorY(p.floor) - CFG.FH / 2 + 8) };
  },
  close(p) {
    const vw = CFG.W / CFG.ZOOM_NEAR, vh = CFG.H / CFG.ZOOM_NEAR;
    return { cx: clamp(p.x + p.face * 90, vw / 2, CFG.BW - vw / 2), cy: Math.min(60 - vh / 2, World.floorY(p.floor) - 85) };
  },
  follow(p, dt) {
    const a = this.wide(p), b = this.close(p);
    if (this.wx === undefined) Object.assign(this, { wx: a.cx, wy: a.cy, nx: b.cx, ny: b.cy });
    this.wy = approach(this.wy, a.cy, 4.5, dt);
    this.nx = approach(this.nx, b.cx, 7, dt); this.ny = approach(this.ny, b.cy, 4.5, dt);
    this.mix = approach(this.mix, this.near ? 1 : 0, 4.5, dt);
    const m = this.mix;
    this.zoom = lerp(CFG.ZOOM_BASE, CFG.ZOOM_NEAR, m);
    const vw = CFG.W / this.zoom, vh = CFG.H / this.zoom;
    this.x = clamp(lerp(a.cx, this.nx, m) - vw / 2, 0, CFG.BW - vw);
    this.y = lerp(this.wy, this.ny, m) - vh / 2;
  }
};
