import './style.css';
import { createGame, update, fire, setPaused, domainRadius, FIELD, STEP, TOTAL_SECONDS } from './engine.js';
import { detectLocale, makeTranslator } from './i18n.js';
import { AudioBus } from './audio.js';
import { resolvePlayerIdentity, renderIdentity } from './identity.js';
import { PlatformLeaderboard } from './leaderboard.js';

const locale = detectLocale();
const t = makeTranslator(locale);
document.documentElement.lang = locale;

const app = document.querySelector('#app');
const MEDIA = {
  defended: new URL('./media/chain-defended.jpg', document.baseURI).href,
  damaged: new URL('./media/chain-damaged.jpg', document.baseURI).href,
  collapsed: new URL('./media/chain-collapsed.jpg', document.baseURI).href,
};
app.innerHTML = `
  <section class="cc-shell crt-terminal" data-channel="program" aria-label="${t('title')}">
    <canvas class="cc-canvas" aria-label="${t('tap')}" role="application"></canvas>
    <div class="cc-top">
      <button class="cc-icon cc-rank-trigger" type="button">${t('rank')}</button>
      <button class="cc-icon cc-sound" type="button" aria-label="${t('mute')}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z"/><path class="cc-sound-waves" d="M16 8c1.6 1.4 1.6 6.6 0 8M19 5c3.6 3.6 3.6 10.4 0 14"/></svg>
        <span class="cc-sound-label"></span>
      </button>
      <button class="cc-icon cc-pause" type="button" aria-label="${t('pause')}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>
      </button>
    </div>
    <div class="cc-overlay cc-pause-overlay" hidden>
      <div class="cc-panel"><p class="cc-kicker">${t('title')}</p><h1 class="cc-result">${t('paused')}</h1><button class="cc-action cc-resume" type="button">${t('resume')}</button></div>
    </div>
    <div class="cc-overlay cc-result-overlay" hidden>
      <div class="cc-return">
        <header class="cc-return-head"><div><p class="cc-kicker">${t('fieldReturn')}</p><h1 class="cc-result cc-result-title"></h1></div><p class="cc-return-task"></p></header>
        <div class="cc-evidence-wrap"><img class="cc-camera-media" src="${MEDIA.defended}" alt="${t('fieldReturn')}" draggable="false"><canvas class="cc-evidence" width="600" height="360" aria-hidden="true" hidden></canvas><div class="cc-lock">${t('signalLock')}</div><span class="cc-camera-label">${t('cameraFeed')}</span></div>
        <div class="cc-return-data"><dl class="cc-stats"></dl><p class="cc-reason"></p><div class="platform-player"><img data-player-avatar alt="" draggable="false"><span data-player-name>AlterU</span></div></div>
        <div class="cc-return-actions"><button class="cc-action cc-retry" type="button">${t('executeAgain')}</button><button class="cc-action cc-return-sound" type="button"></button></div>
      </div>
    </div><section class="platform-rank" role="dialog" aria-modal="true" aria-labelledby="cc-rank-title" hidden><div class="platform-rank__panel"><header><small>CHAIN COMMAND / TOP 50</small><h2 id="cc-rank-title">${t('rank')}</h2></header><div class="platform-rank__list"></div><button class="platform-rank__close" type="button">${t('close')}</button></div></section><div class="crt-optics" aria-hidden="true"></div><div class="crt-vsync" aria-hidden="true"></div>
  </section>`;

const shell = app.querySelector('.cc-shell');
const canvas = app.querySelector('.cc-canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const pauseButton = app.querySelector('.cc-pause');
const soundButton = app.querySelector('.cc-sound');
const resultSoundButton = app.querySelector('.cc-return-sound');
const pauseOverlay = app.querySelector('.cc-pause-overlay');
const resultOverlay = app.querySelector('.cc-result-overlay');
const audio = new AudioBus();
const leaderboard = new PlatformLeaderboard({modal:app.querySelector('.platform-rank'),list:app.querySelector('.platform-rank__list'),close:app.querySelector('.platform-rank__close'),triggers:[app.querySelector('.cc-rank-trigger')],gameUuid:document.querySelector('meta[name="game-uuid"]')?.content||'',locale});

let game = createGame();
let accumulator = 0, last = performance.now(), layout = null, activePointer = null;
let priorIntercepted = 0, priorSites = 4;
let knownDomains = new Set(game.domains.map(domain => domain.id));
let chainLast = new Map();
let feedback = { launches: [], links: [], impacts: [], debris: [] };
let lastChainSnapshot = null;
let resultSnapshot = null;
let evidenceRenderCount = 0;
const missionLabel = 'RD-W5-S3';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  layout = { width: rect.width, height: rect.height, scale, x: (rect.width - FIELD.width * scale) / 2, y: (rect.height - FIELD.height * scale) / 2 };
}

