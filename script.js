const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const COLORS = {
  bg: "#030712",
  neonGreen: "#00ff9c",
  neonBlue: "#00d4ff",
  grid: "rgba(0, 212, 255, 0.08)",
  gridAccent: "rgba(0, 255, 156, 0.14)",
  panelBg: "rgba(3, 12, 28, 0.55)",
};

const GRID_SIZE = 48;
const PARTICLE_COUNT = 55;
const BINARY_FONT_SIZE = 14;

let width = 0;
let height = 0;
let binaryColumns = [];
let particles = [];
let scanY = 0;
let radarAngle = 0;
let time = 0;

const player = {
  x: 0,
  y: 0,
  scale: 1,
  levelTheme: 1, // Reusable across Level 1 & Level 2 with consistent design
};

const NORMAL_PROCESS_SAMPLES = [
  {
    pid: "1024",
    name: "sys_kernel.exe",
    cpu: 8,
    memory: 142,
    network: "0.4 MB/s",
    status: "RUNNING",
    category: "normal",
  },
  {
    pid: "2048",
    name: "net_monitor.svc",
    cpu: 14,
    memory: 96,
    network: "1.2 MB/s",
    status: "ACTIVE",
    category: "normal",
  },
  {
    pid: "3112",
    name: "ui_renderer.dll",
    cpu: 22,
    memory: 280,
    network: "0.1 MB/s",
    status: "STABLE",
    category: "normal",
  },
  {
    pid: "4096",
    name: "backup_sync.srv",
    cpu: 11,
    memory: 184,
    network: "2.3 MB/s",
    status: "IDLE",
    category: "normal",
  },
];

const MALICIOUS_PROCESS_SAMPLES = [
  {
    pid: "6609",
    name: "svch0st_upd.exe",
    cpu: 87,
    memory: 612,
    network: "18.4 MB/s",
    status: "SPIKING",
    category: "malicious",
  },
  {
    pid: "7421",
    name: "crypt_miner.tmp",
    cpu: 94,
    memory: 740,
    network: "12.9 MB/s",
    status: "ELEVATED",
    category: "malicious",
  },
  {
    pid: "8813",
    name: "data_relay_x.bin",
    cpu: 68,
    memory: 430,
    network: "24.7 MB/s",
    status: "BURSTING",
    category: "malicious",
  },
  {
    pid: "9104",
    name: "ghost_hook.sys",
    cpu: 73,
    memory: 505,
    network: "15.1 MB/s",
    status: "ERRATIC",
    category: "malicious",
  },
];

let processes = [];
let selectedProcess = null;
let hoveredProcess = null;
let gameStarted = false;
let soundEnabled = true;

const mainMenu = document.getElementById("main-menu");
const hudOverlay = document.getElementById("hud-overlay");
const btnPlay = document.getElementById("btn-play");
const btnHowToPlay = document.getElementById("btn-how-to-play");
const btnSettings = document.getElementById("btn-settings");
const btnSoundToggle = document.getElementById("btn-sound-toggle");
const levelButtons = document.querySelectorAll(".level-btn");
const menuModal = document.getElementById("menu-modal");
const modalTitle = document.getElementById("modal-title");
const modalBody = document.getElementById("modal-body");
const btnCloseModal = document.getElementById("btn-close-modal");

function playTone(freq, duration = 0.08, type = "sine") {
  if (!soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ac = new AudioCtx();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.06, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  } catch {
    // Audio blocked or unsupported
  }
}

let bgmInterval = null;
let fxParticles = [];

function startBgMusic() {
  if (bgmInterval || !soundEnabled) return;
  const notes = [110, 130.81, 146.83, 130.81];
  let step = 0;
  bgmInterval = setInterval(() => {
    if (!soundEnabled || !gameStarted) return;
    playTone(notes[step % notes.length], 0.28, "sine");
    step += 1;
  }, 650);
}

function stopBgMusic() {
  if (bgmInterval) {
    clearInterval(bgmInterval);
    bgmInterval = null;
  }
}

function spawnBurst(x, y, color) {
  for (let i = 0; i < 16; i++) {
    const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.2;
    const speed = 60 + Math.random() * 110;
    fxParticles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.65,
      color,
    });
  }
}

function updateAndDrawFxParticles(dt) {
  ctx.save();
  for (let i = fxParticles.length - 1; i >= 0; i--) {
    const p = fxParticles[i];
    p.life -= dt;
    if (p.life <= 0) {
      fxParticles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    ctx.globalAlpha = Math.max(0, p.life / 0.65);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function triggerCyberAlert() {
  const container = document.getElementById("game-container");
  if (!container) return;
  container.classList.remove("cyber-alert");
  void container.offsetWidth;
  container.classList.add("cyber-alert");
  setTimeout(() => container.classList.remove("cyber-alert"), 320);
}

function updateSoundLabel() {
  btnSoundToggle.textContent = `SOUND: ${soundEnabled ? "ON" : "OFF"}`;
  if (soundEnabled && gameStarted) startBgMusic();
  else stopBgMusic();
}

levelButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    levelButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentLevel = Number(btn.dataset.level) || 1;
    player.levelTheme = currentLevel;
    playTone(520, 0.07);
  });
});

btnSoundToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  updateSoundLabel();
  if (soundEnabled) playTone(660, 0.08);
});

btnHowToPlay.addEventListener("click", () => {
  playTone(480, 0.07);
  modalTitle.textContent = "HOW TO PLAY";
  modalBody.innerHTML = `
    <p>• Click any computer process card to inspect its telemetry.</p>
    <p>• Press <strong>SCAN PROCESS</strong> to run rule-based checks for high CPU, memory spikes, network bursts, unknown names, and abnormal status.</p>
    <p>• Decide using <strong>IDENTIFY BOT</strong> (+100) or <strong>MARK SAFE</strong> (+50).</p>
    <p>• Incorrect classifications deduct <strong>-50</strong> points. Consecutive correct answers build combo bonuses!</p>
  `;
  menuModal.classList.remove("hidden");
});

btnSettings.addEventListener("click", () => {
  playTone(480, 0.07);
  modalTitle.textContent = "SETTINGS";
  modalBody.innerHTML = `
    <p>• Selected Level: <strong>LEVEL ${currentLevel}</strong></p>
    <p>• Sound Effects: <strong>${soundEnabled ? "ENABLED" : "MUTED"}</strong></p>
    <p>• Use the main menu buttons to switch levels or toggle sound effects anytime before launching.</p>
  `;
  menuModal.classList.remove("hidden");
});

btnCloseModal.addEventListener("click", () => {
  playTone(360, 0.06);
  menuModal.classList.add("hidden");
});

