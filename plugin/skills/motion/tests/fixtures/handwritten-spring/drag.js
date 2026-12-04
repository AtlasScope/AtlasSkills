// A hand-rolled spring: no animation library.
const stiffness = 170;
const damping = 26;
let position = 0;
let velocity = 0;

function step(target, dt) {
  const force = -stiffness * (position - target) - damping * velocity;
  velocity += force * dt;
  position += velocity * dt;
  return position;
}

export function run(target, draw) {
  let last = performance.now();
  const tick = (now) => {
    draw(step(target, Math.min((now - last) / 1000, 0.032)));
    last = now;
    if (Math.abs(velocity) > 0.01) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
