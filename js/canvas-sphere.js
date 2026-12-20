(() => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;opacity:.5;pointer-events:none';
  document.body.appendChild(canvas);

  // Keep the original sphere's 1,000 dots and 300 radial lines.
  const points = Array.from({ length: 1300 }, (_, i) => {
    const x = Math.random() * 2 - 1;
    const y = Math.random() * 2 - 1;
    const z = Math.random() * 2 - 1;
    const dot = i < 1000;
    const scale = (dot ? 450 + Math.random() * 10 : 450) / (Math.hypot(x, y, z) || 1);
    return {
      x: x * scale, y: y * scale, z: z * scale,
      length: dot ? 0 : 1 + Math.random() * 0.3,
      alpha: Math.random()
    };
  });

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let cameraX = 0, cameraY = reduced.matches ? 200 : 0;
  let targetX = 0, targetY = 200;
  let pending = false, lastTime = 0;

  function schedule() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(draw);
    }
  }

  function draw(time) {
    pending = false;
    const width = window.innerWidth, height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    if (reduced.matches || Math.hypot(targetX - cameraX, targetY - cameraY) < 0.5) {
      cameraX = targetX;
      cameraY = targetY;
      lastTime = 0;
    } else {
      const ease = lastTime ? 1 - 0.95 ** ((time - lastTime) * 0.06) : 0.05;
      cameraX += (targetX - cameraX) * ease;
      cameraY += (targetY - cameraY) * ease;
      lastTime = time;
      schedule();
    }

    // Project onto a 75° camera looking at the origin from (cameraX, cameraY, 1000).
    const horizontal = Math.hypot(cameraX, 1000);
    const distance = Math.hypot(horizontal, cameraY);
    const focal = height / (2 * Math.tan(75 * Math.PI / 360));
    ctx.setTransform(ratio, 0, 0, -ratio, w / 2, h / 2);
    ctx.clearRect(-width / 2, -height / 2, width, height);
    ctx.fillStyle = ctx.strokeStyle = '#9c9c9c';
    const dots = new Path2D();
    for (const p of points) {
      const x = (1000 * p.x - cameraX * p.z) / horizontal;
      const z = (cameraX * p.x + 1000 * p.z) / horizontal;
      const y = (horizontal * p.y - cameraY * z) / distance;
      const depth = (cameraY * p.y + horizontal * z) / distance;
      const scale = focal / (distance - depth);
      if (!p.length) {
        dots.moveTo((x + 1) * scale, y * scale);
        dots.arc(x * scale, y * scale, scale, 0, 2 * Math.PI);
      } else {
        const end = focal * p.length / (distance - depth * p.length);
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.moveTo(x * scale, y * scale);
        ctx.lineTo(x * end, y * end);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.fill(dots);
  }

  window.addEventListener('pointermove', event => {
    if (reduced.matches || !event.isPrimary) return;
    targetX = event.clientX - window.innerWidth / 2;
    targetY = event.pointerType === 'touch' ? 200 : 200 + window.innerHeight / 2 - event.clientY;
    schedule();
  }, { passive: true });
  reduced.addEventListener('change', () => {
    targetX = 0;
    targetY = 200;
    schedule();
  });
  window.addEventListener('resize', schedule);
  schedule();
})();
