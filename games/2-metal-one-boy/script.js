const canvas = document.getElementById('ecg-canvas');
const bpmSlider = document.getElementById('bpm-slider');
const bpmTarget = document.getElementById('bpm-target');
const bpmReadout = document.getElementById('bpm-readout');
const rrVal = document.getElementById('rr-val');
const spo2Val = document.getElementById('spo2-val');
const heartLed = document.getElementById('heart-led');
const statusEl = document.getElementById('ecg-status');
const spikeBtn = document.getElementById('spike-btn');
const toggleBtn = document.getElementById('toggle-btn');

if (canvas) {
  const ctx = canvas.getContext('2d');
  const initialBpm = Number(bpmSlider?.value) || 72;
  let bpm = initialBpm;
  let running = true;
  let beatPhase = 0;
  let forceBeat = false;
  let lastTime = performance.now();
  let beatTimer = null;
  const trace = [];
  let sweepX = 0;

  if (bpmTarget) bpmTarget.textContent = String(bpm);
  if (bpmReadout) bpmReadout.textContent = String(bpm);
  if (rrVal) rrVal.textContent = `${Math.round(60000 / bpm)} ms`;

  function ecgSample(p) {
    if (p < 0.10) return Math.sin((p / 0.10) * Math.PI) * 0.14;
    if (p < 0.16) return 0;
    if (p < 0.19) return -((p - 0.16) / 0.03) * 0.22;
    if (p < 0.23) return -0.22 + ((p - 0.19) / 0.04) * 1.18;
    if (p < 0.27) return 0.96 - ((p - 0.23) / 0.04) * 1.28;
    if (p < 0.31) return -0.32 + ((p - 0.27) / 0.04) * 0.32;
    if (p < 0.42) return 0;
    if (p < 0.56) return Math.sin(((p - 0.42) / 0.14) * Math.PI) * 0.26;
    return 0;
  }

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 210;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
  }

  function drawGrid(w, h) {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  function render(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    resizeCanvas();

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;

    if (running) {
      const beatsPerSec = bpm / 60;
      const prevPhase = beatPhase;
      beatPhase = (beatPhase + dt * beatsPerSec) % 1;

      if (forceBeat) {
        beatPhase = 0.17;
        forceBeat = false;
      }

      if (prevPhase < 0.22 && beatPhase >= 0.22) {
        heartLed?.classList.add('beat');
        if (beatTimer) clearTimeout(beatTimer);
        beatTimer = setTimeout(() => {
          heartLed?.classList.remove('beat');
          beatTimer = null;
        }, 130);
        if (spo2Val) spo2Val.textContent = `${98 + Math.round(Math.random())}%`;
      }

      const baselineY = h * 0.56;
      const amplitude = h * 0.38;
      const y = baselineY - ecgSample(beatPhase) * amplitude;

      sweepX = (sweepX + dt * 155) % w;
      trace.push({ x: sweepX, y });
      if (trace.length > 360) trace.shift();
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#04070d';
    ctx.fillRect(0, 0, w, h);
    drawGrid(w, h);

    if (trace.length > 1) {
      ctx.lineWidth = 2.2;
      ctx.shadowColor = '#ff2a4b';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#ff3b5c';
      ctx.beginPath();
      for (let i = 0; i < trace.length; i++) {
        const pt = trace[i];
        const prev = trace[i - 1];
        if (i === 0 || (prev && pt.x < prev.x)) {
          ctx.moveTo(pt.x, pt.y);
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.stroke();

      const head = trace[trace.length - 1];
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(head.x, head.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    requestAnimationFrame(render);
  }

  bpmSlider?.addEventListener('input', (e) => {
    bpm = Number(e.target.value);
    if (bpmTarget) bpmTarget.textContent = String(bpm);
    if (bpmReadout) bpmReadout.textContent = String(bpm);
    if (rrVal) rrVal.textContent = `${Math.round(60000 / bpm)} ms`;
  });

  spikeBtn?.addEventListener('click', () => {
    forceBeat = true;
  });

  toggleBtn?.addEventListener('click', () => {
    running = !running;
    toggleBtn.textContent = running ? 'Pausa' : 'Riprendi';
    if (statusEl) statusEl.textContent = running ? 'SINUSALE ATTIVO' : 'IN PAUSA';
  });

  requestAnimationFrame(render);
}
