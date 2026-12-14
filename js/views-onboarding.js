/* Emberfall: onboarding. Six short steps; the answers drive the plan, targets and coach. */
'use strict';

Views.onboarding = (() => {
  let step = 0;
  let d = null;
  const STEPS = 6;

  function defaults() {
    return { name: '', cls: 'warrior', sex: 'male', age: '', units: 'metric', heightCm: '', weightKg: '', ft: '', inch: '', lb: '',
      goal: 'general', activity: 'light', experience: 'new', equipment: 'gym', daysPerWeek: 3 };
  }

  function choice(group, val, title, sub, cur) {
    return '<button class="choice" data-pick="' + group + '" data-val="' + esc(val) + '" aria-pressed="' + (String(cur) === String(val)) + '"><b>' + esc(title) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</button>';
  }

  function profileFromDraft() {
    const imperial = d.units === 'imperial';
    const heightCm = imperial ? ftInToCm(d.ft, d.inch) : Number(d.heightCm);
    const weightKg = imperial ? lbToKg(Number(d.lb)) : Number(d.weightKg);
    return cleanProfile({ name: d.name, cls: d.cls, sex: d.sex, age: Number(d.age), heightCm, weightKg, goal: d.goal, activity: d.activity,
      experience: d.experience, equipment: d.equipment, daysPerWeek: Number(d.daysPerWeek), units: d.units });
  }

  function validate() {
    if (step === 0 && !d.name.trim()) return 'Enter a hero name.';
    if (step === 1) {
      const age = Number(d.age);
      if (!age || age < 13 || age > 90) return 'Enter an age from 13 to 90.';
      const imperial = d.units === 'imperial';
      const h = imperial ? ftInToCm(d.ft, d.inch) : Number(d.heightCm);
      const w = imperial ? lbToKg(Number(d.lb)) : Number(d.weightKg);
      if (!h || h < 120 || h > 230) return imperial ? 'Enter a height from 4 ft to 7 ft 6 in.' : 'Enter a height from 120 to 230 cm.';
      if (!w || w < 30 || w > 300) return imperial ? 'Enter a weight from 66 to 660 lb.' : 'Enter a weight from 30 to 300 kg.';
    }
    return '';
  }

  function body() {
    switch (step) {
      case 0:
        return '<h2>Who answers the call?</h2><p class="muted small">Pick a name and a class. Your class gives a small XP bonus.</p>' +
          '<label class="field"><span>Hero name</span><input class="input" id="ob-name" maxlength="24" autocomplete="nickname" placeholder="Aria" value="' + esc(d.name) + '"></label>' +
          '<div class="classgrid">' + Object.keys(CLASSES).map(k => {
            const c = CLASSES[k];
            return '<button class="classcard" data-pick="cls" data-val="' + k + '" aria-pressed="' + (d.cls === k) + '">' + UI.crest(k, 56) + '<b>' + c.name + '</b><small>' + esc(c.perk) + '</small></button>';
          }).join('') + '</div>';
      case 1: {
        const imp = d.units === 'imperial';
        return '<h2>Your stats</h2><p class="muted small">These set your calorie and protein targets. They stay on this device.</p>' +
          '<div class="tabs" role="tablist"><button role="tab" data-pick="units" data-val="metric" aria-selected="' + !imp + '">kg / cm</button><button role="tab" data-pick="units" data-val="imperial" aria-selected="' + imp + '">lb / ft</button></div>' +
          '<label class="field"><span>Body type for the calorie formula</span><div class="seg">' +
          choice('sex', 'male', 'Male', '', d.sex) + choice('sex', 'female', 'Female', '', d.sex) + choice('sex', 'na', 'Prefer not to say', 'Uses an average', d.sex) + '</div></label>' +
          '<label class="field"><span>Age</span><input class="input" id="ob-age" inputmode="numeric" type="number" min="13" max="90" placeholder="30" value="' + esc(d.age) + '"></label>' +
          (imp
            ? '<label class="field"><span>Height</span><div class="unitrow"><input class="input" id="ob-ft" inputmode="numeric" type="number" placeholder="5 ft" value="' + esc(d.ft) + '" aria-label="Feet"><input class="input" id="ob-in" inputmode="numeric" type="number" placeholder="10 in" value="' + esc(d.inch) + '" aria-label="Inches"></div></label>' +
              '<label class="field"><span>Weight (lb)</span><input class="input" id="ob-lb" inputmode="decimal" type="number" step="0.1" placeholder="170" value="' + esc(d.lb) + '"></label>'
            : '<label class="field"><span>Height (cm)</span><input class="input" id="ob-h" inputmode="decimal" type="number" placeholder="175" value="' + esc(d.heightCm) + '"></label>' +
              '<label class="field"><span>Weight (kg)</span><input class="input" id="ob-w" inputmode="decimal" type="number" step="0.1" placeholder="75" value="' + esc(d.weightKg) + '"></label>');
      }
      case 2:
        return '<h2>Choose your quest</h2><p class="muted small">Your main goal shapes your plan, calories and coaching.</p><div class="stack">' +
          Object.keys(GOALS).map(k => choice('goal', k, GOALS[k].label, GOALS[k].blurb, d.goal)).join('') + '</div>';
      case 3:
        return '<h2>Your daily life</h2><label class="field"><span>How active are you outside workouts?</span><div class="stack">' +
          ACTIVITY.map(a => choice('activity', a[0], a[1], '', d.activity)).join('') + '</div></label>' +
          '<label class="field"><span>Training experience</span><div class="seg">' + EXPERIENCE.map(x => choice('experience', x[0], x[1], '', d.experience)).join('') + '</div></label>';
      case 4:
        return '<h2>Your armoury</h2><label class="field"><span>What equipment do you have?</span><div class="stack">' +
          EQUIPMENT.map(x => choice('equipment', x[0], x[1], x[0] === 'gym' ? 'Barbells, machines, cables' : x[0] === 'dumbbells' ? 'Plus bodyweight moves' : 'Bodyweight only', d.equipment)).join('') + '</div></label>' +
          '<label class="field"><span>Days per week you can train</span><div class="seg">' + [2, 3, 4, 5, 6].map(n => choice('daysPerWeek', n, n + ' days', '', d.daysPerWeek)).join('') + '</div></label>';
      case 5: {
        const p = profileFromDraft();
        const t = targets(p);
        const plan = generatePlan(p, Date.now());
        return '<div class="center">' + UI.crest(p.cls, 72) + '<h2 style="margin-top:6px">' + esc(p.name) + ' the ' + CLASSES[p.cls].name + '</h2><p class="muted small">' + esc(CLASSES[p.cls].motto) + '</p></div>' +
          '<div class="panel"><h3>Daily rations</h3><div class="row between" style="margin:8px 0"><span>Calories</span><b class="gold" id="ob-kcal">' + t.kcal + ' kcal</b></div>' +
          '<div class="grid3 small center"><div><b>' + t.protein + ' g</b><div class="muted tiny">protein</div></div><div><b>' + t.carbs + ' g</b><div class="muted tiny">carbs</div></div><div><b>' + t.fat + ' g</b><div class="muted tiny">fat</div></div></div>' +
          '<p class="muted tiny" style="margin-top:8px">You burn about ' + t.tdee + ' kcal a day. ' +
          (p.goal === 'lose' ? 'This target is about 20% less, for steady fat loss.' : p.goal === 'muscle' ? 'This target adds about 10% to fuel muscle growth.' : p.goal === 'strength' ? 'This target adds a little extra for heavy training.' : 'This target keeps your weight steady.') +
          (t.floorApplied ? ' It is set to a safe minimum.' : '') + '</p></div>' +
          '<div class="panel"><h3>Your campaign: ' + plan.days.length + ' days a week</h3>' +
          plan.days.map((day, i) => '<div class="dayrow"><span class="num">' + (i + 1) + '</span><div class="grow"><b>' + esc(day.name) + '</b><div class="muted tiny ellipsis">' +
            day.items.map(it => esc(getEx(it.exId).name)).join(' · ') + '</div></div></div>').join('') + '</div>';
      }
    }
    return '';
  }

  function readInputs(root) {
    const v = id => { const el = root.querySelector('#' + id); return el ? el.value : undefined; };
    if (v('ob-name') !== undefined) d.name = v('ob-name');
    if (v('ob-age') !== undefined) d.age = v('ob-age');
    if (v('ob-h') !== undefined) d.heightCm = v('ob-h');
    if (v('ob-w') !== undefined) d.weightKg = v('ob-w');
    if (v('ob-ft') !== undefined) d.ft = v('ob-ft');
    if (v('ob-in') !== undefined) d.inch = v('ob-in');
    if (v('ob-lb') !== undefined) d.lb = v('ob-lb');
  }

  function convertUnits(to) {
    if (to === d.units) return;
    if (to === 'imperial') {
      if (d.heightCm) { const f = cmToFtIn(Number(d.heightCm)); d.ft = f.ft; d.inch = f.in; }
      if (d.weightKg) d.lb = Math.round(kgToLb(Number(d.weightKg)) * 10) / 10;
    } else {
      if (d.ft || d.inch) d.heightCm = Math.round(ftInToCm(d.ft, d.inch));
      if (d.lb) d.weightKg = Math.round(lbToKg(Number(d.lb)) * 10) / 10;
    }
    d.units = to;
  }

  function finish() {
    const p = profileFromDraft();
    const now = Date.now();
    p.id = uid('h');
    p.createdAt = now;
    Store.update(s => {
      s.profile = p;
      s.targets = targets(p);
      s.plan = generatePlan(p, now);
      s.planCursor = 0;
      s.weightLog = [{ date: dayKey(new Date(now)), kg: p.weightKg }];
    });
    Sfx.play('rank');
    step = 0; d = null;
    location.hash = 'hall';
    App.render();
    UI.toast('Welcome to Emberfall, ' + p.name + '.');
  }

  function render(root) {
    if (!d) d = defaults();
    root.innerHTML = '<div class="ob-hero"><h1>Emberfall</h1><div class="muted small">Your fitness quest begins</div></div>' +
      '<div class="ob-steps" aria-label="Step ' + (step + 1) + ' of ' + STEPS + '">' + Array.from({ length: STEPS }, (_, i) => '<i class="' + (i <= step ? 'on' : '') + '"></i>').join('') + '</div>' +
      '<div class="panel">' + body() + '<div class="err" id="ob-err" role="alert"></div></div>' +
      '<div class="ob-foot">' + (step > 0 ? '<button class="btn" data-back>' + UI.icon('left') + 'Back</button>' : '') +
      '<button class="btn primary grow" data-next>' + (step === STEPS - 1 ? 'Begin the quest' : 'Next') + '</button></div>';

    root.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
      readInputs(root);
      const g = b.dataset.pick, val = b.dataset.val;
      if (g === 'units') convertUnits(val);
      else d[g] = g === 'daysPerWeek' ? Number(val) : val;
      Sfx.play('tap');
      render(root);
    });
    root.querySelectorAll('input').forEach(inp => inp.addEventListener('input', () => { root.querySelector('#ob-err').textContent = ''; }));
    const nameInp = root.querySelector('#ob-name');
    if (nameInp) nameInp.addEventListener('keydown', e => { if (e.key === 'Enter') root.querySelector('[data-next]').click(); });
    const back = root.querySelector('[data-back]');
    if (back) back.onclick = () => { readInputs(root); step--; Sfx.play('tap'); render(root); window.scrollTo(0, 0); };
    root.querySelector('[data-next]').onclick = () => {
      readInputs(root);
      const err = validate();
      if (err) { root.querySelector('#ob-err').textContent = err; Sfx.play('error'); return; }
      if (step === STEPS - 1) return finish();
      step++; Sfx.play('tap'); render(root); window.scrollTo(0, 0);
    };
  }

  return { render };
})();
