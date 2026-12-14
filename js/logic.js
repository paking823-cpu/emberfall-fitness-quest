/* Emberfall: pure game and fitness logic. No DOM, no storage, no clock: "now" is passed in. */
'use strict';

const DAY_MS = 86400000;

// ---------- small helpers ----------
function clamp(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); }
function round1(x) { return Math.round(x * 10) / 10; }
function roundHalf(x) { return Math.round(x * 2) / 2; }
function round10(x) { return Math.round(x / 10) * 10; }
function num(x, fallback) { const n = Number(x); return Number.isFinite(n) ? n : fallback; }

function getEx(id, state) {
  const custom = state && state.customExercises ? state.customExercises : [];
  return EXERCISES.find(e => e.id === id) || custom.find(e => e.id === id) || null;
}
function allExercises(state) {
  return EXERCISES.concat(state && state.customExercises ? state.customExercises : []);
}

// ---------- units ----------
function kgToLb(kg) { return kg * 2.2046226218; }
function lbToKg(lb) { return lb / 2.2046226218; }
function cmToFtIn(cm) {
  let inches = Math.round(cm / 2.54);
  return { ft: Math.floor(inches / 12), in: inches % 12 };
}
function ftInToCm(ft, inch) { return (num(ft, 0) * 12 + num(inch, 0)) * 2.54; }
function weightUnit(units) { return units === 'imperial' ? 'lb' : 'kg'; }
// kg -> number shown to the user
function dispW(kg, units) { return roundHalf(units === 'imperial' ? kgToLb(kg) : kg); }
// number typed by the user -> kg
function inW(v, units) { const n = num(v, 0); return units === 'imperial' ? lbToKg(n) : n; }
function fmtWeight(kg, units) { return dispW(kg, units) + ' ' + weightUnit(units); }
function fmtHeight(cm, units) {
  if (units === 'imperial') { const f = cmToFtIn(cm); return f.ft + "' " + f.in + '"'; }
  return Math.round(cm) + ' cm';
}

