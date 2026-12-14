/* Emberfall: Feast (calorie and macro tracking), water and body weight. */
'use strict';

Views.feast = (() => {
  let day = null;

  function recentFoods(s) {
    const seen = new Set(), out = [];
    Object.keys(s.food).sort().reverse().forEach(k => s.food[k].items.slice().reverse().forEach(it => {
      if (!seen.has(it.name)) { seen.add(it.name); out.push({ name: it.name, serving: it.serving || '1 serving', kcal: it.kcal, p: it.p, c: it.c, f: it.f }); }
    }));
    return out.slice(0, 8);
  }

  function foodLine(f) {
    return '<span class="grow"><span class="ellipsis" style="display:block">' + esc(f.name) + '</span><span class="tiny muted">' + esc(f.serving || '1 serving') + ' · ' + Math.round(f.kcal) + ' kcal · P' + Math.round(f.p) + ' C' + Math.round(f.c) + ' F' + Math.round(f.f) + '</span></span>';
  }

  function quantityStep(food, meal, onDone) {
    UI.sheet('How much?', '<div class="panel flat" style="padding:10px"><b class="gold">' + esc(food.name) + '</b><div class="tiny muted">' + esc(food.serving || '1 serving') + ' = ' + Math.round(food.kcal) + ' kcal</div></div>' +
      '<label class="field"><span>Servings</span><div class="qty"><button class="iconbtn" data-q="-0.5" aria-label="Less">' + UI.icon('minus') + '</button><input class="input" id="q" type="number" inputmode="decimal" step="0.5" min="0.25" value="1"><button class="iconbtn" data-q="0.5" aria-label="More">' + UI.icon('plus') + '</button></div></label>' +
      '<label class="field"><span>Meal</span><select class="input" id="q-meal">' + MEALS.map(m => '<option value="' + m[0] + '"' + (m[0] === meal ? ' selected' : '') + '>' + m[1] + '</option>').join('') + '</select></label>' +
      '<p class="center" id="q-sum"></p><button class="btn primary block" id="q-add">' + UI.icon('plus') + 'Add to feast</button>', body => {
      const q = body.querySelector('#q');
      const sum = () => {
        const n = Math.max(0, Number(q.value) || 0);
        body.querySelector('#q-sum').innerHTML = '<b class="gold head" style="font-size:20px">' + Math.round(food.kcal * n) + ' kcal</b><br><span class="small muted">Protein ' + Math.round(food.p * n) + ' g · Carbs ' + Math.round(food.c * n) + ' g · Fat ' + Math.round(food.f * n) + ' g</span>';
      };
      body.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { q.value = Math.max(0.5, (Number(q.value) || 0) + Number(b.dataset.q)); sum(); Sfx.play('tap'); });
      q.addEventListener('input', sum);
      sum();
      body.querySelector('#q-add').onclick = () => {
        const n = Number(q.value);
        if (!(n > 0)) { UI.toast('Enter how many servings.'); return; }
        const item = { id: uid('f'), meal: body.querySelector('#q-meal').value, name: food.name, serving: food.serving || '1 serving', kcal: Number(food.kcal) || 0, p: Number(food.p) || 0, c: Number(food.c) || 0, f: Number(food.f) || 0, qty: Math.round(n * 100) / 100 };
        UI.closeSheet();
        Game.addFood(day, item);
        onDone();
      };
    });
  }

  function addSheet(meal, onDone) {
    const s = Store.get();
    let mode = 'search', q = '';
    UI.sheet('Add to ' + MEALS.find(m => m[0] === meal)[1].toLowerCase(), '<div class="tabs" role="tablist" id="ad-tabs"></div><div id="ad-body"></div>', body => {
      const tabs = body.querySelector('#ad-tabs');
      const out = body.querySelector('#ad-body');
      function draw() {
        tabs.innerHTML = [['search', 'Search'], ['custom', 'Custom'], ['quick', 'Quick']].map(([id, l]) => '<button role="tab" data-m="' + id + '" aria-selected="' + (mode === id) + '">' + l + '</button>').join('');
        tabs.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); });
        if (mode === 'search') {
          out.innerHTML = '<input class="input" id="ad-q" placeholder="Search foods" autocomplete="off" value="' + esc(q) + '"><div class="exlist" id="ad-list" style="margin-top:8px"></div>';
          const list = out.querySelector('#ad-list');
          const drawList = () => {
            const mine = s.customFoods.map(f => Object.assign({ mine: true }, f));
            const recent = q ? [] : recentFoods(s);
            const pool = mine.concat(FOODS).filter(f => !q || f.name.toLowerCase().includes(q));
            const rows = (recent.length ? '<div class="tiny gold" style="margin:6px 0">Recent</div>' + recent.map((f, i) => '<button data-r="' + i + '">' + foodLine(f) + UI.icon('plus') + '</button>').join('') + '<div class="tiny gold" style="margin:10px 0 6px">All foods</div>' : '') +
              (pool.length ? pool.map((f, i) => '<button data-p="' + i + '">' + foodLine(f) + (f.mine ? '<span class="tag">mine</span>' : '') + UI.icon('plus') + '</button>').join('') : '<p class="small muted center" style="padding:10px">No match. Use Custom to enter it yourself.</p>');
            list.innerHTML = rows;
            list.querySelectorAll('[data-r]').forEach(b => b.onclick = () => quantityStep(recent[+b.dataset.r], meal, onDone));
            list.querySelectorAll('[data-p]').forEach(b => b.onclick = () => quantityStep(pool[+b.dataset.p], meal, onDone));
          };
          out.querySelector('#ad-q').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); drawList(); });
          drawList();
        } else if (mode === 'custom') {
          out.innerHTML = '<label class="field"><span>Food name</span><input class="input" id="cf-n" maxlength="40" placeholder="Grandma\'s stew"></label>' +
            '<div class="grid2"><label class="field"><span>Serving</span><input class="input" id="cf-s" maxlength="20" placeholder="1 bowl"></label><label class="field"><span>Calories</span><input class="input" id="cf-k" type="number" inputmode="numeric" min="0" placeholder="450"></label></div>' +
            '<div class="grid3"><label class="field"><span>Protein g</span><input class="input" id="cf-p" type="number" inputmode="decimal" min="0" placeholder="30"></label><label class="field"><span>Carbs g</span><input class="input" id="cf-c" type="number" inputmode="decimal" min="0" placeholder="40"></label><label class="field"><span>Fat g</span><input class="input" id="cf-f" type="number" inputmode="decimal" min="0" placeholder="15"></label></div>' +
            '<label class="row small" style="min-height:44px"><input type="checkbox" id="cf-save" checked style="width:22px;height:22px"> Save to my foods</label><div class="err" id="cf-err"></div>' +
            '<button class="btn primary block" id="cf-go">Next</button>';
          out.querySelector('#cf-go').onclick = () => {
            const v = id => out.querySelector('#' + id).value;
            const food = { name: v('cf-n').trim(), serving: v('cf-s').trim() || '1 serving', kcal: Number(v('cf-k')), p: Number(v('cf-p')) || 0, c: Number(v('cf-c')) || 0, f: Number(v('cf-f')) || 0 };
            if (!food.name) { out.querySelector('#cf-err').textContent = 'Enter a name.'; return; }
            if (!(food.kcal >= 0) || v('cf-k') === '') { out.querySelector('#cf-err').textContent = 'Enter the calories.'; return; }
            if (out.querySelector('#cf-save').checked) Store.update(st => { st.customFoods = st.customFoods.filter(x => x.name !== food.name); st.customFoods.unshift(food); });
            quantityStep(food, meal, onDone);
          };
        } else {
          out.innerHTML = '<p class="small muted">Know only the calories? Log them fast.</p><label class="field"><span>Calories</span><input class="input" id="qk-k" type="number" inputmode="numeric" min="1" placeholder="300"></label>' +
            '<label class="field"><span>Protein g (optional)</span><input class="input" id="qk-p" type="number" inputmode="decimal" min="0" placeholder="0"></label>' +
            '<label class="field"><span>Label (optional)</span><input class="input" id="qk-n" maxlength="40" placeholder="Snack at work"></label><div class="err" id="qk-err"></div><button class="btn primary block" id="qk-go">' + UI.icon('plus') + 'Add</button>';
          out.querySelector('#qk-go').onclick = () => {
            const k = Number(out.querySelector('#qk-k').value);
            if (!(k > 0)) { out.querySelector('#qk-err').textContent = 'Enter the calories.'; return; }
            const item = { id: uid('f'), meal, name: out.querySelector('#qk-n').value.trim() || 'Quick add', serving: 'quick add', kcal: k, p: Number(out.querySelector('#qk-p').value) || 0, c: 0, f: 0, qty: 1 };
            UI.closeSheet();
            Game.addFood(day, item);
            onDone();
          };
        }
      }
      draw();
    });
  }

  function editSheet(it, onDone) {
    UI.sheet('Edit entry', '<div class="panel flat" style="padding:10px"><b class="gold">' + esc(it.name) + '</b><div class="tiny muted">' + esc(it.serving) + ' = ' + Math.round(it.kcal) + ' kcal</div></div>' +
      '<label class="field"><span>Servings</span><input class="input" id="e-q" type="number" inputmode="decimal" step="0.5" min="0.25" value="' + it.qty + '"></label>' +
      '<label class="field"><span>Meal</span><select class="input" id="e-m">' + MEALS.map(m => '<option value="' + m[0] + '"' + (m[0] === it.meal ? ' selected' : '') + '>' + m[1] + '</option>').join('') + '</select></label>' +
      '<div class="grid2"><button class="btn danger" id="e-del">' + UI.icon('trash') + 'Delete</button><button class="btn primary" id="e-save">Save</button></div>', body => {
      body.querySelector('#e-save').onclick = () => {
        const q = Number(body.querySelector('#e-q').value);
        if (!(q > 0)) { UI.toast('Enter how many servings.'); return; }
        UI.closeSheet();
        Game.editFood(day, it.id, { qty: Math.round(q * 100) / 100, meal: body.querySelector('#e-m').value });
        onDone();
      };
      body.querySelector('#e-del').onclick = () => {
        UI.closeSheet();
        Game.deleteFood(day, it.id);
        UI.toast(it.name + ' removed.');
        onDone();
      };
    });
  }

  function cupSvg(full) {
    return '<svg viewBox="0 0 34 40" aria-hidden="true"><path d="M5 5h24l-3 31H8z" fill="' + (full ? 'rgba(91,143,201,0.85)' : 'rgba(0,0,0,0.3)') + '" stroke="' + (full ? '#9cc3ec' : '#6b5420') + '" stroke-width="2" stroke-linejoin="round"/>' + (full ? '<path d="M9 12h16" stroke="#d4e7fb" stroke-width="2" opacity=".6"/>' : '') + '</svg>';
  }

  function weightSpark(log, u) {
    if (log.length < 2) return '';
    const W = 300, H = 60;
    const ys = log.map(x => x.kg);
    let lo = Math.min(...ys), hi = Math.max(...ys);
    if (hi - lo < 1) { hi += 0.5; lo -= 0.5; }
    const pts = log.map((x, i) => (8 + (W - 16) * i / (log.length - 1)).toFixed(1) + ',' + (H - 8 - (H - 16) * (x.kg - lo) / (hi - lo)).toFixed(1));
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Weight trend"><polyline points="' + pts.join(' ') + '" fill="none" stroke="#d9b44a" stroke-width="2.5" stroke-linejoin="round"/>' +
      pts.map(p => '<circle cx="' + p.split(',')[0] + '" cy="' + p.split(',')[1] + '" r="3" fill="#e0662f"/>').join('') + '</svg>' +
      '<div class="row between tiny muted"><span>' + esc(fmtWeight(log[0].kg, u)) + ' (' + UI.fmtDate(log[0].date) + ')</span><span>' + esc(fmtWeight(log[log.length - 1].kg, u)) + '</span></div>';
  }

  function render(root) {
    const s = Store.get();
    const today = Game.today();
    if (!day || day > today) day = today;
    const fd = foodDay(s, day);
    const tot = foodTotals(s, day);
    const tg = s.targets;
    const left = tg.kcal - tot.kcal;
    const u = s.profile.units;
    const rerender = () => render(root);

    root.innerHTML = '<h1 style="margin:2px 0 10px">Feast</h1>' +
      '<div class="datebar"><button class="iconbtn" data-day="-1" aria-label="Previous day">' + UI.icon('left') + '</button><span class="d">' + esc(UI.fmtDate(day)) + '</span>' +
      '<button class="iconbtn" data-day="1" aria-label="Next day"' + (day >= today ? ' disabled style="opacity:.3"' : '') + '>' + UI.icon('right') + '</button></div>' +

      '<section class="panel"><div class="row" style="gap:14px">' +
      UI.ring(tot.kcal / tg.kcal, 118, 11, left < 0 ? '#c4453a' : '#5fa04a', '<b>' + Math.abs(left) + '</b><small>' + (left < 0 ? 'kcal over' : 'kcal left') + '</small>') +
      '<div class="grow"><div class="small" style="margin-bottom:6px"><b>' + tot.kcal + '</b> <span class="muted">of ' + tg.kcal + ' kcal eaten</span></div>' +
      UI.mbar('Protein', tot.p, tg.protein, '#e0662f') + UI.mbar('Carbs', tot.c, tg.carbs, '#d9b44a') + UI.mbar('Fat', tot.f, tg.fat, '#5b8fc9') + '</div></div>' +
      '<p class="tiny faint" style="margin:6px 0 0">Target set from your stats and your goal to ' + esc(GOALS[s.profile.goal].label.toLowerCase()) + (tg.floorApplied ? ' (raised to a safe minimum)' : '') + '.</p></section>' +

      MEALS.map(([id, label]) => {
        const items = fd.items.filter(it => it.meal === id);
        const k = items.reduce((n, it) => n + it.kcal * it.qty, 0);
        return '<section class="panel"><div class="panel-head" style="margin-bottom:4px"><h2>' + label + '</h2><span class="small muted">' + Math.round(k) + ' kcal</span></div>' +
          items.map(it => '<div class="foodrow"><button class="main" data-edit="' + esc(it.id) + '"><span class="ellipsis" style="display:block">' + esc(it.name) + '</span><span class="tiny muted">' + (it.qty !== 1 ? it.qty + ' × ' : '') + esc(it.serving) + ' · P' + Math.round(it.p * it.qty) + ' C' + Math.round(it.c * it.qty) + ' F' + Math.round(it.f * it.qty) + '</span></button>' +
            '<b class="small">' + Math.round(it.kcal * it.qty) + '</b><button class="iconbtn" style="width:40px;height:40px" data-del="' + esc(it.id) + '" aria-label="Delete ' + esc(it.name) + '">' + UI.icon('trash') + '</button></div>').join('') +
          '<button class="btn sm ghost" data-add="' + id + '" style="margin-top:6px">' + UI.icon('plus') + 'Add food</button></section>';
      }).join('') +

      '<section class="panel"><div class="panel-head"><h2>Water</h2><span class="small muted">' + (fd.water || 0) + ' / 8 cups</span></div><div class="water">' +
      Array.from({ length: 8 }, (_, i) => '<button class="cup" data-cup="' + i + '" aria-label="' + (i + 1) + ' cups">' + cupSvg(i < (fd.water || 0)) + '</button>').join('') + '</div></section>' +

      '<section class="panel"><div class="panel-head"><h2>Body weight</h2><span class="small gold">' + esc(fmtWeight(s.profile.weightKg, u)) + '</span></div>' +
      weightSpark(s.weightLog || [], u) +
      '<div class="row" style="margin-top:10px"><input class="input grow" id="wt" type="number" inputmode="decimal" step="0.1" placeholder="Today\'s weight (' + weightUnit(u) + ')"><button class="btn" id="wt-go">Log</button></div>' +
      '<p class="tiny faint" style="margin-top:6px">Logging your weight updates your calorie and protein targets.</p></section>';

    root.querySelectorAll('[data-day]').forEach(b => b.onclick = () => {
      const n = addDays(day, +b.dataset.day);
      if (n > today) return;
      day = n; Sfx.play('tap'); rerender();
    });
    root.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addSheet(b.dataset.add, rerender));
    root.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editSheet(fd.items.find(x => x.id === b.dataset.edit), rerender));
    root.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      const it = fd.items.find(x => x.id === b.dataset.del);
      Game.deleteFood(day, it.id);
      UI.toast(it.name + ' removed.');
      rerender();
    });
    root.querySelectorAll('[data-cup]').forEach(b => b.onclick = () => {
      const i = +b.dataset.cup;
      const cur = foodDay(Store.get(), day).water || 0;
      Game.setWater(day, cur === i + 1 ? i : i + 1);
      Sfx.play('tap');
      rerender();
    });
    root.querySelector('#wt-go').onclick = () => {
      const v = Number(root.querySelector('#wt').value);
      const kg = inW(v, u);
      if (!(kg >= 30 && kg <= 300)) { UI.toast(u === 'imperial' ? 'Enter a weight from 66 to 660 lb.' : 'Enter a weight from 30 to 300 kg.'); Sfx.play('error'); return; }
      Game.logWeight(Math.round(kg * 10) / 10);
      UI.toast('Weight logged. New target: ' + Store.get().targets.kcal + ' kcal.');
      rerender();
    };
  }

  return { render };
})();
