const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const hudOutput = document.getElementById("hud-output");
const hudDemand = document.getElementById("hud-demand");
const hudBattery = document.getElementById("hud-battery");
const hudShortage = document.getElementById("hud-shortage");
const hudSurplus = document.getElementById("hud-surplus");
const hudScore = document.getElementById("hud-score");
const hudCredits = document.getElementById("hud-credits");
const hudDay = document.getElementById("hud-day");
const hudSun = document.getElementById("hud-sun");
const hudFacing = document.getElementById("hud-facing");
const btnRotate = document.getElementById("btn-rotate");
const hudTop = document.getElementById("hud-top");
const hudBottom = document.getElementById("hud-bottom");
const startScreen = document.getElementById("start-screen");
const instructionsModal = document.getElementById("instructions-modal");
const btnPlay = document.getElementById("btn-play");
const btnInstructions = document.getElementById("btn-instructions");
const btnCloseInstructions = document.getElementById("btn-close-instructions");
const btnPause = document.getElementById("btn-pause");
const pauseModal = document.getElementById("pause-modal");
const btnResume = document.getElementById("btn-resume");
const btnRestart = document.getElementById("btn-restart");
const btnHudRestart = document.getElementById("btn-hud-restart");
const btnMenu = document.getElementById("btn-menu");

// Lightweight Web Audio API sound effects (no external files)
let audioCtx = null;
function playTone(freq, duration = 0.09, type = "sine", vol = 0.08) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {
    // Ignore audio errors when autoplay is blocked
  }
}
const resultModal = document.getElementById("result-modal");
const resultBadge = document.getElementById("result-badge");
const resultTitle = document.getElementById("result-title");
const resultDesc = document.getElementById("result-desc");
const btnNextLevel = document.getElementById("btn-next-level");
const btnRetryLevel = document.getElementById("btn-retry-level");
const tutorialPanel = document.getElementById("tutorial-panel");
const tutTimer = document.getElementById("tut-timer");
const tutPanels = document.getElementById("tut-panels");
const tutPanelsCount = document.getElementById("tut-panels-count");
const tutBatteries = document.getElementById("tut-batteries");
const tutBatteriesCount = document.getElementById("tut-batteries-count");
const tutRotate = document.getElementById("tut-rotate");
const tutDemand = document.getElementById("tut-demand");
const levelButtons = document.querySelectorAll(".level-btn");
const toolButtons = document.querySelectorAll(".tool-btn");

const LEVELS = {
  1: { name: "Sunny Meadow", credits: 1200, baseSun: 0.85, swing: 0.15 },
  2: { name: "Cloudy Ridge", credits: 1000, baseSun: 0.65, swing: 0.25 },
  3: { name: "Desert Grid", credits: 1500, baseSun: 0.92, swing: 0.08 },
};

const COSTS = {
  panel: 100,
  battery: 150,
};

const ORIENTATIONS = ["E", "SE", "S", "SW", "W"];
const ORIENTATION_EFFICIENCY = {
  E: 0.78,
  SE: 0.92,
  S: 1.0,
  SW: 0.92,
  W: 0.78,
};
const PANEL_BASE_KW = 5;
const BATTERY_UNIT_KWH = 100;
const BATTERY_MAX_RATE_KW = 8;