// ---------- dates (always local time) ----------
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function dayKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function parseDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}
function addDays(key, n) {
  const d = parseDayKey(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
function weekStartDate(date) {
  const d = new Date(date instanceof Date ? date.getTime() : date);
  const back = (d.getDay() + 6) % 7; // Monday = 0
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, 0, 0, 0, 0);
}
function weekStartKey(date) { return dayKey(weekStartDate(date)); }

// ---------- nutrition ----------
const SEX_ADJ = { male: 5, female: -161, na: -78 };
const KCAL_FLOOR = { male: 1500, female: 1200, na: 1350 };

function bmr(p) {
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (SEX_ADJ[p.sex] !== undefined ? SEX_ADJ[p.sex] : -78);
}
function activityFactor(id) {
  const a = ACTIVITY.find(x => x[0] === id);
  return a ? a[2] : 1.375;
}
function tdee(p) { return Math.round(bmr(p) * activityFactor(p.activity)); }

function targets(p) {
  const g = GOALS[p.goal] || GOALS.general;
  const t = tdee(p);
  let kcal = round10(t * (1 + g.kcal));
  const floor = KCAL_FLOOR[p.sex] || 1350;
  let floorApplied = false;
  if (kcal < floor) { kcal = floor; floorApplied = true; }
  const protein = Math.round(p.weightKg * g.protein);
  const fat = Math.round(kcal * 0.25 / 9);
  const carbs = Math.max(0, Math.floor((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat, bmr: Math.round(bmr(p) * 100) / 100, tdee: t, floorApplied };
}

// ---------- plan ----------
function generatePlan(p, now) {
  const dpw = clamp(Math.round(num(p.daysPerWeek, 3)), 2, 6);
  const split = SPLITS[dpw];
  const g = GOALS[p.goal] || GOALS.general;
  const idx = EQUIP_INDEX[p.equipment] !== undefined ? EQUIP_INDEX[p.equipment] : 0;
  const allowed = EQUIP_ALLOWED[p.equipment] || EQUIP_ALLOWED.gym;
  const days = split.map((tid, i) => {
    const [name, slots] = DAY_TEMPLATES[tid];
    const used = new Set();
    const items = [];
    slots.forEach((slot, si) => {
      let exId = SLOTS[slot][idx];
      if (used.has(exId)) {
        const muscle = getEx(exId).muscle;
        const alt = EXERCISES.find(e => e.muscle === muscle && e.kind !== 'c' && allowed.includes(e.equip) && !used.has(e.id));
        if (!alt) return;
        exId = alt.id;
      }
      used.add(exId);
      const acc = si >= 2 || slot === 'calf' || slot.indexOf('core') === 0;
      let [sets, reps] = acc ? g.acc : g.main;
      if (p.experience === 'new') {
        if (p.goal === 'strength' && !acc) { sets = 3; reps = 5; } else sets = Math.max(2, sets - 1);
      }
      items.push({ exId, sets, reps });
    });
    if (g.cardio > 0) items.push({ exId: SLOTS.cardio[idx], sets: 1, reps: 0, minutes: g.cardio });
    return { id: 'd' + (i + 1) + '_' + tid, name, items };
  });
  return { days, generatedAt: now || 0 };
}

function nextPlanDay(state) {
  const days = state.plan && state.plan.days ? state.plan.days : [];
  if (!days.length) return null;
  return days[((state.planCursor || 0) % days.length + days.length) % days.length];
}

// ---------- workouts ----------
function e1rm(w, reps) {
  if (!w || !reps) return 0;
  return reps <= 1 ? w : round1(w * (1 + reps / 30));
}
function doneSets(entry) { return (entry.sets || []).filter(s => s.done); }

function workoutVolume(workout) {
  let v = 0;
  (workout.entries || []).forEach(en => doneSets(en).forEach(s => { v += num(s.w, 0) * num(s.reps, 0); }));
  return Math.round(v);
}
function workoutSetCount(workout) {
  return (workout.entries || []).reduce((n, en) => n + doneSets(en).length, 0);
}

function bestsOf(sets) {
  const b = { weight: 0, e1rm: 0, reps: 0, min: 0, km: 0, any: false };
  sets.forEach(s => {
    if (!s.done) return;
    b.any = true;
    b.weight = Math.max(b.weight, num(s.w, 0));
    b.e1rm = Math.max(b.e1rm, e1rm(num(s.w, 0), num(s.reps, 0)));
    b.reps = Math.max(b.reps, num(s.reps, 0));
    b.min = Math.max(b.min, num(s.min, 0));
    b.km = Math.max(b.km, num(s.km, 0));
  });
  return b;
}

function bestsBefore(exId, priorWorkouts) {
  const all = [];
  priorWorkouts.forEach(w => (w.entries || []).forEach(en => { if (en.exId === exId) all.push(...en.sets); }));
  return bestsOf(all);
}

// PRs only count once an exercise has history to beat.
function detectPRs(workout, priorWorkouts, state) {
  const prs = [];
  (workout.entries || []).forEach(en => {
    const ex = getEx(en.exId, state);
    if (!ex) return;
    const cur = bestsOf(en.sets || []);
    const prev = bestsBefore(en.exId, priorWorkouts);
    if (!cur.any || !prev.any) return;
    if (ex.kind === 'c') {
      if (cur.min > prev.min) prs.push({ exId: en.exId, type: 'time', value: cur.min });
      if (cur.km > prev.km) prs.push({ exId: en.exId, type: 'distance', value: cur.km });
    } else if (ex.kind === 'b' && cur.weight === 0) {
      if (cur.reps > prev.reps) prs.push({ exId: en.exId, type: 'reps', value: cur.reps });
    } else {
      if (cur.weight > prev.weight) prs.push({ exId: en.exId, type: 'weight', value: cur.weight });
      if (cur.e1rm > prev.e1rm) prs.push({ exId: en.exId, type: 'e1rm', value: cur.e1rm });
    }
  });
  return prs;
}

function finishedWorkouts(state) {
  return (state.workouts || []).filter(w => w.finishedAt).sort((a, b) => a.finishedAt - b.finishedAt);
}

function exerciseHistory(state, exId) {
  const out = [];
  finishedWorkouts(state).forEach(w => (w.entries || []).forEach(en => {
    if (en.exId !== exId) return;
    const b = bestsOf(en.sets || []);
    if (b.any) out.push({ at: w.finishedAt, workoutId: w.id, sets: en.sets.filter(s => s.done), best: b });
  }));
  return out;
}

function lastSetsFor(state, exId) {
  const ws = finishedWorkouts(state);
  for (let i = ws.length - 1; i >= 0; i--) {
    const en = (ws[i].entries || []).find(e => e.exId === exId && doneSets(e).length);
    if (en) return doneSets(en);
  }
  return null;
}

// Suggest the next weight: +2.5 kg (or 5 lb) if every planned rep was hit last time.
function suggestWeight(state, exId, targetReps, units) {
  const last = lastSetsFor(state, exId);
  if (!last || !last.length) return null;
  const top = Math.max(...last.map(s => num(s.w, 0)));
  if (!top) return null;
  const allHit = targetReps > 0 && last.every(s => num(s.reps, 0) >= targetReps);
  const step = units === 'imperial' ? lbToKg(5) : 2.5;
  return allHit ? top + step : top;
}

// ---------- levels, ranks, streaks ----------
const MAX_LEVEL = 60;
function xpForLevel(L) { return 50 * L * (L - 1); }
function levelFromXp(xp) {
  let L = 1;
  while (L < MAX_LEVEL && xpForLevel(L + 1) <= xp) L++;
  return L;
}
function levelProgress(xp) {
  const L = levelFromXp(xp);
  const lo = xpForLevel(L), hi = xpForLevel(L + 1);
  return { level: L, into: xp - lo, need: hi - lo, pct: L >= MAX_LEVEL ? 1 : (xp - lo) / (hi - lo) };
}
function rankIndex(L) {
  let i = 0;
  RANKS.forEach((r, j) => { if (L >= r[0]) i = j; });
  return i;
}
function rankForLevel(L) { return RANKS[rankIndex(L)][1]; }
function totalXp(state) { return (state.xpLedger || []).reduce((s, e) => s + num(e.amount, 0), 0); }

function foodDay(state, key) { return (state.food && state.food[key]) || { items: [], water: 0 }; }
function foodTotals(state, key) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, count: 0 };
  foodDay(state, key).items.forEach(it => {
    const q = num(it.qty, 1);
    t.kcal += num(it.kcal, 0) * q; t.p += num(it.p, 0) * q; t.c += num(it.c, 0) * q; t.f += num(it.f, 0) * q; t.count++;
  });
  t.kcal = Math.round(t.kcal); t.p = Math.round(t.p); t.c = Math.round(t.c); t.f = Math.round(t.f);
  return t;
}

function activityDays(state) {
  const s = new Set();
  finishedWorkouts(state).forEach(w => s.add(dayKey(new Date(w.finishedAt))));
  Object.keys(state.food || {}).forEach(k => { if (state.food[k].items && state.food[k].items.length) s.add(k); });
  return s;
}
function streak(state, todayKey) {
  const days = activityDays(state);
  let k = days.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let n = 0;
  while (days.has(k)) { n++; k = addDays(k, -1); }
  return n;
}
function weeklyXp(state, now) {
  const start = weekStartDate(new Date(now)).getTime();
  return (state.xpLedger || []).filter(e => e.at >= start).reduce((s, e) => s + num(e.amount, 0), 0);
}

// ---------- XP awards: each returns only new ledger entries ----------
function hasKey(state, key) { return (state.xpLedger || []).some(e => e.key === key); }
function perk(state, cls) { return state.profile && state.profile.cls === cls ? 1.2 : 1; }
function entry(key, at, amount, reason, extra) {
  return Object.assign({ id: key, key, at, amount: Math.round(amount), reason }, extra || {});
}

function awardWorkout(state, workout, now) {
  const key = 'wk:' + workout.id;
  if (hasKey(state, key)) return [];
  let plain = 0, cardio = 0;
  (workout.entries || []).forEach(en => {
    const ex = getEx(en.exId, state);
    const n = doneSets(en).length;
    if (ex && ex.kind === 'c') cardio += n; else plain += n;
  });
  const setXp = Math.min(90, Math.round(plain * 3 + cardio * 3 * perk(state, 'ranger')));
  const prXp = Math.round((workout.prs || []).length * 20 * perk(state, 'warrior'));
  const parts = { base: 50, sets: setXp, pr: prXp };
  return [entry(key, now, parts.base + parts.sets + parts.pr, 'Workout: ' + (workout.name || 'Battle'), { parts })];
}

function awardMeal(state, item, key, now) {
  const k = 'meal:' + item.id;
  if (hasKey(state, k)) return [];
  const per = Math.round(5 * perk(state, 'druid'));
  const cap = Math.round(25 * perk(state, 'druid'));
  const used = (state.xpLedger || []).filter(e => e.key.indexOf('meal:') === 0 && e.day === key).reduce((s, e) => s + e.amount, 0);
  const amount = Math.min(per, cap - used);
  if (amount <= 0) return [];
  return [entry(k, now, amount, 'Logged food', { day: key })];
}

function kcalHit(state, key) {
  const t = foodTotals(state, key);
  const target = state.targets ? state.targets.kcal : 0;
  return t.count >= 2 && target > 0 && Math.abs(t.kcal - target) <= target * 0.1;
}
function proteinHit(state, key) {
  const t = foodTotals(state, key);
  return t.count >= 1 && state.targets && t.p >= state.targets.protein;
}

function awardDaily(state, key, now) {
  const out = [];
  if (kcalHit(state, key) && !hasKey(state, 'kcal:' + key))
    out.push(entry('kcal:' + key, now, 20 * perk(state, 'druid'), 'Hit calorie target', { day: key }));
  if (proteinHit(state, key) && !hasKey(state, 'prot:' + key))
    out.push(entry('prot:' + key, now, 20 * perk(state, 'druid'), 'Hit protein target', { day: key }));
  const s = streak(state, key);
  if (s >= 1 && activityDays(state).has(key) && !hasKey(state, 'streak:' + key))
    out.push(entry('streak:' + key, now, Math.min(s, 7) * 5 * perk(state, 'paladin'), s + '-day streak', { day: key }));
  return out;
}

// After a food item is removed: take back daily awards that are no longer earned.
function reconcileDay(state, key) {
  return (state.xpLedger || []).filter(e => {
    if (e.key === 'kcal:' + key) return kcalHit(state, key);
    if (e.key === 'prot:' + key) return proteinHit(state, key);
    if (e.key === 'streak:' + key) return activityDays(state).has(key);
    return true;
  });
}

function totalVolume(state) { return finishedWorkouts(state).reduce((s, w) => s + workoutVolume(w), 0); }

function achievementMet(id, state, now) {
  const ws = finishedWorkouts(state);
  const today = dayKey(new Date(now));
  switch (id) {
    case 'first_blood': return ws.length >= 1;
    case 'five': return ws.length >= 5;
    case 'twenty': return ws.length >= 20;
    case 'first_pr': return ws.some(w => (w.prs || []).length > 0);
    case 'ton': return totalVolume(state) >= 10000;
    case 'streak3': return streak(state, today) >= 3;
    case 'streak7': return streak(state, today) >= 7;
    case 'feast3': return Object.keys(state.food || {}).filter(k => state.food[k].items.length).length >= 3;
    case 'hydrated': return Object.keys(state.food || {}).some(k => num(state.food[k].water, 0) >= 8);
    case 'sage': return (state.chat || []).some(m => m.role === 'user');
    case 'ally': return (state.friends || []).length >= 1;
    case 'level5': return levelFromXp(totalXp(state)) >= 5;
    case 'level10': return levelFromXp(totalXp(state)) >= 10;
    default: return false;
  }
}

function checkAchievements(state, now) {
  const got = state.achievements || {};
  const ids = [];
  const entries = [];
  ACHIEVEMENTS.forEach(a => {
    if (got[a.id] || !achievementMet(a.id, state, now)) return;
    ids.push(a.id);
    if (a.xp > 0 && !hasKey(state, 'ach:' + a.id)) entries.push(entry('ach:' + a.id, now, a.xp, 'Achievement: ' + a.name));
  });
  return { ids, entries };
}

// ---------- banner codes (friend sharing without a server) ----------
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function utf8Encode(str) {
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const d = str.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}
function utf8Decode(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i];
    let c, n;
    if (b < 0x80) { c = b; n = 1; }
    else if ((b & 0xe0) === 0xc0) { c = b & 31; n = 2; }
    else if ((b & 0xf0) === 0xe0) { c = b & 15; n = 3; }
    else if ((b & 0xf8) === 0xf0) { c = b & 7; n = 4; }
    else throw new Error('bad text');
    if (i + n > bytes.length) throw new Error('bad text');
    for (let j = 1; j < n; j++) {
      if ((bytes[i + j] & 0xc0) !== 0x80) throw new Error('bad text');
      c = (c << 6) | (bytes[i + j] & 63);
    }
    s += String.fromCodePoint(c);
    i += n;
  }
  return s;
}
function b64urlEncode(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    if (i + 1 < bytes.length) s += B64[(n >> 6) & 63];
    if (i + 2 < bytes.length) s += B64[n & 63];
  }
  return s;
}
function b64urlDecode(str) {
  const out = [];
  let buf = 0, bits = 0;
  for (const ch of str) {
    const v = B64.indexOf(ch);
    if (v < 0) throw new Error('bad characters');
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); }
  }
  return out;
}
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

