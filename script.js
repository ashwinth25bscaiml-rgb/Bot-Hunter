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

function resizeCanvas() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
  initBinaryRain();
  initParticles();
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
  drawDashboardElements(dt);
  drawGlowingBorders();

  requestAnimationFrame(animate);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
requestAnimationFrame(animate);
