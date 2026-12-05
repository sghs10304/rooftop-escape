// 생존자: 이동, 점프, 관절 애니메이션
const Player = (() => {
  const SWING = 0.46;
  // [시간, 손x, 손y(어깨 기준, +는 아래), 배트각, 상체기울기, 골반x, 앞발x, 앞발 들기]
  // 손은 항상 어깨 아래에 두어 팔꿈치가 반대로 꺾이지 않게 함
  const KEYS = [
    [0, 15, 19, 142, 6, 0, 17, 0], [.18, 3, 12, 190, 0, -5, 13, 5], [.40, -9, 8, 238, -7, -9, 22, 9],
    [.47, -9, 8, 244, -7, -9, 30, 3], [.54, 14, 7, 150, 7, 2, 34, 0], [.61, 34, 10, 88, 16, 8, 34, 0],
    [.70, 28, 21, 40, 19, 9, 34, 0], [.80, 17, 28, 14, 18, 8, 34, 0], [1, 15, 19, 142, 6, 0, 17, 0]
  ];
  function swingPose(t) {
    let i = 1; while (i < KEYS.length - 1 && t > KEYS[i][0]) i++;
    const a = KEYS[i - 1], b = KEYS[i];
    let u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    if (a[0] < .47 || a[0] >= .70) u = smooth(u); // 타격 구간은 빠르게
    const v = a.map((n, k) => lerp(n, b[k], u));
    return { hx: v[1], hy: v[2], bat: v[3], lean: v[4], hipX: v[5], front: v[6], lift: v[7] };
  }

  function create(x) {
    const p = { x, floor: 0, alpha: 1, y: World.floorY(0), vy: 0, face: 1, grounded: true, moving: false, phase: 0, time: 0, swing: -1,
      hp: 100, lives: 1, down: false, downT: 0, safe: 0, stun: 0, stamina: 100, grabbed: 0, grabEscape: 0, grabLast: 0, arms: Weapons.create() };
    p.pose = target(p);
    return p;
  }

  function target(p) {
    const q = { hipY: -72.5 + Math.sin(p.time * 2.4), hipX: 0, lean: 6, hx: 15, hy: 19 + Math.sin(p.time * 2.4) * .8, bat: 142,
      f0x: -15, f0y: 0, f1x: 17, f1y: 0 };
    if (!p.grounded) {
      const rising = p.vy < 0;
      Object.assign(q, { hipY: -68, lean: rising ? 10 : 5, f0x: -17, f0y: rising ? -17 : -8, f1x: 15, f1y: rising ? -27 : -9, hx: 14, hy: 16 });
    } else if (p.moving) {
      const STANCE = .45, STRIDE = 28;
      const foot = off => {
        const u = (p.phase + off) % 1;
        if (u < STANCE) return [STRIDE - 2 * STRIDE * u / STANCE, 0];
        const v = (u - STANCE) / (1 - STANCE);
        return [-STRIDE * Math.cos(Math.PI * v), -22 * Math.sin(Math.PI * v)];
      };
      [q.f0x, q.f0y] = foot(.5); [q.f1x, q.f1y] = foot(0);
      const s = Math.sin(p.phase * Math.PI * 2);
      q.hipY = -69 - 2.5 * Math.abs(s); q.lean = 13;
      q.hx = 17 + 4 * s; q.hy = 18 + 2 * Math.abs(s); q.bat = 128 + 5 * s;
    }
    return q;
  }

  // 피격 후 0.5초는 추가 피해 없음
  function hurt(p, damage, from) {
    if (p.down || p.safe > 0 || p.alpha < 1) return;
    p.hp = Math.max(0, p.hp - damage); p.safe = .5; p.stun = .18; p.knock = from;
    Sound.play('hurt'); Effects.hurt(); Effects.blood(p.x, p.y - 105, from);
    if (p.hp <= 0) { p.down = true; p.downT = 0; p.swing = -1; p.arms.reload = -1; }
  }

  function update(p, cmd, dt) {
    p.time += dt; p.safe = Math.max(0, p.safe - dt); p.stun = Math.max(0, p.stun - dt);
    if (p.down) {
      p.downT += dt; p.moving = false; p.y = World.floorY(p.floor); p.vy = 0; p.grounded = true;
      // 솔로 추가 목숨: 3초 뒤 그 자리에서 체력 40
      if (p.lives > 0 && p.downT >= 3) { p.lives--; p.down = false; p.hp = 40; p.safe = 2; Stages.say('다시 일어났습니다 - 추가 목숨 사용'); }
      return;
    }
    p.stamina = Math.min(100, p.stamina + (p.swing < 0 ? 20 : 5) * dt);
    if (p.grabbed > 0) {
      p.grabbed = Math.max(0, p.grabbed - dt);
      if (cmd.move && cmd.move !== p.grabLast) { p.grabEscape++; p.grabLast = cmd.move; }
      if (p.grabEscape >= 4) { p.grabbed = 0; Stages.say('포박에서 탈출했습니다'); }
      else cmd = { ...cmd, move: 0, jump: false };
    }
    const [minX, maxX] = World.bounds(p.floor);
    if (p.stun > 0) {
      p.x = clamp(p.x + p.knock * 120 * dt, minX, maxX);
      cmd = { move: 0 };
    }
    Weapons.update(p, cmd, dt);
    if (p.swing >= 0) { p.swing += dt / SWING; if (p.swing >= 1) p.swing = -1; }
    if (cmd.move && p.swing < 0) p.face = cmd.move;
    const before = p.x, oldPhase = p.phase;
    const speed = CFG.SPEED * (p.swing >= 0 ? .35 : 1);
    p.x = clamp(p.x + cmd.move * speed * dt, minX, maxX);
    p.moving = Math.abs(p.x - before) > .1;
    // 이동 거리에 맞춰 발을 움직여 미끄러짐을 줄임 (뒷걸음이면 반대로)
    if (p.moving) p.phase = (p.phase + (p.x - before) * p.face / 138 + 1) % 1;
    if (p.moving && p.grounded && Math.floor(oldPhase * 2) !== Math.floor(p.phase * 2)) Sound.play('step');
    if (cmd.jump && p.grounded) { p.vy = -CFG.JUMP; p.grounded = false; }
    const g = World.floorY(p.floor);
    if (p.grounded) p.y = g;
    else {
      p.vy += CFG.GRAVITY * dt; p.y += p.vy * dt;
      if (p.y >= g && p.vy >= 0) { p.y = g; p.vy = 0; p.grounded = true; }
    }
    // 자세 전환이 뚝 끊기지 않게 보간
    const q = target(p);
    const w = p.arms;
    if (w.current === 'pistol') {
      const bob = p.moving ? Math.sin(p.phase * Math.PI * 4) * 1.5 : 0;
      q.hx = 38 - w.kick * 7; q.hy = 5 + bob - w.kick * 3; q.lean -= w.kick * 5;
      if (w.reload >= 0) { q.hx = 24; q.hy = 17 + 4 * Math.sin(w.reload * Math.PI * 3); }
    }
    for (const k in q) p.pose[k] = approach(p.pose[k], q[k], 22, dt);
  }

  // 2관절 IK. bend: 무릎 +1(앞으로), 팔꿈치 -1(뒤·아래로). 방향이 고정이라 반대로 꺾이지 않음
  function ik(ax, ay, bx, by, l1, l2, bend) {
    const dx = bx - ax, dy = by - ay, raw = Math.hypot(dx, dy) || 1;
    // 완전히 펴지거나(관절 튐) 지나치게 접히지 않도록 제한
    const d = clamp(raw, (l1 + l2) * .42, (l1 + l2) * .985);
    const base = Math.atan2(dy, dx);
    const t = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    return { jx: ax + l1 * Math.cos(base - bend * t), jy: ay + l1 * Math.sin(base - bend * t),
      ex: ax + d * Math.cos(base), ey: ay + d * Math.sin(base) };
  }

  const shade = (hex, f) => '#' + [1, 3, 5].map(i => Math.min(255, parseInt(hex.slice(i, i + 2), 16) * f | 0).toString(16).padStart(2, '0')).join('');
  function capsule(c, ax, ay, bx, by, r1, r2, color) {
    const a = Math.atan2(by - ay, bx - ax);
    c.beginPath();
    c.arc(ax, ay, r1, a + Math.PI / 2, a - Math.PI / 2);
    c.arc(bx, by, r2, a - Math.PI / 2, a + Math.PI / 2);
    c.closePath();
    c.lineWidth = 2; c.strokeStyle = '#0c0d0f'; c.stroke();
    c.fillStyle = color; c.fill();
  }
  function poly(c, pts, color) {
    c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
    c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = '#0c0d0f'; c.stroke();
    c.fillStyle = color; c.fill();
  }
  const dir = (deg, len) => [Math.sin(deg * Math.PI / 180) * len, Math.cos(deg * Math.PI / 180) * len];

  function draw(c, p) {
    let q = p.pose;
    if (p.swing >= 0) {
      const s = swingPose(p.swing);
      const w = Math.min(1, p.swing / .1, (1 - p.swing) / .12); // 시작·끝 연결
      const goal = { ...q, hx: s.hx, hy: s.hy, bat: s.bat, lean: s.lean, hipX: s.hipX };
      if (p.grounded) Object.assign(goal, { hipY: -67, f0x: -23, f0y: 0, f1x: s.front, f1y: -s.lift });
      const m = {}; for (const k in q) m[k] = lerp(q[k], goal[k], w);
      q = m;
    }
    c.save();
    c.globalAlpha = p.alpha;
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath();
    c.ellipse(p.x, World.floorY(p.floor) + 1, 28, 4, 0, 0, Math.PI * 2); c.fill();
    if (p.safe > 0 && !p.down && Math.floor(p.safe * 14) % 2) c.globalAlpha = p.alpha * .55;
    const fall = p.down ? smooth(clamp(p.downT / .5, 0, 1)) : 0;
    c.translate(p.x, p.y - 12 * fall); c.scale(p.face, 1); c.rotate(-fall * Math.PI / 2);

    const hipX = q.hipX, hipY = q.hipY;
    const r = q.lean * Math.PI / 180, ux = Math.sin(r), uy = -Math.cos(r);
    const T = (h, f) => [hipX + ux * h - uy * f, hipY + uy * h + ux * f];
    const sh = T(42, 1);
    const hx = sh[0] + q.hx, hy = sh[1] + q.hy;
    const gun = p.arms.current === 'pistol';
    const [kx, ky] = gun ? [-3, 3] : dir(q.bat, -7);

    function arm(front) {
      const col = shade('#4d5c40', front ? 1 : .62);
      const sx = sh[0] + (front ? 1 : -5), sy = sh[1] + 1;
      const a = ik(sx, sy, front ? hx : hx + kx, front ? hy : hy + ky, 24, 23, -1);
      capsule(c, sx, sy, a.jx, a.jy, 7.5, 5.6, col);
      capsule(c, a.jx, a.jy, a.ex, a.ey, 5.4, 3.8, col);
      return a;
    }
    const fist = (a, front) => capsule(c, a.ex - 1, a.ey, a.ex + 2, a.ey + 1, 4.6, 4.6, shade('#b07e60', front ? 1 : .65));
    function leg(n) {
      const f = n ? 1 : .62, hpx = hipX + (n ? 4 : -4);
      const fx = n ? q.f1x : q.f0x, fy = (n ? q.f1y : q.f0y) - 5;
      const a = ik(hpx, hipY, fx, fy, 37, 36, 1);
      capsule(c, hpx, hipY, a.jx, a.jy, 10, 7.2, shade('#323c4a', f));
      capsule(c, a.jx, a.jy, a.ex, a.ey, 7.2, 5, shade('#323c4a', f));
      const x = a.ex, y = a.ey;
      poly(c, [[x - 6, y - 5], [x + 4, y - 4], [x + 13, y + 1], [x + 13, y + 5], [x - 7, y + 5]], shade('#2d2521', f));
    }

    const back = arm(false);
    poly(c, [T(46, -9), T(44, -22), T(32, -25), T(11, -21), T(9, -9)], '#52422c');
    leg(0); leg(1);
    // 방망이는 몸 뒤로 젖힐 때 몸통 뒤에 그림
    const behind = !gun && q.bat > 175;
    const bat = () => {
      if (gun) {
        poly(c, [[hx - 3, hy - 2], [hx + 3, hy - 2], [hx, hy + 9], [hx - 6, hy + 8]], '#17191b');
        poly(c, [[hx - 5, hy - 8], [hx + 19, hy - 8], [hx + 19, hy - 2], [hx - 5, hy - 2]], '#34383c');
        c.fillStyle = '#7d848a'; c.fillRect(hx - 3, hy - 8, 20, 1.5);
        if (p.arms.reload >= .15 && p.arms.reload < .6) { c.fillStyle = '#222527'; c.fillRect(hx - 7, hy + 9 + (p.arms.reload - .15) * 55, 6, 12); }
        return;
      }
      const [ax, ay] = dir(q.bat, -12), [bx, by] = dir(q.bat, 56);
      capsule(c, hx + ax, hy + ay, hx + bx, hy + by, 2.4, 5.3, '#96703f');
      const [gx, gy] = dir(q.bat, 7);
      capsule(c, hx + ax, hy + ay, hx + gx, hy + gy, 2.4, 2.8, '#27211e');
    };
    if (behind) bat();
    fist(back, false);
    poly(c, [T(-5, -11), T(9, -10), T(24, -11), T(42, -13), T(51, -6), T(52, 5), T(40, 13), T(26, 12), T(12, 9), T(1, 10), T(-7, 5)], '#4d5c40');
    poly(c, [T(2, -11), T(5, -11), T(5, 10), T(1, 10)], '#2a221c');
    poly(c, [T(21, 2), T(22, 11), T(11, 10), T(10, 2)], '#404d35');
    // 목과 머리
    const n = T(52, 0), cx = n[0] + 3, cy = n[1] - 13;
    capsule(c, ...T(47, 0), cx - 2, cy + 6, 5.2, 5.2, '#95694f');
    const H = pts => pts.map(([x, y]) => [cx + x, cy + y]);
    poly(c, H([[-10, -7], [-5, -13], [5, -13], [10, -7], [10, -2], [14, 3], [10, 4], [11, 8], [8, 13], [1, 13], [-4, 8], [-10, 3]]), '#b07e60');
    poly(c, H([[-11, 4], [-13, -8], [-5, -16], [7, -15], [12, -8], [4, -9], [-1, -5], [-4, 2], [-6, 6]]), '#2f2119');
    poly(c, H([[-3, 5], [2, 8], [11, 8], [8, 13], [1, 13]]), '#705342');
    c.fillStyle = '#18141a'; c.fillRect(cx + 5, cy - 2, 3, 2);
    if (!behind && !gun) bat();
    // 타격 궤적
    if (p.swing > .50 && p.swing < .78) {
      c.lineCap = 'butt';
      for (let i = 0; i < 10; i++) {
        const t0 = Math.max(.47, p.swing - .13), a = swingPose(lerp(t0, p.swing, i / 10)), b = swingPose(lerp(t0, p.swing, (i + 1) / 10));
        const at = s => { const [x, y] = dir(s.bat, 48); return [sh[0] + s.hx + x, sh[1] + s.hy + y]; };
        c.strokeStyle = `rgba(235,225,200,${(i + 1) / 10 * .38 * clamp((.78 - p.swing) / .1, 0, 1)})`;
        c.lineWidth = 15; c.beginPath(); c.moveTo(...at(a)); c.lineTo(...at(b)); c.stroke();
      }
    }
    const front = arm(true); fist(front, true);
    if (gun) bat();
    c.restore();
  }
  return { create, update, draw, hurt, kit: { ik, capsule, poly, dir, shade } };
})();
