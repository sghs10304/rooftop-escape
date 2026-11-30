// 1층 보급 상자(권총)와 감염자가 떨어뜨리는 탄약
const Items = (() => {
  const CRATE_X = 330;
  let crate, drops;
  function reset() { crate = { open: false }; drops = []; }
  function drop(floor, x) { if (Math.random() < .25) drops.push({ floor, x, type: 'ammo' }); }
  const nearCrate = p => !crate.open && p.floor === 0 && Math.abs(p.x - CRATE_X) < 60;
  function update(p, cmd) {
    if (cmd.use && nearCrate(p)) { crate.open = true; Weapons.givePistol(p.arms); Sound.play('pickup'); Stages.say('권총 획득 - G 발사, Q 교체, T 재장전'); }
    drops = drops.filter(d => {
      if (d.floor !== p.floor || !p.arms.hasPistol || p.down || Math.abs(d.x - p.x) > 28) return true;
      p.arms.spare += 8; Sound.play('pickup'); Stages.say('권총 탄약 +8'); return false;
    });
  }
  function draw(c, i, time) {
    const fy = World.floorY(i), box = World.box;
    if (i === 0) {
      box(c, CRATE_X - 24, fy - 30, 48, 30, '#4a553f'); box(c, CRATE_X - 24, fy - 18, 48, 4, '#242a20');
      if (crate.open) box(c, CRATE_X - 30, fy - 56, 7, 28, '#5b684c');
      else box(c, CRATE_X - 26, fy - 38, 52, 9, '#62704f');
    }
    for (const d of drops) if (d.floor === i) { box(c, d.x - 9, fy - 11, 18, 11, '#80652f'); box(c, d.x - 9, fy - 11, 18, 3, '#c8a455'); }
  }
  function marks(c, p, time) { // 어둠 위에 그리는 안내
    const fy = World.floorY(0);
    if (!crate.open && p.floor === 0) {
      c.fillStyle = `rgba(235,210,130,${.55 + .4 * Math.sin(time * 5)})`; c.font = 'bold 14px sans-serif'; c.textAlign = 'center';
      c.fillText(nearCrate(p) ? 'E 열기' : '▼', CRATE_X, fy - 48);
    }
  }
  return { reset, drop, update, draw, marks };
})();