function makeBanner(state, now) {
  const xp = totalXp(state);
  return {
    id: state.profile.id, name: state.profile.name, cls: state.profile.cls,
    xp, level: levelFromXp(xp), weekXp: weeklyXp(state, now),
    streak: streak(state, dayKey(new Date(now))), workouts: finishedWorkouts(state).length, updatedAt: now,
  };
}

function encodeBanner(obj) {
  const payload = b64urlEncode(utf8Encode(JSON.stringify({
    id: obj.id, n: obj.name, c: obj.cls, x: obj.xp, l: obj.level, w: obj.weekXp, s: obj.streak, k: obj.workouts, u: obj.updatedAt,
  })));
  return 'EMB1.' + payload + '.' + fnv1a(payload);
}

function decodeBanner(str, ownId) {
  const s = String(str || '').replace(/\s+/g, '');
  const parts = s.split('.');
  if (parts.length !== 3 || parts[0] !== 'EMB1') throw new Error('That is not an Emberfall banner code.');
  if (fnv1a(parts[1]) !== parts[2]) throw new Error('This banner code is damaged. Ask your friend to copy it again.');
  let o;
  try { o = JSON.parse(utf8Decode(b64urlDecode(parts[1]))); } catch (e) { throw new Error('This banner code is damaged. Ask your friend to copy it again.'); }
  const need = ['id', 'n', 'c', 'x', 'w', 's', 'k', 'u'];
  if (!o || need.some(k => o[k] === undefined)) throw new Error('This banner code is missing details.');
  if (typeof o.id !== 'string' || typeof o.n !== 'string' || !CLASSES[o.c]) throw new Error('This banner code is missing details.');
  if (ownId && o.id === ownId) throw new Error('That is your own banner. Share it with a friend and paste theirs here.');
  const xp = Math.max(0, Math.round(num(o.x, 0)));
  return {
    id: o.id.slice(0, 40), name: o.n.slice(0, 40) || 'Unknown hero', cls: o.c,
    xp, level: levelFromXp(xp), weekXp: Math.max(0, Math.round(num(o.w, 0))),
    streak: Math.max(0, Math.round(num(o.s, 0))), workouts: Math.max(0, Math.round(num(o.k, 0))), updatedAt: num(o.u, 0),
  };
}

