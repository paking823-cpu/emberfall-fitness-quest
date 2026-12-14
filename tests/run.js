/* Emberfall logic tests. Run from the Fitness Quest folder:
   /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc tests/run.js */
load('js/data.js');
load('js/logic.js');
load('js/coach.js');

let failed = 0, passed = 0;
function test(name, fn) {
  try { fn(); passed++; print('PASS ' + name); }
  catch (e) { failed++; print('FAIL ' + name + ': ' + e.message); }
}
function eq(a, b, msg) { if (a !== b) throw new Error((msg || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(c, msg) { if (!c) throw new Error(msg || 'not true'); }
function near(a, b, tol, msg) { if (Math.abs(a - b) > tol) throw new Error((msg || '') + ' expected ~' + b + ' got ' + a); }
function throws(fn, msg) { let t = false; try { fn(); } catch (e) { t = true; } if (!t) throw new Error(msg || 'did not throw'); }

const NOW = new Date(2026, 11, 10, 15, 0, 0).getTime(); // Thu 10 Dec 2026, 3 pm local
const MALE = { id: 'me1', name: 'Aria', cls: 'warrior', sex: 'male', age: 30, heightCm: 180, weightKg: 80, goal: 'muscle', activity: 'moderate', experience: 'some', equipment: 'gym', daysPerWeek: 4, units: 'metric', createdAt: NOW - 10 * DAY_MS };
const FEMALE = { sex: 'female', age: 30, heightCm: 165, weightKg: 65, goal: 'general', activity: 'moderate' };

function freshState(profile) {
  const p = Object.assign({}, MALE, profile || {});
  return {
    v: 1, profile: p, targets: targets(p), plan: generatePlan(p, NOW), planCursor: 0, weightLog: [{ date: '2026-12-01', kg: p.weightKg }],
    customExercises: [], workouts: [], activeWorkout: null, food: {}, customFoods: [], xpLedger: [], achievements: {},
    friends: [], chat: [], settings: { muted: false, rivals: true, restSec: 90, apiKey: '', useClaude: false },
  };
}
function wk(id, at, entries) { return { id, name: 'Test', startedAt: at - 3600000, finishedAt: at, entries, prs: [] }; }
function sets(w, reps, n) { const a = []; for (let i = 0; i < n; i++) a.push({ w, reps, done: true }); return a; }

// ----- nutrition -----
test('bmr_male', () => eq(bmr(MALE), 1780));
test('bmr_female', () => eq(bmr(FEMALE), 1370.25));
test('targets_muscle', () => {
  const t = targets(MALE);
  eq(t.tdee, 2759, 'tdee'); eq(t.kcal, 3030, 'kcal'); eq(t.protein, 144, 'protein'); eq(t.fat, 84, 'fat'); eq(t.carbs, 424, 'carbs');
});
test('targets_lose', () => {
  const t = targets(Object.assign({}, MALE, { goal: 'lose' }));
  eq(t.kcal, 2210); eq(t.protein, 160);
});
test('targets_floor', () => {
  const t = targets({ sex: 'female', age: 60, heightCm: 150, weightKg: 45, activity: 'sedentary', goal: 'lose' });
  eq(t.kcal, 1200); eq(t.floorApplied, true);
});
test('units_roundtrip', () => {
  near(lbToKg(kgToLb(80)), 80, 0.01);
  near(ftInToCm(5, 11), 180.3, 0.1);
  eq(dispW(100, 'imperial'), 220.5);
  eq(fmtWeight(62.5, 'metric'), '62.5 kg');
});

// ----- plan -----
test('plan_all_combos', () => {
  let n = 0;
  [2, 3, 4, 5, 6].forEach(d => ['gym', 'dumbbells', 'body'].forEach(eqp => Object.keys(GOALS).forEach(g => ['new', 'some', 'vet'].forEach(x => {
    const p = Object.assign({}, MALE, { daysPerWeek: d, equipment: eqp, goal: g, experience: x });
    const plan = generatePlan(p, NOW);
    eq(plan.days.length, d, 'days');
    const ids = new Set();
    plan.days.forEach(day => {
      ok(!ids.has(day.id), 'unique day id'); ids.add(day.id);
      const seen = new Set();
      ok(day.items.length >= 4, day.name + ' has ' + day.items.length + ' items');
      day.items.forEach(it => {
        const ex = getEx(it.exId);
        ok(ex, 'exists ' + it.exId);
        ok(EQUIP_ALLOWED[eqp].includes(ex.equip), it.exId + ' not allowed for ' + eqp);
        ok(!seen.has(it.exId), 'duplicate ' + it.exId + ' in ' + day.name + ' ' + eqp); seen.add(it.exId);
      });
      n++;
    });
  }))));
  ok(n > 0);
});
test('plan_strength_gym', () => {
  const plan = generatePlan(Object.assign({}, MALE, { goal: 'strength', daysPerWeek: 4 }), NOW);
  const first = plan.days[0].items[0];
  eq(first.exId, 'bench'); eq(first.sets, 5); eq(first.reps, 5);
});
test('plan_beginner_sets', () => {
  const plan = generatePlan(Object.assign({}, MALE, { experience: 'new', goal: 'muscle' }), NOW);
  eq(plan.days[0].items[0].sets, 3);
});
test('plan_cardio', () => {
  const lose = generatePlan(Object.assign({}, MALE, { goal: 'lose' }), NOW);
  lose.days.forEach(d => { const c = d.items.find(i => i.minutes); ok(c, 'cardio on ' + d.name); eq(c.minutes, 20); });
  const mus = generatePlan(MALE, NOW);
  mus.days.forEach(d => ok(!d.items.some(i => i.minutes), 'no cardio'));
});

// ----- levels -----
test('level_curve', () => {
  eq(levelFromXp(0), 1); eq(levelFromXp(99), 1); eq(levelFromXp(100), 2); eq(levelFromXp(300), 3); eq(levelFromXp(4500), 10);
});
test('ranks', () => { eq(rankForLevel(1), 'Recruit'); eq(rankForLevel(4), 'Squire'); eq(rankForLevel(55), 'Legend of Emberfall'); });

// ----- PRs and XP -----
test('pr_detect', () => {
  const s = freshState();
  const w1 = wk('w1', NOW - 2 * DAY_MS, [{ exId: 'bench', sets: sets(60, 5, 3) }]);
  eq(detectPRs(w1, [], s).length, 0, 'first time');
  const w2 = wk('w2', NOW - DAY_MS, [{ exId: 'bench', sets: sets(62.5, 5, 3) }]);
  const prs = detectPRs(w2, [w1], s).map(p => p.type).sort().join(',');
  eq(prs, 'e1rm,weight');
  const w3 = wk('w3', NOW, [{ exId: 'bench', sets: sets(62.5, 5, 3) }]);
  eq(detectPRs(w3, [w1, w2], s).length, 0, 'repeat');
});
test('xp_idempotent', () => {
  const s = freshState();
  const w = wk('w1', NOW, [{ exId: 'bench', sets: sets(60, 5, 3) }]);
  s.workouts.push(w);
  s.xpLedger.push(...awardWorkout(s, w, NOW));
  eq(awardWorkout(s, w, NOW).length, 0);
  eq(totalXp(s), 50 + 9);
});
test('xp_meal_cap', () => {
  [['warrior', 25], ['druid', 30]].forEach(([cls, want]) => {
    const s = freshState({ cls });
    const key = dayKey(new Date(NOW));
    s.food[key] = { items: [], water: 0 };
    for (let i = 0; i < 7; i++) {
      const it = { id: 'f' + i, meal: 'lunch', name: 'Egg', kcal: 72, p: 6, c: 0, f: 5, qty: 1 };
      s.food[key].items.push(it);
      s.xpLedger.push(...awardMeal(s, it, key, NOW));
    }
    eq(totalXp(s), want, cls);
  });
});
test('xp_perk_warrior', () => {
  const w = wk('w9', NOW, [{ exId: 'bench', sets: sets(60, 5, 1) }]);
  w.prs = [{ exId: 'bench', type: 'weight', value: 60 }];
  eq(awardWorkout(freshState({ cls: 'warrior' }), w, NOW)[0].parts.pr, 24);
  eq(awardWorkout(freshState({ cls: 'ranger' }), w, NOW)[0].parts.pr, 20);
});
test('meal_delete_reconciles', () => {
  const s = freshState();
  const key = dayKey(new Date(NOW));
  s.food[key] = { items: [{ id: 'a', meal: 'lunch', name: 'Big', kcal: 1500, p: 150, c: 0, f: 0, qty: 1 }, { id: 'b', meal: 'dinner', name: 'Big', kcal: 1500, p: 0, c: 0, f: 0, qty: 1 }], water: 0 };
  s.xpLedger.push(...awardDaily(s, key, NOW));
  ok(s.xpLedger.some(e => e.key === 'kcal:' + key), 'kcal awarded');
  ok(s.xpLedger.some(e => e.key === 'prot:' + key), 'protein awarded');
  s.food[key].items = s.food[key].items.filter(i => i.id !== 'a');
  s.xpLedger = reconcileDay(s, key);
  ok(!s.xpLedger.some(e => e.key === 'kcal:' + key), 'kcal removed');
  ok(!s.xpLedger.some(e => e.key === 'prot:' + key), 'protein removed');
});

// ----- streaks and dates -----
test('streak', () => {
  const today = dayKey(new Date(NOW));
  const s = freshState();
  [0, 1, 2].forEach(d => { s.food[addDays(today, -d)] = { items: [{ id: 'x' + d, kcal: 1, qty: 1 }], water: 0 }; });
  eq(streak(s, today), 3, 'ending today');
  eq(streak(s, addDays(today, 1)), 3, 'ending yesterday');
  eq(streak(s, addDays(today, 3)), 0, 'gap');
});
test('daykey_local', () => {
  eq(dayKey(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
  eq(weekStartKey(new Date(2026, 0, 11, 12)), '2026-01-05');
  eq(weekStartKey(new Date(2026, 0, 5, 0, 1)), '2026-01-05');
});

// ----- banners and rivals -----
test('banner_roundtrip', () => {
  const b = { id: 'abc', name: 'Zoë ☀ 🐉', cls: 'druid', xp: 1234, level: levelFromXp(1234), weekXp: 300, streak: 4, workouts: 12, updatedAt: NOW };
  const back = decodeBanner(encodeBanner(b));
  eq(JSON.stringify(back), JSON.stringify(b));
});
test('banner_tamper', () => {
  const code = encodeBanner({ id: 'abc', name: 'Bo', cls: 'ranger', xp: 10, level: 1, weekXp: 0, streak: 0, workouts: 0, updatedAt: NOW });
  const i = 8;
  const bad = code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1);
  throws(() => decodeBanner(bad), 'tampered');
  throws(() => decodeBanner('hello world'), 'garbage');
  throws(() => decodeBanner(code, 'abc'), 'own code');
});
test('rivals_deterministic', () => {
  const r = RIVALS[0];
  const a = rivalStats(r, NOW, NOW - 5 * DAY_MS), b = rivalStats(r, NOW, NOW - 5 * DAY_MS);
  eq(a.xp, b.xp);
  ok(rivalStats(r, NOW + 3 * DAY_MS, NOW - 5 * DAY_MS).xp > a.xp, 'grows');
});
test('leaderboard_sort', () => {
  const s = freshState();
  s.friends.push({ id: 'f1', name: 'Bo', cls: 'ranger', xp: 999, level: 4, weekXp: 120, streak: 9, workouts: 5, updatedAt: NOW });
  ['week', 'all', 'streak'].forEach(tab => {
    const rows = leaderboard(s, tab, NOW);
    const k = tab === 'week' ? 'weekXp' : tab === 'streak' ? 'streak' : 'xp';
    for (let i = 1; i < rows.length; i++) ok(rows[i - 1][k] >= rows[i][k], tab + ' sorted');
    ok(rows.some(r => r.isMe), 'me present');
    eq(rows.filter(r => r.isRival).length, RIVALS.length);
  });
  s.settings.rivals = false;
  eq(leaderboard(s, 'all', NOW).filter(r => r.isRival).length, 0);
});

// ----- coach -----
test('coach_intents', () => {
  eq(matchIntent("what's my workout today"), 'workout');
  eq(matchIntent('how many calories left'), 'calories');
  eq(matchIntent('my knee hurts'), 'pain');
  eq(matchIntent('swap for bench press'), 'substitute');
  eq(matchIntent('what should I eat'), 'meal');
  eq(matchIntent('blorp zzz'), 'fallback');
  const s = freshState({ equipment: 'body' });
  const pain = coachReply('my knee hurts', s, NOW);
  ok(pain.text.indexOf('professional') >= 0, 'pain mentions professional');
  const sub = coachReply('swap for bench press', s, NOW);
  eq(sub.data.exId, 'bench');
  ok(sub.data.alts.length > 0, 'has alternatives');
  sub.data.alts.forEach(id => ok(EQUIP_ALLOWED.body.includes(getEx(id).equip), id + ' allowed'));
  const meal = coachReply('what should I eat', s, NOW);
  const rem = s.targets.kcal;
  meal.data.foods.forEach(n => ok(FOODS.find(f => f.name === n).kcal <= rem, n + ' fits'));
  ok(coachReply('blorp zzz', s, NOW).chips.length > 0, 'fallback chips');
});
test('coach_uses_data', () => {
  const s = freshState();
  const key = dayKey(new Date(NOW));
  s.food[key] = { items: [{ id: 'a', meal: 'lunch', name: 'Chicken breast, cooked', kcal: 165, p: 31, c: 0, f: 4, qty: 2 }], water: 0 };
  const r = coachReply('how many calories do I have left?', s, NOW);
  eq(r.data.remaining, 3030 - 330);
  ok(r.text.indexOf('2700 kcal left') >= 0, r.text);
  const w = coachReply('what is my workout today', s, NOW);
  ok(w.text.indexOf('Upper: Shieldwall') >= 0, 'names plan day');
});
test('system_prompt', () => {
  const s = freshState();
  const key = dayKey(new Date(NOW));
  s.food[key] = { items: [{ id: 'a', meal: 'lunch', name: 'Egg', kcal: 72, p: 6, c: 0, f: 5, qty: 3 }], water: 0 };
  const sp = buildSystemPrompt(s, NOW);
  ['Aria', 'build muscle', '3030 kcal', 'eaten 216 kcal'].forEach(x => ok(sp.indexOf(x) >= 0, 'has ' + x));
});
test('achievements', () => {
  const s = freshState();
  const w = wk('w1', NOW, [{ exId: 'bench', sets: sets(60, 5, 3) }]);
  s.workouts.push(w);
  const r = checkAchievements(s, NOW);
  ok(r.ids.indexOf('first_blood') >= 0, 'first battle');
  s.achievements.first_blood = NOW;
  ok(checkAchievements(s, NOW).ids.indexOf('first_blood') < 0, 'not twice');
});

print('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) throw new Error(failed + ' test(s) failed');
