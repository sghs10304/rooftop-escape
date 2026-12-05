// 일반 감염자: 방문에서 출몰, 추적, 준비 동작 후 공격
const Enemies = (() => {
  const TYPES = {
    walker: { hp: 50, damage: 14, speed: 105, reach: 66, windup: .52 },
    runner: { hp: 35, damage: 10, speed: 188, reach: 62, windup: .38 },
    tank: { hp: 250, damage: 25, speed: 62, reach: 78, windup: .78 },
    jumper: { hp: 45, damage: 12, speed: 112, reach: 72, windup: .68 },
    exploder: { hp: 40, damage: 30, speed: 104, reach: 150, windup: 1.05 },
    grappler: { hp: 55, damage: 10, speed: 92, reach: 100, windup: .72 }
  };
  const COUNT = [4, 5, 6, 7, 8, 9]; // 층별 출몰 수
  const MAX_ALIVE = 7, MAX_ATTACKERS = 2, WARN = 1.0;
  let list = [], doors = [], queue = 0, floor = -1, wait = 0, spawnIndex = 0;

  function reset() { list = []; doors = []; queue = 0; floor = -1; wait = 0; spawnIndex = 0; }
  function startFloor(i) { floor = i; queue = COUNT[i] || 0; wait = 1.7; doors = []; spawnIndex = 0; }
  const alive = i => list.filter(e => e.floor === i && e.hp > 0);
  const on = i => list.filter(e => e.floor === i && e.hp > 0 && e.state !== 'emerge');
  const remaining = () => queue + doors.filter(d => !d.spawned).length + alive(floor).length;

  function spawn(x) {
    const pools = [
      ['walker','walker','walker','walker'],
      ['walker','walker','walker','runner','runner'],
      ['walker','walker','runner','jumper','jumper','walker'],
      ['walker','walker','runner','jumper','tank','walker','runner'],
      ['walker','walker','runner','jumper','tank','grappler','walker','tank'],
      ['walker','runner','jumper','tank','exploder','grappler','walker','runner','tank']
    ];
    const pool = pools[floor] || pools[0];
    const type = pool[spawnIndex % pool.length];
    spawnIndex++;
    const T = TYPES[type];
    list.push({ type, floor, x, hp: T.hp, face: 1, state: 'emerge', t: 0, phase: Math.random(), cool: 0,
      speed: T.speed * (.88 + Math.random() * .24), offset: Math.random() * 18, flinch: 0, groan: 1 + Math.random() * 4,
      lift: 0, grabbed: false });
  }
  function damage(e, amount, dir, push) {
    if (e.hp <= 0) return;
    e.hp -= amount;
    e.flinch = e.type === 'tank' ? .35 : 1;
    const resistance = e.type === 'tank' ? .22 : 1;
    const [a, b] = World.bounds(e.floor);
    e.x = clamp(e.x + dir * push * resistance, a, b);
    Effects.blood(e.x, World.floorY(e.floor) - 112, dir);
    if (e.state === 'windup' && e.t < .18 && e.type !== 'tank' && e.type !== 'exploder') { e.state = 'chase'; e.cool = .3; }
    if (e.hp <= 0) { e.hp = 0; e.state = 'dead'; e.t = 0; e.fall = e.face === dir ? 1 : -1; Sound.play('groan'); Items.drop(e.floor, e.x); }
  }

  function spawnUpdate(p, dt) {
    wait -= dt;
    if (queue > 0 && wait <= 0 && alive(floor).length + doors.filter(d => !d.spawned).length < MAX_ALIVE) {
      // 플레이어 바로 앞 문은 피함
      const free = World.ROOMS.filter(x => !doors.some(d => d.x === x) && Math.abs(x - p.x) > 110);
      if (free.length) {
        doors.push({ x: free[Math.random() * free.length | 0], t: 0, bangs: 0, spawned: false });
        queue--; wait = .7 + Math.random() * 1.3;
      }
    }
    for (const d of doors) {
      d.t += dt;
      if (d.t < WARN && d.t > d.bangs * .34) { d.bangs++; Sound.play('bang'); Effects.shake(1.6); }
      if (!d.spawned && d.t >= WARN) { d.spawned = true; spawn(d.x); Sound.play('creak'); Sound.play('snarl'); }
    }
    doors = doors.filter(d => d.t < WARN + 1.4);
  }

  function update(p, dt) {
    if (p.floor === floor) spawnUpdate(p, dt);
    let attackers = list.filter(e => e.hp > 0 && (e.state === 'windup' || e.state === 'strike')).length;
    for (const e of list) {
      e.t += dt; e.flinch = Math.max(0, e.flinch - dt * (e.type === 'tank' ? 2.2 : 3.5)); e.cool = Math.max(0, e.cool - dt);
      if (e.state === 'dead' || e.floor !== p.floor) continue;
      if ((e.groan -= dt) <= 0) { e.groan = 3 + Math.random() * 5; Sound.play('groan'); }
      if (e.state === 'emerge') { if (e.t > .75) { e.state = 'chase'; e.t = 0; } continue; }
      if (e.flinch > .6 && e.state !== 'windup') continue;
      const T = TYPES[e.type], dx = p.x - e.x, dist = Math.abs(dx);
      if (e.state === 'chase') {
        if (dist > 3) e.face = Math.sign(dx);
        if (p.down) continue;
        const trigger = e.type === 'exploder' ? T.reach : T.reach - 12 + e.offset;
        if (dist > trigger) {
          const step = e.face * e.speed * dt;
          const blocked = list.some(o => o !== e && o.hp > 0 && o.floor === e.floor && (o.x - e.x) * e.face > 0 &&
            Math.abs(o.x - e.x) < (e.type === 'tank' ? 48 : 34) && Math.abs(p.x - o.x) < dist);
          if (!blocked) { e.x += step; e.phase = (e.phase + Math.abs(step) / 92) % 1; }
        } else if (e.cool <= 0 && attackers < MAX_ATTACKERS) {
          e.state = 'windup'; e.t = 0; attackers++; Sound.play('snarl');
          if (e.type === 'exploder') { Effects.shake(2); }
        }
      } else if (e.state === 'windup') {
        if (e.type === 'jumper') e.lift = Math.sin(Math.PI * clamp(e.t / T.windup, 0, 1)) * 58;
        if (e.t >= T.windup) {
          e.state = 'strike'; e.t = 0; e.lift = 0;
          const d = (p.x - e.x) * e.face;
          if (e.type === 'exploder') {
            if (dist < 165 && p.y > World.floorY(p.floor) - 85) Player.hurt(p, T.damage, e.face);
            Effects.shake(12); Effects.blood(e.x, World.floorY(e.floor) - 80, e.face);
            e.hp = 0; e.state = 'dead'; e.t = 0; e.fall = -e.face; Items.drop(e.floor, e.x);
          } else if (d > -18 && d < T.reach + (e.type === 'jumper' ? 40 : 16) && p.y > World.floorY(p.floor) - (e.type === 'jumper' ? 82 : 55)) {
            const vulnerable = !p.down && p.safe <= 0;
            Player.hurt(p, T.damage, e.face);
            if (e.type === 'grappler' && vulnerable) { p.grabbed = 1.5; p.grabEscape = 0; p.grabLast = 0; Stages.say('포박당했습니다! 좌우 방향키를 번갈아 눌러 탈출하세요'); }
          }
        }
      } else if (e.state === 'strike' && e.t > (e.type === 'jumper' ? .58 : .4)) {
        e.state = 'chase'; e.cool = e.type === 'grappler' ? 1.25 : .7 + Math.random() * .6; e.t = 0;
      }
    }
  }
  function draw(c, e, time) {
    const { ik, capsule, poly, dir, shade } = Player.kit;
    const fy = World.floorY(e.floor), s = Math.sin(e.phase * Math.PI * 2);
    let lean = 27 + 3 * s, hipX = 0, hipY = -62 + 2 * Math.abs(s), a1 = 40 + 9 * s, b1 = 66 + 8 * s, a2 = 22 - 8 * s, b2 = 48 - 6 * s, head = 14 + 5 * Math.sin(time * 3 + e.offset);
    // 절뚝거리는 걸음: 한쪽 발은 끌림
    const foot = (off, stride, lift) => {
      const u = (e.phase + off) % 1;
      if (u < .62) return [stride - 2 * stride * u / .62, 0];
      const v = (u - .62) / .38; return [-stride * Math.cos(Math.PI * v), -lift * Math.sin(Math.PI * v)];
    };
    let f0 = foot(.5, 17, 3), f1 = foot(0, 21, 13);
    if (e.state === 'windup') {
      const u = smooth(clamp(e.t / .5, 0, 1));
      lean = lerp(27, 4, u); hipX = -7 * u; a1 = lerp(40, 132, u); b1 = lerp(66, 158, u); a2 = lerp(22, 112, u); b2 = lerp(48, 142, u); head = lerp(14, -12, u);
      f0 = [-20, 0]; f1 = [16, 0];
    } else if (e.state === 'strike') {
      const u = clamp(e.t / .13, 0, 1), back = smooth(clamp((e.t - .2) / .2, 0, 1));
      lean = lerp(lerp(4, 46, u), 27, back); hipX = lerp(11, 0, back); a1 = lerp(lerp(132, 68, u), 40, back); b1 = lerp(lerp(158, 80, u), 66, back);
      a2 = a1 - 14; b2 = b1 - 10; head = 6; f0 = [-23, 0]; f1 = [24, 0];
    }
    lean -= e.flinch * 22; head -= e.flinch * 30;

    c.save();
    let rot = 0, alpha = 1;
    if (e.state === 'dead') {
      const u = clamp(e.t / .55, 0, 1);
      rot = e.fall * u * u * Math.PI / 2; a1 = lerp(40, 8, u); b1 = lerp(66, 20, u); a2 = 4; b2 = 14; f0 = [-8, 0]; f1 = [10, 0];
    }
    if (e.state === 'emerge') alpha = clamp(e.t / .55, 0, 1);
    c.globalAlpha = alpha;
    c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(e.x, fy + 1, 30, 4, 0, 0, 7); c.fill();
    c.translate(e.x, fy - (e.state === 'dead' ? 11 * clamp(e.t / .55, 0, 1) : 0));
    c.scale(e.face, 1); c.rotate(rot * e.face * e.face);
    if (e.state === 'emerge') { const k = lerp(.9, 1, alpha); c.scale(k, k); }

    const r = lean * Math.PI / 180, ux = Math.sin(r), uy = -Math.cos(r);
    const T = (h, f) => [hipX + ux * h - uy * f, hipY + uy * h + ux * f];
    const sh = T(41, 1), coat = '#51432f', skin = '#827e75', pants = '#35322f';
    const arm = (front, a, b) => {
      const k = front ? 1 : .6, sx = sh[0] + (front ? 1 : -5), sy = sh[1] + 1;
      const [ex, ey] = dir(a, 24), [hx, hy] = dir(b, 24), jx = sx + ex, jy = sy + ey, wx = jx + hx, wy = jy + hy;
      capsule(c, sx, sy, jx, jy, 7.5, 5.4, shade(coat, k));
      capsule(c, jx, jy, wx, wy, 5, 3.2, shade(skin, k));
      const [px, py] = dir(b - 8, 6);
      capsule(c, wx, wy, wx + px, wy + py, 3.8, 3, shade(skin, k * .9));
      c.strokeStyle = shade(skin, k * .62); c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath();
      for (const o of [-32, -4, 22]) { const [qx, qy] = dir(b + o, 9); c.moveTo(wx + px, wy + py); c.lineTo(wx + px + qx, wy + py + qy); }
      c.stroke();
    };
    const leg = (n, f) => {
      const k = n ? 1 : .6, hx = hipX + (n ? 4 : -4);
      const q = ik(hx, hipY, f[0] + (n ? 4 : -6), f[1] - 5, 35, 34, 1);
      capsule(c, hx, hipY, q.jx, q.jy, 9, 6.4, shade(pants, k));
      capsule(c, q.jx, q.jy, q.ex, q.ey, 6.2, 4.2, shade(pants, k));
      if (n) capsule(c, q.jx - 1, q.jy - 2, q.jx + 1, q.jy + 5, 2.6, 2, shade(skin, .75)); // 찢어진 무릎
      poly(c, [[q.ex - 5, q.ey - 5], [q.ex + 4, q.ey - 4], [q.ex + 13, q.ey + 1], [q.ex + 13, q.ey + 5], [q.ex - 6, q.ey + 5]], shade('#2b2623', k));
    };
    arm(false, a2, b2); leg(0, f0); leg(1, f1);
    // 때 묻은 셔츠 위에 벌어진 낡은 재킷
    poly(c, [T(-5, -10), T(14, -9), T(32, -14), T(46, -12), T(52, -3), T(47, 9), T(31, 11), T(15, 6), T(-4, 8)], coat);
    poly(c, [T(46, 3), T(48, 9), T(31, 11), T(13, 7), T(3, 8), T(12, 2), T(30, 3)], '#8d887b');
    poly(c, [T(6, -10), T(-9, -12), T(-13, -2), T(-3, -4), T(2, -1)], coat);
    c.fillStyle = 'rgba(72,16,12,.85)';
    for (const [h, f, w] of [[37, 7, 4], [30, 6, 3], [24, 8, 2.4], [17, 3, 3.4]]) { c.beginPath(); c.arc(...T(h, f), w, 0, 7); c.fill(); }
    // 앞으로 빠진 목과 머리
    const neck = T(50, 2), hx = neck[0] + 10, hy = neck[1] - 8;
    capsule(c, ...T(45, 0), hx - 2, hy + 5, 5.4, 4.6, shade(skin, .82));
    c.translate(hx, hy); c.rotate(head * Math.PI / 180);
    poly(c, [[-10, -6], [-5, -13], [5, -13], [10, -7], [9, -2], [13, 3], [9, 4], [10, 7], [6, 8], [9, 14], [2, 15], [-4, 8], [-10, 3]], skin);
    poly(c, [[3, 6], [10, 7], [7, 9], [9, 13], [3, 11]], '#240d0c'); // 벌어진 입
    c.fillStyle = '#b8ae91'; c.fillRect(5, 7, 4, 1.4); c.fillRect(5, 11.4, 3, 1.4);
    poly(c, [[-11, 5], [-14, -6], [-9, -15], [0, -18], [10, -15], [15, -8], [8, -10], [9, -5], [3, -9], [-2, -5], [-3, 3], [-7, 8]], '#242120');
    c.fillStyle = '#25201f'; c.beginPath(); c.ellipse(5.5, -2, 4.2, 3, 0, 0, 7); c.fill();
    c.fillStyle = '#d3d0bd'; c.fillRect(5.5, -2.8, 2.6, 1.8);
    c.fillStyle = 'rgba(80,18,14,.8)'; c.fillRect(1, 2, 2.4, 8);
    if (e.type !== 'walker') {
      const colors = { runner: '#e3c64f', tank: '#a64b3d', jumper: '#75b7d2', exploder: '#d56b32', grappler: '#9b79bd' };
      c.fillStyle = colors[e.type] || '#fff'; c.beginPath();
      c.arc(0, -24 - (e.lift || 0), e.type === 'tank' ? 8 : 6, 0, Math.PI * 2); c.fill();
      if (e.type === 'exploder' && e.state === 'windup') {
        c.strokeStyle = 'rgba(255,105,45,.8)'; c.lineWidth = 3; c.beginPath(); c.arc(0, -24, 13 + Math.sin(e.t * 18) * 3, 0, Math.PI * 2); c.stroke();
      }
    }
    c.restore();
  }

  return {
    reset, startFloor, update, draw, damage, on, remaining,
    get list() { return list; }, get doors() { return doors; }, get floor() { return floor; }
  };
})();
