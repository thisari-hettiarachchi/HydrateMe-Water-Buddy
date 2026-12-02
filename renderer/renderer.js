const pet = document.getElementById('pet');
const buddy = new VideoBuddy(document.getElementById('buddy-canvas'));
const bubble = document.getElementById('bubble');
const bubbleText = document.getElementById('bubble-text');
const buttons = document.getElementById('buttons');
const yesBtn = document.getElementById('yes-btn');
const snoozeBtn = document.getElementById('snooze-btn');
const confetti = document.getElementById('confetti');

let busy = false; // ignore clicks while an animation is running
let currentName = ''; // set from the reminder payload each time she appears
let snoozesLeft = 3;

const pick = (arr) => arr[(Math.random() * arr.length) | 0];

// Personalised when a name is set, generic otherwise.
function promptFor(name) {
  if (name) {
    return pick([
      `${name}, time for a water break! 💧`,
      `Quick hydration check, ${name} — take a few sips.`,
      `${name}, your water bottle is waiting!`,
      `How about a refreshing sip, ${name}?`,
      `Pause for a moment and have some water, ${name}.`,
    ]);
  }
  return pick([
    'Time for a water break! 💧',
    'Quick hydration check — take a few sips.',
    'Your water bottle is waiting!',
    'How about a refreshing sip?',
    'Pause for a moment and have some water.',
  ]);
}