btnPlay.addEventListener("click", () => {
  playTone(720, 0.12, "triangle");
  gameStarted = true;
  mainMenu.classList.add("hidden");
  hudOverlay.classList.remove("hidden");
  startBgMusic();
  generateProcesses();
});

const LEVEL2_TIME_LIMIT = 90;
const MIN_ACCURACY = 70;
const MAX_INCORRECT = 3;
let currentLevel = 1;
let score = 0;
let correctCount = 0;
let incorrectCount = 0;
let comboCount = 0;
let totalChecked = 0;
let missionSeconds = 0;
let lastTimerSecond = -1;
let gameOverTriggered = false;

const scoreVal = document.getElementById("score-val");
const levelVal = document.getElementById("level-val");
const remainingVal = document.getElementById("remaining-val");
const correctVal = document.getElementById("correct-val");
const incorrectVal = document.getElementById("incorrect-val");
const accuracyVal = document.getElementById("accuracy-val");
const timerVal = document.getElementById("timer-val");
const comboVal = document.getElementById("combo-val");
const progressVal = document.getElementById("progress-val");
const progressFill = document.getElementById("progress-fill");

function formatTime(secs) {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function updateScoreUI() {
  const total = processes.length;
  const remaining = Math.max(0, total - totalChecked);
  const accuracy =
    totalChecked === 0 ? 100 : Math.round((correctCount / totalChecked) * 100);
  const progressPct = total === 0 ? 0 : Math.round((totalChecked / total) * 100);

  scoreVal.textContent = String(score);
  levelVal.textContent = String(currentLevel);
  remainingVal.textContent = String(remaining);
  correctVal.textContent = String(correctCount);
  incorrectVal.textContent = String(incorrectCount);
  accuracyVal.textContent = `${accuracy}%`;
  comboVal.textContent = `${comboCount}x`;
  progressVal.textContent = `${totalChecked} / ${total}`;
  progressFill.style.width = `${progressPct}%`;
  timerVal.textContent = currentLevel === 1 ? "NO LIMIT" : formatTime(missionSeconds);
}

const inspectorPanel = document.getElementById("inspector-panel");
const inspPid = document.getElementById("insp-pid");
const inspName = document.getElementById("insp-name");
const inspCpu = document.getElementById("insp-cpu");
const inspMem = document.getElementById("insp-mem");
const inspNet = document.getElementById("insp-net");
const inspSts = document.getElementById("insp-sts");
const inspFeedback = document.getElementById("insp-feedback");
const btnScan = document.getElementById("btn-scan");
const btnIdentifyBot = document.getElementById("btn-identify-bot");
const btnMarkSafe = document.getElementById("btn-mark-safe");
const scanBarWrap = document.getElementById("scan-bar-wrap");
const scanBarFill = document.getElementById("scan-bar-fill");
const scanResults = document.getElementById("scan-results");

const LEVEL2_PROCESS_SAMPLES = [
  {
    pid: "5104",
    name: "sys_update.svc",
    cpu: 74, // High CPU but legitimate trusted updater
    memory: 430,
    network: "6.4 MB/s",
    status: "ACTIVE",
    category: "normal",
  },
  {
    pid: "5108",
    name: "sys_updat3.svc",
    cpu: 32, // Hidden low-CPU bot with lookalike name & traffic burst
    memory: 290,
    network: "14.2 MB/s",
    status: "ACTIVE",
    category: "malicious",
  },
  {
    pid: "6210",
    name: "auth_agent.exe",
    cpu: 28,
    memory: 260,
    network: "3.1 MB/s",
    status: "RUNNING",
    category: "normal",
  },
  {
    pid: "6219",
    name: "auth_agnt.exe",
    cpu: 63,
    memory: 445,
    network: "14.8 MB/s",
    status: "ELEVATED",
    category: "malicious",
  },
  {
    pid: "7302",
    name: "net_proxy.dll",
    cpu: 35,
    memory: 510, // High memory but trusted & stable
    network: "8.9 MB/s",
    status: "STABLE",
    category: "normal",
  },
  {
    pid: "7309",
    name: "net_pr0xy.dll",
    cpu: 41, // Stealthy bot: moderate CPU, high memory & bursty network
    memory: 485,
    network: "16.5 MB/s",
    status: "BURSTING",
    category: "malicious",
  },
  {
    pid: "8401",
    name: "cloud_sync.srv",
    cpu: 68, // High CPU legitimate backup/sync
    memory: 390,
    network: "9.2 MB/s",
    status: "RUNNING",
    category: "normal",
  },
  {
    pid: "8407",
    name: "cl0ud_sync.srv",
    cpu: 49,
    memory: 540,
    network: "12.4 MB/s",
    status: "ERRATIC",
    category: "malicious",
  },
];

const TRUSTED_PROCESS_NAMES = [
  "sys_kernel.exe",
  "net_monitor.svc",
  "ui_renderer.dll",
  "backup_sync.srv",
  "sys_update.svc",
  "auth_agent.exe",
  "net_proxy.dll",
  "cloud_sync.srv",
];

const ABNORMAL_STATUSES = ["SPIKING", "ELEVATED", "BURSTING", "ERRATIC"];

const DETECTION_RULES = [
  {
    id: "HIGH_CPU",
    tag: "CPU!",
    label: "Unusually high CPU usage",
    check: (proc) => proc.cpu >= 60,
  },
  {
    id: "SUSP_MEM",
    tag: "MEM!",
    label: "Suspicious memory consumption",
    check: (proc) => proc.memory >= 400,
  },
  {
    id: "UNEXP_NET",
    tag: "NET!",
    label: "Unexpected network activity",
    check: (proc) => getNetworkValue(proc.network) >= 10,
  },
  {
    id: "UNKNOWN_NAME",
    tag: "UNK!",
    label: "Unknown process name",
    check: (proc) => !TRUSTED_PROCESS_NAMES.includes(proc.name),
  },
  {
    id: "ABNORMAL_BEHAVIOR",
    tag: "BEH!",
    label: "Abnormal process behavior",
    check: (proc) => ABNORMAL_STATUSES.includes(proc.status),
  },
];

function evaluateProcessRules(proc) {
  return DETECTION_RULES.filter((rule) => rule.check(proc));
}

const tutorialBanner = document.getElementById("tutorial-banner");
const tutorialStepTag = document.getElementById("tutorial-step-tag");
const tutorialText = document.getElementById("tutorial-text");

let tutorialActive = false;
let tutorialDidInspect = false;
let tutorialDidScan = false;
let tutorialDidSafe = false;
let tutorialDidBot = false;

function clearTutorialHighlights() {
  btnScan.classList.remove("tutorial-highlight");
  btnMarkSafe.classList.remove("tutorial-highlight");
  btnIdentifyBot.classList.remove("tutorial-highlight");
}

function updateTutorial(messageOverride) {
  if (!tutorialActive || currentLevel !== 1) {
    tutorialBanner.classList.add("hidden");
    clearTutorialHighlights();
    return;
  }

  tutorialBanner.classList.remove("hidden");
  clearTutorialHighlights();

  if (tutorialDidSafe && tutorialDidBot) {
    tutorialStepTag.textContent = "DONE";
    tutorialText.textContent =
      "TUTORIAL COMPLETE! You identified a safe process and a malicious bot. Finish the remaining cards to practice!";
    return;
  }

  if (!tutorialDidInspect) {
    tutorialStepTag.textContent = "STEP 1/5";
    tutorialText.textContent =
      messageOverride || "Click any process card on the left or right to inspect it.";
    return;
  }

  if (!tutorialDidScan) {
    tutorialStepTag.textContent = "STEP 2/5";
    tutorialText.textContent =
      messageOverride || "Great! Click SCAN PROCESS below to check for suspicious activity.";
    btnScan.classList.add("tutorial-highlight");
    return;
  }

  if (selectedProcess && selectedProcess.category === "normal" && !tutorialDidSafe) {
    tutorialStepTag.textContent = "STEP 4/5";
    tutorialText.textContent =
      messageOverride || "Low usage & trusted name detected. Click MARK SAFE!";
    btnMarkSafe.classList.add("tutorial-highlight");
    return;
  }

  if (selectedProcess && selectedProcess.category === "malicious" && !tutorialDidBot) {
    tutorialStepTag.textContent = "STEP 5/5";
    tutorialText.textContent =
      messageOverride || "Suspicious indicators flagged! Click IDENTIFY BOT!";
    btnIdentifyBot.classList.add("tutorial-highlight");
    return;
  }

  tutorialStepTag.textContent = "STEP 3/5";
  tutorialText.textContent =
    messageOverride ||
    (!tutorialDidBot
      ? "Look for amber ▲ flags and click another card to identify a malicious bot."
      : "Now inspect a low-usage trusted process and mark it safe.");
}

const hudSubtitle = document.querySelector(".game-subtitle");

function generateProcesses() {
  let selectedPool;
  if (currentLevel === 1) {
    // Level 1 Training Mode: clear 3 normal + 3 malicious mix for easy onboarding
    selectedPool = [
      NORMAL_PROCESS_SAMPLES[0],
      NORMAL_PROCESS_SAMPLES[1],
      NORMAL_PROCESS_SAMPLES[2],
      MALICIOUS_PROCESS_SAMPLES[0],
      MALICIOUS_PROCESS_SAMPLES[1],
      MALICIOUS_PROCESS_SAMPLES[2],
    ];
    hudSubtitle.textContent = "LEVEL 1 // TRAINING MODE — NO TIME PRESSURE";
    tutorialActive = true;
    tutorialDidInspect = false;
    tutorialDidScan = false;
    tutorialDidSafe = false;
    tutorialDidBot = false;
  } else {
    // Level 2: 8 harder cards with lookalike names & borderline telemetry
    selectedPool = [...LEVEL2_PROCESS_SAMPLES];
    hudSubtitle.textContent = "LEVEL 2 // ACTIVE THREAT HUNT — WATCH FOR LOOKALIKES";
    tutorialActive = false;
  }

  // Shuffle so normal and malicious cards are mixed unpredictably
  for (let i = selectedPool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [selectedPool[i], selectedPool[j]] = [selectedPool[j], selectedPool[i]];
  }

  processes = selectedPool.map((item, index) => {
    const proc = {
      ...item,
      x: 0,
      y: 0,
      w: 224,
      h: 118,
      phase: index * 1.15,
      classified: false,
      userGuess: null,
      isCorrect: null,
      scanned: false,
      scanning: false,
      scanProgress: 0,
    };
    proc.flags = evaluateProcessRules(proc);
    return proc;
  });

  selectedProcess = null;
  score = 0;
  correctCount = 0;
  incorrectCount = 0;
  comboCount = 0;
  totalChecked = 0;
  missionSeconds = currentLevel === 2 ? LEVEL2_TIME_LIMIT : 0;
  lastTimerSecond = -1;
  gameOverTriggered = false;
  timerVal.style.color = "";
  updateScoreUI();
  updateTutorial();
  initBlockers();
  inspectorPanel.classList.add("hidden");
  layoutProcessCards();
}

let blockers = [];

function initBlockers() {
  if (currentLevel !== 2) {
    blockers = [];
    return;
  }
  blockers = [
    {
      side: "left",
      y: height * 0.25,
      h: 72,
      speed: 78,
      dir: 1,
    },
    {
      side: "right",
      y: height * 0.6,
      h: 72,
      speed: 92,
      dir: -1,
    },
  ];
}

function updateAndDrawBlockers(dt, t) {
  if (currentLevel !== 2 || !blockers.length) return;

  const sideMargin = 28;
  const barrierW = 240;

  ctx.save();
  for (const b of blockers) {
    b.y += b.speed * b.dir * dt;
    if (b.y < 120) {
      b.y = 120;
      b.dir = 1;
    } else if (b.y + b.h > height - 40) {
      b.y = height - 40 - b.h;
      b.dir = -1;
    }

    const bx = b.side === "left" ? sideMargin : width - sideMargin - barrierW;
    b.x = bx;
    b.w = barrierW;

    // Translucent digital barrier with animated interference stripes
    ctx.fillStyle = "rgba(0, 212, 255, 0.14)";
    ctx.fillRect(bx, b.y, barrierW, b.h);

    ctx.strokeStyle = "rgba(255, 92, 108, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, b.y, barrierW, b.h);

    ctx.fillStyle = "rgba(255, 92, 108, 0.22)";
    const stripeOffset = (t * 40) % 16;
    for (let sx = stripeOffset; sx < barrierW; sx += 16) {
      ctx.fillRect(bx + sx, b.y, 4, b.h);
    }

    ctx.font = '10px "Courier New", monospace';
    ctx.fillStyle = "rgba(255, 170, 68, 0.9)";
    ctx.fillText("SCAN INTERFERENCE", bx + 64, b.y + b.h / 2 + 3);
  }
  ctx.restore();
}

function isBlockedByBarrier(proc) {
  if (currentLevel !== 2 || !blockers.length) return false;
  const px = proc.renderX ?? proc.x;
  const py = proc.renderY ?? proc.y;
  return blockers.some(
    (b) =>
      px < b.x + b.w &&
      px + proc.w > b.x &&
      py < b.y + b.h &&
      py + proc.h > b.y
  );
}

function getProcessAt(mx, my) {
  return processes.find((p) => {
    const px = p.renderX ?? p.x;
    const py = p.renderY ?? p.y;
    return mx >= px && mx <= px + p.w && my >= py && my <= py + p.h;
  });
}

function getNetworkValue(netStr) {
  return parseFloat(netStr) || 0;
}

function formatScanClues(proc) {
  const flags = proc.flags || [];
  if (flags.length === 0) {
    return `SCAN COMPLETE:<br><span class="nominal">● No detection rules triggered.</span>`;
  }
  const items = flags.map(
    (rule) => `<span class="anomaly">▲ ${rule.label}</span>`
  );
  const note =
    currentLevel === 2
      ? `<br><span class="nominal">NOTE: Cross-check name, network & status — high usage alone does not mean malicious.</span>`
      : "";
  return `SCAN COMPLETE (${flags.length} rule${flags.length > 1 ? "s" : ""} flagged):<br>${items.join(" | ")}${note}`;
}

function openInspector(proc) {
  selectedProcess = proc;
  inspPid.textContent = `PID: ${proc.pid}`;
  inspName.textContent = proc.name;
  inspCpu.textContent = `${proc.cpu}%`;
  inspMem.textContent = `${proc.memory} MB`;
  inspNet.textContent = proc.network;
  inspSts.textContent = proc.status;

  if (proc.scanning) {
    btnScan.disabled = true;
    scanBarWrap.classList.remove("hidden");
    scanBarFill.style.width = `${Math.round(proc.scanProgress * 100)}%`;
    scanResults.textContent = "SCANNING PROCESS TELEMETRY...";
  } else if (proc.scanned) {
    btnScan.disabled = true;
    scanBarWrap.classList.add("hidden");
    scanResults.innerHTML = formatScanClues(proc);
  } else {
    btnScan.disabled = false;
    scanBarWrap.classList.add("hidden");
    scanBarFill.style.width = "0%";
    scanResults.textContent = "Run scan to inspect for unusual activity.";
  }

  if (proc.classified) {
    btnIdentifyBot.disabled = true;
    btnMarkSafe.disabled = true;
    inspFeedback.className = `inspector-feedback ${proc.isCorrect ? "correct" : "incorrect"}`;
    const deltaLabel =
      proc.lastDelta != null
        ? ` (${proc.lastDelta >= 0 ? `+${proc.lastDelta}` : proc.lastDelta} PTS${proc.comboBonus > 0 ? ` // COMBO +${proc.comboBonus}` : ""})`
        : "";
    inspFeedback.textContent = proc.isCorrect
      ? `CORRECT${deltaLabel} // ${proc.category.toUpperCase()}`
      : `INCORRECT${deltaLabel} // ACTUAL: ${proc.category.toUpperCase()}`;
  } else {
    btnIdentifyBot.disabled = false;
    btnMarkSafe.disabled = false;
    inspFeedback.className = "inspector-feedback";
    inspFeedback.textContent = "AWAITING ANALYST CLASSIFICATION...";
  }

  inspectorPanel.classList.remove("hidden");
  if (tutorialActive && !tutorialDidInspect) {
    tutorialDidInspect = true;
  }
  updateTutorial();
}

function startScan() {
  if (!selectedProcess || selectedProcess.scanned || selectedProcess.scanning) return;
  if (isBlockedByBarrier(selectedProcess)) {
    scanResults.innerHTML =
      '<span class="anomaly">▲ SIGNAL BLOCKED — Wait for the barrier to clear!</span>';
    playTone(220, 0.12, "square");
    return;
  }
  const target = selectedProcess;
  target.scanning = true;
  target.scanProgress = 0;
  playTone(540, 0.14, "sine");
  btnScan.disabled = true;
  scanBarWrap.classList.remove("hidden");
  scanResults.textContent = "SCANNING PROCESS TELEMETRY...";

  const duration = 900;
  const start = performance.now();

  function step(now) {
    const progress = Math.min((now - start) / duration, 1);
    target.scanProgress = progress;

    if (selectedProcess === target) {
      scanBarFill.style.width = `${Math.round(progress * 100)}%`;
    }

    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      target.scanning = false;
      target.scanned = true;
      if (tutorialActive && !tutorialDidScan) {
        tutorialDidScan = true;
      }
      if (selectedProcess === target) {
        openInspector(target);
      }
    }
  }

  requestAnimationFrame(step);
}

