/* Emberfall: the Hall (home screen). */
'use strict';

Views.hall = (() => {
  function render(root) {
    const s = Store.get();
    const p = s.profile;
    const now = Date.now();
    const key = Game.today();
    const xp = totalXp(s);
    const lp = levelProgress(xp);
    const st = streak(s, key);
    const day = nextPlanDay(s);
    const tot = foodTotals(s, key);
    const tg = s.targets;
    const left = tg.kcal - tot.kcal;
    const water = foodDay(s, key).water || 0;
    const workedToday = finishedWorkouts(s).some(w => dayKey(new Date(w.finishedAt)) === key);
    const nextRank = RANKS[rankIndex(lp.level) + 1];

    const quests = [
      [tot.count > 0, 'Log a meal', '+5'],
      [workedToday, 'Win a battle (finish a workout)', '+50'],
      [proteinHit(s, key), 'Reach ' + tg.protein + ' g protein', '+20'],
      [kcalHit(s, key), 'Land within 10% of ' + tg.kcal + ' kcal', '+20'],
      [water >= 8, 'Drink 8 cups of water', 'badge'],
    ];

    // XP earned per day this week, Monday first.
    const ws = weekStartKey(new Date(now));
    const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
    const perDay = days.map(k => s.xpLedger.filter(e => dayKey(new Date(e.at)) === k).reduce((a, e) => a + e.amount, 0));
    const maxDay = Math.max(60, ...perDay);
    const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

    root.innerHTML =
      '<section class="panel"><div class="hero">' + UI.crest(p.cls, 70) +
      '<div class="grow"><div class="title ellipsis">' + esc(p.name) + '</div>' +
      '<div class="rank">Level ' + lp.level + ' ' + esc(rankForLevel(lp.level)) + ' · ' + CLASSES[p.cls].name + '</div>' +
      '<div class="xpbar" style="height:9px;margin-top:6px"><i style="width:' + Math.round(lp.pct * 100) + '%"></i></div>' +
      '<div class="row between tiny muted" style="margin-top:3px"><span>' + lp.into + ' / ' + lp.need + ' XP</span>' +
      (st ? '<span class="flame live">' + UI.icon('flame') + st + '-day streak</span>' : '<span>No streak yet</span>') + '</div></div></div>' +
      (nextRank ? '<p class="tiny faint" style="margin:8px 0 0">Next rank: ' + esc(nextRank[1]) + ' at level ' + nextRank[0] + '.</p>' : '') + '</section>' +

      (s.activeWorkout
        ? '<section class="banner-resume"><div class="grow"><b class="head">Battle in progress</b><div class="small muted">' + esc(s.activeWorkout.name) + '</div></div><button class="btn primary" data-go="battle">Resume</button></section>'
        : '') +

      '<section class="panel"><div class="panel-head"><h2>Today\'s quest</h2><span class="tag">' + esc(GOALS[p.goal].label) + '</span></div>' +
      (day
        ? '<div class="head" style="font-size:17px">' + esc(day.name) + '</div><div class="small muted" style="margin:4px 0 10px">' +
          day.items.map(it => esc(getEx(it.exId, s).name) + (it.minutes ? ' ' + it.minutes + ' min' : ' ' + it.sets + '×' + it.reps)).join(' · ') + '</div>' +
          (workedToday ? '<p class="small good">You already won a battle today. Rest is part of the quest, or fight again.</p>' : '') +
          '<button class="btn primary block" data-start="' + esc(day.id) + '">' + UI.icon('battle') + (s.activeWorkout ? 'Resume battle' : 'Begin battle') + '</button>'
        : '<p>No plan yet.</p>') + '</section>' +

      '<section class="panel"><div class="panel-head"><h2>Rations</h2><button class="linkbtn" data-go="feast">Open Feast</button></div>' +
      '<div class="row" style="gap:14px">' +
      UI.ring(tot.kcal / tg.kcal, 104, 10, left < 0 ? '#c4453a' : '#5fa04a', '<b>' + Math.abs(left) + '</b><small>' + (left < 0 ? 'kcal over' : 'kcal left') + '</small>') +
      '<div class="grow">' + UI.mbar('Protein', tot.p, tg.protein, '#e0662f') + UI.mbar('Carbs', tot.c, tg.carbs, '#d9b44a') + UI.mbar('Fat', tot.f, tg.fat, '#5b8fc9') + '</div></div></section>' +

      '<section class="panel"><h2 style="margin-bottom:6px">Daily quests</h2>' +
      quests.map(q => '<div class="quest' + (q[0] ? ' done' : '') + '"><span class="box">' + (q[0] ? UI.icon('check') : '') + '</span><span class="txt">' + esc(q[1]) + '</span><span class="xp">' + (q[2] === 'badge' ? 'Badge' : q[2] + ' XP') + '</span></div>').join('') +
      '</section>' +

      '<section class="panel"><div class="panel-head"><h2>This week</h2><span class="small gold">' + weeklyXp(s, now) + ' XP</span></div>' +
      '<div class="weekbars" aria-label="XP earned each day this week">' + days.map((k, i) =>
        '<div class="' + (k === key ? 'today' : '') + '"><span class="tiny faint">' + (perDay[i] || '') + '</span><div class="b' + (perDay[i] ? ' on' : '') + '" style="height:' + Math.max(4, perDay[i] / maxDay * 52) + 'px"></div><small>' + letters[i] + '</small></div>').join('') + '</div></section>' +

      '<section class="panel"><div class="panel-head"><h2>Achievements</h2><span class="small muted">' + Object.keys(s.achievements).length + ' / ' + ACHIEVEMENTS.length + '</span></div>' +
      '<div class="achgrid">' + ACHIEVEMENTS.map(a => '<button class="ach' + (s.achievements[a.id] ? ' got' : '') + '" data-ach="' + a.id + '" aria-label="' + esc(a.name + ': ' + a.desc + (s.achievements[a.id] ? ' (earned)' : '')) + '">' + UI.achIcon(a.id) + '<span>' + esc(a.name) + '</span></button>').join('') + '</div></section>' +

      '<section class="panel row" style="gap:12px"><div class="orb" style="width:42px;height:42px"></div><div class="grow small">Questions about training or food? The Sage knows your stats.</div><button class="btn sm" data-go="sage">Ask</button></section>';

    root.querySelectorAll('[data-start]').forEach(b => b.onclick = () => { Views.battle.start(b.dataset.start); });
    root.querySelectorAll('[data-ach]').forEach(b => b.onclick = () => {
      const a = ACHIEVEMENTS.find(x => x.id === b.dataset.ach);
      const got = s.achievements[a.id];
      UI.toast(a.name + ': ' + a.desc + (got ? ' (earned ' + UI.fmtDate(dayKey(new Date(got))) + ')' : a.xp ? ' (+' + a.xp + ' XP)' : ''));
    });
  }
  return { render };
})();