function cheerFor(name) {
  if (name) {
    return pick([
      `Nice one, ${name}! 💧`,
      `Refreshing choice, ${name}! ✨`,
      `Way to take a water break, ${name}!`,
      `A little moment of refreshment for you, ${name}! 🫧`,
    ]);
  }
  return pick([
    'Nice one! 💧',
    'Refreshing choice! ✨',
    'Way to take a water break!',
    'A little moment of refreshment! 🫧',
  ]);
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// ------------------------------------------------------------ walk in / out
async function walkIn() {
  pet.classList.remove('exiting');
  await buddy.play('enter');
  pet.classList.add('offstage');
  // force reflow so the transition runs from the offstage position
  void pet.offsetWidth;
  pet.classList.remove('offstage');
  await wait(1150);
  await buddy.play('idle');
}

async function walkOut() {
  bubble.classList.add('hidden');
  await buddy.play('exit', { loop: false });
  // Let the first steps read clearly before moving toward the desktop edge.
  await wait(600);
  pet.classList.add('exiting');
  void pet.offsetWidth;
  pet.classList.add('offstage');
  await wait(3200);
  buddy.stop();
  pet.classList.remove('exiting');
}

function showBubble(text, withButtons) {
  // Keep the reminder's bounds (including its tail) for both responses.
  if (withButtons) bubble.style.height = 'auto';
  bubbleText.textContent = text;
  buttons.classList.toggle('hidden', !withButtons);
  bubble.classList.toggle('response', !withButtons);
  if (withButtons) bubble.style.height = `${bubble.offsetHeight}px`;
  bubble.classList.remove('hidden');
}

// -------------------------------------------------------------- celebration
const CONFETTI_COLORS = ['#0284c7', '#0ea5e9', '#38bdf8', '#7dd3fc', '#bae6fd', '#ffffff'];
const CONFETTI_SHAPES = ['ribbon', 'ribbon', 'circle', 'diamond', 'ring'];
let confettiFrameId = null;

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function getConfettiContext() {
  let canvas = confetti.querySelector('.confetti-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'confetti-canvas';
    confetti.appendChild(canvas);
  }
  const width = confetti.clientWidth || 360;
  const height = confetti.clientHeight || 500;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

function stopConfetti() {
  if (confettiFrameId !== null) {
    cancelAnimationFrame(confettiFrameId);
    confettiFrameId = null;
  }
  const canvas = confetti.querySelector('.confetti-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

function createConfettiPiece(width) {
  const shape = pick(CONFETTI_SHAPES);
  return {
    shape,
    color: pick(CONFETTI_COLORS),
    x: randRange(12, width - 12),
    y: randRange(-110, -8),
    vx: randRange(-24, 24),
    vy: randRange(110, 195),
    terminalVy: randRange(190, 285),
    gravity: randRange(120, 200),
    wobble: randRange(0, Math.PI * 2),
    wobbleSpeed: randRange(3.2, 5.8),
    wobbleAmp: randRange(22, 48),
    angle: randRange(0, Math.PI * 2),
    spin: randRange(-3.2, 3.2),
    tilt: randRange(0, Math.PI * 2),
    tiltSpeed: randRange(4.5, 8.5),
    size: shape === 'ribbon' ? randRange(9, 14) : randRange(5, 8),
    thickness: randRange(3.4, 4.6),
    alpha: randRange(0.82, 0.98),
  };
}

function drawConfettiPiece(ctx, p, fade) {
  const scaleY = Math.cos(p.tilt);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.scale(1, Math.abs(scaleY) < 0.15 ? 0.15 : scaleY);
  ctx.globalAlpha = p.alpha * fade;
  ctx.fillStyle = p.color;
  ctx.strokeStyle = p.color;

  if (p.shape === 'ribbon') {
    const w = p.size;
    const h = p.thickness;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, h / 2);
    ctx.fill();
  } else if (p.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.shape === 'ring') {
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, p.size * 0.52, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const r = p.size * 0.55;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.72, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function burstConfetti() {
  stopConfetti();
  const { ctx, width, height } = getConfettiContext();
  const pieces = Array.from({ length: 54 }, () => createConfettiPiece(width));
  let lastTime = performance.now();

  const frame = (now) => {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    ctx.clearRect(0, 0, width, height);

    let alive = false;
    const fadeStart = height * 0.7;

    for (const p of pieces) {
      p.vy = Math.min(p.vy + p.gravity * dt, p.terminalVy);
      p.vx *= Math.pow(0.45, dt);
      p.wobble += p.wobbleSpeed * dt;
      p.angle += p.spin * dt;
      p.tilt += p.tiltSpeed * dt;

      p.x += (p.vx + Math.sin(p.wobble) * p.wobbleAmp) * dt;
      p.y += p.vy * dt;

      if (p.y < height + 16) {
        alive = true;
        if (p.y > -16) {
          const fade = p.y > fadeStart
            ? Math.max(0, 1 - (p.y - fadeStart) / (height - fadeStart))
            : 1;
          drawConfettiPiece(ctx, p, fade);
        }
      }
    }

    if (alive) {
      confettiFrameId = requestAnimationFrame(frame);
    } else {
      confettiFrameId = null;
      ctx.clearRect(0, 0, width, height);
    }
  };

  confettiFrameId = requestAnimationFrame(frame);
}

async function celebrate() {
  showBubble(cheerFor(currentName), false);
  const duration = await buddy.play('drink', { loop: false });
  burstConfetti();
  await wait(duration || 2000);
  await buddy.play('idle');
}

// ------------------------------------------------------------------- flow
async function runReminder(payload) {
  if (busy) return;
  busy = true;
  currentName = (payload && payload.name) || '';
  snoozesLeft = Number.isInteger(payload && payload.snoozesLeft)
    ? payload.snoozesLeft
    : 3;
  await walkIn();
  snoozeBtn.classList.toggle('hidden', snoozesLeft <= 0);
  const prompt = snoozesLeft <= 0
    ? (currentName
      ? `${currentName}, that's three snoozes. Have a drink now!`
      : "That's three snoozes. Have a drink now!")
    : promptFor(currentName);
  showBubble(prompt, true);
  busy = false;
}

async function onYes() {
  if (busy) return;
  busy = true;
  window.hydrate.yes(); // schedule the next nudge (+30 min)
  await celebrate();
  showBubble('See you in a bit! 👋', false);
  await wait(600);
  await walkOut();
  window.hydrate.hide();
  busy = false;
}

async function onSnooze() {
  if (busy) return;
  busy = true;
  window.hydrate.snooze(); // come back in 10 min
  const msg = currentName
    ? `I'll come back in 10 mins, ${currentName}!`
    : "I'll come back in 10 mins!";
  showBubble(msg, false);
  await buddy.play('snooze', { loop: false });
  await wait(1200);
  await walkOut();
  window.hydrate.hide();
  busy = false;
}

yesBtn.addEventListener('click', onYes);
snoozeBtn.addEventListener('click', onSnooze);

// Triggered by the main process every 30 min (and once shortly after launch).
window.hydrate.onShow((payload) => runReminder(payload));
window.hydrate.onHide(() => {
  buddy.stop();
  stopConfetti();
});
