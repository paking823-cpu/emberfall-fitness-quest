/* Emberfall: the Arena (leaderboards, ranks, friends by banner code). */
'use strict';

Views.arena = (() => {
  let tab = 'week';

  function ago(ms) {
    const m = Math.round((Date.now() - ms) / 60000);
    if (m < 2) return 'just now';
    if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60);
    if (h < 24) return h + ' h ago';
    return Math.round(h / 24) + ' d ago';
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  function render(root) {
    const s = Store.get();
    const now = Date.now();
    const rows = leaderboard(s, tab, now);
    const key = tab === 'week' ? 'weekXp' : tab === 'streak' ? 'streak' : 'xp';
    const unit = tab === 'streak' ? 'days' : 'XP';
    const myPos = rows.findIndex(r => r.isMe) + 1;
    const xp = totalXp(s);
    const lp = levelProgress(xp);
    const ri = rankIndex(lp.level);
    const code = encodeBanner(makeBanner(s, now));

    root.innerHTML = '<h1 style="margin:2px 0 10px">The Arena</h1>' +
      '<section class="panel"><div class="row" style="gap:12px">' + UI.crest(s.profile.cls, 54) +
      '<div class="grow"><div class="head" style="font-size:17px">' + esc(RANKS[ri][1]) + '</div><div class="small muted">Level ' + lp.level + ' · ' + xp + ' XP · #' + myPos + ' this board</div></div></div>' +
      '<details style="margin-top:10px"><summary class="small gold" style="min-height:36px;cursor:pointer">Rank ladder</summary><div class="ranks" style="margin-top:6px">' +
      RANKS.map((r, i) => '<span class="' + (i === ri ? 'cur' : i < ri ? 'muted' : '') + '">' + (i === ri ? '▸ ' : '') + esc(r[1]) + '</span><span class="' + (i === ri ? 'cur' : 'muted') + '">Lv ' + r[0] + '</span>').join('') +
      '</div><p class="tiny faint" style="margin-top:6px">Earn XP by training, logging food, hitting targets and keeping your streak.</p></details></section>' +

      '<div class="tabs" role="tablist">' + [['week', 'This week'], ['all', 'All time'], ['streak', 'Streak']].map(([id, l]) => '<button role="tab" data-tab="' + id + '" aria-selected="' + (tab === id) + '">' + l + '</button>').join('') + '</div>' +
      '<section class="panel" style="padding:8px">' + rows.map((r, i) =>
        '<div class="lbrow' + (r.isMe ? ' me' : '') + '"><span class="pos' + (i < 3 ? ' p' + (i + 1) : '') + '">' + (i + 1) + '</span>' + UI.crest(r.cls, 30) +
        '<div class="grow"><div class="ellipsis"><b>' + esc(r.name) + '</b> ' + (r.isMe ? '<span class="tag you">You</span>' : r.isFriend ? '<span class="tag friend">Friend</span>' : '<span class="tag cpu">Computer</span>') + '</div>' +
        '<div class="tiny muted">Lv ' + r.level + ' ' + esc(rankForLevel(r.level)) + ' · ' + r.streak + '-day streak' + (r.isFriend ? ' · updated ' + ago(r.updatedAt) : '') + '</div></div>' +
        '<div class="score">' + r[key] + '<div class="tiny muted">' + unit + '</div></div></div>').join('') + '</section>' +

      '<section class="panel"><h2>Allies</h2><p class="small muted" style="margin-top:4px">There is no server, so friends swap banner codes. Send yours, paste theirs. Swap fresh codes any time to update the board.</p>' +
      '<div class="tiny gold" style="margin:8px 0 4px">Your banner code</div><div class="code" id="mycode">' + esc(code) + '</div>' +
      '<div class="grid2" style="margin-top:8px"><button class="btn" data-copy>' + UI.icon('copy') + 'Copy</button>' +
      (navigator.share ? '<button class="btn" data-share>' + UI.icon('share') + 'Share</button>' : '<button class="btn" data-select>Select</button>') + '</div>' +
      '<div class="divider"></div><label class="field"><span>Paste a friend\'s code</span><textarea class="input" id="fcode" rows="3" placeholder="EMB1…" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></label>' +
      '<div class="err" id="ferr" role="alert"></div><button class="btn primary block" data-addf>' + UI.icon('plus') + 'Add or update friend</button>' +
      (s.friends.length ? '<div class="divider"></div>' + s.friends.map(f => '<div class="lbrow">' + UI.crest(f.cls, 30) + '<div class="grow"><b>' + esc(f.name) + '</b><div class="tiny muted">' + f.xp + ' XP · ' + f.workouts + ' battles · code from ' + ago(f.updatedAt) + '</div></div>' +
        '<button class="iconbtn" data-rmf="' + esc(f.id) + '" aria-label="Remove ' + esc(f.name) + '">' + UI.icon('trash') + '</button></div>').join('') : '') + '</section>' +

      '<section class="panel row between"><div class="grow"><b>Computer sparring rivals</b><div class="tiny muted">Four practice rivals who train every day. They are not real people.</div></div>' +
      '<button class="btn sm' + (s.settings.rivals !== false ? ' gold' : '') + '" data-rivals aria-pressed="' + (s.settings.rivals !== false) + '">' + (s.settings.rivals !== false ? 'On' : 'Off') + '</button></section>';

    root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; Sfx.play('tap'); render(root); });
    root.querySelector('[data-copy]').onclick = async () => { UI.toast(await copy(code) ? 'Banner code copied.' : 'Copy failed: select the code and copy it by hand.'); };
    const sh = root.querySelector('[data-share]');
    if (sh) sh.onclick = () => navigator.share({ title: 'My Emberfall banner', text: 'Add me in the Emberfall Arena: ' + code }).catch(() => {});
    const sel = root.querySelector('[data-select]');
    if (sel) sel.onclick = () => { const r = document.createRange(); r.selectNodeContents(root.querySelector('#mycode')); const w = getSelection(); w.removeAllRanges(); w.addRange(r); };
    root.querySelector('[data-addf]').onclick = () => {
      const raw = root.querySelector('#fcode').value;
      const errEl = root.querySelector('#ferr');
      const m = raw.match(/EMB1\.[A-Za-z0-9_-]+\.[a-z0-9]+/);
      try {
        const f = decodeBanner(m ? m[0] : raw, s.profile.id);
        const updated = Game.addFriend(f);
        UI.toast(updated ? f.name + '\'s banner updated.' : f.name + ' joins your Arena.');
        render(root);
      } catch (e) { errEl.textContent = e.message; Sfx.play('error'); }
    };
    root.querySelectorAll('[data-rmf]').forEach(b => b.onclick = async () => {
      const f = s.friends.find(x => x.id === b.dataset.rmf);
      if (!(await UI.confirm('Remove friend?', 'Remove ' + f.name + ' from your Arena? You can add them again with a new code.', 'Remove', true))) return;
      Store.update(st => { st.friends = st.friends.filter(x => x.id !== f.id); });
      render(root);
    });
    root.querySelector('[data-rivals]').onclick = () => {
      Store.update(st => { st.settings.rivals = st.settings.rivals === false; });
      Sfx.play('tap');
      render(root);
    };
  }
  return { render };
})();
