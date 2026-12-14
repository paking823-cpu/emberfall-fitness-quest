/* Emberfall: the Sage (coach chat). Built-in rules by default; Claude when the user adds a key. */
'use strict';

Views.sage = (() => {
  let busy = false;
  let lastChips = null;

  function useClaude(s) { return !!(s.settings.useClaude && s.settings.apiKey); }

  function bubble(m) {
    const cls = m.role === 'user' ? 'user' : 'sage';
    const src = m.role === 'user' ? '' : '<span class="src">' + (m.source === 'claude' ? 'Sage · Claude' : 'Sage') + '</span>';
    return '<div class="msg ' + cls + '">' + src + esc(m.text) + '</div>';
  }

  function scrollDown() { window.scrollTo({ top: document.body.scrollHeight, behavior: UI.calm() ? 'auto' : 'smooth' }); }

  async function send(root, text) {
    text = String(text || '').trim();
    if (!text || busy) return;
    busy = true;
    const now = Date.now();
    Game.act(st => { st.chat.push({ role: 'user', text: text.slice(0, 1000), at: now }); }, { quiet: true });
    drawMsgs(root);
    const msgs = root.querySelector('#msgs');
    const typing = document.createElement('div');
    typing.className = 'msg sage typing';
    typing.innerHTML = '<span></span><span></span><span></span>';
    msgs.appendChild(typing);
    scrollDown();
    const s = Store.get();
    if (useClaude(s)) {
      let live = null, acc = '';
      try {
        const full = await Claude.ask(s.settings.apiKey, buildSystemPrompt(s, Date.now()), s.chat, t => {
          if (!live) { typing.remove(); live = document.createElement('div'); live.className = 'msg sage'; live.innerHTML = '<span class="src">Sage · Claude</span>'; live.appendChild(document.createTextNode('')); msgs.appendChild(live); }
          acc += t;
          live.lastChild.textContent = acc;
          scrollDown();
        });
        Store.update(st => { st.chat.push({ role: 'sage', text: full || acc, at: Date.now(), source: 'claude' }); });
        lastChips = null;
        Sfx.play('sage');
      } catch (e) {
        typing.remove();
        if (live) live.remove();
        const why = e.refusal ? e.message : Claude.friendlyError(e);
        const err = document.createElement('div');
        err.className = 'msg err';
        err.textContent = why + ' The built-in Sage answers instead.';
        msgs.appendChild(err);
        offline(text);
      }
    } else {
      await new Promise(r => setTimeout(r, UI.calm() ? 50 : 550));
      typing.remove();
      offline(text);
    }
    busy = false;
    drawMsgs(root);
    scrollDown();
    const inp = root.querySelector('#ask');
    if (inp && matchMedia('(pointer: fine)').matches) inp.focus();
  }

  function offline(text) {
    const r = coachReply(text, Store.get(), Date.now());
    Store.update(st => { st.chat.push({ role: 'sage', text: r.text, at: Date.now(), source: 'sage' }); });
    lastChips = r.chips;
    Sfx.play('sage');
  }

  function drawMsgs(root) {
    const s = Store.get();
    const msgs = root.querySelector('#msgs');
    const errs = Array.from(msgs.querySelectorAll('.msg.err'));
    const list = s.chat.length ? s.chat : [{ role: 'sage', source: 'sage', text: coachReply('hello', s, Date.now()).text }];
    msgs.innerHTML = list.map(bubble).join('');
    errs.forEach(e => msgs.insertBefore(e, msgs.lastChild));
    const chips = lastChips && lastChips.length ? lastChips : SAGE_CHIPS;
    root.querySelector('#chips').innerHTML = chips.map(c => '<button class="chip" data-chip="' + esc(c) + '">' + esc(c) + '</button>').join('');
    root.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => {
      const t = b.dataset.chip;
      if (t === 'Swap an exercise') { const inp = root.querySelector('#ask'); inp.value = 'Swap '; inp.focus(); return; }
      send(root, t);
    });
  }

  function render(root) {
    const s = Store.get();
    const ai = useClaude(s);
    root.innerHTML = '<div class="sage-wrap">' +
      '<section class="panel sage-head"><div class="orb"></div><div class="grow"><h1 style="font-size:20px">The Sage</h1>' +
      '<div class="tiny muted">' + (ai ? 'Claude mode (' + Claude.MODEL + ')' : 'Built-in Sage · answers from your own logs') + '</div></div>' +
      '<button class="btn sm ghost" data-clear aria-label="Clear the conversation">Clear</button></section>' +
      (ai ? '' : '<p class="tiny faint" style="margin:-4px 2px 8px">Want free-form answers? Add your Anthropic API key in your profile to let Claude speak as the Sage.</p>') +
      '<div class="msgs" id="msgs" aria-live="polite"></div>' +
      '<div class="chips" id="chips" style="margin-bottom:8px"></div>' +
      '<form class="composer" id="composer"><input class="input grow" id="ask" maxlength="1000" placeholder="Ask the Sage" autocomplete="off" enterkeyhint="send" aria-label="Ask the Sage"><button class="btn primary" aria-label="Send">' + UI.icon('send') + '</button></form></div>';
    drawMsgs(root);
    root.querySelector('#composer').onsubmit = e => {
      e.preventDefault();
      const inp = root.querySelector('#ask');
      const t = inp.value;
      inp.value = '';
      send(root, t);
    };
    root.querySelector('[data-clear]').onclick = async () => {
      if (!(await UI.confirm('Clear conversation?', 'The Sage forgets this chat. Your logs are kept.', 'Clear'))) return;
      Store.update(st => { st.chat = []; });
      lastChips = null;
      render(root);
    };
    setTimeout(scrollDown, 30);
  }

  return { render };
})();