function pointToField(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left - layout.x) / layout.scale,
    y: (ev.clientY - rect.top - layout.y) / layout.scale,
  };
}

function onPointerDown(ev) {
  if (activePointer !== null || game.phase === 'paused' || game.phase === 'ended') return;
  if (ev.isPrimary === false) return;
  activePointer = ev.pointerId;
  try { canvas.setPointerCapture?.(ev.pointerId); } catch { /* synthetic QA event */ }
  audio.unlock();
  const p = pointToField(ev);
  if (fire(game, p.x, p.y)) {
    audio.launch(game.shots);
    audio.domainFormed(game.shots);
    if (game.shots === 0) audio.ammoEmpty();
    audio.haptic(8);
    feedback.launches.push({ x: Math.max(8, Math.min(352, p.x)), y: Math.max(84, Math.min(566, p.y)), born: game.elapsed });
  } else if (game.shots <= 0) {
    audio.ammoEmpty();
    audio.haptic([8, 45, 8], .25);
  }
  render();
}
function releasePointer(ev) {
  if (ev.pointerId !== activePointer) return;
  activePointer = null;
  try { canvas.releasePointerCapture?.(ev.pointerId); } catch { /* synthetic cancel or lost capture */ }
}
canvas.addEventListener('pointerdown', onPointerDown);
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', ev => { audio.stopGroup('launch'); releasePointer(ev); });
canvas.addEventListener('lostpointercapture', ev => { if (ev.pointerId === activePointer) activePointer = null; });

function setPause(value) {
  if (game.phase === 'ready' || game.phase === 'ended') return;
  setPaused(game, value);
  pauseOverlay.hidden = !value;
  pauseButton.setAttribute('aria-pressed', value ? 'true' : 'false');
  if (value) audio.stopAll({ suspend: true });
  else audio.unlock();
  render();
}
pauseButton.addEventListener('click', () => { audio.unlock(); audio.ui(); setPause(game.phase !== 'paused'); });
app.querySelector('.cc-resume').addEventListener('click', () => { audio.unlock(); audio.ui(); setPause(false); });
soundButton.addEventListener('click', () => {
  audio.unlock(); audio.setMuted(!audio.muted); updateSoundButton();
  if (!audio.muted) audio.ui();
});
resultSoundButton.addEventListener('click', () => {
  audio.unlock(); audio.setMuted(!audio.muted); updateSoundButton();
  if (!audio.muted) audio.ui();
});
function updateSoundButton() {
  soundButton.setAttribute('aria-label', audio.muted ? t('sound') : t('mute'));
  soundButton.setAttribute('aria-pressed', audio.muted ? 'true' : 'false');
  app.querySelector('.cc-sound-waves').style.display = audio.muted ? 'none' : '';
  app.querySelector('.cc-sound-label').textContent = audio.muted ? t('soundOff') : t('soundOn');
  resultSoundButton.textContent = audio.muted ? t('soundOff') : t('soundOn');
  resultSoundButton.setAttribute('aria-label', audio.muted ? t('sound') : t('mute'));
  resultSoundButton.setAttribute('aria-pressed', audio.muted ? 'true' : 'false');
}
updateSoundButton();

function restart() {
  audio.stopAll();
  game = createGame(); accumulator = 0; priorIntercepted = 0; priorSites = 4; activePointer = null;
  knownDomains = new Set(); chainLast = new Map(); lastChainSnapshot = null; resultSnapshot = null; evidenceRenderCount = 0; feedback = { launches: [], links: [], impacts: [], debris: [] };
  resultOverlay.hidden = true; pauseOverlay.hidden = true; shell.dataset.channel = 'program'; last = performance.now(); render();
}
app.querySelector('.cc-retry').addEventListener('click', () => { audio.unlock(); audio.ui(); restart(); });

document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });
window.addEventListener('blur', () => setPause(true));
window.addEventListener('resize', () => { resize(); render(); });