btnScan.addEventListener("click", startScan);

const missionModal = document.getElementById("mission-modal");
const missionTitle = document.getElementById("mission-title");
const missionBody = document.getElementById("mission-body");
const btnRetryLevel = document.getElementById("btn-retry-level");
const btnMainMenu = document.getElementById("btn-main-menu");
const btnNextLevel = document.getElementById("btn-next-level");

btnRetryLevel.addEventListener("click", () => {
  playTone(520, 0.08);
  missionModal.classList.add("hidden");
  generateProcesses();
});

btnMainMenu.addEventListener("click", () => {
  playTone(420, 0.08);
  gameStarted = false;
  gameOverTriggered = false;
  missionModal.classList.add("hidden");
  inspectorPanel.classList.add("hidden");
  hudOverlay.classList.add("hidden");
  mainMenu.classList.remove("hidden");
  clearTutorialHighlights();
});

btnNextLevel.addEventListener("click", () => {
  playTone(720, 0.12, "triangle");
  missionModal.classList.add("hidden");
  currentLevel = 2;
  player.levelTheme = 2;
  generateProcesses();
});

function triggerGameOver(reason = "TIME EXPIRED") {
  if (gameOverTriggered) return;
  gameOverTriggered = true;

  const accuracy =
    totalChecked === 0 ? 0 : Math.round((correctCount / totalChecked) * 100);
  const remaining = Math.max(0, processes.length - totalChecked);

  missionTitle.textContent = `GAME OVER // ${reason}`;
  missionTitle.style.color = "#ff5c6c";
  btnNextLevel.classList.add("hidden");
  playTone(160, 0.35, "sawtooth");

  missionBody.innerHTML = `
    <p>Level: <strong>LEVEL ${currentLevel}</strong></p>
    <p>Reason: <strong>${reason}</strong></p>
    <p>Final Score: <strong>${score}</strong></p>
    <p>Processes Remaining: <strong>${remaining}</strong></p>
    <p>Correct / Incorrect: <strong>${correctCount} / ${incorrectCount}</strong></p>
    <p>Accuracy: <strong>${accuracy}%</strong> (Required: <strong>${MIN_ACCURACY}%</strong>)</p>
  `;

  inspectorPanel.classList.add("hidden");
  missionModal.classList.remove("hidden");
}

