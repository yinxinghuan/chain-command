export const FIELD = { width: 360, height: 640 };
export const STEP = 1 / 120;
export const WAVE_SECONDS = 6;
export const TOTAL_SECONDS = 30;
export const SITE_X = [48, 136, 224, 312];

const PLANS = [
  [[22,1,3.0,'normal'],[338,2,3.1,'normal'],[176,1,3.35,'heavy'],[282,3,4.5,'normal']],
  [[42,2,2.8,'normal'],[318,1,2.95,'prism'],[164,2,3.25,'normal'],[214,1,3.4,'heavy'],[350,3,4.7,'normal']],
  [[18,0,2.8,'heavy'],[342,3,2.9,'heavy'],[112,2,3.2,'normal'],[248,1,3.25,'normal'],[176,2,3.75,'prism'],[290,0,4.8,'normal']],
  [[34,3,2.75,'normal'],[326,0,2.8,'normal'],[86,2,3.1,'heavy'],[274,1,3.1,'prism'],[150,3,3.55,'normal'],[210,0,3.6,'normal'],[354,2,4.65,'heavy']],
  [[14,2,2.7,'heavy'],[346,1,2.75,'heavy'],[70,3,3.0,'normal'],[290,0,3.0,'normal'],[128,2,3.25,'prism'],[232,1,3.3,'prism'],[176,0,3.75,'heavy'],[320,3,4.55,'normal']],
];

function makeThreat(spec, wave, id) {
  const [sx, target, eta, kind] = spec;
  return { id: `${wave}-${id}`, sx, sy: 82, tx: SITE_X[target], ty: 576, target, eta, age: 0, kind, alive: true, x: sx, y: 82 };
}

export function createGame() {
  const state = {
    phase: 'ready', elapsed: 0, wave: 0, waveAge: 0, shots: 3, score: 0, intercepted: 0,
    bestChain: 0, sites: SITE_X.map((x, i) => ({ x, alive: true, id: i })), threats: [], domains: [],
    lastLoss: null, waveSummary: null, summaryUntil: 0, notice: '', noticeUntil: 0, nextDomainId: 1,
  };
  startWave(state, 0);
  return state;
}

function startWave(state, wave) {
  state.wave = wave;
  state.waveAge = 0;
  state.shots = 3;
  state.threats.push(...PLANS[wave].map((p, i) => makeThreat(p, wave, i)));
}

export function domainRadius(d) {
  const age = d.age;
  if (age < 0) return 0;
  if (age < d.expand) return d.start + (d.max - d.start) * (age / d.expand);
  if (age < d.expand + d.hold) return d.max;
  const tail = (age - d.expand - d.hold) / d.shrink;
  return Math.max(0, d.max * (1 - tail));
}

function domainContains(d, threat) {
  const r = domainRadius(d);
  const dx = Math.abs(threat.x - d.x);
  const dy = Math.abs(threat.y - d.y);
  if (d.kind === 'prism') return dx / Math.max(1, r * 1.45) + dy / Math.max(1, r * .82) <= 1;
  return dx + dy <= r;
}

function spawnSecondary(state, threat, chainId, depth) {
  const max = threat.kind === 'heavy' ? 44 : threat.kind === 'prism' ? 36 : 32;
  state.domains.push({
    id: state.nextDomainId++, x: threat.x, y: threat.y, age: 0, start: 8, max, expand: .08, hold: .28,
    shrink: .18, chainId, depth, kind: threat.kind, primary: false,
  });
}

function nearestMiss(state, threat) {
  let best = Infinity;
  for (const d of state.domains) {
    const r = domainRadius(d);
    const distance = Math.abs(threat.x - d.x) + Math.abs(threat.y - d.y) - r;
    best = Math.min(best, distance);
  }
  return Number.isFinite(best) ? Math.max(0, Math.round(best)) : null;
}