const state = {
  gameState: "menu", // "menu" | "levelSelect" | "playing" | "paused" | "completed" | "gameover"
  started: false,
  paused: false,
  level: 1,
  unlockedLevel: Number(localStorage.getItem("solar_farm_unlocked_level")) || 1,
  levelTimeLeft: 90,
  levelStatus: "playing", // "playing" | "won" | "lost"
  rotatedToSouth: false,
  width: 0,
  height: 0,
  lastTime: 0,
  elapsed: 0,
  day: 1,
  credits: 1200,
  totalGeneratedKwh: 0,
  score: 0,
  batteryCharge: 0.45,
  demandKw: 14,
  suppliedKw: 14,
  gridSatisfaction: 1,
  netPowerKw: 0,
  batteryMode: "charging", // "charging" | "discharging" | "idle"
  selectedTool: "panel",
  selectedOrientationIndex: 2, // "S"
  selectedObject: null, // { zone: "panel"|"battery", key: "c,r" }
  drag: {
    active: false,
    moved: false,
    zone: null,
    originKey: null,
    data: null,
    startX: 0,
    startY: 0,
    x: 0,
    y: 0,
  },
  hover: { zone: null, col: -1, row: -1 },
  panelCols: 8,
  panelRows: 4,
  batteryCols: 2,
  batteryRows: 4,
  panels: new Map([
    ["0,0", { orientation: "SE" }],
    ["1,0", { orientation: "S" }],
    ["0,1", { orientation: "E" }],
    ["1,1", { orientation: "S" }],
    ["2,1", { orientation: "SW" }],
    ["3,1", { orientation: "W" }],
  ]),
  batteries: new Set(["0,0", "0,1", "0,2"]),
  clouds: [
    { x: 0.14, y: 0.14, s: 1.0, speed: 0.008 },
    { x: 0.48, y: 0.1, s: 0.85, speed: 0.006 },
    { x: 0.78, y: 0.19, s: 0.7, speed: 0.01 },
  ],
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

function getLayout() {
  const horizonY = Math.max(150, state.height * 0.31);
  const padX = Math.max(24, state.width * 0.05);
  const topOffset = 28;
  const bottomPad = 88;
  const availW = state.width - padX * 2;
  const availH = Math.max(180, state.height - horizonY - topOffset - bottomPad);
  const gap = Math.max(20, availW * 0.035);

  const batteryW = Math.min(220, availW * 0.22);
  const panelW = availW - batteryW - gap;

  const panelZone = {
    x: padX,
    y: horizonY + topOffset,
    w: panelW,
    h: availH,
    cols: state.panelCols,
    rows: state.panelRows,
  };

  const batteryZone = {
    x: padX + panelW + gap,
    y: horizonY + topOffset,
    w: batteryW,
    h: availH,
    cols: state.batteryCols,
    rows: state.batteryRows,
  };

  return { horizonY, panelZone, batteryZone, gap };
}

const SUN_CONDITIONS = [
  { name: "Clear", factor: 1.0 },
  { name: "Partly Cloudy", factor: 0.78 },
  { name: "Hazy", factor: 0.65 },
  { name: "Peak Noon", factor: 1.1 },
];

function getSunCondition() {
  const idx = Math.floor(state.elapsed / 18) % SUN_CONDITIONS.length;
  return SUN_CONDITIONS[idx];
}

function getSunIntensity() {
  const cfg = LEVELS[state.level] || LEVELS[1];
  const cond = getSunCondition();
  // Temporary dust / haze reduction window in higher levels
  const dipCycle = state.elapsed % 27;
  const dustDip = state.level >= 2 && dipCycle > 20 && dipCycle < 25 ? 0.72 : 1.0;
  const raw = (cfg.baseSun + Math.sin(state.elapsed * 0.25) * cfg.swing) * cond.factor * dustDip;
  return Math.max(0.2, Math.min(1, raw));
}

function updateLevelButtons() {
  levelButtons.forEach((btn) => {
    const lvl = Number(btn.dataset.level) || 1;
    const locked = lvl > state.unlockedLevel;
    btn.disabled = locked;
    btn.style.opacity = locked ? "0.45" : "1";
    btn.style.cursor = locked ? "not-allowed" : "pointer";
    btn.classList.toggle("active", lvl === state.level);
  });
}

function showResultModal(won) {
  if (!resultModal) return;
  if (won) {
    playTone(660, 0.14, "triangle", 0.09);
    const timeBonus = Math.round(state.levelTimeLeft * 10);
    state.score += 500 + timeBonus;
    state.credits += 300;
    if (state.level === 1 && state.unlockedLevel < 2) {
      state.unlockedLevel = 2;
      localStorage.setItem("solar_farm_unlocked_level", "2");
    } else if (state.level === 2 && state.unlockedLevel < 3) {
      state.unlockedLevel = 3;
      localStorage.setItem("solar_farm_unlocked_level", "3");
    }
    updateLevelButtons();
    if (resultBadge) resultBadge.textContent = "Victory";
    if (resultTitle) resultTitle.textContent = `Level ${state.level} Complete!`;
    if (resultDesc) {
      resultDesc.textContent =
        `Score: ${Math.floor(state.score).toLocaleString()} (+${500 + timeBonus} bonus) · ` +
        `Generated: ${state.totalGeneratedKwh.toFixed(1)} kWh · ` +
        `Level 2: Cloudy Ridge is now unlocked!`;
    }
    if (btnNextLevel) btnNextLevel.classList.remove("hidden");
  } else {
    playTone(220, 0.22, "sawtooth", 0.06);
    if (resultBadge) resultBadge.textContent = "Time's Up";
    if (resultTitle) resultTitle.textContent = `Level ${state.level} Incomplete`;
    if (resultDesc) {
      resultDesc.textContent =
        `You generated ${state.totalGeneratedKwh.toFixed(1)} kWh with a score of ` +
        `${Math.floor(state.score).toLocaleString()}. Add more panels & batteries and try again!`;
    }
    if (btnNextLevel) btnNextLevel.classList.add("hidden");
  }
  resultModal.classList.remove("hidden");
}

function setGameState(next) {
  state.gameState = next;
  state.paused = next === "paused";
  if (pauseModal) pauseModal.classList.toggle("hidden", next !== "paused");
  if (next === "menu" || next === "levelSelect") {
    state.started = false;
    startScreen.classList.remove("hidden");
    hudTop.classList.add("hud-hidden");
    hudBottom.classList.add("hud-hidden");
    if (tutorialPanel) tutorialPanel.classList.add("hidden");
    if (resultModal) resultModal.classList.add("hidden");
  }
}

function startGame() {
  const cfg = LEVELS[state.level] || LEVELS[1];
  state.credits = cfg.credits;
  state.day = state.level;
  state.totalGeneratedKwh = 0;
  state.levelTimeLeft = state.level === 2 ? 120 : 90;
  state.levelStatus = "playing";
  state.started = true;
  setGameState("playing");

  if (state.level === 2) {
    state.panelCols = 10;
    state.panelRows = 5;
    state.batteryCols = 3;
    state.batteryRows = 5;
    state.clouds = [
      { x: 0.1, y: 0.12, s: 1.1, speed: 0.011 },
      { x: 0.34, y: 0.17, s: 0.9, speed: 0.009 },
      { x: 0.56, y: 0.1, s: 1.0, speed: 0.012 },
      { x: 0.78, y: 0.2, s: 0.8, speed: 0.008 },
      { x: 0.92, y: 0.13, s: 0.95, speed: 0.01 },
    ];
  } else {
    state.panelCols = 8;
    state.panelRows = 4;
    state.batteryCols = 2;
    state.batteryRows = 4;
  }

  if (resultModal) resultModal.classList.add("hidden");
  startScreen.classList.add("hidden");
  instructionsModal.classList.add("hidden");
  hudTop.classList.remove("hud-hidden");
  hudBottom.classList.remove("hud-hidden");
  if (tutorialPanel) {
    tutorialPanel.classList.toggle("hidden", state.level > 2);
  }
}

function updateTutorial(dt = 0) {
  if (!state.started || state.level > 2 || !tutorialPanel) return;

  const isL2 = state.level === 2;
  const targetKwh = isL2 ? 120 : 60;
  const targetBatCount = isL2 ? 5 : 4;
  const targetCharge = isL2 ? 0.5 : 0.4;

  if (state.levelStatus === "playing") {
    state.levelTimeLeft = Math.max(0, state.levelTimeLeft - dt);
  }

  const mins = Math.floor(state.levelTimeLeft / 60);
  const secs = Math.floor(state.levelTimeLeft % 60);
  if (tutTimer) {
    if (state.levelStatus === "won") {
      tutTimer.textContent = "Complete!";
      tutTimer.style.color = "#4ade80";
    } else if (state.levelStatus === "lost") {
      tutTimer.textContent = "Time's Up";
      tutTimer.style.color = "#f87171";
    } else {
      tutTimer.textContent = `${mins}:${String(secs).padStart(2, "0")}`;
      tutTimer.style.color = state.levelTimeLeft <= 15 ? "#f87171" : "#facc15";
    }
  }

  const genKwh = state.totalGeneratedKwh;
  const bCount = state.batteries.size;
  const pDone = genKwh >= targetKwh;
  const bDone = bCount >= targetBatCount && state.batteryCharge >= targetCharge;
  const rDone = state.rotatedToSouth || isL2;
  const dDone = state.gridSatisfaction >= 0.99;

  if (tutPanelsCount) tutPanelsCount.textContent = `${Math.min(Math.floor(genKwh), targetKwh)}/${targetKwh}`;
  if (tutBatteriesCount) tutBatteriesCount.textContent = `${Math.min(bCount, targetBatCount)}/${targetBatCount}`;

  if (tutPanels) {
    tutPanels.classList.toggle("done", pDone);
    tutPanels.firstChild.textContent = `${pDone ? "✅" : "⬜"} Generate ${targetKwh} kWh (`;
  }
  if (tutBatteries) {
    tutBatteries.classList.toggle("done", bDone);
    tutBatteries.firstChild.textContent = `${bDone ? "✅" : "⬜"} Battery ≥ ${Math.round(targetCharge * 100)}% & ${targetBatCount} units (`;
  }
  if (tutRotate) {
    tutRotate.style.display = isL2 ? "none" : "";
    tutRotate.classList.toggle("done", rDone);
    tutRotate.textContent = `${rDone ? "✅" : "⬜"} Rotate a panel to face South (S)`;
  }
  if (tutDemand) {
    tutDemand.classList.toggle("done", dDone);
    tutDemand.textContent = `${dDone ? "✅" : "⬜"} Meet 100% of current demand`;
  }

  if (state.levelStatus === "playing") {
    if (pDone && bDone && rDone && dDone) {
      state.levelStatus = "won";
      state.gameState = "completed";
      showResultModal(true);
    } else if (state.levelTimeLeft <= 0) {
      state.levelStatus = "lost";
      state.gameState = "gameover";
      showResultModal(false);
    }
  }
}

function update(dt) {
  if (state.paused) return;
  state.elapsed += dt;

  for (const cloud of state.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x > 1.15) cloud.x = -0.15;
  }

  const sunFactor = getSunIntensity();
  let outputKw = 0;
  for (const [key, panel] of state.panels.entries()) {
    const col = Number(key.split(",")[0]);
    const localSun = getLocalSunFactor(col, sunFactor);
    outputKw += getPanelOutput(panel.orientation, localSun);
  }

  // Earn credits and accumulate energy/score during gameplay
  if (state.started) {
    state.credits += outputKw * dt * 0.35;
    state.totalGeneratedKwh += outputKw * dt * 0.25;
  }

  // Dynamic demand phases requiring players to adjust panels & batteries
  const demandInfo = getDemandState();
  state.demandKw = demandInfo.kw;
  state.netPowerKw = outputKw - state.demandKw;

  const numBatteries = state.batteries.size;
  const capacityKwh = numBatteries * BATTERY_UNIT_KWH;
  const maxFlowKw = numBatteries * BATTERY_MAX_RATE_KW;
  const currentStoredKwh = state.batteryCharge * capacityKwh;

  const solarToDemandKw = Math.min(outputKw, state.demandKw);
  const surplusKw = Math.max(0, outputKw - state.demandKw);
  const deficitKw = Math.max(0, state.demandKw - outputKw);

  let storedKwh = currentStoredKwh;
  let batteryToDemandKw = 0;

  if (surplusKw > 0 && capacityKwh > 0) {
    const chargeKw = Math.min(surplusKw, maxFlowKw);
    storedKwh = Math.min(capacityKwh, currentStoredKwh + chargeKw * dt * 1.4);
  } else if (deficitKw > 0 && capacityKwh > 0) {
    const maxDischargeByEnergy = currentStoredKwh / Math.max(0.016, dt * 1.4);
    batteryToDemandKw = Math.min(deficitKw, maxFlowKw, maxDischargeByEnergy);
    storedKwh = Math.max(0, currentStoredKwh - batteryToDemandKw * dt * 1.4);
  }

  state.suppliedKw = solarToDemandKw + batteryToDemandKw;
  state.gridSatisfaction = state.demandKw > 0 ? Math.min(1, state.suppliedKw / state.demandKw) : 1;
  state.batteryCharge = capacityKwh > 0 ? storedKwh / capacityKwh : 0;

  if (capacityKwh === 0) {
    state.batteryMode = "empty";
  } else if (state.netPowerKw > 0.35) {
    state.batteryMode = state.batteryCharge >= 0.999 ? "full" : "charging";
  } else if (state.netPowerKw < -0.35) {
    state.batteryMode = state.batteryCharge <= 0.001 ? "empty" : "discharging";
  } else {
    state.batteryMode = "idle";
  }

  const shortageKw = Math.max(0, state.demandKw - state.suppliedKw);
  const surplusDisplayKw = Math.max(0, outputKw - state.demandKw);
  if (state.started && state.levelStatus === "playing") {
    if (state.gridSatisfaction >= 0.99) {
      // Reward meeting full demand + bonus for healthy battery reserve
      const reserveBonus = state.batteryCharge >= 0.5 ? 6 : 0;
      state.score += dt * (12 + reserveBonus);
    } else if (shortageKw > 0.1) {
      // Deduct points for failing to meet demand
      state.score = Math.max(0, state.score - dt * Math.min(18, shortageKw * 1.6));
    } else {
      state.score += dt * state.gridSatisfaction * 4;
    }
  }

  hudOutput.textContent = `${state.totalGeneratedKwh.toFixed(1)} kWh (${outputKw.toFixed(1)} kW)`;
  if (hudDemand) {
    const pct = Math.round(state.gridSatisfaction * 100);
    hudDemand.textContent = `${state.demandKw.toFixed(1)} kW · ${pct}% (${demandInfo.name})`;
    hudDemand.style.color = pct >= 99 ? "#4ade80" : pct >= 75 ? "#facc15" : "#f87171";
  }
  if (hudShortage) {
    hudShortage.textContent = `${shortageKw.toFixed(1)} kW`;
    hudShortage.style.color = shortageKw > 0.1 ? "#f87171" : "#f4f9f6";
  }
  if (hudSurplus) {
    hudSurplus.textContent = `${surplusDisplayKw.toFixed(1)} kW`;
    hudSurplus.style.color = surplusDisplayKw > 0.1 ? "#4ade80" : "#f4f9f6";
  }
  if (hudScore) {
    hudScore.textContent = Math.floor(state.score).toLocaleString();
  }
  updateTutorial(dt);
  const modeTag =
    state.batteryMode === "charging"
      ? "↑"
      : state.batteryMode === "discharging"
      ? "↓"
      : state.batteryMode === "full"
      ? "FULL"
      : state.batteryMode === "empty"
      ? "LOW"
      : "•";
  hudBattery.textContent = `${Math.round(state.batteryCharge * 100)}% ${modeTag} · ${Math.round(storedKwh)}/${capacityKwh} kWh`;
  hudCredits.textContent = `$${Math.floor(state.credits).toLocaleString()}`;
  hudDay.textContent = String(state.day);
  const sunCond = getSunCondition();
  hudSun.textContent = `${Math.round(sunFactor * 100)}% · ${sunCond.name}`;
}

