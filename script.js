const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const GRID_SIZE = 48;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  renderBackground();
}

function renderBackground() {
  const { width, height } = canvas;

  // Dark cybersecurity backdrop
  ctx.fillStyle = "#030712";
  ctx.fillRect(0, 0, width, height);

  // Subtle neon blue grid
  ctx.strokeStyle = "rgba(0, 212, 255, 0.1)";
  ctx.lineWidth = 1;

  for (let x = 0; x <= width; x += GRID_SIZE) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let y = 0; y <= height; y += GRID_SIZE) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Subtle neon green border frame
  const padding = 20;
  ctx.strokeStyle = "rgba(0, 255, 156, 0.45)";
  ctx.lineWidth = 2;
  ctx.strokeRect(padding, padding, width - padding * 2, height - padding * 2);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
