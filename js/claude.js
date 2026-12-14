/* Emberfall: optional Claude mode for the Sage. Uses the official Anthropic SDK from esm.sh.
   The key is the user's own, kept only in this browser. */
'use strict';

const Claude = (() => {
  const MODEL = 'claude-opus-5-5';
  let sdk = null;

  async function client(apiKey) {
    if (!sdk) {
      try { sdk = await import('https://esm.sh/@anthropic-ai/sdk'); }
      catch (e) { throw new Error('Could not load the Claude library. Check your internet connection.'); }
    }
    const Anthropic = sdk.default || sdk.Anthropic;
    return new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  }

  // chat: [{role:'user'|'sage', text}] -> alternating API messages that start with the user.
  function toMessages(chat) {
    const out = [];
    chat.slice(-12).forEach(m => {
      const role = m.role === 'user' ? 'user' : 'assistant';
      if (!out.length && role !== 'user') return;
      const last = out[out.length - 1];
      if (last && last.role === role) last.content += '\n\n' + m.text;
      else out.push({ role, content: m.text });
    });
    while (out.length && out[out.length - 1].role !== 'user') out.pop();
    return out;
  }

  function friendlyError(e) {
    const status = e && (e.status || (e.error && e.error.status));
    if (status === 401) return 'Claude did not accept the API key. Check it in your profile.';
    if (status === 403) return 'This API key is not allowed to use ' + MODEL + '.';
    if (status === 429) return 'Claude is busy or your key hit its rate limit. Try again in a minute.';
    if (status === 529 || status === 503) return 'Claude is overloaded right now. Try again soon.';
    if (status === 400) return 'Claude could not read the request (' + ((e.error && e.error.error && e.error.error.message) || e.message || 'bad request') + ').';
    return (e && e.message) ? e.message : 'Could not reach Claude.';
  }

  async function ask(apiKey, system, chat, onText) {
    const c = await client(apiKey);
    const stream = c.beta.messages.stream({
      model: MODEL,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system,
      messages: toMessages(chat),
    });
    stream.on('text', t => onText(t));
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') throw Object.assign(new Error('Claude declined to answer that one.'), { refusal: true });
    return msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
  }

  return { ask, friendlyError, toMessages, MODEL };
})();