function drawSky(horizonY, sunFactor) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, "#3b98d8");
  skyGrad.addColorStop(0.7, "#8dd0fb");
  skyGrad.addColorStop(1, "#dff2ff");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, state.width, horizonY);

  // Sun position
  const sunX = state.width * 0.82;
  const sunY = horizonY * 0.42;
  const sunRadius = Math.max(24, Math.min(state.width, state.height) * 0.052);
  const pulse = Math.sin(state.elapsed * 1.8) * 4;

  // Volumetric sunbeams across the arena
  ctx.save();
  ctx.globalAlpha = 0.1 + sunFactor * 0.08;
  const rayGrad = ctx.createLinearGradient(sunX, sunY, state.width * 0.2, state.height);
  rayGrad.addColorStop(0, "rgba(255, 243, 176, 0.75)");
  rayGrad.addColorStop(1, "rgba(255, 243, 176, 0)");
  ctx.fillStyle = rayGrad;

  for (let i = 0; i < 4; i++) {
    const spread = (i - 1.5) * 0.16;
    const x1 = state.width * (0.1 + i * 0.22);
    const x2 = x1 + state.width * (0.14 + spread * 0.2);
    ctx.beginPath();
    ctx.moveTo(sunX, sunY);
    ctx.lineTo(x1, state.height);
    ctx.lineTo(x2, state.height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Sun glow & disc
  const glow = ctx.createRadialGradient(
    sunX,
    sunY,
    sunRadius * 0.3,
    sunX,
    sunY,
    sunRadius * 2.8 + pulse
  );
  glow.addColorStop(0, "rgba(255, 245, 160, 0.98)");
  glow.addColorStop(0.4, "rgba(255, 214, 70, 0.38)");
  glow.addColorStop(1, "rgba(255, 214, 70, 0)");

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius * 2.8 + pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffe066";
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
  ctx.fill();

  // Soft clouds
  for (const c of state.clouds) {
    drawCloud(c.x * state.width, c.y * horizonY * 1.4 + 28, c.s);
  }

  // Distant rolling hills
  ctx.fillStyle = "#6fa964";
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.quadraticCurveTo(state.width * 0.22, horizonY - 26, state.width * 0.45, horizonY - 8);
  ctx.quadraticCurveTo(state.width * 0.72, horizonY + 10, state.width, horizonY - 22);
  ctx.lineTo(state.width, horizonY + 6);
  ctx.lineTo(0, horizonY + 6);
  ctx.closePath();
  ctx.fill();
}

function drawCloud(x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.arc(18, -8, 22, 0, Math.PI * 2);
  ctx.arc(40, -2, 18, 0, Math.PI * 2);
  ctx.arc(20, 8, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGround(horizonY) {
  const groundGrad = ctx.createLinearGradient(0, horizonY, 0, state.height);
  groundGrad.addColorStop(0, "#63a34a");
  groundGrad.addColorStop(1, "#3f7a2d");
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, horizonY, state.width, state.height - horizonY);

  // Tiled grass pattern
  const tileSize = 48;
  const rows = Math.ceil((state.height - horizonY) / tileSize);
  const cols = Math.ceil(state.width / tileSize);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tx = c * tileSize;
      const ty = horizonY + r * tileSize;
      const isAlt = (r + c) % 2 === 0;
      ctx.fillStyle = isAlt ? "rgba(255, 255, 255, 0.045)" : "rgba(0, 0, 0, 0.035)";
      ctx.fillRect(tx, ty, tileSize, tileSize);
    }
  }
}

