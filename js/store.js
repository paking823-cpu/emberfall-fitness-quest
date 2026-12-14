/* Emberfall: saving to this browser (localStorage) and game actions that award XP. */
'use strict';

const Store = (() => {
  const KEY = 'emberfall.v1';
  let state = null;

  function blank() {
    return {
      v: SCHEMA_VERSION, profile: null, targets: null, weightLog: [], plan: null, planCursor: 0,
      customExercises: [], workouts: [], activeWorkout: null, food: {}, customFoods: [],
      xpLedger: [], achievements: {}, friends: [], chat: [],
      settings: { muted: false, rivals: true, restSec: 90, apiKey: '', useClaude: false, reducedMotion: false },
    };
  }
  function migrate(s) {
    const out = Object.assign(blank(), s || {});
    out.settings = Object.assign(blank().settings, (s && s.settings) || {});
    out.v = SCHEMA_VERSION;
    return out;
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      state = raw ? migrate(JSON.parse(raw)) : blank();
    } catch (e) { state = blank(); }
    return state;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (e) { UI.toast('Could not save: this browser\'s storage is full. Export a backup in your profile.'); return false; }
  }
  function update(fn) {
    fn(state);
    if (state.chat.length > 100) state.chat = state.chat.slice(-100);
    save();
    return state;
  }
  function exportJson() {
    const copy = JSON.parse(JSON.stringify(state));
    copy.settings.apiKey = '';
    copy.settings.useClaude = false;
    return JSON.stringify(copy, null, 1);
  }
  function importJson(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { throw new Error('That file is not an Emberfall backup.'); }
    if (!o || !o.profile || !Array.isArray(o.xpLedger)) throw new Error('That file is not an Emberfall backup.');
    const key = state && state.settings ? state.settings.apiKey : '';
    state = migrate(o);
    if (key) state.settings.apiKey = key;
    save();
  }
  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    state = blank();
  }
  return { load, save, update, get: () => state, exportJson, importJson, reset, blank };
})();

/* Game actions: change state, give XP once, then queue the celebrations. */
const Game = (() => {
  function now() { return Date.now(); }
  function today() { return dayKey(new Date()); }

  // Run a change. `fn(s, queue)` may push XP entries to s.xpLedger and items to queue.
  function act(fn, opts) {
    const s = Store.get();
    const before = totalXp(s);
    const lvlBefore = levelFromXp(before);
    const queue = [];
    Store.update(st => {
      fn(st, queue);
      for (let i = 0; i < 4; i++) {
        const r = checkAchievements(st, now());
        if (!r.ids.length) break;
        r.ids.forEach(id => { st.achievements[id] = now(); queue.push({ type: 'achieve', id }); });
        st.xpLedger.push(...r.entries);
      }
    });
    const after = totalXp(Store.get());
    const lvlAfter = levelFromXp(after);
    const out = [];
    const fin = queue.filter(q => q.type === 'finish');
    out.push(...fin);
    if (lvlAfter > lvlBefore) {
      out.push({ type: 'level', level: lvlAfter });
      if (rankIndex(lvlAfter) > rankIndex(lvlBefore)) out.push({ type: 'rank', rank: rankForLevel(lvlAfter), level: lvlAfter });
    }
    out.push(...queue.filter(q => q.type === 'achieve'));
    if (after > before && !(opts && opts.quiet)) UI.floatXp(after - before);
    App.refreshChrome();
    if (out.length) UI.celebrate(out);
    return after - before;
  }

  function daily(st, key) { st.xpLedger.push(...awardDaily(st, key, now())); }

  function finishWorkout() {
    let summary = null;
    act((st, q) => {
      const w = st.activeWorkout;
      if (!w) return;
      w.entries = w.entries.filter(en => en.sets.some(x => x.done)).map(en => Object.assign({}, en, { sets: en.sets.filter(x => x.done) }));
      w.finishedAt = now();
      delete w.restEndsAt;
      const prior = finishedWorkouts(st);
      w.prs = detectPRs(w, prior, st);
      st.workouts.push(w);
      st.activeWorkout = null;
      if (w.dayId && st.plan) {
        const i = st.plan.days.findIndex(d => d.id === w.dayId);
        if (i >= 0) st.planCursor = i + 1;
      }
      const e = awardWorkout(st, w, now());
      st.xpLedger.push(...e);
      daily(st, dayKey(new Date(w.finishedAt)));
      summary = { type: 'finish', id: w.id, name: w.name, xp: e.length ? e[0].amount : 0, sets: workoutSetCount(w), volume: workoutVolume(w), prs: w.prs.length, mins: Math.max(1, Math.round((w.finishedAt - w.startedAt) / 60000)) };
      q.push(summary);
    });
    return summary;
  }

  function deleteWorkout(id) {
    Store.update(st => {
      st.workouts = st.workouts.filter(w => w.id !== id);
      st.xpLedger = st.xpLedger.filter(e => e.key !== 'wk:' + id);
      // Recompute records from the history that remains.
      const ws = finishedWorkouts(st);
      ws.forEach((w, i) => { w.prs = detectPRs(w, ws.slice(0, i), st); });
      st.xpLedger = st.xpLedger.filter(e => !(e.key.indexOf('streak:') === 0 && !activityDays(st).has(e.day)));
    });
    App.refreshChrome();
  }

  function addFood(key, item) {
    return act(st => {
      if (!st.food[key]) st.food[key] = { items: [], water: 0 };
      st.food[key].items.push(item);
      st.xpLedger.push(...awardMeal(st, item, key, now()));
      daily(st, key);
    });
  }
  function editFood(key, id, patch) {
    act(st => {
      const it = (st.food[key] || { items: [] }).items.find(x => x.id === id);
      if (it) Object.assign(it, patch);
      st.xpLedger = reconcileDay(st, key);
      daily(st, key);
    }, { quiet: false });
  }
  function deleteFood(key, id) {
    Store.update(st => {
      if (!st.food[key]) return;
      st.food[key].items = st.food[key].items.filter(x => x.id !== id);
      st.xpLedger = st.xpLedger.filter(e => e.key !== 'meal:' + id);
      st.xpLedger = reconcileDay(st, key);
    });
    App.refreshChrome();
  }
  function setWater(key, n) {
    act(st => {
      if (!st.food[key]) st.food[key] = { items: [], water: 0 };
      st.food[key].water = clamp(n, 0, 12);
    }, { quiet: true });
  }

  function logWeight(kg) {
    act(st => {
      const k = today();
      st.weightLog = st.weightLog.filter(x => x.date !== k);
      st.weightLog.push({ date: k, kg });
      st.weightLog.sort((a, b) => a.date < b.date ? -1 : 1);
      st.profile.weightKg = kg;
      st.targets = targets(st.profile);
    }, { quiet: true });
  }

  function addFriend(f) {
    let updated = false;
    act(st => {
      const i = st.friends.findIndex(x => x.id === f.id);
      if (i >= 0) { st.friends[i] = f; updated = true; } else st.friends.push(f);
    });
    return updated;
  }

  return { act, finishWorkout, deleteWorkout, addFood, editFood, deleteFood, setWater, logWeight, addFriend, today, now };
})();

function uid(prefix) { return (prefix || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