export function fire(state, x, y) {
  if (state.phase === 'ended' || state.phase === 'paused') return false;
  if (state.phase === 'ready') state.phase = 'playing';
  if (state.shots <= 0) {
    state.notice = 'hold'; state.noticeUntil = state.elapsed + .55;
    return false;
  }
  state.shots -= 1;
  const lost = state.sites.filter(s => !s.alive).length;
  state.domains.push({
    id: state.nextDomainId++, x: Math.max(8, Math.min(352, x)), y: Math.max(84, Math.min(566, y)), age: 0,
    start: 12, max: Math.max(49, 58 - lost * 3), expand: .15, hold: .26, shrink: .24,
    chainId: state.nextDomainId, depth: 0, kind: 'normal', primary: true,
  });
  state.notice = ''; return true;
}

export function setPaused(state, paused) {
  if (state.phase === 'ended' || state.phase === 'ready') return;
  state.phase = paused ? 'paused' : 'playing';
}

export function update(state, dt) {
  if (state.phase !== 'playing') return;
  const capped = Math.min(dt, .05);
  state.elapsed += capped;
  state.waveAge += capped;
  for (const d of state.domains) d.age += capped;

  for (const threat of state.threats) {
    if (!threat.alive) continue;
    threat.age += capped;
    const p = Math.min(1, threat.age / threat.eta);
    threat.x = threat.sx + (threat.tx - threat.sx) * p;
    threat.y = threat.sy + (threat.ty - threat.sy) * p;
    const hit = state.domains
      .filter(d => d.age <= d.expand + d.hold + d.shrink && d.depth < 6 && domainContains(d, threat))
      .sort((a, b) => b.depth - a.depth)[0];
    if (hit) {
      threat.alive = false;
      const depth = hit.depth + 1;
      state.intercepted += 1;
      state.bestChain = Math.max(state.bestChain, depth);
      state.score += 100 * Math.min(5, depth + 1);
      spawnSecondary(state, threat, hit.chainId, depth);
    } else if (p >= 1) {
      threat.alive = false;
      const site = state.sites[threat.target];
      const miss = nearestMiss(state, threat);
      if (site.alive) site.alive = false;
      state.lastLoss = { site: threat.target, miss };
      if (!state.sites.some(s => s.alive)) {
        state.phase = 'ended'; state.endedReason = 'collapsed';
      }
    }
  }
  state.domains = state.domains.filter(d => d.age <= d.expand + d.hold + d.shrink);

  if (state.phase === 'playing' && state.waveAge >= WAVE_SECONDS) {
    const previous = state.wave;
    const aliveBefore = state.sites.filter(s => s.alive).length;
    const unused = state.shots;
    state.score += unused * 75;
    state.waveSummary = { wave: previous + 1, alive: aliveBefore, unused };
    state.summaryUntil = state.elapsed + .42;
    if (previous < PLANS.length - 1) startWave(state, previous + 1);
  }
  if (state.phase === 'playing' && state.elapsed >= TOTAL_SECONDS) {
    state.phase = 'ended'; state.endedReason = state.sites.some(s => s.alive) ? 'defended' : 'collapsed';
  }
}

export function simulateWithFrames(frameRate, actions, seconds = 30) {
  const game = createGame();
  game.phase = 'playing';
  let accumulator = 0, t = 0, actionIndex = 0;
  const frame = 1 / frameRate;
  while (t < seconds && game.phase !== 'ended') {
    accumulator += frame;
    while (accumulator + 1e-10 >= STEP) {
      while (actionIndex < actions.length && actions[actionIndex].t <= game.elapsed + 1e-10) {
        const a = actions[actionIndex++]; fire(game, a.x, a.y);
      }
      update(game, STEP); accumulator -= STEP;
    }
    t += frame;
  }
  return {
    score: game.score, intercepted: game.intercepted, bestChain: game.bestChain,
    sites: game.sites.map(s => s.alive), wave: game.wave, reason: game.endedReason,
  };
}
