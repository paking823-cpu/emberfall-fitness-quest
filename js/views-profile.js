/* Emberfall: profile and settings. Editing stats recomputes targets and can rebuild the plan. */
'use strict';

Views.profile = (() => {
  function sel(id, opts, cur) {
    return '<select class="input" id="' + id + '">' + opts.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  }

  function render(root) {
    const s = Store.get();
    const p = s.profile;
    const imp = p.units === 'imperial';
    const fi = cmToFtIn(p.heightCm);
    const t = s.targets;

    root.innerHTML = '<div class="row" style="margin:2px 0 10px"><button class="iconbtn" data-go="hall" aria-label="Back to the Hall">' + UI.icon('left') + '</button><h1 class="grow">Character sheet</h1></div>' +
      '<section class="panel"><div class="row" style="gap:12px">' + UI.crest(p.cls, 60) + '<div class="grow"><div class="head" style="font-size:18px">' + esc(p.name) + '</div><div class="small muted">' + CLASSES[p.cls].name + ' · ' + esc(CLASSES[p.cls].perk) + '</div></div></div>' +
      '<div class="grid3 center small" style="margin-top:12px"><div><b class="gold">' + t.kcal + '</b><div class="tiny muted">kcal / day</div></div><div><b class="gold">' + t.protein + ' g</b><div class="tiny muted">protein</div></div><div><b class="gold">' + t.tdee + '</b><div class="tiny muted">kcal burned</div></div></div></section>' +

      '<section class="panel"><h2 style="margin-bottom:10px">Your stats</h2>' +
      '<label class="field"><span>Hero name</span><input class="input" id="p-name" maxlength="24" value="' + esc(p.name) + '"></label>' +
      '<div class="grid2"><label class="field"><span>Class</span>' + sel('p-cls', Object.keys(CLASSES).map(k => [k, CLASSES[k].name]), p.cls) + '</label>' +
      '<label class="field"><span>Units</span>' + sel('p-units', [['metric', 'kg / cm'], ['imperial', 'lb / ft']], p.units) + '</label></div>' +
      '<div class="grid2"><label class="field"><span>Body type</span>' + sel('p-sex', [['male', 'Male'], ['female', 'Female'], ['na', 'Not stated']], p.sex) + '</label>' +
      '<label class="field"><span>Age</span><input class="input" id="p-age" type="number" inputmode="numeric" value="' + p.age + '"></label></div>' +
      (imp
        ? '<label class="field"><span>Height</span><div class="unitrow"><input class="input" id="p-ft" type="number" inputmode="numeric" value="' + fi.ft + '" aria-label="Feet"><input class="input" id="p-in" type="number" inputmode="numeric" value="' + fi.in + '" aria-label="Inches"></div></label>'
        : '<label class="field"><span>Height (cm)</span><input class="input" id="p-h" type="number" inputmode="decimal" value="' + Math.round(p.heightCm) + '"></label>') +
      '<label class="field"><span>Weight (' + weightUnit(p.units) + ')</span><input class="input" id="p-w" type="number" inputmode="decimal" step="0.1" value="' + dispW(p.weightKg, p.units) + '"></label>' +
      '<label class="field"><span>Goal</span>' + sel('p-goal', Object.keys(GOALS).map(k => [k, GOALS[k].label]), p.goal) + '</label>' +
      '<label class="field"><span>Activity outside workouts</span>' + sel('p-act', ACTIVITY.map(a => [a[0], a[1]]), p.activity) + '</label>' +
      '<div class="grid2"><label class="field"><span>Experience</span>' + sel('p-exp', EXPERIENCE, p.experience) + '</label>' +
      '<label class="field"><span>Days per week</span>' + sel('p-days', [2, 3, 4, 5, 6].map(n => [n, n + ' days']), p.daysPerWeek) + '</label></div>' +
      '<label class="field"><span>Equipment</span>' + sel('p-eq', EQUIPMENT, p.equipment) + '</label>' +
      '<div class="err" id="p-err" role="alert"></div><button class="btn primary block" data-save>Save stats</button></section>' +

      '<section class="panel"><h2 style="margin-bottom:10px">Settings</h2>' +
      '<div class="row between" style="min-height:48px"><span>Sound effects</span><button class="btn sm' + (s.settings.muted ? '' : ' gold') + '" data-toggle="muted" aria-pressed="' + !s.settings.muted + '">' + (s.settings.muted ? 'Off' : 'On') + '</button></div>' +
      '<div class="row between" style="min-height:48px"><span>Calm mode (less motion)</span><button class="btn sm' + (s.settings.reducedMotion ? ' gold' : '') + '" data-toggle="reducedMotion" aria-pressed="' + !!s.settings.reducedMotion + '">' + (s.settings.reducedMotion ? 'On' : 'Off') + '</button></div>' +
      '<label class="field" style="margin-top:6px"><span>Rest timer between sets</span>' + sel('p-rest', [[45, '45 seconds'], [60, '1 minute'], [90, '1.5 minutes'], [120, '2 minutes'], [180, '3 minutes']], s.settings.restSec) + '</label></section>' +

      '<section class="panel"><h2>Sage powered by Claude</h2><p class="small muted" style="margin:6px 0 10px">Optional. With your own Anthropic API key, the Sage answers any question using Claude (' + Claude.MODEL + ') and your logs. Without one, the built-in Sage answers from fixed rules.</p>' +
      '<label class="field"><span>Anthropic API key</span><input class="input" id="p-key" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" value="' + esc(s.settings.apiKey) + '"></label>' +
      '<p class="tiny" style="color:#f0c08b">The key is stored only in this browser, is sent only to Anthropic, and is never included in backups. Anyone who uses this browser can use it. API use is billed to your Anthropic account.</p>' +
      '<div class="row between" style="min-height:48px"><span>Use Claude for the Sage</span><button class="btn sm' + (s.settings.useClaude ? ' gold' : '') + '" data-claude aria-pressed="' + !!s.settings.useClaude + '">' + (s.settings.useClaude ? 'On' : 'Off') + '</button></div>' +
      '<div class="grid2"><button class="btn" data-savekey>Save key</button><button class="btn danger" data-rmkey>Remove key</button></div></section>' +

      '<section class="panel"><h2 style="margin-bottom:10px">Your data</h2><p class="small muted">Everything is saved in this browser only. Export a backup to move it to another device.</p>' +
      '<div class="grid2" style="margin-top:8px"><button class="btn" data-export>' + UI.icon('share') + 'Export</button><label class="btn" style="cursor:pointer">Import<input type="file" accept="application/json,.json" id="p-import" hidden></label></div>' +
      '<button class="btn danger block" data-reset style="margin-top:10px">' + UI.icon('trash') + 'Start over (erase everything)</button></section>' +
      '<p class="tiny faint center">Emberfall · original art and sound · for general fitness guidance, not medical advice.</p>';

    root.querySelector('[data-save]').onclick = async () => {
      const v = id => { const el = root.querySelector('#' + id); return el ? el.value : ''; };
      const units = v('p-units');
      const heightCm = imp ? ftInToCm(v('p-ft'), v('p-in')) : Number(v('p-h'));
      const weightKg = inW(v('p-w'), p.units);
      const err = root.querySelector('#p-err');
      if (!v('p-name').trim()) { err.textContent = 'Enter a hero name.'; return; }
      if (!(Number(v('p-age')) >= 13 && Number(v('p-age')) <= 90)) { err.textContent = 'Enter an age from 13 to 90.'; return; }
      if (!(heightCm >= 120 && heightCm <= 230)) { err.textContent = 'Enter a real height.'; return; }
      if (!(weightKg >= 30 && weightKg <= 300)) { err.textContent = 'Enter a real weight.'; return; }
      const np = cleanProfile(Object.assign({}, p, {
        name: v('p-name'), cls: v('p-cls'), units, sex: v('p-sex'), age: Number(v('p-age')), heightCm, weightKg,
        goal: v('p-goal'), activity: v('p-act'), experience: v('p-exp'), daysPerWeek: Number(v('p-days')), equipment: v('p-eq'),
      }));
      const planChanged = np.goal !== p.goal || np.experience !== p.experience || np.daysPerWeek !== p.daysPerWeek || np.equipment !== p.equipment;
      let rebuild = false;
      if (planChanged) rebuild = await UI.confirm('Rebuild your plan?', 'Your goal, experience, days or equipment changed. Build a new workout plan to match? Your history is kept.', 'Rebuild plan');
      const oldKcal = s.targets.kcal;
      Store.update(st => {
        const wChanged = Math.abs(np.weightKg - st.profile.weightKg) > 0.05;
        st.profile = np;
        st.targets = targets(np);
        if (wChanged) {
          const k = Game.today();
          st.weightLog = st.weightLog.filter(x => x.date !== k);
          st.weightLog.push({ date: k, kg: np.weightKg });
          st.weightLog.sort((a, b) => a.date < b.date ? -1 : 1);
        }
        if (rebuild) { st.plan = generatePlan(np, Date.now()); st.planCursor = 0; }
      });
      const nt = Store.get().targets;
      UI.toast('Stats saved.' + (nt.kcal !== oldKcal ? ' New target: ' + nt.kcal + ' kcal.' : '') + (rebuild ? ' Plan rebuilt.' : ''));
      Sfx.play('set');
      App.render();
    };
    root.querySelectorAll('[data-toggle]').forEach(b => b.onclick = () => {
      const k = b.dataset.toggle;
      Store.update(st => { st.settings[k] = !st.settings[k]; });
      Sfx.setMuted(Store.get().settings.muted);
      document.body.classList.toggle('calm', !!Store.get().settings.reducedMotion);
      Sfx.play('tap');
      render(root); App.refreshChrome();
    });
    root.querySelector('#p-rest').onchange = e => { Store.update(st => { st.settings.restSec = Number(e.target.value); }); UI.toast('Rest timer set.'); };
    root.querySelector('[data-savekey]').onclick = () => {
      const k = root.querySelector('#p-key').value.trim();
      if (k && !/^sk-ant-/.test(k)) { UI.toast('That does not look like an Anthropic API key (it starts with sk-ant-).'); return; }
      Store.update(st => { st.settings.apiKey = k; if (k) st.settings.useClaude = true; });
      UI.toast(k ? 'Key saved. The Sage now uses Claude.' : 'Key cleared.');
      render(root);
    };
    root.querySelector('[data-rmkey]').onclick = () => {
      Store.update(st => { st.settings.apiKey = ''; st.settings.useClaude = false; });
      UI.toast('Key removed from this browser.');
      render(root);
    };
    root.querySelector('[data-claude]').onclick = () => {
      const st0 = Store.get();
      if (!st0.settings.useClaude && !st0.settings.apiKey) { UI.toast('Save an API key first.'); return; }
      Store.update(st => { st.settings.useClaude = !st.settings.useClaude; });
      render(root);
    };
    root.querySelector('[data-export]').onclick = () => {
      const blob = new Blob([Store.exportJson()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'emberfall-backup-' + Game.today() + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      UI.toast('Backup saved to your downloads.');
    };
    root.querySelector('#p-import').onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      if (!(await UI.confirm('Import backup?', 'This replaces everything in this browser with the backup.', 'Import', true))) return;
      try {
        Store.importJson(await f.text());
        Sfx.setMuted(Store.get().settings.muted);
        UI.toast('Backup restored.');
        App.render();
      } catch (err) { UI.toast(err.message); }
    };
    root.querySelector('[data-reset]').onclick = async () => {
      if (!(await UI.confirm('Erase everything?', 'Your hero, workouts, food logs and friends will be deleted from this browser. Export a backup first if you want to keep them.', 'Erase', true))) return;
      Store.reset();
      location.hash = '';
      App.render();
    };
  }
  return { render };
})();
