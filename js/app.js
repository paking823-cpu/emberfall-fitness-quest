/* Emberfall: boot, screen switching, top bar and bottom nav. */
'use strict';

const App = (() => {
  const TABS = [['hall', 'Hall'], ['battle', 'Battle'], ['feast', 'Feast'], ['sage', 'Sage'], ['arena', 'Arena']];
  let current = null;

  function route() {
    const s = Store.get();
    if (!s.profile) return 'onboarding';
    const h = (location.hash || '').replace('#', '');
    return Views[h] && h !== 'onboarding' ? h : 'hall';
  }

  function go(name) {
    if (location.hash !== '#' + name) location.hash = name;
    else render();
  }

  function render() {
    const name = route();
    const view = UI.$('#view');
    const full = name === 'onboarding';
    UI.$('#topbar').hidden = full;
    UI.$('#nav').hidden = full;
    view.classList.toggle('full', full);
    if (current !== name) { window.scrollTo(0, 0); current = name; }
    view.classList.remove('view-enter');
    void view.offsetWidth;
    view.classList.add('view-enter');
    UI.closeSheet();
    Views[name].render(view);
    refreshChrome();
  }

  function refreshChrome() {
    const s = Store.get();
    if (!s.profile) return;
    const xp = totalXp(s);
    const lp = levelProgress(xp);
    const top = UI.$('#topbar');
    const st = streak(s, Game.today());
    top.innerHTML =
      '<button class="iconbtn" style="width:48px;height:48px;border:0;background:none" data-go="profile" aria-label="Your profile">' + UI.crest(s.profile.cls, 40) + '</button>' +
      '<div class="who"><div class="name">' + esc(s.profile.name) + '</div>' +
      '<div class="lvl"><span>Lv ' + lp.level + ' · ' + esc(rankForLevel(lp.level)) + '</span>' + (st ? '<span class="flame live">' + UI.icon('flame') + st + '</span>' : '') + '</div>' +
      '<div class="xpbar" role="progressbar" aria-label="XP to next level" aria-valuemin="0" aria-valuemax="' + lp.need + '" aria-valuenow="' + lp.into + '"><i style="width:' + Math.round(lp.pct * 100) + '%"></i></div></div>' +
      '<button class="iconbtn" data-mute aria-label="' + (s.settings.muted ? 'Turn sound on' : 'Mute sound') + '" aria-pressed="' + s.settings.muted + '">' + UI.icon(s.settings.muted ? 'mute' : 'sound') + '</button>' +
      '<button class="iconbtn" data-go="profile" aria-label="Profile and settings">' + UI.icon('user') + '</button>';
    const nav = UI.$('#nav');
    const name = route();
    nav.innerHTML = TABS.map(([id, label]) =>
      '<button data-go="' + id + '"' + (name === id ? ' aria-current="page"' : '') + '>' + UI.icon(id) + '<span>' + label + '</span>' +
      (id === 'battle' && s.activeWorkout ? '<i class="dot" aria-label="Workout in progress"></i>' : '') + '</button>').join('');
  }

  function boot() {
    const s = Store.load();
    Sfx.setMuted(s.settings.muted);
    document.body.classList.toggle('calm', !!s.settings.reducedMotion);
    document.addEventListener('pointerdown', () => Sfx.unlock(), { once: true });
    document.addEventListener('click', e => {
      const g = e.target.closest('[data-go]');
      if (g) { Sfx.play('tap'); go(g.dataset.go); return; }
      const m = e.target.closest('[data-mute]');
      if (m) {
        Store.update(st => { st.settings.muted = !st.settings.muted; });
        Sfx.setMuted(Store.get().settings.muted);
        Sfx.play('tap');
        refreshChrome();
        UI.toast(Store.get().settings.muted ? 'Sound off' : 'Sound on');
      }
    });
    window.addEventListener('hashchange', render);
    render();
  }

  return { boot, go, render, refreshChrome, route };
})();

document.addEventListener('DOMContentLoaded', App.boot);
