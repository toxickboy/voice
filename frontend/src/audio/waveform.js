// Canvas waveform renderer. Draws a downsampled peak waveform.
export function drawWaveform(canvas, audioBuffer, options = {}) {
  if (!canvas || !audioBuffer) return;
  const {
    color = "hsl(186, 100%, 50%)",
    background = "transparent",
    trimStart = 0,
    trimEnd = null,
  } = options;

  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const cssWidth = canvas.clientWidth;
  const cssHeight = canvas.clientHeight;
  canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
  canvas.height = Math.max(1, Math.floor(cssHeight * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.clearRect(0, 0, cssWidth, cssHeight);
  if (background !== "transparent") {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, cssWidth, cssHeight);
  }

  const channel = audioBuffer.getChannelData(0);
  const sampleRate = audioBuffer.sampleRate;
  const startSample = Math.floor(trimStart * sampleRate);
  const endSample =
    trimEnd != null ? Math.floor(trimEnd * sampleRate) : channel.length;
  const totalSamples = Math.max(1, endSample - startSample);

  const barGap = 1;
  const barWidth = 2;
  const step = barWidth + barGap;
  const bars = Math.floor(cssWidth / step);
  const samplesPerBar = Math.max(1, Math.floor(totalSamples / bars));
  const midY = cssHeight / 2;

  ctx.fillStyle = color;
  for (let i = 0; i < bars; i++) {
    const start = startSample + i * samplesPerBar;
    let min = 1.0;
    let max = -1.0;
    for (let j = 0; j < samplesPerBar; j++) {
      const v = channel[start + j] || 0;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const amp = Math.max(Math.abs(min), Math.abs(max));
    const h = Math.max(1, amp * (cssHeight * 0.9));
    ctx.fillRect(i * step, midY - h / 2, barWidth, h);
  }
}

export function drawPlayhead(canvas, ratio, color = "#fff") {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const cssWidth = canvas.clientWidth;
  const cssHeight = canvas.clientHeight;
  canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
  canvas.height = Math.max(1, Math.floor(cssHeight * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);
  const x = Math.round(ratio * cssWidth) + 0.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, cssHeight);
  ctx.stroke();
  // Triangle head
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 5, 0);
  ctx.lineTo(x + 5, 0);
  ctx.lineTo(x, 6);
  ctx.closePath();
  ctx.fill();
}