function checkMissionComplete() {
  if (gameOverTriggered || totalChecked < processes.length) return;

  const accuracy =
    totalChecked === 0 ? 0 : Math.round((correctCount / totalChecked) * 100);
  const totalBots = processes.filter((p) => p.category === "malicious").length;
  const botsCaught = processes.filter(
    (p) => p.category === "malicious" && p.isCorrect
  ).length;
  const requiredBots = Math.max(1, totalBots - 1);
  const inTime = currentLevel === 1 || missionSeconds > 0;
  const passed =
    accuracy >= MIN_ACCURACY && botsCaught >= requiredBots && inTime;
  let timeBonus = 0;

  if (passed && currentLevel === 2) {
    timeBonus = Math.max(0, Math.floor(missionSeconds)) * 5;
    score += timeBonus;
    updateScoreUI();
  }

  if (passed) {
    missionTitle.textContent =
      currentLevel === 1 ? "MISSION COMPLETED" : "LEVEL 2 COMPLETE";
    missionTitle.style.color = "var(--neon-green)";
    btnNextLevel.classList.toggle("hidden", currentLevel >= 2);
    playTone(880, 0.18, "triangle");
  } else {
    missionTitle.textContent = "MISSION FAILED";
    missionTitle.style.color = "#ff5c6c";
    btnNextLevel.classList.add("hidden");
    playTone(180, 0.25, "sawtooth");
  }

  const bonusLine =
    timeBonus > 0
      ? `<p>Speed Bonus: <strong>+${timeBonus} PTS</strong> (${Math.floor(missionSeconds)}s left)</p>`
      : "";
  const failReason = !passed
    ? `<p>Status: <strong>${
        accuracy < MIN_ACCURACY
          ? `Accuracy below ${MIN_ACCURACY}%`
          : `Missed too many malicious bots (${botsCaught}/${requiredBots} required)`
      }</strong></p>`
    : "";

  missionBody.innerHTML = `
    <p>Level: <strong>LEVEL ${currentLevel}</strong></p>
    ${failReason}
    <p>Final Score: <strong>${score}</strong></p>
    ${bonusLine}
    <p>Bots Identified: <strong>${botsCaught} / ${totalBots}</strong> (Min: <strong>${requiredBots}</strong>)</p>
    <p>Correct Identifications: <strong>${correctCount}</strong></p>
    <p>Incorrect Identifications: <strong>${incorrectCount}</strong> (Max: <strong>${MAX_INCORRECT - 1}</strong>)</p>
    <p>Final Accuracy: <strong>${accuracy}%</strong> (Required: <strong>${MIN_ACCURACY}%</strong>)</p>
  `;

  inspectorPanel.classList.add("hidden");
  missionModal.classList.remove("hidden");
}

