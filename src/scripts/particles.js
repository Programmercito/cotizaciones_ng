export function startParticles(canvas, getTheme) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const touch = matchMedia('(pointer: coarse)').matches;
  let particles = [];
  let width = 0;
  let height = 0;
  let mouseX = null;
  let mouseY = null;
  let frame = 0;
  let lastFrame = 0;

  function resize() {
    width = innerWidth;
    height = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, touch ? 1 : 2);
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = touch ? Math.min(28, Math.max(16, Math.round(width * height / 30000))) : Math.min(110, Math.max(40, Math.round(width * height / 16000)));
    particles = Array.from({ length: count }, () => {
      const speed = 0.12 + Math.random() * 0.28;
      const angle = Math.random() * Math.PI * 2;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      return { x: Math.random() * width, y: Math.random() * height, vx, vy, baseVx: vx, baseVy: vy, radius: 1 + Math.random() * 1.8, alpha: 0.16 + Math.random() * 0.2 };
    });
  }

  function draw() {
    const dark = getTheme() === 'dark';
    const color = dark ? '199, 210, 254' : '129, 140, 200';
    context.clearRect(0, 0, width, height);
    for (const particle of particles) {
      if (mouseX !== null && mouseY !== null) {
        const dx = particle.x - mouseX;
        const dy = particle.y - mouseY;
        const distance = Math.hypot(dx, dy);
        if (distance > 0 && distance < 150) {
          const force = (1 - distance / 150) * 0.3;
          particle.vx += dx / distance * force;
          particle.vy += dy / distance * force;
        }
      }
      particle.vx += (particle.baseVx - particle.vx) * 0.015;
      particle.vy += (particle.baseVy - particle.vy) * 0.015;
      particle.x += particle.vx;
      particle.y += particle.vy;
      const margin = particle.radius + 4;
      if (particle.x < -margin) particle.x = width + margin;
      else if (particle.x > width + margin) particle.x = -margin;
      if (particle.y < -margin) particle.y = height + margin;
      else if (particle.y > height + margin) particle.y = -margin;
    }
    context.lineWidth = 0.7;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i];
        const b = particles[j];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance >= 120) continue;
        context.strokeStyle = `rgba(${color},${(dark ? 0.12 : 0.09) * (1 - distance / 120)})`;
        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
        context.stroke();
      }
    }
    for (const particle of particles) {
      context.fillStyle = `rgba(${color},${particle.alpha})`;
      context.shadowBlur = dark ? particle.radius * 3 : 0;
      context.shadowColor = `rgba(${color},${particle.alpha * 0.6})`;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.shadowBlur = 0;
  }

  function tick(time) {
    if (!touch || time - lastFrame >= 1000 / 30) { draw(); lastFrame = time; }
    frame = requestAnimationFrame(tick);
  }
  function visibility() {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
    else if (!frame) frame = requestAnimationFrame(tick);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', (event) => { mouseX = event.clientX; mouseY = event.clientY; }, { passive: true });
  window.addEventListener('touchmove', (event) => { mouseX = event.touches[0]?.clientX ?? null; mouseY = event.touches[0]?.clientY ?? null; }, { passive: true });
  window.addEventListener('touchend', () => { mouseX = null; mouseY = null; }, { passive: true });
  document.addEventListener('visibilitychange', visibility);
  resize();
  frame = requestAnimationFrame(tick);
}
