// 공통 설정과 유틸
const CFG = { W: 960, H: 540, STEP: 1 / 60, SPEED: 285, GRAVITY: 1850, JUMP: 570 };
const Game = {};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
// 프레임 속도와 무관한 부드러운 접근
const approach = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