function classifySelected(choice) {
  if (!selectedProcess || selectedProcess.classified) return;

  selectedProcess.classified = true;
  selectedProcess.userGuess = choice;
  selectedProcess.isCorrect = selectedProcess.category === choice;

  totalChecked += 1;

  const fxColor =
    selectedProcess.category === "malicious" ? "#ff5c6c" : COLORS.neonGreen;
  spawnBurst(
    (selectedProcess.renderX ?? selectedProcess.x) + selectedProcess.w / 2,
    (selectedProcess.renderY ?? selectedProcess.y) + selectedProcess.h / 2,
    fxColor
  );

  if (selectedProcess.isCorrect) {
    correctCount += 1;
    comboCount += 1;
    const basePoints = selectedProcess.category === "malicious" ? 100 : 50;
    const comboBonus = comboCount >= 2 ? (comboCount - 1) * 25 : 0;
    const delta = basePoints + comboBonus;
    score += delta;
    selectedProcess.lastDelta = delta;
    selectedProcess.comboBonus = comboBonus;
    playTone(780, 0.12, "triangle");
  } else {
    incorrectCount += 1;
    comboCount = 0;
    score -= 50;
    selectedProcess.lastDelta = -50;
    selectedProcess.comboBonus = 0;
    playTone(210, 0.18, "sawtooth");
    triggerCyberAlert();
  }

  updateScoreUI();
  if (tutorialActive && selectedProcess.isCorrect) {
    if (selectedProcess.category === "normal") tutorialDidSafe = true;
    if (selectedProcess.category === "malicious") tutorialDidBot = true;
  }
  openInspector(selectedProcess);
  if (incorrectCount >= MAX_INCORRECT) {
    setTimeout(() => triggerGameOver("TOO MANY INCORRECT"), 450);
  } else if (totalChecked >= processes.length) {
    setTimeout(checkMissionComplete, 550);
  }
}

canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  hoveredProcess = getProcessAt(mx, my) || null;
  canvas.style.cursor = hoveredProcess ? "pointer" : "default";
});

canvas.addEventListener("click", (e) => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const hit = getProcessAt(mx, my);
  if (hit) {
    openInspector(hit);
  }
});

btnIdentifyBot.addEventListener("click", () => classifySelected("malicious"));
btnMarkSafe.addEventListener("click", () => classifySelected("normal"));

function layoutProcessCards() {
  if (!processes.length) return;
  const sideMargin = 36;
  const rows = Math.ceil(processes.length / 2);
  const startY = Math.max(132, height * 0.19);
  const availH = height - startY - 36;
  const cardH = rows >= 4 ? 102 : 118;
  const gapY = Math.min(cardH + 14, availH / rows);

  processes.forEach((proc, idx) => {
    const col = idx % 2; // 0 = left side, 1 = right side
    const row = Math.floor(idx / 2);
    proc.h = cardH;
    proc.x = col === 0 ? sideMargin : width - sideMargin - proc.w;
    proc.y = startY + row * gapY;
  });
}

function resizeCanvas() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
  player.x = width * 0.5;
  player.y = height * 0.6;
  initBinaryRain();
  initParticles();
  layoutProcessCards();
}

function initBinaryRain() {
  const columnCount = Math.floor(width / (BINARY_FONT_SIZE * 2));
  binaryColumns = Array.from({ length: columnCount }, (_, i) => ({
    x: i * BINARY_FONT_SIZE * 2 + 10,
    y: Math.random() * height,
    speed: 35 + Math.random() * 75,
    length: 8 + Math.floor(Math.random() * 14),
    isBlue: Math.random() > 0.55,
    chars: Array.from({ length: 24 }, () => (Math.random() > 0.5 ? "1" : "0")),
  }));
}

