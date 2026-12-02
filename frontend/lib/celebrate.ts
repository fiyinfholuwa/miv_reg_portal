/**
 * Celebration engine: a lightweight confetti burst drawn on a temporary
 * full-screen canvas (no dependencies). `small` marks an onboarding step
 * (email verified, profile done); `big` marks registration complete.
 * Respects "reduce motion": nothing animates for people who ask for that.
 */
type Piece = { x: number; y: number; vx: number; vy: number; size: number; rotation: number; spin: number; color: string; shape: 'rect' | 'circle' };

const COLORS = ['#a82e26', '#1460a1', '#f2b33d', '#2f7d4f', '#faf6ec', '#8db9dd'];
const GRAVITY = 0.32;
const DRAG = 0.985;

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function celebrate(size: 'small' | 'big' = 'big', origin?: { x: number; y: number }) {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;

  const canvas = document.createElement('canvas');
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * ratio;
  canvas.height = window.innerHeight * ratio;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: '200' });
  document.body.appendChild(canvas);
  const context = canvas.getContext('2d');
  if (!context) { canvas.remove(); return; }
  context.scale(ratio, ratio);

  const width = window.innerWidth;
  const height = window.innerHeight;
  const pieces: Piece[] = [];
  const spawn = (x: number, y: number, count: number, angle: number, spread: number, speed: number) => {
    for (let index = 0; index < count; index++) {
      const direction = angle + (Math.random() - 0.5) * spread;
      const velocity = speed * (0.55 + Math.random() * 0.6);
      pieces.push({
        x, y,
        vx: Math.cos(direction) * velocity,
        vy: Math.sin(direction) * velocity,
        size: 6 + Math.random() * 7,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.35,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        shape: Math.random() > 0.3 ? 'rect' : 'circle',
      });
    }
  };

  if (size === 'big') {
    // Two cannons from the bottom corners, then a shower from the top.
    spawn(0, height, 90, -Math.PI / 3, 0.9, 19);
    spawn(width, height, 90, (-2 * Math.PI) / 3, 0.9, 19);
    window.setTimeout(() => spawn(width / 2, -20, 70, Math.PI / 2, 2.4, 6), 350);
  } else {
    spawn(origin?.x ?? width / 2, origin?.y ?? height / 2, 45, -Math.PI / 2, 1.6, 12);
  }

  const started = performance.now();
  const duration = size === 'big' ? 4200 : 2400;
  const frame = (now: number) => {
    const elapsed = now - started;
    context.clearRect(0, 0, width, height);
    context.globalAlpha = Math.max(0, 1 - Math.max(0, elapsed - duration + 900) / 900);
    for (const piece of pieces) {
      piece.vx *= DRAG;
      piece.vy = piece.vy * DRAG + GRAVITY;
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.rotation += piece.spin;
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.rotation);
      context.fillStyle = piece.color;
      if (piece.shape === 'rect') context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      else { context.beginPath(); context.arc(0, 0, piece.size / 3, 0, Math.PI * 2); context.fill(); }
      context.restore();
    }
    if (elapsed < duration) window.requestAnimationFrame(frame);
    else canvas.remove();
  };
  window.requestAnimationFrame(frame);
}