function line(x1, y1, x2, y2, color, width = 1) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}

function text(value, x, y, size = 12, color = '#f0ebdd', align = 'left', weight = 700) {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.font = `${weight} ${size}px "Arial Narrow","PingFang SC",Arial,sans-serif`; ctx.fillText(value, x, y);
}

function diamond(x, y, r, color, width = 2, fill = false) {
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
  if (fill) { ctx.fillStyle = color; ctx.fill(); } else { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); }
}

function square(x, y, size, color, fill = true) {
  if (fill) { ctx.fillStyle = color; ctx.fillRect(x - size / 2, y - size / 2, size, size); }
  else { ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.strokeRect(x - size / 2, y - size / 2, size, size); }
}

function drawGrid() {
  ctx.fillStyle = '#10100f'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.strokeStyle = '#24231f'; ctx.lineWidth = .65;
  for (let x = 0; x <= FIELD.width; x += 24) line(x, 0, x, FIELD.height, '#24231f', .65);
  for (let y = 0; y <= FIELD.height; y += 24) line(0, y, FIELD.width, y, '#24231f', .65);
  for (let y = 96; y <= 552; y += 96) text(String(y - 72).padStart(3, '0'), 5, y - 4, 8, '#555249', 'left', 500);
}

function drawHud() {
  ctx.fillStyle = '#10100f';
  ctx.fillRect(0, 0, FIELD.width, 96);
  text(t('title'), 16, 27, 18, '#f0ebdd', 'left', 900);
  text(`${t('subtitle')} · ${missionLabel}`, 16, 45, 9, '#8d8a80', 'left', 700);
  text(`${t('wave')} ${game.wave + 1}/5`, 16, 72, 11, '#d8d2c4');
  text(`${game.sites.filter(site => site.alive).length}/4`, 180, 72, 16, '#f0ebdd', 'center', 800);
  text(t('sites'), 180, 86, 8, '#8d8a80', 'center');
  text(`${game.shots}/3`, 300, 72, 16, game.shots ? '#f6a742' : '#e84a3c', 'right', 800);
  text(t('shots'), 300, 86, 8, '#8d8a80', 'right');
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < game.shots ? '#f6a742' : '#3a3832'; ctx.fillRect(310 + i * 12, 61, 8, 14);
  }
  line(16, 94, 344, 94, '#8d8a80', 1);
}

function drawThreats() {
  for (const m of game.threats) {
    if (!m.alive) continue;
    ctx.save(); ctx.setLineDash([4, 5]); line(m.x, m.y, m.tx, m.ty, '#5b5850', 1); ctx.restore();
    line(m.sx, m.sy, m.x, m.y, m.kind === 'heavy' ? '#f6a742' : '#d8d2c4', m.kind === 'heavy' ? 2.2 : 1.5);
    const angle = Math.atan2(m.ty - m.sy, m.tx - m.sx);
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(angle + Math.PI / 4); ctx.fillStyle = m.kind === 'prism' ? '#5c8dff' : '#d8d2c4'; ctx.fillRect(-4, -4, 8, 8); ctx.restore();
    const eta = Math.max(0, m.eta - m.age);
    text(eta.toFixed(1), m.x + (m.tx > m.sx ? -8 : 8), m.y - 8, 8, '#8d8a80', m.tx > m.sx ? 'right' : 'left', 600);
  }
}

function drawDomains() {
  for (const d of game.domains) {
    const r = domainRadius(d); if (r <= 0) continue;
    const color = d.primary ? '#e84a3c' : d.depth >= 3 ? '#f6a742' : '#e84a3c';
    if (d.kind === 'prism' && !d.primary) {
      ctx.save(); ctx.translate(d.x, d.y); ctx.scale(1.45, .82); diamond(0, 0, r, color, 2); ctx.restore();
    } else diamond(d.x, d.y, r, color, d.primary ? 2.5 : 2);
    diamond(d.x, d.y, Math.max(4, r * .22), color, 1, d.depth >= 4);
    const tick = d.primary ? 6 : 4;
    line(d.x - r - tick, d.y, d.x - r + 1, d.y, color, 1);
    line(d.x + r - 1, d.y, d.x + r + tick, d.y, color, 1);
    line(d.x, d.y - r - tick, d.x, d.y - r + 1, color, 1);
    line(d.x, d.y + r - 1, d.x, d.y + r + tick, color, 1);
    if (d.depth) text(`×${d.depth}`, d.x + r * .62, d.y - r * .54, 9, color, 'center', 800);
  }
}