function drawPowerConduit(panelZone, batteryZone) {
  const y = panelZone.y + panelZone.h * 0.5;
  const startX = panelZone.x + panelZone.w;
  const endX = batteryZone.x;

  // Gravel walkway between arenas
  ctx.fillStyle = "#c9bfa8";
  ctx.fillRect(startX + 4, y - 16, endX - startX - 8, 32);

  // Power cable
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(startX, y);
  ctx.lineTo(endX, y);
  ctx.stroke();

  // Animated energy pulses moving from panels to batteries
  const pulseCount = 2;
  for (let i = 0; i < pulseCount; i++) {
    const t = (state.elapsed * 0.8 + i / pulseCount) % 1;
    const px = startX + (endX - startX) * t;
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(px, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawZoneLabel(zone, label) {
  ctx.save();
  ctx.font = "700 12px system-ui, -apple-system, sans-serif";
  const textW = ctx.measureText(label).width;
  const badgeW = textW + 20;
  const badgeH = 22;
  const bx = zone.x + 10;
  const by = zone.y - badgeH + 6;

  ctx.fillStyle = "rgba(15, 29, 24, 0.78)";
  ctx.beginPath();
  ctx.roundRect(bx, by, badgeW, badgeH, 6);
  ctx.fill();

  ctx.fillStyle = "#f4f9f6";
  ctx.textBaseline = "middle";
  ctx.fillText(label, bx + 10, by + badgeH / 2 + 0.5);
  ctx.restore();
}

const DEMAND_PHASES = [
  { name: "Off-Peak", base: 8, swing: 2 },
  { name: "Morning Rush", base: 16, swing: 3 },
  { name: "Peak Load", base: 26, swing: 4 },
  { name: "Evening Surge", base: 20, swing: 4 },
  { name: "Night Low", base: 10, swing: 2 },
];

function getDemandState() {
  const phaseDuration = 12; // seconds per demand phase
  const idx = Math.floor(state.elapsed / phaseDuration) % DEMAND_PHASES.length;
  const phase = DEMAND_PHASES[idx];
  const levelScale = 1 + (state.level - 1) * 0.18;
  // Gradually increase demand during Level 1 progression (up to +45% over 90s)
  const ramp = state.level === 1 && state.started
    ? 1 + Math.min(0.45, ((90 - state.levelTimeLeft) / 90) * 0.45)
    : 1;
  // Periodic unpredictable demand spike in higher levels
  const spikeCycle = state.elapsed % 23;
  const isSpike = state.level >= 2 && spikeCycle > 17 && spikeCycle < 22;
  const spikeMult = isSpike ? 1.4 : 1.0;
  const kw = (phase.base + Math.sin(state.elapsed * 0.9) * phase.swing) * levelScale * ramp * spikeMult;
  return { name: isSpike ? `${phase.name} · SPIKE` : phase.name, kw: Math.max(4, kw) };
}

function drawCloudShadows(horizonY) {
  ctx.save();
  for (const c of state.clouds) {
    const cx = c.x * state.width;
    const w = 135 * c.s;
    const h = state.height - horizonY;
    const grad = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
    grad.addColorStop(0, "rgba(15, 23, 42, 0)");
    grad.addColorStop(0.5, "rgba(15, 23, 42, 0.16)");
    grad.addColorStop(1, "rgba(15, 23, 42, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(cx - w / 2, horizonY, w, h);
  }
  ctx.restore();
}

function isCloudCoveringPanel(col) {
  const { panelZone } = getLayout();
  const panelX = panelZone.x + ((col + 0.5) / state.panelCols) * panelZone.w;
  for (const c of state.clouds) {
    const cloudX = c.x * state.width;
    const halfW = (135 * c.s) / 2;
    if (panelX >= cloudX - halfW && panelX <= cloudX + halfW) {
      return true;
    }
  }
  return false;
}

function getLocalSunFactor(col, baseSun) {
  const { panelZone } = getLayout();
  const panelNormX = (panelZone.x + ((col + 0.5) / state.panelCols) * panelZone.w) / Math.max(1, state.width);
  let shade = 0;
  for (const c of state.clouds) {
    const dist = Math.abs(c.x - panelNormX);
    const radius = 0.095 * c.s;
    if (dist < radius) {
      shade = Math.max(shade, (1 - dist / radius) * 0.45);
    }
  }
  return Math.max(0.2, baseSun * (1 - shade));
}

function getPanelOutput(orientation, sunFactor) {
  const eff = ORIENTATION_EFFICIENCY[orientation] || 0.85;
  return PANEL_BASE_KW * eff * sunFactor;
}

function getPanelStatus(outputKw) {
  if (outputKw >= 3.8) return { label: "Optimal", color: "#22c55e" };
  if (outputKw >= 2.6) return { label: "Active", color: "#facc15" };
  return { label: "Low Sun", color: "#fb923c" };
}

function drawPanelArena(zone, sunFactor) {
  // Base gravel pad
  ctx.fillStyle = "rgba(214, 206, 184, 0.9)";
  ctx.beginPath();
  ctx.roundRect(zone.x - 6, zone.y - 6, zone.w + 12, zone.h + 12, 12);
  ctx.fill();

  ctx.strokeStyle = "rgba(56, 78, 52, 0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const cellW = zone.w / zone.cols;
  const cellH = zone.h / zone.rows;
  const currentOrientation = ORIENTATIONS[state.selectedOrientationIndex];

  for (let r = 0; r < zone.rows; r++) {
    for (let c = 0; c < zone.cols; c++) {
      const cx = zone.x + c * cellW;
      const cy = zone.y + r * cellH;
      const key = `${c},${r}`;
      const existing = state.panels.get(key);
      const isHovered =
        state.hover.zone === "panel" && state.hover.col === c && state.hover.row === r;

      // Ground tile
      ctx.fillStyle = (r + c) % 2 === 0 ? "#b8c79b" : "#aec08f";
      ctx.fillRect(cx + 2, cy + 2, cellW - 4, cellH - 4);

      const isDraggingThis =
        state.drag.active &&
        state.drag.moved &&
        state.drag.zone === "panel" &&
        state.drag.originKey === key;

      // Subtle empty-slot grid coordinate
      if (!existing && !isDraggingThis) {
        ctx.save();
        ctx.font = "600 9px system-ui, -apple-system, sans-serif";
        ctx.fillStyle = "rgba(30, 52, 34, 0.35)";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(`${String.fromCharCode(65 + c)}${r + 1}`, cx + 6, cy + 5);
        ctx.restore();
      }
      const isSelected =
        state.selectedObject &&
        state.selectedObject.zone === "panel" &&
        state.selectedObject.key === key;

      if (isHovered && state.drag.active && state.drag.moved && state.drag.zone === "panel") {
        const canDrop = !existing || key === state.drag.originKey;
        ctx.fillStyle = canDrop ? "rgba(34, 197, 94, 0.28)" : "rgba(239, 68, 68, 0.3)";
        ctx.fillRect(cx + 2, cy + 2, cellW - 4, cellH - 4);
        ctx.strokeStyle = canDrop ? "#22c55e" : "#ef4444";
        ctx.lineWidth = 2;
        ctx.strokeRect(cx + 3, cy + 3, cellW - 6, cellH - 6);
      } else if (isSelected) {
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(cx + 2, cy + 2, cellW - 4, cellH - 4);
      } else if (isHovered && state.selectedTool === "panel") {
        const canPlace = !existing && state.credits >= COSTS.panel;
        ctx.fillStyle = canPlace ? "rgba(34, 197, 94, 0.24)" : "rgba(239, 68, 68, 0.24)";
        ctx.fillRect(cx + 2, cy + 2, cellW - 4, cellH - 4);
        ctx.strokeStyle = canPlace ? "#22c55e" : "#ef4444";
        ctx.lineWidth = 2;
        ctx.strokeRect(cx + 3, cy + 3, cellW - 6, cellH - 6);
      } else if (isHovered && existing) {
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2;
        ctx.strokeRect(cx + 3, cy + 3, cellW - 6, cellH - 6);
      } else {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 2, cy + 2, cellW - 4, cellH - 4);
      }

      if (existing && !isDraggingThis) {
        const covered = isCloudCoveringPanel(c);
        drawSolarPanel(cx, cy, cellW, cellH, getLocalSunFactor(c, sunFactor), existing.orientation, false);
        if (covered) {
          ctx.fillStyle = "rgba(15, 23, 42, 0.2)";
          ctx.fillRect(cx + 2, cy + 2, cellW - 4, cellH - 4);
        }
      } else if (
        !state.drag.active &&
        isHovered &&
        state.selectedTool === "panel" &&
        state.credits >= COSTS.panel
      ) {
        drawSolarPanel(cx, cy, cellW, cellH, getLocalSunFactor(c, sunFactor), currentOrientation, true);
      }
    }
  }

  drawZoneLabel(zone, `SOLAR PANEL ARENA · ${state.panels.size}/${zone.cols * zone.rows}`);
}

function drawSolarPanel(x, y, w, h, sunFactor, orientation, isGhost) {
  const pad = Math.min(w, h) * 0.14;
  const pw = w - pad * 2;
  const ph = h - pad * 2;
  const cx = x + w / 2;
  const cy = y + h / 2;

  const angleMap = {
    E: -0.22,
    SE: -0.11,
    S: 0,
    SW: 0.11,
    W: 0.22,
  };
  const skew = angleMap[orientation] || 0;
  const kw = getPanelOutput(orientation, sunFactor);
  const status = getPanelStatus(kw);

  ctx.save();
  if (isGhost) ctx.globalAlpha = 0.55;

  // Ground shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
  ctx.fillRect(cx - pw / 2 + 4, cy - ph / 2 + 7, pw, ph);

  // Support stand
  ctx.fillStyle = "#475569";
  ctx.fillRect(cx - 4, cy + ph * 0.18, 8, ph * 0.32);

  // Tilted panel sprite transform
  ctx.translate(cx, cy - 2);
  ctx.transform(1, skew, skew * 0.35, 0.88, 0, 0);

  // Aluminum frame
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(-pw / 2 - 2, -ph / 2 - 2, pw + 4, ph + 4);

  // Photovoltaic surface
  const grad = ctx.createLinearGradient(-pw / 2, -ph / 2, pw / 2, ph / 2);
  grad.addColorStop(0, "#1d4ed8");
  grad.addColorStop(0.5, "#1e3a8a");
  grad.addColorStop(1, "#0f2766");
  ctx.fillStyle = grad;
  ctx.fillRect(-pw / 2, -ph / 2, pw, ph);

  // Directional sun glint
  ctx.fillStyle = `rgba(255, 255, 255, ${0.12 + sunFactor * 0.14})`;
  ctx.beginPath();
  ctx.moveTo(-pw / 2, -ph / 2);
  ctx.lineTo(-pw * 0.05, -ph / 2);
  ctx.lineTo(-pw * 0.35, ph / 2);
  ctx.lineTo(-pw / 2, ph / 2);
  ctx.closePath();
  ctx.fill();

  // Cell grid lines
  ctx.strokeStyle = "rgba(191, 219, 254, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -ph / 2);
  ctx.lineTo(0, ph / 2);
  ctx.moveTo(-pw / 2, 0);
  ctx.lineTo(pw / 2, 0);
  ctx.stroke();

  ctx.restore();

  if (!isGhost) {
    // Status LED dot (top-right corner)
    ctx.fillStyle = status.color;
    ctx.beginPath();
    ctx.arc(x + w - pad - 4, y + pad + 4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 23, 42, 0.65)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Orientation + capacity badge
    ctx.save();
    ctx.font = "700 10px system-ui, -apple-system, sans-serif";
    const label = `${orientation} · ${kw.toFixed(1)}kW`;
    const tw = ctx.measureText(label).width;
    const bw = tw + 8;
    const bh = 15;
    const bx = cx - bw / 2;
    const by = y + h - bh - 3;
    ctx.fillStyle = "rgba(15, 29, 24, 0.82)";
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 4);
    ctx.fill();
    ctx.fillStyle = "#f4f9f6";
    ctx.textBaseline = "middle";
    ctx.fillText(label, bx + 4, by + bh / 2 + 0.5);
    ctx.restore();
  }
}

function drawBatteryZone(zone) {
  // Concrete pad
  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.roundRect(zone.x - 6, zone.y - 6, zone.w + 12, zone.h + 12, 12);
  ctx.fill();

  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2;
  ctx.stroke();

  const cellW = zone.w / zone.cols;
  const cellH = zone.h / zone.rows;

  for (let r = 0; r < zone.rows; r++) {
    for (let c = 0; c < zone.cols; c++) {
      const cx = zone.x + c * cellW;
      const cy = zone.y + r * cellH;
      const isHovered =
        state.hover.zone === "battery" && state.hover.col === c && state.hover.row === r;

      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(cx + 3, cy + 3, cellW - 6, cellH - 6);

      const key = `${c},${r}`;
      const existing = state.batteries.has(key);
      const isDraggingThis =
        state.drag.active &&
        state.drag.moved &&
        state.drag.zone === "battery" &&
        state.drag.originKey === key;
      const isSelected =
        state.selectedObject &&
        state.selectedObject.zone === "battery" &&
        state.selectedObject.key === key;

      if (isHovered && state.drag.active && state.drag.moved && state.drag.zone === "battery") {
        const canDrop = !existing || key === state.drag.originKey;
        ctx.fillStyle = canDrop ? "rgba(34, 197, 94, 0.28)" : "rgba(239, 68, 68, 0.3)";
        ctx.fillRect(cx + 3, cy + 3, cellW - 6, cellH - 6);
        ctx.strokeStyle = canDrop ? "#22c55e" : "#ef4444";
        ctx.lineWidth = 2;
        ctx.strokeRect(cx + 3, cy + 3, cellW - 6, cellH - 6);
      } else if (isSelected) {
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(cx + 3, cy + 3, cellW - 6, cellH - 6);
      } else if (isHovered && state.selectedTool === "battery") {
        const canPlace = !existing && state.credits >= COSTS.battery;
        ctx.fillStyle = canPlace ? "rgba(34, 197, 94, 0.25)" : "rgba(239, 68, 68, 0.25)";
        ctx.fillRect(cx + 3, cy + 3, cellW - 6, cellH - 6);
        ctx.strokeStyle = canPlace ? "#22c55e" : "#ef4444";
        ctx.lineWidth = 2;
        ctx.strokeRect(cx + 3, cy + 3, cellW - 6, cellH - 6);
      } else {
        ctx.strokeStyle = "rgba(71, 85, 105, 0.25)";
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 3, cy + 3, cellW - 6, cellH - 6);
      }

      if (existing && !isDraggingThis) {
        drawBatteryUnit(cx, cy, cellW, cellH, state.batteryCharge);
      }
    }
  }

  drawZoneLabel(zone, `BATTERY STORAGE · ${state.batteries.size}/${zone.cols * zone.rows}`);
}

function drawBatteryUnit(x, y, w, h, charge) {
  const padX = w * 0.16;
  const padY = h * 0.12;
  const bw = w - padX * 2;
  const bh = h - padY * 2;
  const bx = x + padX;
  const by = y + padY;
  const isCharging = state.batteryMode === "charging";
  const isDischarging = state.batteryMode === "discharging";

  // Shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
  ctx.fillRect(bx + 3, by + 4, bw, bh);

  // Body
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 6);
  ctx.fill();

  // State border glow
  ctx.strokeStyle = isCharging
    ? "rgba(34, 197, 94, 0.85)"
    : isDischarging
    ? "rgba(251, 146, 60, 0.85)"
    : "rgba(148, 163, 184, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top terminal
  ctx.fillStyle = "#64748b";
  ctx.fillRect(bx + bw * 0.3, by - 4, bw * 0.4, 4);

  // Charge progress bar background
  const barPad = 6;
  const maxBarH = bh - barPad * 2 - 14;
  const fillH = Math.max(2, maxBarH * charge);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(bx + barPad, by + barPad, bw - barPad * 2, maxBarH);

  // Fill color
  ctx.fillStyle = isCharging
    ? "#22c55e"
    : isDischarging
    ? "#fb923c"
    : charge > 0.6
    ? "#22c55e"
    : charge > 0.3
    ? "#facc15"
    : "#ef4444";

  const fillY = by + barPad + (maxBarH - fillH);
  ctx.fillRect(bx + barPad, fillY, bw - barPad * 2, fillH);

  // Animated charging / discharging shimmer arrow inside bar
  if (isCharging || isDischarging) {
    const t = (state.elapsed * 1.4) % 1;
    const arrowY = isCharging
      ? by + barPad + maxBarH - t * maxBarH
      : by + barPad + t * maxBarH;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const dir = isCharging ? 4 : -4;
    ctx.moveTo(bx + bw / 2 - 5, arrowY + dir);
    ctx.lineTo(bx + bw / 2, arrowY);
    ctx.lineTo(bx + bw / 2 + 5, arrowY + dir);
    ctx.stroke();
  }

  // Per-unit capacity & stored energy label
  const stored = Math.round(charge * BATTERY_UNIT_KWH);
  ctx.save();
  ctx.font = "700 9.5px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f1f5f9";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(`${stored}/${BATTERY_UNIT_KWH}`, bx + bw / 2, by + bh - 3);
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, state.width, state.height);
  const { horizonY, panelZone, batteryZone } = getLayout();
  const sunFactor = getSunIntensity();

  drawSky(horizonY, sunFactor);
  drawGround(horizonY);
  drawPowerConduit(panelZone, batteryZone);
  drawPanelArena(panelZone, sunFactor);
  drawBatteryZone(batteryZone);
  drawCloudShadows(horizonY);

  // Dragging preview sprite following the mouse cursor
  if (state.drag.active && state.drag.moved) {
    if (state.drag.zone === "panel") {
      const cellW = panelZone.w / panelZone.cols;
      const cellH = panelZone.h / panelZone.rows;
      drawSolarPanel(
        state.drag.x - cellW / 2,
        state.drag.y - cellH / 2,
        cellW,
        cellH,
        sunFactor,
        state.drag.data.orientation,
        true
      );
    } else if (state.drag.zone === "battery") {
      const cellW = batteryZone.w / batteryZone.cols;
      const cellH = batteryZone.h / batteryZone.rows;
      ctx.save();
      ctx.globalAlpha = 0.65;
      drawBatteryUnit(
        state.drag.x - cellW / 2,
        state.drag.y - cellH / 2,
        cellW,
        cellH,
        state.batteryCharge
      );
      ctx.restore();
    }
  }
}

