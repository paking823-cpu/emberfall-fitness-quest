/* Emberfall: Battle (workout tracking): plan, live session, rest timer, history, exercise records. */
'use strict';

Views.battle = (() => {
  let tab = 'plan';
  let ticker = null;
  let restRang = false;
  const MUSCLE_COLORS = { legs: '#c0532f', hamstrings: '#b5651d', glutes: '#a0522d', calves: '#8b5a2b', chest: '#c9a227', shoulders: '#d9b44a', back: '#4f8a3a', arms: '#3b8a7c', core: '#5b8fc9', 'full body': '#9b6fc9', cardio: '#e0662f' };

  function units() { return Store.get().profile.units; }
  function wu() { return weightUnit(units()); }

  // ---------- starting ----------
  function makeEntry(s, exId, target) {
    const ex = getEx(exId, s);
    const t = target || { sets: 3, reps: ex.kind === 'c' ? 0 : 10 };
    const last = lastSetsFor(s, exId);
    const n = t.sets || 3;
    const sets = [];
    if (ex.kind === 'c') {
      for (let i = 0; i < n; i++) sets.push({ min: t.minutes || (last && last[0] ? last[0].min : '') || '', km: '', done: false });
    } else {
      const sug = suggestWeight(s, exId, t.reps, units());
      for (let i = 0; i < n; i++) {
        const prev = last && (last[i] || last[last.length - 1]);
        sets.push({ w: sug != null ? sug : prev && prev.w ? prev.w : '', reps: t.reps || (prev ? prev.reps : ''), done: false });
      }
    }
    return { exId, target: t, sets };
  }

  function start(dayId) {
    const s = Store.get();
    if (!s.activeWorkout) {
      const day = s.plan && s.plan.days.find(d => d.id === dayId);
      Store.update(st => {
        st.activeWorkout = {
          id: uid('w'), dayId: day ? day.id : null, name: day ? day.name : 'Free battle', startedAt: Date.now(), finishedAt: null,
          entries: day ? day.items.map(it => makeEntry(st, it.exId, { sets: it.sets, reps: it.reps, minutes: it.minutes })) : [], prs: [],
        };
      });
      Sfx.play('open');
    }
    if (location.hash !== '#battle') location.hash = 'battle'; else App.render();
  }

  // ---------- live session ----------
  function prevBest(s, exId) { return bestsBefore(exId, finishedWorkouts(s)); }

  function setIsRecord(s, ex, set, best) {
    if (!set.done || !best.any) return false;
    if (ex.kind === 'c') return Number(set.min) > best.min || Number(set.km) > best.km;
    if (ex.kind === 'b' && !Number(set.w)) return Number(set.reps) > best.reps;
    return Number(set.w) > best.weight || e1rm(Number(set.w), Number(set.reps)) > best.e1rm;
  }

  function entryHtml(s, en, i) {
    const ex = getEx(en.exId, s);
    if (!ex) return '';
    const last = lastSetsFor(s, en.exId);
    const best = prevBest(s, en.exId);
    const isC = ex.kind === 'c';
    const t = en.target || {};
    const planTxt = isC ? (t.minutes ? 'Plan: ' + t.minutes + ' min' : '') : t.reps ? 'Plan: ' + (t.sets || en.sets.length) + ' × ' + t.reps : '';
    let lastTxt = '';
    if (last) lastTxt = 'Last: ' + last.map(x => isC ? (x.min || 0) + ' min' + (x.km ? ' ' + x.km + ' km' : '') : (x.w ? dispW(x.w, units()) + '×' : '') + x.reps).join(', ');
    const sug = !isC && t.reps ? suggestWeight(s, en.exId, t.reps, units()) : null;
    const lastTop = last && !isC ? Math.max(...last.map(x => Number(x.w) || 0)) : 0;
    const hint = sug && lastTop && sug > lastTop ? ' · try ' + dispW(sug, units()) + ' ' + wu() : '';

    return '<section class="panel exblock" data-entry="' + i + '">' +
      '<div class="row between"><div class="grow"><div class="exname">' + esc(ex.name) + '</div><div class="tiny muted">' + esc(ex.muscle) + (planTxt ? ' · ' + planTxt : '') + '</div>' +
      (lastTxt ? '<div class="tiny faint">' + esc(lastTxt) + '<span class="gold">' + hint + '</span></div>' : '<div class="tiny faint">First time: pick a weight you can lift with good form.</div>') + '</div>' +
      '<button class="iconbtn" style="width:40px;height:40px" data-rm-ex="' + i + '" aria-label="Remove ' + esc(ex.name) + '">' + UI.icon('trash') + '</button></div>' +
      '<div class="setgrid"><span class="h center">Set</span><span class="h">' + (isC ? 'Minutes' : ex.kind === 'b' ? '+' + wu() + ' (opt.)' : wu()) + '</span><span class="h">' + (isC ? 'km (opt.)' : 'Reps') + '</span><span></span>' +
      en.sets.map((x, j) => {
        const rec = setIsRecord(s, ex, x, best);
        const a = isC ? (x.min === '' || x.min == null ? '' : x.min) : (x.w === '' || x.w == null ? '' : dispW(Number(x.w), units()));
        const b = isC ? (x.km === '' || x.km == null ? '' : x.km) : (x.reps === '' || x.reps == null ? '' : x.reps);
        return '<span class="n">' + (j + 1) + '</span>' +
          '<input class="input' + (x.done ? ' done' : '') + '" inputmode="decimal" type="number" step="any" min="0" data-f="' + (isC ? 'min' : 'w') + '" data-e="' + i + '" data-s="' + j + '" value="' + a + '" aria-label="Set ' + (j + 1) + ' ' + (isC ? 'minutes' : 'weight') + '">' +
          '<input class="input" inputmode="decimal" type="number" step="any" min="0" data-f="' + (isC ? 'km' : 'reps') + '" data-e="' + i + '" data-s="' + j + '" value="' + b + '" aria-label="Set ' + (j + 1) + ' ' + (isC ? 'distance' : 'reps') + '">' +
          '<button class="tick" data-tick="' + i + ':' + j + '" aria-pressed="' + !!x.done + '" aria-label="Mark set ' + (j + 1) + ' done">' + UI.icon('check') + '</button>' +
          (rec ? '<span></span><span class="prev"><span class="tag pr">New record</span></span><span></span>' : '');
      }).join('') + '</div>' +
      '<div class="row" style="margin-top:8px"><button class="btn sm ghost" data-add-set="' + i + '">' + UI.icon('plus') + 'Set</button>' +
      (en.sets.length > 1 ? '<button class="btn sm ghost" data-rm-set="' + i + '">' + UI.icon('minus') + 'Set</button>' : '') + '</div></section>';
  }

  function renderSession(root) {
    const s = Store.get();
    const w = s.activeWorkout;
    const done = workoutSetCount(w);
    root.innerHTML =
      '<div class="session-head"><div class="grow"><div class="head ellipsis" style="font-size:17px">' + esc(w.name) + '</div><div class="tiny muted">' + done + ' set' + (done === 1 ? '' : 's') + ' done</div></div>' +
      '<span class="timer" id="sess-time" aria-label="Time in battle">0:00</span></div>' +
      (w.entries.length ? w.entries.map((en, i) => entryHtml(s, en, i)).join('') : UI.emptyState('battle', 'Choose your first exercise', 'Add exercises from the armoury. Your sets and weights are saved as you go.')) +
      '<button class="btn block" data-add-ex style="margin-bottom:12px">' + UI.icon('plus') + 'Add exercise</button>' +
      '<button class="btn primary block" data-finish style="margin-bottom:10px">' + UI.icon('arena') + 'Finish battle</button>' +
      '<button class="btn danger block" data-discard>' + UI.icon('trash') + 'Abandon battle</button>' +
      '<div style="height:84px" aria-hidden="true"></div><div id="rest-slot"></div>';

    root.querySelectorAll('input[data-f]').forEach(inp => inp.addEventListener('input', () => {
      const e = +inp.dataset.e, j = +inp.dataset.s, f = inp.dataset.f;
      Store.update(st => {
        const set = st.activeWorkout.entries[e].sets[j];
        if (inp.value === '') set[f] = '';
        else set[f] = f === 'w' ? inW(inp.value, units()) : Math.max(0, Number(inp.value));
      });
    }));
    root.querySelectorAll('[data-tick]').forEach(b => b.onclick = () => {
      const [e, j] = b.dataset.tick.split(':').map(Number);
      const st0 = Store.get();
      const en = st0.activeWorkout.entries[e];
      const ex = getEx(en.exId, st0);
      const set = en.sets[j];
      if (!set.done) {
        if (ex.kind === 'c' ? !(Number(set.min) > 0) : !(Number(set.reps) > 0)) { UI.toast(ex.kind === 'c' ? 'Enter the minutes first.' : 'Enter the reps first.'); Sfx.play('error'); return; }
      }
      let record = false;
      Store.update(st => {
        const x = st.activeWorkout.entries[e].sets[j];
        x.done = !x.done;
        if (x.done) {
          if (ex.kind !== 'c') { st.activeWorkout.restEndsAt = Date.now() + st.settings.restSec * 1000; restRang = false; }
          record = setIsRecord(st, ex, x, prevBest(st, en.exId));
          // Carry this set's numbers into the empty sets below it.
          st.activeWorkout.entries[e].sets.slice(j + 1).forEach(y => {
            if (y.done) return;
            if (ex.kind === 'c') { if (y.min === '' || y.min == null) y.min = x.min; }
            else {
              if ((y.w === '' || y.w == null) && x.w !== '') y.w = x.w;
              if (y.reps === '' || y.reps == null) y.reps = x.reps;
            }
          });
        }
      });
      if (Store.get().activeWorkout.entries[e].sets[j].done) Sfx.play(record ? 'pr' : 'set'); else Sfx.play('tap');
      const y = window.scrollY;
      renderSession(root);
      window.scrollTo(0, y);
      App.refreshChrome();
    });
    root.querySelectorAll('[data-add-set]').forEach(b => b.onclick = () => {
      const e = +b.dataset.addSet;
      Store.update(st => {
        const en = st.activeWorkout.entries[e];
        const lastSet = en.sets[en.sets.length - 1] || {};
        en.sets.push(Object.assign({}, lastSet, { done: false }));
      });
      Sfx.play('tap');
      const y = window.scrollY; renderSession(root); window.scrollTo(0, y);
    });
    root.querySelectorAll('[data-rm-set]').forEach(b => b.onclick = () => {
      Store.update(st => { st.activeWorkout.entries[+b.dataset.rmSet].sets.pop(); });
      const y = window.scrollY; renderSession(root); window.scrollTo(0, y);
    });
    root.querySelectorAll('[data-rm-ex]').forEach(b => b.onclick = async () => {
      const en = Store.get().activeWorkout.entries[+b.dataset.rmEx];
      if (en.sets.some(x => x.done) && !(await UI.confirm('Remove exercise?', 'Its finished sets will be dropped from this battle.', 'Remove', true))) return;
      Store.update(st => { st.activeWorkout.entries.splice(+b.dataset.rmEx, 1); });
      const y = window.scrollY; renderSession(root); window.scrollTo(0, y);
    });
    root.querySelector('[data-add-ex]').onclick = () => openPicker(exId => {
      Store.update(st => { st.activeWorkout.entries.push(makeEntry(st, exId)); });
      renderSession(root);
      setTimeout(() => { const all = root.querySelectorAll('.exblock'); if (all.length) all[all.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50);
    });
    root.querySelector('[data-finish]').onclick = async () => {
      const cur = Store.get().activeWorkout;
      if (!workoutSetCount(cur)) { UI.toast('Tick at least one set as done, or abandon the battle.'); Sfx.play('error'); return; }
      const undone = cur.entries.reduce((n, en) => n + en.sets.filter(x => !x.done).length, 0);
      if (undone && !(await UI.confirm('Finish battle?', undone + ' set' + (undone === 1 ? ' is' : 's are') + ' not ticked and will not be saved.', 'Finish'))) return;
      root.querySelector('[data-finish]').disabled = true;
      stopTicker();
      Game.finishWorkout();
      tab = 'history';
      App.render();
    };
    root.querySelector('[data-discard]').onclick = async () => {
      if (!(await UI.confirm('Abandon battle?', 'Nothing from this session will be saved.', 'Abandon', true))) return;
      Store.update(st => { st.activeWorkout = null; });
      App.render();
    };
    startTicker(root);
  }

  function stopTicker() { if (ticker) { clearInterval(ticker); ticker = null; } }
  function startTicker(root) {
    stopTicker();
    const tick = () => {
      const s = Store.get();
      const w = s.activeWorkout;
      if (!w || App.route() !== 'battle') return stopTicker();
      const t = root.querySelector('#sess-time');
      if (t) t.textContent = UI.fmtClock((Date.now() - w.startedAt) / 1000);
      const slot = root.querySelector('#rest-slot');
      if (!slot) return;
      const left = w.restEndsAt ? (w.restEndsAt - Date.now()) / 1000 : 0;
      if (left > 0) {
        const total = s.settings.restSec;
        if (!slot.firstChild) {
          slot.innerHTML = '<div class="resttimer" role="timer" aria-label="Rest timer">' + UI.icon('clock') + '<span class="t" id="rest-t"></span><div class="track"><i id="rest-bar"></i></div>' +
            '<button class="btn sm" data-rest="-15" aria-label="15 seconds less">−15</button><button class="btn sm" data-rest="15" aria-label="15 seconds more">+15</button><button class="btn sm gold" data-rest="0">Skip</button></div>';
          slot.querySelectorAll('[data-rest]').forEach(b => b.onclick = () => {
            const d = +b.dataset.rest;
            Store.update(st => { st.activeWorkout.restEndsAt = d === 0 ? null : st.activeWorkout.restEndsAt + d * 1000; });
            if (d === 0) slot.innerHTML = '';
            Sfx.play('tap');
          });
        }
        slot.querySelector('#rest-t').textContent = UI.fmtClock(left);
        slot.querySelector('#rest-bar').style.width = clamp(left / total, 0, 1) * 100 + '%';
      } else if (w.restEndsAt) {
        Store.update(st => { st.activeWorkout.restEndsAt = null; });
        slot.innerHTML = '';
        if (!restRang && document.visibilityState === 'visible') {
          restRang = true;
          Sfx.play('rest');
          if (navigator.vibrate) navigator.vibrate(200);
          UI.toast('Rest over. Next set.');
        }
      } else if (slot.firstChild) slot.innerHTML = '';
    };
    tick();
    ticker = setInterval(tick, 250);
  }

  // ---------- exercise picker ----------
  function openPicker(onPick) {
    let q = '', m = '';
    UI.sheet('Armoury', '<input class="input" id="pk-q" placeholder="Search exercises" autocomplete="off" data-autofocus>' +
      '<div class="chips" style="margin:10px 0" id="pk-m"></div><div class="exlist" id="pk-list"></div>' +
      '<div class="divider"></div><h3>Forge a custom exercise</h3>' +
      '<label class="field" style="margin-top:8px"><span>Name</span><input class="input" id="cx-name" maxlength="40" placeholder="Landmine press"></label>' +
      '<div class="grid2"><label class="field"><span>Muscle</span><select class="input" id="cx-m">' + MUSCLES.map(x => '<option>' + x + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Equipment</span><select class="input" id="cx-eq"><option value="barbell">Barbell</option><option value="dumbbell">Dumbbell</option><option value="machine">Machine</option><option value="cable">Cable</option><option value="body">Bodyweight</option><option value="cardio">Cardio (minutes)</option></select></label></div>' +
      '<div class="err" id="cx-err"></div><button class="btn block" id="cx-add">' + UI.icon('plus') + 'Add custom exercise</button>', body => {
      const list = body.querySelector('#pk-list');
      const chips = body.querySelector('#pk-m');
      function draw() {
        chips.innerHTML = ['', ...MUSCLES].map(x => '<button class="chip" data-m="' + x + '" aria-pressed="' + (m === x) + '">' + (x || 'All') + '</button>').join('');
        chips.querySelectorAll('[data-m]').forEach(c => c.onclick = () => { m = c.dataset.m; draw(); });
        const items = allExercises(Store.get()).filter(e => (!m || e.muscle === m) && (!q || e.name.toLowerCase().includes(q)));
        list.innerHTML = items.length ? items.map(e => '<button data-pick="' + esc(e.id) + '"><span class="muscle-dot" style="background:' + (MUSCLE_COLORS[e.muscle] || '#888') + '"></span><span class="grow"><span class="ellipsis" style="display:block">' + esc(e.name) + '</span><span class="tiny muted">' + esc(e.muscle) + ' · ' + esc(e.equip) + (e.custom ? ' · custom' : '') + '</span></span>' + UI.icon('plus') + '</button>').join('')
          : '<p class="muted small center" style="padding:12px">No match. Forge it as a custom exercise below.</p>';
        list.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { UI.closeSheet(); Sfx.play('tap'); onPick(b.dataset.pick); });
      }
      body.querySelector('#pk-q').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); draw(); });
      body.querySelector('#cx-add').onclick = () => {
        const name = body.querySelector('#cx-name').value.trim();
        if (!name) { body.querySelector('#cx-err').textContent = 'Enter a name for the exercise.'; return; }
        const equip = body.querySelector('#cx-eq').value;
        const ex = { id: uid('cx'), name: name.slice(0, 40), muscle: equip === 'cardio' ? 'cardio' : body.querySelector('#cx-m').value, equip, kind: equip === 'cardio' ? 'c' : equip === 'body' ? 'b' : 'w', custom: true };
        Store.update(st => { st.customExercises.push(ex); });
        UI.closeSheet();
        UI.toast(ex.name + ' added to your armoury.');
        onPick(ex.id);
      };
      draw();
    });
  }

  // ---------- tabs when not in a session ----------
  function planTab(s) {
    const next = nextPlanDay(s);
    return '<section class="panel"><div class="panel-head"><h2>Your campaign</h2><span class="tag">' + s.plan.days.length + ' days / week</span></div>' +
      '<p class="tiny muted">Built for your goal (' + esc(GOALS[s.profile.goal].label.toLowerCase()) + '), ' + esc((EQUIPMENT.find(e => e[0] === s.profile.equipment) || EQUIPMENT[0])[1].toLowerCase()) + ' and ' + esc((EXPERIENCE.find(e => e[0] === s.profile.experience) || EXPERIENCE[0])[1].toLowerCase()) + '. Change these in your profile.</p>' +
      s.plan.days.map((d, i) => '<div class="dayrow' + (next && next.id === d.id ? ' next' : '') + '"><span class="num">' + (i + 1) + '</span><div class="grow"><b>' + esc(d.name) + '</b>' +
        (next && next.id === d.id ? ' <span class="tag you">Next</span>' : '') +
        '<div class="tiny muted">' + d.items.map(it => esc(getEx(it.exId, s).name) + (it.minutes ? ' ' + it.minutes + 'm' : ' ' + it.sets + '×' + it.reps)).join(' · ') + '</div></div>' +
        '<button class="btn sm' + (next && next.id === d.id ? ' primary' : '') + '" data-start="' + esc(d.id) + '">Start</button></div>').join('') + '</section>' +
      '<button class="btn block" data-start="">' + UI.icon('plus') + 'Free battle (empty workout)</button>';
  }

  function historyTab(s) {
    const ws = finishedWorkouts(s).slice().reverse();
    if (!ws.length) return '<section class="panel">' + UI.emptyState('scroll', 'Your chronicle is empty', 'Finish a workout and it will be written here with every set and record.', '<button class="btn primary" data-tab="plan" style="margin-top:8px">See your plan</button>') + '</section>';
    return '<section class="panel"><div class="panel-head"><h2>Chronicle</h2><span class="small muted">' + ws.length + ' battle' + (ws.length === 1 ? '' : 's') + '</span></div>' +
      ws.map(w => '<button class="histrow" data-w="' + esc(w.id) + '"><div class="grow"><b>' + esc(w.name) + '</b>' + ((w.prs || []).length ? ' <span class="tag pr">' + w.prs.length + ' record' + (w.prs.length === 1 ? '' : 's') + '</span>' : '') +
        '<div class="tiny muted">' + UI.fmtDate(dayKey(new Date(w.finishedAt))) + ' · ' + workoutSetCount(w) + ' sets · ' + esc(fmtWeight(workoutVolume(w), units())) + ' · ' + Math.max(1, Math.round((w.finishedAt - w.startedAt) / 60000)) + ' min</div></div>' + UI.icon('right') + '</button>').join('') + '</section>';
  }

  function loreTab(s) {
    const done = {};
    finishedWorkouts(s).forEach(w => w.entries.forEach(en => { done[en.exId] = (done[en.exId] || 0) + 1; }));
    const ids = Object.keys(done).sort((a, b) => done[b] - done[a]);
    return '<section class="panel"><div class="panel-head"><h2>Records</h2></div>' +
      (ids.length ? '<div class="exlist">' + ids.map(id => { const e = getEx(id, s); return e ? '<button data-lore="' + esc(id) + '"><span class="muscle-dot" style="background:' + (MUSCLE_COLORS[e.muscle] || '#888') + '"></span><span class="grow ellipsis">' + esc(e.name) + '</span><span class="tiny muted">' + done[id] + '×</span>' + UI.icon('chart') + '</button>' : ''; }).join('') + '</div>'
        : UI.emptyState('chart', 'No records yet', 'Each exercise you log gets a progress chart and personal records here.')) + '</section>' +
      '<button class="btn block" data-browse>' + UI.icon('book') + 'Browse all exercises</button>';
  }

  function workoutDetail(id) {
    const s = Store.get();
    const w = s.workouts.find(x => x.id === id);
    if (!w) return;
    const prs = w.prs || [];
    UI.sheet(w.name, '<p class="small muted">' + UI.fmtDate(dayKey(new Date(w.finishedAt))) + ' · ' + workoutSetCount(w) + ' sets · ' + esc(fmtWeight(workoutVolume(w), units())) + ' moved · ' + Math.max(1, Math.round((w.finishedAt - w.startedAt) / 60000)) + ' min</p>' +
      w.entries.map(en => {
        const ex = getEx(en.exId, s);
        if (!ex) return '';
        const myPrs = prs.filter(p => p.exId === en.exId);
        return '<div class="panel flat" style="padding:10px"><b class="gold">' + esc(ex.name) + '</b>' + (myPrs.length ? ' <span class="tag pr">' + myPrs.map(p => p.type === 'e1rm' ? 'best e1RM' : p.type).join(', ') + ' record</span>' : '') +
          '<div class="small">' + en.sets.map((x, j) => (j + 1) + ': ' + (ex.kind === 'c' ? (x.min || 0) + ' min' + (x.km ? ', ' + x.km + ' km' : '') : (x.w ? esc(fmtWeight(Number(x.w), units())) + ' × ' : '') + x.reps + ' reps')).join('<br>') + '</div></div>';
      }).join('') +
      '<button class="btn danger block" data-del>' + UI.icon('trash') + 'Delete this battle</button>', body => {
      body.querySelector('[data-del]').onclick = async () => {
        if (!(await UI.confirm('Delete battle?', 'This removes the workout and the XP it gave. It cannot be undone.', 'Delete', true))) return;
        Game.deleteWorkout(id);
        UI.toast('Battle deleted.');
        App.render();
      };
    });
  }

  function chartSvg(points, label) {
    if (points.length < 2) return '<p class="small muted">Log this exercise twice to see a chart.</p>';
    const W = 320, H = 150, pad = 40;
    const ys = points.map(p => p.y);
    let lo = Math.min(...ys), hi = Math.max(...ys);
    if (hi === lo) { hi += 1; lo -= 1; }
    const x = i => pad + (W - pad - 10) * i / (points.length - 1);
    const y = v => H - pad + 6 - (H - pad - 6) * (v - lo) / (hi - lo);
    const path = points.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.y).toFixed(1)).join(' ');
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + ' over time">' +
      '<line x1="' + pad + '" y1="' + (H - pad + 6) + '" x2="' + (W - 10) + '" y2="' + (H - pad + 6) + '" stroke="#3a2f22"/>' +
      '<text x="2" y="' + (y(hi) + 4) + '" fill="#7a6b54" font-size="10">' + Math.round(hi * 10) / 10 + '</text><text x="2" y="' + (y(lo) + 4) + '" fill="#7a6b54" font-size="10">' + Math.round(lo * 10) / 10 + '</text>' +
      '<path d="' + path + ' L' + x(points.length - 1) + ' ' + (H - pad + 6) + ' L' + pad + ' ' + (H - pad + 6) + 'Z" fill="rgba(217,180,74,0.12)"/>' +
      '<path d="' + path + '" fill="none" stroke="#d9b44a" stroke-width="2.5" stroke-linejoin="round"/>' +
      points.map((p, i) => '<circle cx="' + x(i) + '" cy="' + y(p.y) + '" r="3.5" fill="#e0662f" stroke="#1a1511"/>').join('') +
      '<text x="' + pad + '" y="' + (H - 4) + '" fill="#7a6b54" font-size="10">' + esc(points[0].label) + '</text>' +
      '<text x="' + (W - 10) + '" y="' + (H - 4) + '" fill="#7a6b54" font-size="10" text-anchor="end">' + esc(points[points.length - 1].label) + '</text></svg>';
  }

  function exerciseDetail(exId) {
    const s = Store.get();
    const ex = getEx(exId, s);
    const hist = exerciseHistory(s, exId);
    const all = [];
    hist.forEach(h => all.push(...h.sets));
    const b = bestsOf(all.map(x => Object.assign({}, x, { done: true })));
    const u = units();
    let metric, label, recs;
    if (ex.kind === 'c') {
      metric = h => h.best.min; label = 'Minutes';
      recs = [['Longest', b.min + ' min'], ['Farthest', b.km ? b.km + ' km' : '–'], ['Sessions', hist.length]];
    } else if (ex.kind === 'b' && !b.weight) {
      metric = h => h.best.reps; label = 'Best reps';
      recs = [['Most reps', b.reps], ['Sessions', hist.length], ['Total reps', all.reduce((n, x) => n + Number(x.reps || 0), 0)]];
    } else {
      metric = h => dispW(h.best.e1rm, u); label = 'Estimated 1-rep max (' + wu() + ')';
      recs = [['Heaviest', fmtWeight(b.weight, u)], ['Best e1RM', fmtWeight(b.e1rm, u)], ['Sessions', hist.length]];
    }
    const pts = hist.map(h => ({ y: metric(h), label: UI.fmtDate(dayKey(new Date(h.at))) }));
    UI.sheet(ex.name, '<p class="tiny muted">' + esc(ex.muscle) + ' · ' + esc(ex.equip) + '</p>' +
      '<div class="grid3 center" style="margin:10px 0">' + recs.map(r => '<div class="panel flat" style="padding:8px;margin:0"><b class="gold">' + esc(r[1]) + '</b><div class="tiny muted">' + esc(r[0]) + '</div></div>').join('') + '</div>' +
      '<h3>' + esc(label) + '</h3>' + chartSvg(pts, label) +
      (hist.length ? '<h3 style="margin-top:12px">Recent sessions</h3>' + hist.slice(-6).reverse().map(h => '<div class="small" style="padding:6px 0;border-bottom:1px solid #3a2f22"><span class="muted">' + UI.fmtDate(dayKey(new Date(h.at))) + ':</span> ' +
        h.sets.map(x => ex.kind === 'c' ? (x.min || 0) + 'm' : (x.w ? dispW(Number(x.w), u) + '×' : '') + x.reps).join(', ') + '</div>').join('') : '<p class="small muted">Not logged yet.</p>') +
      (ex.custom ? '<button class="btn danger block" data-delcx style="margin-top:12px">' + UI.icon('trash') + 'Remove custom exercise</button>' : ''), body => {
      const d = body.querySelector('[data-delcx]');
      if (d) d.onclick = async () => {
        if (hist.length) { UI.toast('This exercise is in your history, so it stays.'); return; }
        Store.update(st => { st.customExercises = st.customExercises.filter(e => e.id !== exId); });
        UI.closeSheet(); App.render();
      };
    });
  }

  function render(root) {
    const s = Store.get();
    if (s.activeWorkout) return renderSession(root);
    stopTicker();
    root.innerHTML = '<h1 style="margin:2px 0 10px">Battle</h1>' +
      '<div class="tabs" role="tablist">' + [['plan', 'Campaign'], ['history', 'Chronicle'], ['lore', 'Records']].map(([id, l]) => '<button role="tab" data-tab="' + id + '" aria-selected="' + (tab === id) + '">' + l + '</button>').join('') + '</div>' +
      (tab === 'plan' ? planTab(s) : tab === 'history' ? historyTab(s) : loreTab(s));
    root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; Sfx.play('tap'); render(root); });
    root.querySelectorAll('[data-start]').forEach(b => b.onclick = () => start(b.dataset.start));
    root.querySelectorAll('[data-w]').forEach(b => b.onclick = () => workoutDetail(b.dataset.w));
    root.querySelectorAll('[data-lore]').forEach(b => b.onclick = () => exerciseDetail(b.dataset.lore));
    const br = root.querySelector('[data-browse]');
    if (br) br.onclick = () => openPicker(id => exerciseDetail(id));
  }

  return { render, start };
})();
