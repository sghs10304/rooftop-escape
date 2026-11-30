// 층 진행: 전투(임시) → 클리어 → 비상구·철문 개방 → 자동 이동
const Stages = (() => {
  let floors, move, banner;
  const make = () => ({ seen: false, reveal: 0, since: 0, cleared: false, exitOpen: 0, entryOpen: 0, shutter: 0, glow: .18 });

  function enter(i) {
    const f = floors[i];
    f.seen = true; f.since = 0;
    if (i < World.ROOF) { Camera.near = true; say(`${i + 1}F 일반 주거층`); Enemies.startFloor(i); } // 전투 시작: 자동 확대
    else say('옥상');
  }
  function say(text) { banner = { text, t: 2.2 }; }
  function reset() {
    floors = Array.from({ length: World.ROOF + 1 }, make);
    move = null; enter(0); floors[0].reveal = 0;
  }
  // 층의 감염자를 모두 처치하면 클리어
  function clear(p) {
    const f = floors[p.floor];
    if (p.floor >= World.ROOF || f.cleared || move) return;
    f.cleared = true; Camera.near = false; say('클리어 - 비상구가 열렸습니다');
    Effects.shake(5); Sound.play('clunk');
  }

  const PHASE = { walk: 9, open: .3, enter: .4, climb: .8, exit: .45 };
  function next(name) { move.name = name; move.t = 0; }

  // 반환값: 플레이어에게 전달할 명령 (자동 이동 중에는 입력을 대신함)
  function update(p, cmd, dt) {
    if (banner && (banner.t -= dt) <= 0) banner = null;
    floors.forEach((f, i) => {
      if (!f.seen) return;
      f.since += dt;
      f.reveal = Math.min(1, f.reveal + dt / 1.1);
      if (f.cleared) {
        f.shutter = Math.min(1, f.shutter + dt / 1.2);
        if (!move || p.floor !== i) f.exitOpen = Math.min(1, f.exitOpen + dt / .7);
        f.glow = approach(f.glow, 1, 6, dt);
      }
    });
    if (!p.down && Enemies.floor === p.floor && Enemies.remaining() === 0) clear(p);
    const f = floors[p.floor], side = p.floor < World.ROOF ? World.exitSide(p.floor) : 0;
    if (!move) {
      if (side && f.cleared && !p.down && f.exitOpen > .9 && p.grounded && p.swing < 0 && Math.abs(p.x - World.doorX(side)) < 95) {
        move = { name: 'walk', t: 0, side };
      } else return cmd;
    }
    move.t += dt;
    const auto = { move: 0, jump: false, melee: false };
    const k = Math.min(1, move.t / PHASE[move.name]);
    if (move.name === 'walk') {
      const d = World.doorX(move.side) - p.x;
      if (Math.abs(d) < 7) { p.x = World.doorX(move.side); next('open'); }
      else auto.move = Math.sign(d);
    } else if (move.name === 'open') { if (k >= 1) next('enter'); }
    else if (move.name === 'enter') {
      p.alpha = 1 - k; f.exitOpen = 1 - Math.max(0, k - .6) / .4;
      if (k >= 1) next('climb');
    } else if (move.name === 'climb') {
      if (!move.moved && k > .15) { // 위층 같은 쪽 문 뒤로
        move.moved = true; p.floor++; p.y = World.floorY(p.floor); p.face = -move.side;
        enter(p.floor);
      }
      if (k >= 1) next('exit');
    } else if (move.name === 'exit') {
      const g = floors[p.floor];
      g.entryOpen = Math.sin(Math.PI * Math.min(1, k * .9 + .05));
      p.alpha = Math.min(1, k * 1.8);
      auto.move = k > .35 ? -move.side : 0;
      if (k >= 1) { p.alpha = 1; g.entryOpen = 0; move = null; }
    }
    return auto;
  }
  return {
    reset, update, say,
    get floors() { return floors; }, get moving() { return move; }, get banner() { return banner; }
  };
})();