function drawFeedback() {
  const now = game.elapsed;
  feedback.launches = feedback.launches.filter(event => now - event.born <= .22);
  feedback.links = feedback.links.filter(event => now - event.born <= .2);
  feedback.impacts = feedback.impacts.filter(event => now - event.born <= .14);
  feedback.debris = feedback.debris.filter(event => now - event.born <= .38);

  for (const event of feedback.launches) {
    const p = Math.min(1, (now - event.born) / .22);
    const reach = 18 + p * 18;
    const gap = 5 + p * 3;
    line(event.x - reach, event.y, event.x - gap, event.y, '#f0ebdd', 1);
    line(event.x + gap, event.y, event.x + reach, event.y, '#f0ebdd', 1);
    line(event.x, event.y - reach, event.x, event.y - gap, '#f0ebdd', 1);
    line(event.x, event.y + gap, event.x, event.y + reach, '#f0ebdd', 1);
  }

  for (const event of feedback.links) {
    const p = Math.min(1, (now - event.born) / .2);
    const endX = event.x1 + (event.x2 - event.x1) * p;
    const endY = event.y1 + (event.y2 - event.y1) * p;
    ctx.save(); ctx.setLineDash([5, 3]); line(event.x1, event.y1, endX, endY, event.depth >= 3 ? '#f6a742' : '#e84a3c', event.depth >= 3 ? 2 : 1); ctx.restore();
  }

  for (const event of feedback.impacts) {
    const p = (now - event.born) / .14;
    const radius = 8 + p * 30;
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8 + event.id * .31;
      const inner = radius * .45;
      line(event.x + Math.cos(angle) * inner, event.y + Math.sin(angle) * inner,
        event.x + Math.cos(angle) * radius, event.y + Math.sin(angle) * radius,
        event.depth >= 3 ? '#f6a742' : '#e84a3c', event.depth >= 3 ? 2 : 1);
    }
  }

  for (const event of feedback.debris) {
    const p = (now - event.born) / .38;
    for (let i = 0; i < 7; i++) {
      const direction = i % 2 ? -1 : 1;
      const dx = direction * (8 + i * 3) * p;
      const dy = -(8 + (i % 3) * 6) * p + 24 * p * p;
      square(event.x + dx, event.y + dy, i % 3 + 2, i % 2 ? '#e84a3c' : '#f0ebdd');
    }
  }
}

function capFeedback() {
  feedback.launches = feedback.launches.slice(-3);
  feedback.links = feedback.links.slice(-20);
  feedback.impacts = feedback.impacts.slice(-24);
  feedback.debris = feedback.debris.slice(-4);
}

function drawSites() {
  line(0, 576, FIELD.width, 576, '#5c8dff', 1);
  game.sites.forEach((s, i) => {
    if (s.alive) {
      ctx.fillStyle = '#5c8dff'; ctx.fillRect(s.x - 13, 581, 26, 20); ctx.fillStyle = '#10100f'; ctx.fillRect(s.x - 4, 581, 8, 6);
      text(String(i + 1), s.x, 617, 9, '#8d8a80', 'center');
    } else {
      ctx.strokeStyle = '#e84a3c'; ctx.lineWidth = 2; ctx.strokeRect(s.x - 13, 581, 26, 20);
      line(s.x - 10, 584, s.x + 10, 598, '#e84a3c', 2); line(s.x + 10, 584, s.x - 10, 598, '#e84a3c', 2);
      text(t('lost'), s.x, 617, 8, '#e84a3c', 'center');
    }
  });
}

function drawMessages() {
  if (game.phase === 'ready') {
    ctx.fillStyle = '#10100f'; ctx.fillRect(72, 282, 216, 60); ctx.strokeStyle = '#f0ebdd'; ctx.lineWidth = 1; ctx.strokeRect(72, 282, 216, 60);
    text(t('tap'), 180, 309, locale === 'zh' ? 16 : 14, '#f0ebdd', 'center', 800);
    text(t('subtitle'), 180, 329, 9, '#f6a742', 'center', 700);
    diamond(180, 261, 7, '#e84a3c', 2);
  }
  if (game.notice && game.noticeUntil > game.elapsed) {
    text(t(game.notice), 180, 118, 13, '#e84a3c', 'center', 900);
  }
  if (game.waveSummary && game.summaryUntil > game.elapsed) {
    ctx.fillStyle = '#f0ebdd'; ctx.fillRect(56, 104, 248, 30);
    text(`${t('wave')} ${game.waveSummary.wave}  ·  ${t('unused')} ${game.waveSummary.unused}`, 180, 124, 11, '#10100f', 'center', 800);
  }
}