function initParticles() {
  particles = Array.from({ length: PARTICLE_COUNT }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 24,
    vy: (Math.random() - 0.5) * 24,
    radius: 1.2 + Math.random() * 2,
    isBlue: Math.random() > 0.5,
  }));
}

function drawBackground() {
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    40,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.7
  );
  grad.addColorStop(0, "#07162c");
  grad.addColorStop(0.55, "#040b18");
  grad.addColorStop(1, COLORS.bg);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

function drawGrid() {
  ctx.save();
  ctx.lineWidth = 1;

  for (let x = 0; x <= width; x += GRID_SIZE) {
    ctx.strokeStyle = x % (GRID_SIZE * 4) === 0 ? COLORS.gridAccent : COLORS.grid;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let y = 0; y <= height; y += GRID_SIZE) {
    ctx.strokeStyle = y % (GRID_SIZE * 4) === 0 ? COLORS.gridAccent : COLORS.grid;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBinaryNumbers(dt) {
  ctx.save();
  ctx.font = `${BINARY_FONT_SIZE}px "Courier New", monospace`;

  for (const col of binaryColumns) {
    col.y += col.speed * dt;
    if (col.y - col.length * BINARY_FONT_SIZE > height) {
      col.y = -BINARY_FONT_SIZE * 2;
      col.speed = 35 + Math.random() * 75;
    }

    for (let i = 0; i < col.length; i++) {
      const charY = col.y - i * BINARY_FONT_SIZE;
      if (charY < -BINARY_FONT_SIZE || charY > height + BINARY_FONT_SIZE) continue;

      if (Math.random() < 0.015) {
        col.chars[i] = col.chars[i] === "1" ? "0" : "1";
      }

      const alpha = (1 - i / col.length) * (i === 0 ? 0.55 : 0.22);
      ctx.fillStyle = col.isBlue
        ? `rgba(0, 212, 255, ${alpha})`
        : `rgba(0, 255, 156, ${alpha})`;
      ctx.fillText(col.chars[i], col.x, charY);
    }
  }

  ctx.restore();
}

function drawParticles(dt) {
  ctx.save();

  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (p.x < 0) p.x = width;
    if (p.x > width) p.x = 0;
    if (p.y < 0) p.y = height;
    if (p.y > height) p.y = 0;
  }

  // Connecting lines
  const maxDist = 120;
  ctx.lineWidth = 0.8;
  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const a = particles[i];
      const b = particles[j];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < maxDist) {
        const alpha = (1 - dist / maxDist) * 0.2;
        ctx.strokeStyle = `rgba(0, 212, 255, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  // Particle nodes
  for (const p of particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = p.isBlue
      ? "rgba(0, 212, 255, 0.7)"
      : "rgba(0, 255, 156, 0.7)";
    ctx.shadowColor = p.isBlue ? COLORS.neonBlue : COLORS.neonGreen;
    ctx.shadowBlur = 8;
    ctx.fill();
  }

  ctx.restore();
}

function drawScanningEffects(dt) {
  // Horizontal sweeping scanner beam
  scanY += 95 * dt;
  if (scanY > height + 80) scanY = -80;

  ctx.save();
  const beamGrad = ctx.createLinearGradient(0, scanY - 60, 0, scanY + 2);
  beamGrad.addColorStop(0, "rgba(0, 255, 156, 0)");
  beamGrad.addColorStop(0.85, "rgba(0, 212, 255, 0.12)");
  beamGrad.addColorStop(1, "rgba(0, 255, 156, 0.45)");

  ctx.fillStyle = beamGrad;
  ctx.fillRect(0, scanY - 60, width, 62);

  // Subtle CRT scanlines
  ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
  for (let y = 0; y < height; y += 4) {
    ctx.fillRect(0, y, width, 1);
  }
  ctx.restore();
}

function drawDashboardElements(dt) {
  const pad = 34;
  radarAngle += dt * 1.4;

  ctx.save();
  ctx.font = '12px "Courier New", monospace';

  // Top-left status panel
  drawPanel(pad, pad, 220, 74);
  ctx.fillStyle = COLORS.neonGreen;
  ctx.fillText("SYS // ONLINE", pad + 14, pad + 24);
  ctx.fillStyle = "rgba(0, 212, 255, 0.85)";
  ctx.fillText(`NET_NODES: ${PARTICLE_COUNT}`, pad + 14, pad + 44);
  const pulse = (Math.sin(time * 3) * 0.5 + 0.5).toFixed(2);
  ctx.fillText(`SIGNAL: ${Math.round(82 + pulse * 17)}%`, pad + 14, pad + 62);

  // Top-right radar widget
  const radarSize = 86;
  const rx = width - pad - radarSize / 2;
  const ry = pad + radarSize / 2;
  drawPanel(width - pad - radarSize, pad, radarSize, radarSize);

  ctx.save();
  ctx.translate(rx, ry);
  ctx.strokeStyle = "rgba(0, 255, 156, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.stroke();

  // Radar sweep line
  ctx.rotate(radarAngle);
  ctx.strokeStyle = COLORS.neonGreen;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(30, 0);
  ctx.stroke();

  ctx.fillStyle = "rgba(0, 255, 156, 0.14)";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 30, -0.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Bottom-left waveform panel
  const waveW = 220;
  const waveH = 54;
  const wx = pad;
  const wy = height - pad - waveH;
  drawPanel(wx, wy, waveW, waveH);
  ctx.beginPath();
  ctx.strokeStyle = COLORS.neonBlue;
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= waveW - 24; i += 4) {
    const px = wx + 12 + i;
    const py =
      wy +
      waveH / 2 +
      Math.sin(i * 0.08 + time * 4) * 10 * Math.sin(i * 0.02 + time);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Bottom-right coordinates / protocol readout
  const brW = 200;
  const brH = 54;
  const bx = width - pad - brW;
  const by = height - pad - brH;
  drawPanel(bx, by, brW, brH);
  ctx.fillStyle = COLORS.neonBlue;
  ctx.fillText(`RES: ${width}x${height}`, bx + 14, by + 23);
  ctx.fillStyle = COLORS.neonGreen;
  ctx.fillText("MODE: STANDBY", bx + 14, by + 41);

  ctx.restore();
}

function drawPanel(x, y, w, h) {
  ctx.fillStyle = COLORS.panelBg;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "rgba(0, 212, 255, 0.4)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function drawGlowingBorders() {
  const pad = 16;
  const cornerLen = 36;
  const glow = 0.55 + Math.sin(time * 2.5) * 0.2;

  ctx.save();
  ctx.strokeStyle = `rgba(0, 255, 156, ${glow * 0.6})`;
  ctx.lineWidth = 1.5;
  ctx.shadowColor = COLORS.neonGreen;
  ctx.shadowBlur = 12;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  // Bright neon blue corner brackets
  ctx.strokeStyle = COLORS.neonBlue;
  ctx.lineWidth = 3;
  ctx.shadowColor = COLORS.neonBlue;
  ctx.shadowBlur = 16;

  // Top-left
  ctx.beginPath();
  ctx.moveTo(pad, pad + cornerLen);
  ctx.lineTo(pad, pad);
  ctx.lineTo(pad + cornerLen, pad);
  // Top-right
  ctx.moveTo(width - pad - cornerLen, pad);
  ctx.lineTo(width - pad, pad);
  ctx.lineTo(width - pad, pad + cornerLen);
  // Bottom-left
  ctx.moveTo(pad, height - pad - cornerLen);
  ctx.lineTo(pad, height - pad);
  ctx.lineTo(pad + cornerLen, height - pad);
  // Bottom-right
  ctx.moveTo(width - pad - cornerLen, height - pad);
  ctx.lineTo(width - pad, height - pad);
  ctx.lineTo(width - pad, height - pad - cornerLen);
  ctx.stroke();

  ctx.restore();
}

function drawAnalyst(entity, t) {
  const bob = Math.sin(t * 2.8) * 5;
  const breath = Math.sin(t * 2.8) * 1.5;
  const glowPulse = 0.7 + Math.sin(t * 4) * 0.3;
  const scanAngle = -0.15 + Math.sin(t * 1.9) * 0.22;

  ctx.save();
  ctx.translate(entity.x, entity.y + bob);
  ctx.scale(entity.scale, entity.scale);

  // Ground holo-platform ring
  ctx.save();
  ctx.translate(0, 74 - bob * 0.6);
  ctx.scale(1, 0.32);
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(0, 255, 156, ${0.45 * glowPulse})`;
  ctx.lineWidth = 3;
  ctx.shadowColor = COLORS.neonGreen;
  ctx.shadowBlur = 16;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 38, t * 1.2, t * 1.2 + Math.PI * 1.3);
  ctx.strokeStyle = `rgba(0, 212, 255, ${0.75 * glowPulse})`;
  ctx.lineWidth = 2;
  ctx.shadowColor = COLORS.neonBlue;
  ctx.shadowBlur = 12;
  ctx.stroke();
  ctx.restore();

  // Legs / boots
  ctx.fillStyle = "#0b1a2e";
  ctx.strokeStyle = COLORS.neonBlue;
  ctx.lineWidth = 2;
  ctx.shadowColor = COLORS.neonBlue;
  ctx.shadowBlur = 8;

  // Left leg
  ctx.beginPath();
  ctx.roundRect(-20, 26, 15, 40, 4);
  ctx.fill();
  ctx.stroke();

  // Right leg
  ctx.beginPath();
  ctx.roundRect(5, 26, 15, 40, 4);
  ctx.fill();
  ctx.stroke();

  // Boots glow accents
  ctx.fillStyle = COLORS.neonGreen;
  ctx.fillRect(-20, 58, 15, 5);
  ctx.fillRect(5, 58, 15, 5);

  // Cyber coat / torso
  ctx.fillStyle = "#091526";
  ctx.strokeStyle = COLORS.neonGreen;
  ctx.lineWidth = 2.2;
  ctx.shadowColor = COLORS.neonGreen;
  ctx.shadowBlur = 12 * glowPulse;
  ctx.beginPath();
  ctx.moveTo(-26, -18 - breath * 0.5);
  ctx.lineTo(26, -18 - breath * 0.5);
  ctx.lineTo(31, 32);
  ctx.lineTo(-31, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Chest core badge / energy strip
  ctx.strokeStyle = COLORS.neonBlue;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(0, 22);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(0, 255, 156, ${0.85 * glowPulse})`;
  ctx.shadowColor = COLORS.neonGreen;
  ctx.shadowBlur = 16;
  ctx.fill();

  // Back shoulder arm (left)
  ctx.fillStyle = "#0b1a2e";
  ctx.strokeStyle = COLORS.neonBlue;
  ctx.lineWidth = 2;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.roundRect(-39, -12 - breath * 0.5, 14, 38, 6);
  ctx.fill();
  ctx.stroke();

  // Head / hood
  ctx.fillStyle = "#071222";
  ctx.strokeStyle = COLORS.neonBlue;
  ctx.lineWidth = 2.2;
  ctx.shadowColor = COLORS.neonBlue;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(0, -40 - breath * 0.6, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Futuristic AR visor
  ctx.fillStyle = `rgba(0, 255, 156, ${0.9 * glowPulse})`;
  ctx.shadowColor = COLORS.neonGreen;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.roundRect(-14, -46 - breath * 0.6, 28, 9, 4);
  ctx.fill();

  // Visor scan highlight
  const highlightX = -10 + ((t * 28) % 16);
  ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
  ctx.fillRect(highlightX, -45 - breath * 0.6, 4, 7);

  // Right arm holding digital scanner device
  ctx.save();
  ctx.translate(28, -4 - breath * 0.5);
  ctx.rotate(scanAngle);

  // Arm
  ctx.fillStyle = "#0b1a2e";
  ctx.strokeStyle = COLORS.neonBlue;
  ctx.lineWidth = 2;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.roundRect(-4, -6, 30, 12, 5);
  ctx.fill();
  ctx.stroke();

  // Digital scanner device
  ctx.fillStyle = "#06182c";
  ctx.strokeStyle = COLORS.neonGreen;
  ctx.lineWidth = 2;
  ctx.shadowColor = COLORS.neonGreen;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.roundRect(22, -13, 22, 26, 4);
  ctx.fill();
  ctx.stroke();

  // Scanner screen
  ctx.fillStyle = COLORS.neonBlue;
  ctx.fillRect(26, -8, 12, 10);

  // Scanner beam cone
  const beamGrad = ctx.createLinearGradient(44, 0, 155, 0);
  beamGrad.addColorStop(0, `rgba(0, 255, 156, ${0.42 * glowPulse})`);
  beamGrad.addColorStop(0.5, `rgba(0, 212, 255, ${0.18 * glowPulse})`);
  beamGrad.addColorStop(1, "rgba(0, 212, 255, 0)");

  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(44, -6);
  ctx.lineTo(155, -42);
  ctx.lineTo(155, 42);
  ctx.lineTo(44, 6);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawProcessCards(t) {
  ctx.save();
  ctx.font = '11px "Courier New", monospace';

  for (const proc of processes) {
    const isMalicious = proc.category === "malicious";
    const isSelected = proc === selectedProcess;
    const isHovered = proc === hoveredProcess;

    // Subtle visual cues without revealing category text
    const pulse = Math.sin(t * (isMalicious ? 7.5 : 2.2) + proc.phase) * 0.5 + 0.5;
    const jitterX =
      isMalicious && !proc.classified && Math.sin(t * 13 + proc.phase) > 0.92
        ? (Math.random() - 0.5) * 3
        : 0;
    // Level 2 temporary gentle card movement (renderX keeps hit-testing accurate)
    const driftX =
      currentLevel === 2 && !proc.classified && proc.phase % 2 > 0.8
        ? Math.sin(t * 1.4 + proc.phase) * 14
        : 0;
    const x = proc.x + jitterX + driftX;
    const y = proc.y;
    proc.renderX = x;
    proc.renderY = y;

    let borderColor = isMalicious
      ? `rgba(255, 165, 60, ${0.45 + pulse * 0.4})`
      : `rgba(0, 212, 255, ${0.4 + pulse * 0.3})`;
    if (proc.classified) {
      borderColor = proc.category === "malicious" ? "#ff5c6c" : COLORS.neonGreen;
    } else if (isSelected) {
      borderColor = "#ffffff";
    }

    const accentColor = isMalicious ? "#ffaa44" : COLORS.neonGreen;

    // Card background
    ctx.fillStyle = isSelected
      ? "rgba(8, 28, 52, 0.94)"
      : isHovered
        ? "rgba(6, 20, 40, 0.88)"
        : "rgba(4, 14, 30, 0.82)";
    ctx.fillRect(x, y, proc.w, proc.h);

    // Card glowing border
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = isSelected || proc.classified ? 2.4 : isHovered ? 2 : 1.5;
    ctx.shadowColor = proc.classified
      ? proc.isCorrect
        ? COLORS.neonGreen
        : "#ff5c6c"
      : isSelected
        ? COLORS.neonBlue
        : isMalicious
          ? "#ffaa44"
          : COLORS.neonBlue;
    ctx.shadowBlur = isSelected || isHovered ? 16 : isMalicious ? 10 + pulse * 6 : 6;
    ctx.strokeRect(x, y, proc.w, proc.h);
    ctx.shadowBlur = 0;

    // Header bar
    ctx.fillStyle = isMalicious
      ? "rgba(255, 165, 60, 0.14)"
      : "rgba(0, 212, 255, 0.1)";
    ctx.fillRect(x, y, proc.w, 24);

    // PID & Process Name
    ctx.fillStyle = accentColor;
    ctx.fillText(`PID:${proc.pid}`, x + 10, y + 16);
    ctx.fillStyle = "#e2f5ff";
    ctx.fillText(proc.name, x + 76, y + 16);

    // CPU usage bar
    ctx.fillStyle = "rgba(180, 225, 255, 0.85)";
    ctx.fillText(`CPU: ${proc.cpu}%`, x + 10, y + 43);
    drawMiniBar(x + 88, y + 34, 122, 8, proc.cpu / 100, accentColor);

    // Memory usage bar (scaled against 800 MB max)
    ctx.fillStyle = "rgba(180, 225, 255, 0.85)";
    ctx.fillText(`MEM: ${proc.memory}MB`, x + 10, y + 63);
    drawMiniBar(
      x + 88,
      y + 54,
      122,
      8,
      Math.min(proc.memory / 800, 1),
      isMalicious ? "#ff7755" : COLORS.neonBlue
    );

    // Network activity
    ctx.fillStyle = "rgba(0, 212, 255, 0.9)";
    ctx.fillText(`NET: ${proc.network}`, x + 10, y + 83);

    // Status
    ctx.fillStyle = accentColor;
    ctx.fillText(`STS: ${proc.status}`, x + 10, y + 101);

    // Rule-based suspicious indicator tags (clues only, no auto-classification)
    if (proc.flags && proc.flags.length > 0 && !proc.classified) {
      const tagText = `▲ ${proc.flags.map((f) => f.tag).slice(0, 3).join(" ")}`;
      ctx.fillStyle = "#ffaa44";
      ctx.font = '10px "Courier New", monospace';
      ctx.fillText(tagText, x + 10, y + 114);
      ctx.font = '11px "Courier New", monospace';
    }

    // Active scanning laser sweep on card
    if (proc.scanning) {
      const sy = y + proc.scanProgress * proc.h;
      ctx.fillStyle = "rgba(0, 212, 255, 0.16)";
      ctx.fillRect(x, y, proc.w, proc.scanProgress * proc.h);
      ctx.strokeStyle = COLORS.neonGreen;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, sy);
      ctx.lineTo(x + proc.w, sy);
      ctx.stroke();
    } else if (proc.scanned && !proc.classified) {
      ctx.fillStyle = COLORS.neonBlue;
      ctx.fillText("SCANNED", x + proc.w - 58, y + 101);
    }

    // Result badge after player classifies this card
    if (proc.classified) {
      ctx.fillStyle = proc.isCorrect ? COLORS.neonGreen : "#ff5c6c";
      ctx.fillText(proc.isCorrect ? "✓ OK" : "✗ ERR", x + proc.w - 48, y + 101);
    }
  }

  ctx.restore();
}

function drawMiniBar(x, y, w, h, ratio, color) {
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(2, w * ratio), h);
}

let lastTime = performance.now();

function animate(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  time += dt;

  if (
    gameStarted &&
    !gameOverTriggered &&
    currentLevel === 2 &&
    processes.length > 0 &&
    totalChecked < processes.length
  ) {
    missionSeconds = Math.max(0, missionSeconds - dt);
    const wholeSec = Math.ceil(missionSeconds);
    if (wholeSec !== lastTimerSecond) {
      lastTimerSecond = wholeSec;
      timerVal.textContent = formatTime(wholeSec);
      if (wholeSec <= 10) {
        timerVal.style.color = "#ff5c6c";
        playTone(620, 0.04, "square");
      } else if (wholeSec <= 20) {
        timerVal.style.color = "#ffaa44";
      }
    }
    if (missionSeconds <= 0) {
      triggerGameOver();
    }
  }

  drawBackground();
  drawGrid();
  drawBinaryNumbers(dt);
  drawParticles(dt);
  drawScanningEffects(dt);
  if (gameStarted) {
    drawProcessCards(time);
    updateAndDrawBlockers(dt, time);
    updateAndDrawFxParticles(dt);
  }
  drawAnalyst(player, time);
  drawDashboardElements(dt);
  drawGlowingBorders();

  requestAnimationFrame(animate);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
generateProcesses();
requestAnimationFrame(animate);
