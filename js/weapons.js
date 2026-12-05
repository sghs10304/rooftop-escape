// 무기 수치와 판정
const Weapons = (() => {
  const BAT = { damage: 18, push: 10, heavyPush: 42, near: -5, far: 112 };
  const PISTOL = { damage: 20, delay: .35, mag: 12, reload: 1.2, range: 720, spare: 36 };

  const create = () => ({ current: 'bat', hasPistol: false, mag: 0, spare: 0, cool: 0, rest: 0, reload: -1, kick: 0, combo: 0, comboTimer: 0, hit: new Set() });
  function givePistol(w) { w.hasPistol = true; w.mag = PISTOL.mag; w.spare = PISTOL.spare; w.current = 'pistol'; }
  function startReload(w) {
    if (w.current !== 'pistol' || w.reload >= 0 || w.mag >= PISTOL.mag || w.spare <= 0) return;
    w.reload = 0; Sound.play('reload');
  }

  function update(p, cmd, dt) {
    const w = p.arms;
    w.cool = Math.max(0, w.cool - dt); w.rest = Math.max(0, w.rest - dt); w.kick = Math.max(0, w.kick - dt * 8); w.comboTimer = Math.max(0, w.comboTimer - dt); if (w.comboTimer <= 0) w.combo = 0;
    if (cmd.swap && w.hasPistol && p.swing < 0) { w.current = w.current === 'bat' ? 'pistol' : 'bat'; w.reload = -1; }
    if (w.reload >= 0) {
      w.reload += dt / PISTOL.reload;
      if (w.reload >= 1) { const n = Math.min(PISTOL.mag - w.mag, w.spare); w.mag += n; w.spare -= n; w.reload = -1; }
    }
    if (cmd.reload) startReload(w);
    // 근접 공격: 총을 들고 있어도 F를 누르면 방망이로 바꿔 휘두름
    if (cmd.melee && p.swing < 0 && w.rest <= 0 && p.stamina >= 25) { w.current = 'bat'; w.reload = -1; p.swing = 0; w.hit.clear(); w.rest = .62; w.combo = w.comboTimer > 0 ? w.combo + 1 : 1; w.comboTimer = 1.8; p.stamina = Math.max(0, p.stamina - 25); Sound.play('swing'); }
    if (p.swing > .54 && p.swing < .70) {
      for (const e of Enemies.on(p.floor)) {
        const d = (e.x - p.x) * p.face;
        if (!w.hit.has(e) && d > BAT.near && d < BAT.far && p.y > World.floorY(p.floor) - 70) {
          w.hit.add(e); const heavy = w.combo >= 3; Enemies.damage(e, BAT.damage, p.face, heavy ? BAT.heavyPush : BAT.push); Sound.play('thud'); Effects.shake(heavy ? 7 : 4);
        }
      }
    }
    if (cmd.fire && w.hasPistol && p.swing < 0) {
      if (w.current !== 'pistol') w.current = 'pistol';
      else if (w.cool <= 0 && w.reload < 0) {
        if (w.mag > 0) fire(p, w);
        else { Sound.play('empty'); w.cool = .25; }
      }
    }
    if (w.current === 'pistol' && w.mag === 0 && w.cool <= 0) startReload(w); // 탄창이 비면 자동
  }

  function fire(p, w) {
    w.mag--; w.cool = PISTOL.delay; w.kick = 1; Sound.play('shot'); Effects.shake(3);
    const muzzle = { x: p.x + p.face * 68, y: p.y - 112 };
    let target = null, best = PISTOL.range;
    for (const e of Enemies.on(p.floor)) {
      const d = (e.x - p.x) * p.face;
      // 점프 중에는 총알이 머리 위로 지나감
      if (d > 0 && d < best && p.y > World.floorY(p.floor) - 45) { target = e; best = d; }
    }
    if (target) Enemies.damage(target, PISTOL.damage, p.face, 7);
    Effects.muzzle(muzzle.x, muzzle.y, p.x + p.face * best, p.floor);
  }
  return { PISTOL, create, update, givePistol };
})();
