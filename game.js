const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const state = {
  width: 0,
  height: 0,
  lastTime: 0,
  elapsed: 0,
  gridCols: 12,
  gridRows: 6,
};

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();

  state.width = rect.width;
  state.height = rect.height;

  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function getFarmBounds() {
  const horizonY = state.height * 0.36;
  const padX = Math.max(24, state.width * 0.06);
  const padTop = 28;
  const padBottom = Math.max(24, state.height * 0.08);

  return {
    horizonY,
    x: padX,
    y: horizonY + padTop,
    w: state.width - padX * 2,
    h: state.height - horizonY - padTop - padBottom,
  };
}

function update(dt) {
  state.elapsed += dt;
}

function drawSky(horizonY) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, "#4ea8de");
  skyGrad.addColorStop(1, "#bde0fe");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, state.width, horizonY);

  // Sun
  const sunX = state.width * 0.82;
  const sunY = horizonY * 0.4;
  const sunRadius = Math.min(state.width, state.height) * 0.055;
  const pulse = Math.sin(state.elapsed * 2) * 3;

  const glow = ctx.createRadialGradient(sunX, sunY, sunRadius * 0.4, sunX, sunY, sunRadius * 2.2 + pulse);
  glow.addColorStop(0, "rgba(255, 232, 102, 0.95)");
  glow.addColorStop(0.5, "rgba(255, 214, 70, 0.35)");
  glow.addColorStop(1, "rgba(255, 214, 70, 0)");

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius * 2.2 + pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffe066";
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(bounds) {
  const groundGrad = ctx.createLinearGradient(0, bounds.horizonY, 0, state.height);
  groundGrad.addColorStop(0, "#6ab04c");
  groundGrad.addColorStop(1, "#498431");
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, bounds.horizonY, state.width, state.height - bounds.horizonY);

  // Subtle buildable grid
  const cellW = bounds.w / state.gridCols;
  const cellH = bounds.h / state.gridRows;

  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1;

  for (let c = 0; c <= state.gridCols; c++) {
    const x = bounds.x + c * cellW;
    ctx.beginPath();
    ctx.moveTo(x, bounds.y);
    ctx.lineTo(x, bounds.y + bounds.h);
    ctx.stroke();
  }

  for (let r = 0; r <= state.gridRows; r++) {
    const y = bounds.y + r * cellH;
    ctx.beginPath();
    ctx.moveTo(bounds.x, y);
    ctx.lineTo(bounds.x + bounds.w, y);
    ctx.stroke();
  }
}

function render() {
  ctx.clearRect(0, 0, state.width, state.height);
  const bounds = getFarmBounds();
  drawSky(bounds.horizonY);
  drawGround(bounds);
}

function gameLoop(timestamp) {
  const dt = state.lastTime ? Math.min(0.05, (timestamp - state.lastTime) / 1000) : 0;
  state.lastTime = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
requestAnimationFrame(gameLoop);