function freezeResultSnapshot() {
  const alive = game.sites.filter(site => site.alive).length;
  return Object.freeze({
    outcome: game.endedReason || 'collapsed', score: game.score, intercepted: game.intercepted,
    bestChain: game.bestChain, sites: game.sites.map(site => ({ x: site.x, alive: site.alive, id: site.id })),
    lastLoss: game.lastLoss ? { ...game.lastLoss } : null,
    chain: lastChainSnapshot ? { parent: lastChainSnapshot.parent && { ...lastChainSnapshot.parent }, child: { ...lastChainSnapshot.child } } : null,
    threats: game.threats.slice(-8).map(({ sx, sy, x, y, tx, ty, alive }) => ({ sx, sy, x, y, tx, ty, alive })),
    elapsed: Math.min(TOTAL_SECONDS, game.elapsed), mission: `${missionLabel}-${alive}${String(game.intercepted).padStart(2, '0').slice(-2)}`,
  });
}

function drawEvidence(snapshot) {
  evidenceRenderCount += 1;
  const evidence = app.querySelector('.cc-evidence');
  const ec = evidence.getContext('2d', { alpha: false });
  const W = evidence.width, H = evidence.height;
  const mapX = x => 32 + (x / FIELD.width) * (W - 64);
  const mapY = y => 20 + ((y - 82) / (FIELD.height - 82)) * 244;
  ec.fillStyle = '#f1eee4'; ec.fillRect(0, 0, W, H);
  ec.strokeStyle = '#8d8a80'; ec.lineWidth = 1;
  for (let y = 36; y < 278; y += 36) { ec.beginPath(); ec.moveTo(24, y); ec.lineTo(W - 24, y); ec.stroke(); }

  for (const threat of snapshot.threats) {
    ec.strokeStyle = threat.alive ? '#8d8a80' : '#171816'; ec.lineWidth = threat.alive ? 1 : 2;
    ec.beginPath(); ec.moveTo(mapX(threat.sx), mapY(threat.sy)); ec.lineTo(mapX(threat.x), mapY(threat.y)); ec.stroke();
    if (!threat.alive) {
      ec.beginPath(); ec.moveTo(mapX(threat.x) - 6, mapY(threat.y) - 6); ec.lineTo(mapX(threat.x) + 6, mapY(threat.y) + 6);
      ec.moveTo(mapX(threat.x) + 6, mapY(threat.y) - 6); ec.lineTo(mapX(threat.x) - 6, mapY(threat.y) + 6); ec.stroke();
    }
  }

  if (snapshot.chain?.child) {
    const child = snapshot.chain.child, cx = mapX(child.x), cy = mapY(child.y), radius = child.radius * (W - 64) / FIELD.width;
    ec.strokeStyle = child.depth >= 3 ? '#c94b32' : '#6ca99e'; ec.lineWidth = 4;
    ec.strokeRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ec.font = '700 16px ui-monospace,monospace'; ec.fillStyle = '#171816'; ec.fillText(`CHAIN ×${child.depth}`, cx - radius, cy - radius - 8);
    if (snapshot.chain.parent) {
      ec.setLineDash([8, 5]); ec.beginPath(); ec.moveTo(mapX(snapshot.chain.parent.x), mapY(snapshot.chain.parent.y)); ec.lineTo(cx, cy); ec.stroke(); ec.setLineDash([]);
    }
  }

  const baseline = 318;
  ec.strokeStyle = '#171816'; ec.lineWidth = 3; ec.beginPath(); ec.moveTo(18, baseline); ec.lineTo(W - 18, baseline); ec.stroke();
  for (const site of snapshot.sites) {
    const x = mapX(site.x), emphasized = snapshot.lastLoss?.site === site.id;
    ec.strokeStyle = site.alive ? '#6ca99e' : '#c94b32'; ec.fillStyle = site.alive ? '#171816' : '#c94b32'; ec.lineWidth = emphasized ? 5 : 3;
    if (site.alive) {
      ec.strokeRect(x - 18, baseline - 48, 36, 48); ec.fillRect(x - 4, baseline - 65, 8, 17);
      ec.beginPath(); ec.arc(x, baseline - 69, 8, Math.PI, 0); ec.stroke();
    } else {
      ec.beginPath(); ec.moveTo(x - 22, baseline); ec.lineTo(x - 12, baseline - 32); ec.lineTo(x, baseline - 18); ec.lineTo(x + 10, baseline - 44); ec.lineTo(x + 22, baseline); ec.stroke();
      ec.beginPath(); ec.moveTo(x - 24, baseline - 52); ec.lineTo(x + 24, baseline - 4); ec.moveTo(x + 24, baseline - 52); ec.lineTo(x - 24, baseline - 4); ec.stroke();
    }
  }

  if (snapshot.lastLoss && snapshot.chain?.child && snapshot.lastLoss.miss != null) {
    const from = snapshot.chain.child, station = snapshot.sites[snapshot.lastLoss.site];
    ec.strokeStyle = '#c94b32'; ec.lineWidth = 3; ec.setLineDash([7, 5]); ec.beginPath(); ec.moveTo(mapX(from.x), mapY(from.y)); ec.lineTo(mapX(station.x), baseline - 58); ec.stroke(); ec.setLineDash([]);
    ec.fillStyle = '#c94b32'; ec.font = '800 14px ui-monospace,monospace'; ec.fillText(`MISS ${snapshot.lastLoss.miss}`, mapX(station.x) - 30, baseline - 72);
  }

  ec.strokeStyle = snapshot.outcome === 'defended' ? '#6ca99e' : '#c94b32'; ec.lineWidth = 6; ec.strokeRect(8, 8, W - 16, H - 16);
  ec.fillStyle = '#171816'; ec.font = '800 14px "Arial Narrow",sans-serif'; ec.fillText(`${snapshot.mission}  T+${snapshot.elapsed.toFixed(1)}`, 24, H - 16);
}