function hitTestZone(mx, my) {
  const { panelZone, batteryZone } = getLayout();

  if (
    mx >= panelZone.x &&
    mx <= panelZone.x + panelZone.w &&
    my >= panelZone.y &&
    my <= panelZone.y + panelZone.h
  ) {
    const col = Math.floor(((mx - panelZone.x) / panelZone.w) * panelZone.cols);
    const row = Math.floor(((my - panelZone.y) / panelZone.h) * panelZone.rows);
    return { zone: "panel", col, row };
  }

  if (
    mx >= batteryZone.x &&
    mx <= batteryZone.x + batteryZone.w &&
    my >= batteryZone.y &&
    my <= batteryZone.y + batteryZone.h
  ) {
    const col = Math.floor(((mx - batteryZone.x) / batteryZone.w) * batteryZone.cols);
    const row = Math.floor(((my - batteryZone.y) / batteryZone.h) * batteryZone.rows);
    return { zone: "battery", col, row };
  }

  return { zone: null, col: -1, row: -1 };
}

canvas.addEventListener("mousedown", (e) => {
  if (!state.started || e.button !== 0) return;
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const hit = hitTestZone(mx, my);
  if (!hit.zone) {
    state.selectedObject = null;
    return;
  }

  const key = `${hit.col},${hit.row}`;
  if (hit.zone === "panel" && state.panels.has(key)) {
    const panel = state.panels.get(key);
    state.selectedObject = { zone: "panel", key };
    hudFacing.textContent = panel.orientation;
    state.drag = {
      active: true,
      moved: false,
      zone: "panel",
      originKey: key,
      data: panel,
      startX: mx,
      startY: my,
      x: mx,
      y: my,
    };
    canvas.style.cursor = "grabbing";
  } else if (hit.zone === "battery" && state.batteries.has(key)) {
    state.selectedObject = { zone: "battery", key };
    state.drag = {
      active: true,
      moved: false,
      zone: "battery",
      originKey: key,
      data: true,
      startX: mx,
      startY: my,
      x: mx,
      y: my,
    };
    canvas.style.cursor = "grabbing";
  }
});

canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  state.hover = hitTestZone(mx, my);

  if (state.drag.active) {
    state.drag.x = mx;
    state.drag.y = my;
    if (Math.hypot(mx - state.drag.startX, my - state.drag.startY) > 6) {
      state.drag.moved = true;
    }
    canvas.style.cursor = "grabbing";
    return;
  }

  // Update cursor to show interactive objects
  if (state.hover.zone) {
    const k = `${state.hover.col},${state.hover.row}`;
    const overObj =
      (state.hover.zone === "panel" && state.panels.has(k)) ||
      (state.hover.zone === "battery" && state.batteries.has(k));
    canvas.style.cursor = overObj ? "grab" : "pointer";
  } else {
    canvas.style.cursor = "default";
  }
});

canvas.addEventListener("mouseup", (e) => {
  if (!state.started) return;
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const hit = hitTestZone(mx, my);

  if (state.drag.active) {
    const drag = state.drag;
    state.drag = {
      active: false,
      moved: false,
      zone: null,
      originKey: null,
      data: null,
      startX: 0,
      startY: 0,
      x: 0,
      y: 0,
    };

    if (drag.moved) {
      // Move only to a valid empty tile inside the matching zone (no overlaps)
      if (hit.zone === drag.zone) {
        const targetKey = `${hit.col},${hit.row}`;
        if (drag.zone === "panel" && targetKey !== drag.originKey && !state.panels.has(targetKey)) {
          state.panels.delete(drag.originKey);
          state.panels.set(targetKey, drag.data);
          state.selectedObject = { zone: "panel", key: targetKey };
        } else if (
          drag.zone === "battery" &&
          targetKey !== drag.originKey &&
          !state.batteries.has(targetKey)
        ) {
          state.batteries.delete(drag.originKey);
          state.batteries.add(targetKey);
          state.selectedObject = { zone: "battery", key: targetKey };
        }
      }
      return;
    }

    // Simple click without dragging rotates a selected panel
    if (drag.zone === "panel") {
      const existing = state.panels.get(drag.originKey);
      if (existing) {
        const nextIdx = (ORIENTATIONS.indexOf(existing.orientation) + 1) % ORIENTATIONS.length;
        existing.orientation = ORIENTATIONS[nextIdx];
        if (existing.orientation === "S") state.rotatedToSouth = true;
      }
    }
    return;
  }

  // Click on an empty tile places a new object
  if (!hit.zone) return;
  const key = `${hit.col},${hit.row}`;
  if (state.selectedTool === "panel" && hit.zone === "panel") {
    if (!state.panels.has(key) && state.credits >= COSTS.panel) {
      state.panels.set(key, { orientation: ORIENTATIONS[state.selectedOrientationIndex] });
      state.credits -= COSTS.panel;
      state.selectedObject = { zone: "panel", key };
    }
  } else if (state.selectedTool === "battery" && hit.zone === "battery") {
    if (!state.batteries.has(key) && state.credits >= COSTS.battery) {
      state.batteries.add(key);
      state.credits -= COSTS.battery;
      state.selectedObject = { zone: "battery", key };
    }
  }
});

