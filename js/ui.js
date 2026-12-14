/* Emberfall: shared screen pieces. Every user string goes through esc(). */
'use strict';

const Views = {};

const UI = (() => {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }
  function calm() { return document.body.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches; }

  // ---------- icons (original line art) ----------
  const P = (d, extra) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + d + '</svg>';
  const ICONS = {
    hall: P('<path d="M3 21h18M5 21V10l-2-1V5l3 1 2-2 2 2 2-2 2 2 2-2 2 2 3-1v4l-2 1v11"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/>'),
    battle: P('<path d="M14.5 3.5 20.5 3.5 20.5 9.5 9 21 3 15z"/><path d="M5 13l6 6M16 8l-3 3"/>'),
    feast: P('<path d="M15.5 3.5c3 0 5 2.4 5 5.2 0 2.4-1.7 4.6-4.3 5.1l-3.5 3.5a2.5 2.5 0 1 1-3.5-3.5l3.5-3.5c.4-2.8 2.2-6.8 2.8-6.8z"/><path d="M7.4 16.6l-2 2a1.6 1.6 0 1 0 2.3 2.3l2-2"/>'),
    sage: P('<circle cx="12" cy="10" r="6.5"/><path d="M8 20h8M9.5 16.5 9 20M14.5 16.5l.5 3.5"/><path d="M9.5 8.5a3 3 0 0 1 3-2"/>'),
    arena: P('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>'),
    user: P('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'),
    sound: P('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>'),
    mute: P('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
    plus: P('<path d="M12 5v14M5 12h14"/>'),
    minus: P('<path d="M5 12h14"/>'),
    check: P('<path d="M5 12.5l4.5 4.5L19 7.5"/>', ' stroke-width="2.6"'),
    x: P('<path d="M6 6l12 12M18 6 6 18"/>'),
    trash: P('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    left: P('<path d="M15 5l-7 7 7 7"/>'),
    right: P('<path d="M9 5l7 7-7 7"/>'),
    flame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c3.5 4.6 6.5 7.6 6.5 12a6.5 6.5 0 0 1-13 0c0-3 1.8-5 3.2-6.8.6 2.4 1.7 3.6 3 3.9C10.6 8.3 10.7 5 12 2z" fill="currentColor"/><path d="M12 13c1.4 1.8 2.5 3 2.5 4.6a2.5 2.5 0 0 1-5 0c0-1.2.9-2.2 1.6-3 .2.8.6 1.3.9 1.4z" fill="#ffe2a8"/></svg>',
    clock: P('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>'),
    copy: P('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
    share: P('<path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/>'),
    edit: P('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
    send: P('<path d="M4 12l16-8-6 16-3-6z"/><path d="M11 14l9-10"/>'),
    chart: P('<path d="M4 20V4M4 20h16"/><path d="M7 15l4-4 3 3 5-6"/>'),
    scroll: P('<path d="M6 4h11a3 3 0 0 1 3 3v1h-4M6 4a2 2 0 0 0-2 2v1h4M6 4a2 2 0 0 1 2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"/><path d="M11 9h5M11 13h5"/>'),
    scale: P('<path d="M12 4v16M7 20h10M5 8h14M5 8l-3 6a3 3 0 0 0 6 0zM19 8l-3 6a3 3 0 0 0 6 0z"/>'),
    key: P('<circle cx="8" cy="14" r="4"/><path d="M11 11l9-9M16 6l3 3M14 8l2 2"/>'),
    shield: P('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'),
    bolt: P('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
    star: P('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
    drop: P('<path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z"/>'),
    book: P('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7"/>'),
    play: P('<path d="M7 4l13 8-13 8z"/>'),
  };
  function icon(name) { return ICONS[name] || ''; }

  // ---------- class crests (original shields) ----------
  function crest(cls, size) {
    const c = CLASSES[cls] || CLASSES.warrior;
    const emblems = {
      warrior: '<path d="M32 12v30M24 36l16-16M24 20l16 16" stroke="#f3e6c6" stroke-width="3.5" stroke-linecap="round"/><path d="M27 17h10" stroke="#d9b44a" stroke-width="3" stroke-linecap="round"/>',
      ranger: '<path d="M22 14c12 6 12 26 0 32" fill="none" stroke="#f3e6c6" stroke-width="3" stroke-linecap="round"/><path d="M22 14v32" stroke="#d9b44a" stroke-width="1.5"/><path d="M18 30h26M38 25l6 5-6 5" fill="none" stroke="#f3e6c6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
      druid: '<path d="M32 13c10 8 12 19 0 31-12-12-10-23 0-31z" fill="#f3e6c6"/><path d="M32 18v30M32 28l-5-4M32 34l5-4" stroke="' + c.color + '" stroke-width="2.4" stroke-linecap="round"/>',
      paladin: '<circle cx="32" cy="29" r="7" fill="#f3e6c6"/><g stroke="#d9b44a" stroke-width="3" stroke-linecap="round"><path d="M32 15v4M32 39v4M18 29h4M42 29h4M22 19l3 3M42 19l-3 3M22 39l3-3M42 39l-3-3"/></g>',
    };
    const id = 'g' + cls + (size || 0);
    return '<span class="crest" style="width:' + (size || 48) + 'px"><svg viewBox="0 0 64 70" width="' + (size || 48) + '" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c.color + '"/><stop offset="1" stop-color="#1d120a"/></linearGradient></defs>' +
      '<path d="M6 5h52v27c0 18-13 29-26 34C19 61 6 50 6 32z" fill="url(#' + id + ')" stroke="#d9b44a" stroke-width="3"/>' +
      '<path d="M11 10h42v22c0 14-10 23-21 27-11-4-21-13-21-27z" fill="none" stroke="#6b5420" stroke-width="1.5"/>' +
      emblems[cls] + '</svg></span>';
  }

  // Achievement badges: shape from the id, so every badge is distinct.
  const ACH_ICON = {
    first_blood: 'battle', five: 'shield', twenty: 'star', first_pr: 'bolt', ton: 'scale', streak3: 'flame', streak7: 'flame',
    feast3: 'feast', hydrated: 'drop', sage: 'sage', ally: 'arena', level5: 'star', level10: 'shield',
  };
  function achIcon(id) { return icon(ACH_ICON[id] || 'star'); }

  // ---------- sheet ----------
  let sheetEl = null;
  function sheet(title, bodyHtml, onMount) {
    closeSheet();
    const back = document.createElement('div');
    back.className = 'sheet-back';
    back.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="grab"></div>' +
      '<div class="sheet-head"><h2>' + esc(title) + '</h2><button class="iconbtn" data-close aria-label="Close">' + icon('x') + '</button></div>' +
      '<div class="sheet-body">' + bodyHtml + '</div></div>';
    back.addEventListener('click', e => { if (e.target === back || e.target.closest('[data-close]')) closeSheet(); });
    $('#sheet-root').appendChild(back);
    sheetEl = back;
    Sfx.play('open');
    const body = $('.sheet-body', back);
    if (onMount) onMount(body, back);
    const f = $('input, select, textarea', body);
    if (f && f.dataset.autofocus !== undefined) setTimeout(() => f.focus(), 250);
    return body;
  }
  function closeSheet() { if (sheetEl) { sheetEl.remove(); sheetEl = null; } }
  function confirm(title, msg, okLabel, danger) {
    return new Promise(res => {
      let answered = false;
      sheet(title, '<p>' + esc(msg) + '</p><div class="grid2" style="margin-top:14px"><button class="btn" data-no>Cancel</button><button class="btn ' + (danger ? 'danger' : 'primary') + '" data-yes>' + esc(okLabel) + '</button></div>', body => {
        body.querySelector('[data-yes]').onclick = () => { answered = true; closeSheet(); res(true); };
        body.querySelector('[data-no]').onclick = () => { answered = true; closeSheet(); res(false); };
      });
      const obs = new MutationObserver(() => { if (!sheetEl && !answered) { obs.disconnect(); res(false); } });
      obs.observe($('#sheet-root'), { childList: true });
    });
  }

  // ---------- toast and floating XP ----------
  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    $('#toast-root').appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 2600);
  }
  function floatXp(n) {
    if (n <= 0) return;
    const el = document.createElement('div');
    el.className = 'xpfloat';
    el.textContent = '+' + n + ' XP';
    document.body.appendChild(el);
    Sfx.play('coin');
    setTimeout(() => el.remove(), 1400);
  }

  // ---------- rings ----------
  function ring(pct, size, stroke, color, inner) {
    const r = (size - stroke) / 2, c = 2 * Math.PI * r;
    const p = clamp(pct, 0, 1);
    return '<div class="ring" style="width:' + size + 'px;height:' + size + 'px"><svg width="' + size + '" height="' + size + '">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="#3a2f22" stroke-width="' + stroke + '"/>' +
      '<circle class="fg" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + stroke + '" stroke-linecap="round" stroke-dasharray="' + c + '" stroke-dashoffset="' + (c * (1 - p)) + '" style="filter:drop-shadow(0 0 4px ' + color + '88)"/>' +
      '</svg><div class="lbl">' + inner + '</div></div>';
  }
  function mbar(label, val, target, color) {
    const pct = target > 0 ? clamp(val / target, 0, 1) * 100 : 0;
    return '<div class="mbar"><div class="top"><span>' + esc(label) + '</span><span class="muted">' + Math.round(val) + ' / ' + Math.round(target) + ' g</span></div>' +
      '<div class="track"><i style="width:' + pct + '%;background:' + color + '"></i></div></div>';
  }

  // ---------- celebrations ----------
  let celebrating = false;
  const celebQueue = [];
  function sparks(root, n) {
    if (calm()) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i');
      s.className = 'spark' + (Math.random() < 0.4 ? ' g' : '');
      s.style.left = (Math.random() * 100) + '%';
      s.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
      s.style.animationDuration = (2 + Math.random() * 2.5) + 's';
      s.style.animationDelay = (Math.random() * 1.2) + 's';
      root.appendChild(s);
    }
  }
  function celebrate(items) {
    celebQueue.push(...items);
    if (!celebrating) nextCelebration();
  }
  function nextCelebration() {
    const it = celebQueue.shift();
    if (!it) { celebrating = false; return; }
    celebrating = true;
    const s = Store.get();
    let emblem = '', kicker = '', big = '', sub = '', extra = '', snd = 'achieve';
    if (it.type === 'finish') {
      snd = 'finish'; kicker = 'Victory'; big = 'Battle won'; emblem = crest(s.profile.cls, 130);
      sub = esc(it.name) + ' complete in ' + it.mins + ' min';
      extra = '<div class="stats"><div><b>+' + it.xp + '</b><small>XP</small></div><div><b>' + it.sets + '</b><small>sets</small></div><div><b>' + it.prs + '</b><small>records</small></div></div>' +
        (it.volume ? '<p class="muted small">You moved ' + esc(fmtWeight(it.volume, s.profile.units)) + ' in total.</p>' : '');
    } else if (it.type === 'level') {
      snd = 'level'; kicker = 'Level up'; big = 'Level ' + it.level; emblem = '<div style="color:#f1d47a">' + icon('star') + '</div>';
      sub = 'Your strength grows, ' + esc(s.profile.name) + '.';
    } else if (it.type === 'rank') {
      snd = 'rank'; kicker = 'New rank'; big = esc(it.rank); emblem = crest(s.profile.cls, 130);
      sub = 'You are now known across Emberfall as ' + esc(it.rank) + '.';
    } else if (it.type === 'achieve') {
      const a = ACHIEVEMENTS.find(x => x.id === it.id);
      kicker = 'Achievement'; big = esc(a.name); emblem = '<div style="color:#f1d47a">' + achIcon(a.id) + '</div>';
      sub = esc(a.desc) + (a.xp ? ' · +' + a.xp + ' XP' : '');
    }
    const root = document.createElement('div');
    root.className = 'celebrate';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', kicker + ': ' + big.replace(/<[^>]+>/g, ''));
    root.innerHTML = '<div class="rays"></div><div class="card"><div class="emblem">' + emblem + '</div><div class="kicker">' + kicker + '</div><div class="big">' + big + '</div><div class="sub">' + sub + '</div>' + extra +
      '<button class="btn gold block" data-cont>' + (celebQueue.length ? 'Continue' : 'Onward') + '</button></div>';
    sparks(root, it.type === 'achieve' ? 18 : 40);
    $('#celebrate-root').appendChild(root);
    Sfx.play(snd);
    const go = $('[data-cont]', root);
    setTimeout(() => go.focus(), 300);
    go.onclick = () => { root.remove(); nextCelebration(); };
  }

  function emptyState(iconName, title, body, actionHtml) {
    return '<div class="empty">' + icon(iconName) + '<h3>' + esc(title) + '</h3><p class="small">' + esc(body) + '</p>' + (actionHtml || '') + '</div>';
  }

  function fmtDate(key) {
    const d = parseDayKey(key);
    const t = Game.today();
    if (key === t) return 'Today';
    if (key === addDays(t, -1)) return 'Yesterday';
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function fmtClock(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + pad2(sec % 60); }

  return { esc, $, $$, icon, crest, achIcon, sheet, closeSheet, confirm, toast, floatXp, ring, mbar, celebrate, emptyState, fmtDate, fmtClock, calm };
})();
const esc = UI.esc;