function showResult() {
  if (!resultOverlay.hidden) return;
  resultSnapshot = freezeResultSnapshot();
  const alive = resultSnapshot.sites.filter(site => site.alive).length;
  const mediaTier = alive === 4 ? 'defended' : alive > 0 ? 'damaged' : 'collapsed';
  app.querySelector('.cc-camera-media').src = MEDIA[mediaTier];
  app.querySelector('.cc-camera-label').textContent = `${t('cameraFeed')} · ${t('videoLock')}`;
  evidenceRenderCount += 1;
  resultOverlay.hidden = false;
  shell.dataset.channel = 'camera';
  resultOverlay.classList.toggle('cc-result-overlay--locking', !reducedMotion.matches);
  app.querySelector('.cc-result-title').textContent = t(resultSnapshot.outcome);
  app.querySelector('.cc-return-task').textContent = `${t('task')} ${resultSnapshot.mission} · T+${resultSnapshot.elapsed.toFixed(1)}`;
  app.querySelector('.cc-stats').innerHTML = `
    <dt>${t('score')}</dt><dd>${resultSnapshot.score}</dd><dt>${t('stops')}</dt><dd>${resultSnapshot.intercepted}</dd>
    <dt>${t('chain')}</dt><dd>×${resultSnapshot.bestChain}</dd><dt>${t('survived')}</dt><dd>${alive}/4</dd>`;
  const reason = resultSnapshot.lastLoss
    ? (resultSnapshot.lastLoss.miss == null ? `${t('lostAt', { n: resultSnapshot.lastLoss.site + 1 })} · ${t('unassigned')}` : t('improveMiss', { n: resultSnapshot.lastLoss.miss, site: resultSnapshot.lastLoss.site + 1 }))
    : t('improveChain', { n: Math.max(1, resultSnapshot.bestChain) });
  app.querySelector('.cc-reason').textContent = reason;
  audio.fieldReturn(resultSnapshot.outcome === 'defended');
  leaderboard.submit(resultSnapshot.score);
  setTimeout(() => resultOverlay.classList.remove('cc-result-overlay--locking'), reducedMotion.matches ? 0 : 520);
}

