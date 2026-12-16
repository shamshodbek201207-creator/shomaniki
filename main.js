const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;

const el = {
  dist: document.getElementById('dist'),
  speed: document.getElementById('speed'),
  best: document.getElementById('best'),
  overlay: document.getElementById('overlay'),
  title: document.getElementById('title'),
  msg: document.getElementById('msg'),
  start: document.getElementById('start'),
};

// Road geometry
const ROAD_W = 300;
const ROAD_X = (W - ROAD_W) / 2;
const LANES = 4;
const LANE_W = ROAD_W / LANES;
const laneX = (i) => ROAD_X + LANE_W * i + LANE_W / 2;

const CAR_W = 38, CAR_H = 68;
const COLORS = ['#3a86ff', '#ffd23f', '#9b5de5', '#2ec4b6', '#e5e5e5', '#ef476f'];

let best = 0;
try { best = +localStorage.getItem('gonka-best') || 0; } catch (e) {}
el.best.textContent = best;

const player = { x: 0, lane: 1, y: H - 110 };
let cars, speed, dist, spawnGap, dashOffset, running, last, shake;
const keys = {};

function reset() {
  cars = [];
  speed = 220;       // px/s of world scroll
  dist = 0;
  spawnGap = 0;
  dashOffset = 0;
  shake = 0;
  player.lane = 1;
  player.x = laneX(player.lane);
  updateHud();
}

function updateHud() {
  el.dist.textContent = Math.floor(dist);
  el.speed.textContent = Math.round(speed * 0.5) + ' km/s';
}

function moveLane(d) {
  player.lane = Math.max(0, Math.min(LANES - 1, player.lane + d));
}

function spawn() {
  // Occupy 1 or 2 lanes but always leave at least one lane free in this row
  const count = Math.random() < 0.35 ? 2 : 1;
  const free = Math.floor(Math.random() * LANES);
  const lanes = [];
  for (let i = 0; i < LANES && lanes.length < count; i++) {
    const l = (Math.floor(Math.random() * LANES));
    if (l !== free && !lanes.includes(l)) lanes.push(l);
  }
  if (!lanes.length) lanes.push((free + 1) % LANES);
  lanes.forEach((l) => {
    cars.push({
      x: laneX(l), y: -CAR_H,
      rel: 0.25 + Math.random() * 0.35,   // slower than the player: ratio of world speed
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    });
  });
}

function update(dt) {
  speed += dt * 6;
  dist += speed * dt * 0.05;
  dashOffset = (dashOffset + speed * dt) % 60;

  // smooth lane change
  const tx = laneX(player.lane);
  player.x += (tx - player.x) * Math.min(1, dt * 14);

  spawnGap -= speed * dt;
  if (spawnGap <= 0) {
    spawn();
    spawnGap = 230 + Math.random() * 120;
  }

  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i];
    c.y += speed * (1 - c.rel) * dt;
    if (c.y > H + CAR_H) { cars.splice(i, 1); continue; }
    const hit = Math.abs(c.x - player.x) < CAR_W * 0.9 && Math.abs(c.y - player.y) < CAR_H * 0.9;
    if (hit) { crash(); return; }
  }
  if (shake > 0) shake = Math.max(0, shake - dt * 30);
  updateHud();
}

function crash() {
  running = false;
  const d = Math.floor(dist);
  if (d > best) {
    best = d;
    el.best.textContent = best;
    try { localStorage.setItem('gonka-best', best); } catch (e) {}
  }
  draw(true);
  el.title.textContent = 'Avariya!';
  el.msg.textContent = `Siz ${d} metr yurdingiz. Rekord: ${best} m.`;
  el.start.textContent = 'Qayta urinish';
  el.overlay.classList.remove('hidden');
  el.start.focus();
}

/* ---------- Drawing ---------- */

function drawRoad() {
  ctx.fillStyle = '#1f6b3a';           // grass
  ctx.fillRect(0, 0, W, H);

  // rumble strips on both edges
  for (let y = -60 + dashOffset; y < H; y += 60) {
    ctx.fillStyle = '#e63946';
    ctx.fillRect(ROAD_X - 12, y, 12, 30);
    ctx.fillRect(ROAD_X + ROAD_W, y, 12, 30);
    ctx.fillStyle = '#f1f1f1';
    ctx.fillRect(ROAD_X - 12, y + 30, 12, 30);
    ctx.fillRect(ROAD_X + ROAD_W, y + 30, 12, 30);
  }

  ctx.fillStyle = '#2b303b';
  ctx.fillRect(ROAD_X, 0, ROAD_W, H);

  // lane dashes
  ctx.fillStyle = 'rgba(255,255,255,.7)';
  for (let l = 1; l < LANES; l++) {
    for (let y = -60 + dashOffset; y < H; y += 60) {
      ctx.fillRect(ROAD_X + LANE_W * l - 2, y, 4, 30);
    }
  }
}

function drawCar(x, y, color, isPlayer) {
  ctx.save();
  ctx.translate(x, y);
  // body
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 9);
  ctx.fill();
  // windshield + rear window
  ctx.fillStyle = 'rgba(20,30,50,.85)';
  ctx.fillRect(-CAR_W / 2 + 6, -CAR_H / 2 + 14, CAR_W - 12, 14);
  ctx.fillRect(-CAR_W / 2 + 6, CAR_H / 2 - 22, CAR_W - 12, 10);
  // wheels
  ctx.fillStyle = '#111';
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
    ctx.fillRect(sx * (CAR_W / 2) - (sx < 0 ? 4 : 0), sy * 20 - 8, 4, 16);
  });
  if (isPlayer) {
    // stripe + headlights
    ctx.fillStyle = '#fff';
    ctx.fillRect(-3, -CAR_H / 2 + 2, 6, CAR_H - 4);
    ctx.fillStyle = '#fff3a0';
    ctx.fillRect(-CAR_W / 2 + 4, -CAR_H / 2, 7, 4);
    ctx.fillRect(CAR_W / 2 - 11, -CAR_H / 2, 7, 4);
  }
  ctx.restore();
}

function draw(crashed) {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  drawRoad();
  cars.forEach((c) => drawCar(c.x, c.y, c.color, false));
  drawCar(player.x, player.y, '#ff6b2c', true);
  if (crashed) {
    ctx.fillStyle = 'rgba(255, 90, 40, .55)';
    ctx.beginPath(); ctx.arc(player.x, player.y - 20, 40, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/* ---------- Loop & input ---------- */

function loop(t) {
  if (!running) return;
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  update(dt);
  if (running) { draw(false); requestAnimationFrame(loop); }
}

function startGame() {
  reset();
  el.overlay.classList.add('hidden');
  running = true;
  last = performance.now();
  requestAnimationFrame(loop);
}

el.start.addEventListener('click', startGame);

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (!running) return;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { moveLane(-1); e.preventDefault(); }
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { moveLane(1); e.preventDefault(); }
});

canvas.addEventListener('pointerdown', (e) => {
  if (!running) return;
  const rect = canvas.getBoundingClientRect();
  moveLane(e.clientX - rect.left < rect.width / 2 ? -1 : 1);
});

// Preview behind the start screen
reset();
draw(false);