// ---------- rivals and leaderboard ----------
function hash01(str) { return parseInt(fnv1a(str), 36) / 4294967296; }

function rivalStats(rival, now, sinceMs) {
  const startDay = dayKey(new Date(sinceMs));
  const today = dayKey(new Date(now));
  const weekStart = weekStartKey(new Date(now));
  let xp = rival.start, week = 0, k = startDay, guard = 0;
  const active = [];
  while (k <= today && guard < 3650) {
    const h = hash01(rival.id + k);
    const on = h > 0.25;
    const gain = on ? Math.round(rival.perDay * (0.5 + h)) : 0;
    xp += gain;
    if (k >= weekStart) week += gain;
    active.push(on);
    k = addDays(k, 1); guard++;
  }
  let st = 0;
  for (let i = active.length - 1; i >= 0 && active[i]; i--) st++;
  return { id: rival.id, name: rival.name, cls: rival.cls, xp, level: levelFromXp(xp), weekXp: week, streak: st, workouts: Math.round(xp / 90) };
}

function leaderboard(state, tab, now) {
  const me = makeBanner(state, now);
  const wkStart = weekStartDate(new Date(now)).getTime();
  const rows = [Object.assign({}, me, { isMe: true })];
  (state.friends || []).forEach(f => rows.push(Object.assign({}, f, { isFriend: true, weekXp: f.updatedAt >= wkStart ? f.weekXp : 0 })));
  if (!state.settings || state.settings.rivals !== false) {
    const since = state.profile && state.profile.createdAt ? state.profile.createdAt : now;
    RIVALS.forEach(r => rows.push(Object.assign(rivalStats(r, now, since), { isRival: true })));
  }
  const key = tab === 'week' ? 'weekXp' : tab === 'streak' ? 'streak' : 'xp';
  rows.sort((a, b) => (b[key] - a[key]) || (b.xp - a.xp) || (a.isMe ? -1 : b.isMe ? 1 : 0));
  return rows;
}

// ---------- input cleaning ----------
function cleanProfile(p) {
  return Object.assign({}, p, {
    age: clamp(Math.round(num(p.age, 30)), 13, 90),
    heightCm: clamp(num(p.heightCm, 170), 120, 230),
    weightKg: clamp(num(p.weightKg, 70), 30, 300),
    daysPerWeek: clamp(Math.round(num(p.daysPerWeek, 3)), 2, 6),
    name: String(p.name || 'Hero').trim().slice(0, 24) || 'Hero',
  });
}