canvas.addEventListener("mouseleave", () => {
  state.hover = { zone: null, col: -1, row: -1 };
  state.drag.active = false;
  state.drag.moved = false;
  canvas.style.cursor = "default";
});

canvas.addEventListener("contextmenu", (e) => {
  if (!state.started) return;
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const hit = hitTestZone(e.clientX - rect.left, e.clientY - rect.top);
  if (hit.zone === "panel") {
    const key = `${hit.col},${hit.row}`;
    const panel = state.panels.get(key);
    if (panel) {
      const nextIdx = (ORIENTATIONS.indexOf(panel.orientation) + 1) % ORIENTATIONS.length;
      panel.orientation = ORIENTATIONS[nextIdx];
      state.selectedObject = { zone: "panel", key };
      hudFacing.textContent = panel.orientation;
      return;
    }
  }
  state.selectedObject = null;
});

levelButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const lvl = Number(btn.dataset.level) || 1;
    if (lvl > state.unlockedLevel) return;
    state.level = lvl;
    updateLevelButtons();
  });
});

if (btnNextLevel) {
  btnNextLevel.addEventListener("click", () => {
    state.level = Math.min(3, state.level + 1);
    updateLevelButtons();
    startGame();
  });
}

if (btnRetryLevel) {
  btnRetryLevel.addEventListener("click", () => {
    startGame();
  });
}

