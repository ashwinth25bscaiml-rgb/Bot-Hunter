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

function generateProcesses() {
  const pool = [...NORMAL_PROCESS_SAMPLES, ...MALICIOUS_PROCESS_SAMPLES];
  // Shuffle so normal and malicious cards are mixed unpredictably
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  processes = pool.slice(0, 6).map((item, index) => ({
    ...item,
    x: 0,
    y: 0,
    w: 224,
    h: 112,
    phase: index * 1.15,
  }));

  layoutProcessCards();
}

function layoutProcessCards() {
  if (!processes.length) return;
  const sideMargin = 40;
  const startY = Math.max(145, height * 0.22);
  const gapY = Math.min(132, (height - startY - 96) / 3);

  processes.forEach((proc, idx) => {
    const col = idx % 2; // 0 = left side, 1 = right side
    const row = Math.floor(idx / 2);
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

    // Subtle visual cues without revealing category text
    const pulse = Math.sin(t * (isMalicious ? 7.5 : 2.2) + proc.phase) * 0.5 + 0.5;
    const jitterX =
      isMalicious && Math.sin(t * 13 + proc.phase) > 0.92
        ? (Math.random() - 0.5) * 3
        : 0;
    const x = proc.x + jitterX;
    const y = proc.y;

    const borderColor = isMalicious
      ? `rgba(255, 165, 60, ${0.45 + pulse * 0.4})`
      : `rgba(0, 212, 255, ${0.4 + pulse * 0.3})`;
    const accentColor = isMalicious ? "#ffaa44" : COLORS.neonGreen;

    // Card background
    ctx.fillStyle = "rgba(4, 14, 30, 0.82)";
    ctx.fillRect(x, y, proc.w, proc.h);

    // Card glowing border
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = isMalicious ? 1.8 : 1.3;
    ctx.shadowColor = isMalicious ? "#ffaa44" : COLORS.neonBlue;
    ctx.shadowBlur = isMalicious ? 10 + pulse * 6 : 6;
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

  drawBackground();
  drawGrid();
  drawBinaryNumbers(dt);
  drawParticles(dt);
  drawScanningEffects(dt);
  drawProcessCards(time);
  drawAnalyst(player, time);
  drawDashboardElements(dt);
  drawGlowingBorders();

  requestAnimationFrame(animate);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
generateProcesses();
requestAnimationFrame(animate);
