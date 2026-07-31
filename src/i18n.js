const COPY = {
  en: {
    title: 'REMOTE DEFENSE', subtitle: 'INTERCEPT DESK', wave: 'WAVE', time: 'TIME', shots: 'SHOTS', sites: 'STATIONS',
    relay: 'RELAY', online: 'ONLINE', lost: 'LOST', tap: 'TAP AN INTERSECTION', hold: 'HOLD FIRE',
    paused: 'PAUSED', resume: 'RESUME', mute: 'MUTE SOUND', sound: 'ENABLE SOUND', soundOn: 'SOUND ON', soundOff: 'SOUND OFF', saved: 'SAVED', destroyed: 'LOST', unused: 'UNUSED',
    defended: 'LINE HELD', collapsed: 'NETWORK LOST', score: 'SCORE', stops: 'INTERCEPTS', chain: 'BEST CHAIN', relays: 'RELAYS',
    missed: 'MISSED BY {n}', unassigned: 'NO INTERCEPT ASSIGNED', retry: 'COMMAND AGAIN', pause: 'PAUSE',
    near: 'ONE BETTER TAP COULD HAVE SAVED IT', resultHint: 'EXTERNAL INPUT', fieldReturn: 'EXTERNAL CAMERA INPUT', signalLock: 'RELAY CUT / VIDEO SYNC', cameraFeed: 'GROUND OBSERVATORY', videoLock: 'VIDEO LOCK',
    survived: 'SURVIVED', lostAt: 'BREACH AT STATION {n}', improveMiss: 'SHIFT LAST DOMAIN {n} UNITS TOWARD STATION {site}',
    improveChain: 'REPEAT CHAIN DEPTH {n}; HOLD FOR THE NEXT CROSSING', task: 'TASK', executeAgain: 'RUN AGAIN', rank: 'RANK', close: 'CLOSE',
  },
  zh: {
    title: '远程防御', subtitle: '截击岗位', wave: '波次', time: '时间', shots: '弹药', sites: '观测站',
    relay: '中继', online: '在线', lost: '失守', tap: '点击轨迹交汇处', hold: '弹药耗尽',
    paused: '已暂停', resume: '继续', mute: '关闭声音', sound: '开启声音', soundOn: '声音开', soundOff: '声音关', saved: '拦截', destroyed: '失守', unused: '剩余',
    defended: '防线守住', collapsed: '网络失守', score: '得分', stops: '拦截数', chain: '最大连锁', relays: '中继站',
    missed: '仅差 {n}', unassigned: '未部署截击', retry: '再次指挥', pause: '暂停',
    near: '再准一点就能救下', resultHint: '外部输入', fieldReturn: '外部摄像输入', signalLock: '继电器切换 / 视频同步', cameraFeed: '地面观测摄像机', videoLock: '信号锁定',
    survived: '存活', lostAt: '第 {n} 站被突破', improveMiss: '末次截击域向第 {site} 站移动 {n} 单位',
    improveChain: '复用 {n} 层连锁，等待下一交汇', task: '任务', executeAgain: '再次执行', rank: '排行榜', close: '关闭',
  },
};

function normalize(value) {
  const v = String(value || '').toLowerCase();
  if (v.startsWith('zh')) return 'zh';
  if (v.startsWith('en')) return 'en';
  return null;
}

export function detectLocale(win = window) {
  const host = [
    win.__ALTERU_LOCALE__, win.AW?.locale, win.AW?.language,
    win.AlterU?.locale, win.AlterU?.language,
  ].map(normalize).find(Boolean);
  if (host) return host;
  const params = new URLSearchParams(win.location?.search || '');
  const query = normalize(params.get('lang') || params.get('locale'));
  if (query) return query;
  try {
    const stored = normalize(win.localStorage?.getItem('game_locale'));
    if (stored) return stored;
  } catch {}
  return normalize(win.navigator?.language) || 'en';
}

export function makeTranslator(locale) {
  return (key, vars = {}) => {
    let out = COPY[locale]?.[key] ?? COPY.en[key] ?? key;
    for (const [name, value] of Object.entries(vars)) out = out.replace(`{${name}}`, String(value));
    return out;
  };
}