updateLevelButtons();

btnPlay.addEventListener("click", startGame);

btnInstructions.addEventListener("click", () => {
  instructionsModal.classList.remove("hidden");
});

btnCloseInstructions.addEventListener("click", () => {
  instructionsModal.classList.add("hidden");
});

function cycleOrientation() {
  if (state.selectedObject && state.selectedObject.zone === "panel") {
    const existing = state.panels.get(state.selectedObject.key);
    if (existing) {
      const nextIdx = (ORIENTATIONS.indexOf(existing.orientation) + 1) % ORIENTATIONS.length;
      existing.orientation = ORIENTATIONS[nextIdx];
      if (existing.orientation === "S") state.rotatedToSouth = true;
      hudFacing.textContent = existing.orientation;
      return;
    }
  }
  state.selectedOrientationIndex =
    (state.selectedOrientationIndex + 1) % ORIENTATIONS.length;
  hudFacing.textContent = ORIENTATIONS[state.selectedOrientationIndex];
}

btnRotate.addEventListener("click", cycleOrientation);

if (btnPause) {
  btnPause.addEventListener("click", () => {
    if (state.gameState === "playing") setGameState("paused");
  });
}

if (btnResume) {
  btnResume.addEventListener("click", () => {
    if (state.gameState === "paused") setGameState("playing");
  });
}

if (btnRestart) {
  btnRestart.addEventListener("click", () => {
    playTone(520, 0.1, "triangle", 0.07);
    startGame();
  });
}

if (btnHudRestart) {
  btnHudRestart.addEventListener("click", () => {
    playTone(520, 0.1, "triangle", 0.07);
    startGame();
  });
}

if (btnMenu) {
  btnMenu.addEventListener("click", () => {
    setGameState("menu");
  });
}

window.addEventListener("keydown", (e) => {
  if (e.key === "r" || e.key === "R") {
    cycleOrientation();
  } else if (e.key === "p" || e.key === "P" || e.key === "Escape") {
    if (state.gameState === "playing") setGameState("paused");
    else if (state.gameState === "paused") setGameState("playing");
  }
});

toolButtons.forEach((btn) => {
  if (btn.id === "btn-rotate") return;
  btn.addEventListener("click", () => {
    toolButtons.forEach((b) => {
      if (b.id !== "btn-rotate") b.classList.remove("active");
    });
    btn.classList.add("active");
    state.selectedTool = btn.dataset.tool;
  });
});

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
