// 키보드 입력을 행동 명령으로 변환 (event.code라서 한글 입력 상태에서도 동작)
const Input = (() => {
  const KEYS = { KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyF: 'melee', KeyZ: 'zoom', KeyG: 'fire', KeyQ: 'swap', KeyT: 'reload', KeyE: 'use', Enter: 'restart' };
  const held = {}, pressed = {};
  addEventListener('keydown', e => {
    const a = KEYS[e.code];
    if (!a) return;
    e.preventDefault();
    if (!e.repeat) pressed[a] = true;
    held[a] = true;
  });
  addEventListener('keyup', e => { if (KEYS[e.code]) held[KEYS[e.code]] = false; });
  addEventListener('blur', () => { for (const k in held) held[k] = false; });
  return {
    read() {
      const cmd = { move: (held.right ? 1 : 0) - (held.left ? 1 : 0), jump: !!pressed.jump, melee: !!pressed.melee, zoom: !!pressed.zoom,
        fire: !!(held.fire || pressed.fire), swap: !!pressed.swap, reload: !!pressed.reload, use: !!pressed.use, restart: !!pressed.restart };
      for (const k in pressed) delete pressed[k];
      return cmd;
    }
  };
})();