function render() {
  if (!layout) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#10100f'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let shakeX = 0, shakeY = 0;
  if (!reducedMotion.matches && feedback.debris.length) {
    const impact = feedback.debris[feedback.debris.length - 1];
    const age = game.elapsed - impact.born;
    if (age < .1) { shakeX = age < .035 ? 3 : -2; shakeY = age < .06 ? -2 : 1; }
  }
  ctx.setTransform(dpr * layout.scale, 0, 0, dpr * layout.scale, dpr * (layout.x + shakeX * layout.scale), dpr * (layout.y + shakeY * layout.scale));
  drawGrid(); drawThreats(); drawDomains(); drawFeedback(); drawSites(); drawHud(); drawMessages();
}

function consumeAuthoritativeEvents() {
  const fresh = game.domains.filter(domain => !knownDomains.has(domain.id));
  for (const domain of fresh) {
    knownDomains.add(domain.id);
    if (domain.primary) {
      const current = { x: domain.x, y: domain.y, radius: domain.max, depth: 0 };
      chainLast.set(domain.chainId, current);
      lastChainSnapshot = { parent: null, child: current };
      continue;
    }
    const previous = chainLast.get(domain.chainId);
    if (previous) feedback.links.push({ x1: previous.x, y1: previous.y, x2: domain.x, y2: domain.y, depth: domain.depth, born: game.elapsed });
    const current = { x: domain.x, y: domain.y, radius: domain.max, depth: domain.depth };
    chainLast.set(domain.chainId, current);
    lastChainSnapshot = { parent: previous ? { ...previous } : null, child: current };
    feedback.impacts.push({ x: domain.x, y: domain.y, depth: domain.depth, id: domain.id, born: game.elapsed });
  }
  capFeedback();
  if (fresh.some(domain => !domain.primary)) {
    const deepest = fresh.reduce((best, domain) => domain.depth > best.depth ? domain : best, fresh[0]);
    const count = fresh.filter(domain => !domain.primary).length;
    audio.intercept(deepest.depth, count);
    audio.haptic(deepest.depth >= 3 ? [8, 28, 12] : 7, .06);
  }
}

function frame(now) {
  const delta = Math.min(.1, (now - last) / 1000); last = now;
  if (game.phase === 'playing') {
    accumulator += delta;
    while (accumulator >= STEP) { update(game, STEP); consumeAuthoritativeEvents(); accumulator -= STEP; }
    if (game.intercepted > priorIntercepted) priorIntercepted = game.intercepted;
    const alive = game.sites.filter(s => s.alive).length;
    if (alive < priorSites) {
      const lostSites = game.sites.filter(site => !site.alive);
      for (const site of lostSites.slice(-(priorSites - alive))) feedback.debris.push({ x: site.x, y: 590, born: game.elapsed });
      capFeedback();
      priorSites = alive; audio.siteDamaged(); audio.haptic([22, 28, 35], .15);
    }
    if (game.phase === 'ended') { audio.outcome(game.endedReason === 'defended'); audio.haptic(game.endedReason === 'defended' ? [12, 35, 18] : [35, 25, 55], .25); showResult(); }
  }
  render(); requestAnimationFrame(frame);
}

resize(); render(); requestAnimationFrame(frame);
renderIdentity(app); resolvePlayerIdentity().then((identity)=>renderIdentity(app,identity));

// QA-only read interface. No game metadata or platform registration is created.
window.__CHAIN_COMMAND_QA__ = {
  getState: () => ({
    phase: game.phase, shots: game.shots, wave: game.wave, elapsed: game.elapsed, activePointer, locale,
    muted: audio.muted, audioState: audio.ctx?.state || 'locked', voices: audio.voices.length,
    effects: Object.fromEntries(Object.entries(feedback).map(([key, value]) => [key, value.length])),
    threats: game.threats.filter(threat => threat.alive).map(({ x, y, id }) => ({ x, y, id })),
    intercepted: game.intercepted, bestChain: game.bestChain, evidenceRenderCount,
  }),
  restart,
  forceResult: (reason = 'defended') => {
    if (!lastChainSnapshot) { fire(game, 184, 258); consumeAuthoritativeEvents(); }
    game.phase = 'ended';
    game.endedReason = reason === 'collapsed' ? 'collapsed' : 'defended';
    if (reason === 'damaged') {
      game.sites[0].alive = false;
      game.sites[1].alive = false;
      game.lastLoss = { site: 1, miss: 5 };
    } else if (game.endedReason === 'collapsed') {
      game.sites.forEach(site => { site.alive = false; });
      game.lastLoss = { site: 1, miss: 7 };
    }
    showResult();
    render();
  },
};
